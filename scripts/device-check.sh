#!/usr/bin/env bash
# Runs one CDP check inside the ei WebView on the attached device.
# Usage: bash scripts/device-check.sh scripts/checks/<name>.js
# Picks one transport (wired first), forwards the WebView devtools socket, runs
# the check, and always removes the forward again.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
CHECK="${1:?usage: device-check.sh <check.js>}"
PKG="${EI_PKG:-com.ei.agent.test}"
PORT="${EI_CDP_PORT:-9222}"

SERIAL="${EI_DEVICE:-$(adb devices | awk 'NR>1 && $2=="device"{print $1}' | grep -v '_adb-tls-connect' | head -1 || true)}"
SERIAL="${SERIAL:-$(adb devices | awk 'NR>1 && $2=="device"{print $1}' | head -1)}"
[ -n "$SERIAL" ] || { echo "no device attached" >&2; exit 2; }
echo "device: $SERIAL"

# The app must be the foreground activity for the WebView socket to exist.
if ! adb -s "$SERIAL" shell pidof "$PKG" >/dev/null 2>&1; then
  adb -s "$SERIAL" shell am start -n "$PKG/com.ei.agent.MainActivity" >/dev/null
  sleep 2
fi
PID="$(adb -s "$SERIAL" shell pidof "$PKG" | tr -d '\r')"
[ -n "$PID" ] || { echo "app process not running" >&2; exit 3; }

adb -s "$SERIAL" forward "tcp:$PORT" "localabstract:webview_devtools_remote_$PID" >/dev/null
trap 'adb -s "$SERIAL" forward --remove "tcp:$PORT" >/dev/null 2>&1 || true' EXIT

node scripts/device-eval.mjs "$PORT" "@$CHECK"
