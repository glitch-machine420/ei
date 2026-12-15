#!/usr/bin/env bash
# Read-only state recon for the start of a phase.
# Usage: bash scripts/recon.sh
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

SERIAL="${EI_DEVICE:-$(adb devices | awk 'NR>1 && $2=="device"{print $1}' | grep -v '_adb-tls-connect' | head -1 || true)}"
SERIAL="${SERIAL:-$(adb devices | awk 'NR>1 && $2=="device"{print $1}' | head -1 || true)}"

echo "head=$(git rev-parse HEAD)"
echo "short=$(git rev-parse --short HEAD)"
echo "dirty=$(git status --porcelain -- . ':!evidence' ':!artifacts' ':!dist' | wc -l)"
echo "tags:"
git tag --list 'gate-*' | sed 's/^/  /'
echo "last_gate_apk=$(python3 -c "import json;print(json.load(open('artifacts/build-info.json'))['apk'])" 2>/dev/null || echo none)"
echo "last_gate_sha=$(python3 -c "import json;print(json.load(open('artifacts/build-info.json'))['sha256'])" 2>/dev/null || echo none)"
echo "device=$SERIAL"
if [ -n "$SERIAL" ]; then
  echo "installed_apk_path=$(adb -s "$SERIAL" shell pm path com.ei.agent.test | tr -d '\r' | sed 's/^package://')"
  echo "volumes:"
  adb -s "$SERIAL" shell sm list-volumes all | sed 's/^/  /'
fi
