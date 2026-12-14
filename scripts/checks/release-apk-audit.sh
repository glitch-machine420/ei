#!/usr/bin/env bash
# Audits a built release variant against docs/ei/RELEASE_GATES.md.
# Usage: bash scripts/checks/release-apk-audit.sh
#
# Builds the web bundle with EI_RELEASE=1, assembles the unsigned release APK and
# inspects what actually ships: the manifest flags, the packaged Capacitor config,
# the compiled network-security config and the JS bundle. Prints PASS/FAIL per
# gate and exits non-zero if any gate fails.
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

export JAVA_HOME="${JAVA_HOME:-$HOME/.jdks/jbr-21.0.11}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
PATH="$JAVA_HOME/bin:$PATH"
APK="android/app/build/outputs/apk/release/app-release-unsigned.apk"
AAPT="$(ls -d "$ANDROID_HOME"/build-tools/*/ | sort -V | tail -1)aapt2"
FAILED=0

fail() { echo "FAIL: $*"; FAILED=1; }
pass() { echo "ok: $*"; }

echo "== build release variant =="
EI_RELEASE=1 EI_APP_ID=com.ei.agent npm run build >/dev/null || { echo "FAIL: web build"; exit 2; }
npx cap sync android >/dev/null || { echo "FAIL: cap sync"; exit 2; }
(cd android && ./gradlew --no-daemon assembleRelease -q) || { echo "FAIL: gradle assembleRelease"; exit 2; }
ls -l "$APK"
sha256sum "$APK"

echo "== manifest: not debuggable =="
BADGING="$("$AAPT" dump badging "$APK" 2>/dev/null)"
echo "$BADGING" | grep -E "^(package|sdkVersion|targetSdkVersion|application-label)" || true
if echo "$BADGING" | grep -q "application-debuggable"; then
  fail "release APK declares application-debuggable"
else
  pass "release APK is not debuggable"
fi

echo "== packaged capacitor config =="
CFG="$(unzip -p "$APK" assets/capacitor.config.json 2>/dev/null)"
echo "$CFG" | python3 -c '
import json,sys
cfg=json.load(sys.stdin)["android"]
log=cfg.get("loggingBehavior")
dbg=cfg.get("webContentsDebuggingEnabled", "unset")
print(f"  loggingBehavior={log} webContentsDebuggingEnabled={dbg}")
sys.exit(0 if log=="none" and dbg is not True else 1)
' || fail "bridge logging off / WebView debugging not pinned on"
[ "$FAILED" = 0 ] && pass "bridge logging off in the packaged config"

echo "== compiled network security config =="
"$AAPT" dump xmltree --file res/xml/network_security_config.xml "$APK" 2>/dev/null \
  | grep -E "cleartextTrafficPermitted|<domain" || true
if "$AAPT" dump xmltree --file res/xml/network_security_config.xml "$APK" 2>/dev/null \
  | grep -q 'cleartextTrafficPermitted.*0xffffffff\|cleartextTrafficPermitted="true"\|<domain'; then
  fail "release network config permits cleartext somewhere"
else
  pass "release network config permits no cleartext and lists no domain exception"
fi

echo "== test hooks in the release bundle =="
rm -rf /tmp/eirel && mkdir -p /tmp/eirel
unzip -o -q "$APK" "assets/public/*" -d /tmp/eirel
while read -r hook; do
  [ -n "$hook" ] || continue
  if grep -rq "$hook" /tmp/eirel/assets/public; then fail "$hook present in release bundle"; else pass "$hook absent"; fi
done < <(grep -oE '`__ei[A-Za-z0-9_]+`' docs/ei/RELEASE_GATES.md | tr -d '`' | sort -u)

echo "== result =="
if [ "$FAILED" = 0 ]; then echo "RELEASE APK AUDIT: PASS"; else echo "RELEASE APK AUDIT: FAIL"; fi
exit "$FAILED"
