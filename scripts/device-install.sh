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
adb wait-for-device

echo "== install =="
adb install -r "$APK"
adb shell pm list packages | grep -E 'com\.ei\.agent(\.test)?$' || true

echo "== installed apk sha256 =="
INSTALLED_PATH="$(adb shell pm path com.ei.agent.test | tr -d '\r' | sed 's/^package://')"
adb pull "$INSTALLED_PATH" "evidence/device/${TAG}-installed.apk" >/dev/null
SHA_INSTALLED="$(sha256sum "evidence/device/${TAG}-installed.apk" | cut -d' ' -f1)"
echo "built:     $SHA_EXPECTED"
echo "installed: $SHA_INSTALLED"
[ "$SHA_EXPECTED" = "$SHA_INSTALLED" ] || { echo "APK SHA MISMATCH" >&2; exit 4; }

echo "== launch =="
adb shell am force-stop com.ei.agent.test || true
adb shell am start -n com.ei.agent.test/com.ei.agent.MainActivity
sleep 4

echo "== ui dump =="
adb shell uiautomator dump /sdcard/ei-ui.xml >/dev/null
adb pull /sdcard/ei-ui.xml "evidence/device/${TAG}-ui.xml" >/dev/null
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

echo "== screenshot =="
adb shell screencap -p /sdcard/ei-shot.png
adb pull /sdcard/ei-shot.png "evidence/device/${TAG}-screen.png" >/dev/null
echo "expected build head: $HEAD"
