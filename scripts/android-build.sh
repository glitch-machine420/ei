#!/usr/bin/env bash
# Builds the ei twin APK (debug → com.ei.agent.test) from a committed tree.
# Usage: bash scripts/android-build.sh [--allow-dirty]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

export JAVA_HOME="${JAVA_HOME:-$HOME/.jdks/jbr-21.0.11}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
PATH="$JAVA_HOME/bin:$PATH"

HEAD="$(git rev-parse HEAD)"
if [ "${1:-}" != "--allow-dirty" ] && [ -n "$(git status --porcelain -- . ':!evidence' ':!artifacts')" ]; then
  echo "refusing to build: working tree is dirty (commit first)" >&2
  git status --short -- . ':!evidence' ':!artifacts' >&2
  exit 3
fi

echo "== web build =="
EI_APP_ID="com.ei.agent.test" npm run build

echo "== cap sync =="
npx cap sync android

echo "== gradle assembleDebug =="
(cd android && ./gradlew --no-daemon assembleDebug -q)

APK="$ROOT/android/app/build/outputs/apk/debug/app-debug.apk"
mkdir -p "$ROOT/artifacts"
OUT="$ROOT/artifacts/ei-twin-${HEAD:0:12}.apk"
cp "$APK" "$OUT"
SHA="$(sha256sum "$OUT" | cut -d' ' -f1)"
BUILT_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

python3 - "$OUT" "$SHA" "$HEAD" "$BUILT_AT" <<'PY'
import json, sys
apk, sha, head, built = sys.argv[1:5]
json.dump({"apk": apk, "sha256": sha, "gitHead": head, "builtAt": built,
           "appId": "com.ei.agent.test", "variant": "debug"},
          open("artifacts/build-info.json", "w"), indent=2)
PY

echo "apk: $OUT"
echo "sha256: $SHA"
echo "gitHead: $HEAD"
