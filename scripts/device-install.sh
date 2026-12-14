#!/usr/bin/env bash
# Installs the built twin APK, launches it and captures device proof.
# Usage: bash scripts/device-install.sh <tag>
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
TAG="${1:-device}"
APK="$(python3 -c "import json;print(json.load(open('artifacts/build-info.json'))['apk'])")"
SHA_EXPECTED="$(python3 -c "import json;print(json.load(open('artifacts/build-info.json'))['sha256'])")"
HEAD="$(python3 -c "import json;print(json.load(open('artifacts/build-info.json'))['gitHead'])")"

mkdir -p "evidence/device"

# The same phone can appear twice (USB and wireless adb). Pin one transport:
# prefer a wired device, otherwise the first available one.
SERIAL="${EI_DEVICE:-$(adb devices | awk 'NR>1 && $2=="device"{print $1}' | grep -v '_adb-tls-connect' | head -1 || true)}"
SERIAL="${SERIAL:-$(adb devices | awk 'NR>1 && $2=="device"{print $1}' | head -1)}"
[ -n "$SERIAL" ] || { echo "no device attached" >&2; exit 2; }
A() { adb -s "$SERIAL" "$@"; }
echo "device: $SERIAL"
A wait-for-device

echo "== install =="
A install -r "$APK"
A shell pm list packages | grep -E 'com\.ei\.agent(\.test)?$' || true

echo "== installed apk sha256 =="
INSTALLED_PATH="$(A shell pm path com.ei.agent.test | tr -d '\r' | sed 's/^package://')"
A pull "$INSTALLED_PATH" "evidence/device/${TAG}-installed.apk" >/dev/null
SHA_INSTALLED="$(sha256sum "evidence/device/${TAG}-installed.apk" | cut -d' ' -f1)"
echo "built:     $SHA_EXPECTED"
echo "installed: $SHA_INSTALLED"
[ "$SHA_EXPECTED" = "$SHA_INSTALLED" ] || { echo "APK SHA MISMATCH" >&2; exit 4; }

echo "== launch =="
A shell am force-stop com.ei.agent.test || true
sleep 1
A shell am start -n com.ei.agent.test/com.ei.agent.MainActivity

# Splash proof: the in-app splash holds ~850ms after first paint, so capture
# at 0.9s (0.5s catches the native black launch frame instead).
sleep 0.9
A shell screencap -p /sdcard/ei-splash.png
A pull /sdcard/ei-splash.png "evidence/device/${TAG}-splash.png" >/dev/null
sleep 3.5

echo "== ui dump =="
# uiautomator occasionally hangs on a WebView; never let it kill the run.
timeout 15 adb -s "$SERIAL" shell uiautomator dump /sdcard/ei-ui.xml >/dev/null 2>&1 || echo "uiautomator dump timed out (WebView text comes from the CDP dump)"
A pull /sdcard/ei-ui.xml "evidence/device/${TAG}-ui.xml" >/dev/null 2>&1 || true
if [ -s "evidence/device/${TAG}-ui.xml" ]; then
python3 - "evidence/device/${TAG}-ui.xml" <<'PY'
import sys, xml.etree.ElementTree as ET
root = ET.parse(sys.argv[1]).getroot()
texts = []
for n in root.iter('node'):
    for attr in ('text', 'content-desc'):
        v = n.get(attr, '')
        if v.strip():
            texts.append(v.strip())
print('UI TEXT:', ' | '.join(texts))
PY
else
  echo "ui dump unavailable (uiautomator timed out); the CDP dump below carries the DOM text"
fi

echo "== screenshot =="
A shell screencap -p /sdcard/ei-shot.png
A pull /sdcard/ei-shot.png "evidence/device/${TAG}-screen.png" >/dev/null

echo "== webview dom =="
PID="$(A shell pidof com.ei.agent.test | tr -d '\r')"
if [ -n "$PID" ]; then
  A forward tcp:9222 "localabstract:webview_devtools_remote_$PID" >/dev/null
  node scripts/device-dom.mjs 9222 > "evidence/device/${TAG}-dom.txt" 2>&1 || true
  sed -n '1,12p' "evidence/device/${TAG}-dom.txt"
  A forward --remove tcp:9222 >/dev/null || true
else
  echo "app process not found; DOM dump skipped"
fi

echo "== logcat (errors only) =="
A logcat -d -t 400 '*:E' > "evidence/device/${TAG}-logcat-errors.txt" || true
wc -l < "evidence/device/${TAG}-logcat-errors.txt"
grep -E 'FATAL EXCEPTION|com\.ei\.agent' "evidence/device/${TAG}-logcat-errors.txt" || echo "no ei/AndroidRuntime errors in the last 400 error lines"

echo "expected build head: $HEAD"
