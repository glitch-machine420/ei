#!/usr/bin/env bash
# Runs a sealed measurement set EXACTLY ONCE.
# Usage: bash scripts/holdout.sh <ledger-id> <e3|future>
#
# A marker containing the set file's sha256 is written BEFORE the run into
# evidence/holdout-consumed/<set>-<sha256>.json. If that marker already exists
# the script refuses (exit 1) and nothing runs. The run itself goes through
# scripts/evidence.sh, so a ledger row is appended with literal output.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

ID="${1:-}"
SET="${2:-}"
if [ -z "$ID" ] || [ -z "$SET" ]; then
  echo "usage: scripts/holdout.sh <ledger-id> <e3|future>" >&2
  exit 2
fi

case "$SET" in
  e3) FILE="src/brain/holdout.ts" ;;
  future) FILE="src/brain/future.ts" ;;
  *) echo "unknown set: $SET (expected e3 or future)" >&2; exit 2 ;;
esac

if [ ! -f "$FILE" ]; then
  echo "refusing: set file $FILE does not exist" >&2
  exit 2
fi

SHA="$(sha256sum "$FILE" | cut -d' ' -f1)"
MARKER_DIR="evidence/holdout-consumed"
MARKER="$MARKER_DIR/$SET-$SHA.json"
mkdir -p "$MARKER_DIR"

if [ -f "$MARKER" ]; then
  echo "REFUSING: set $SET (sha256 $SHA) was already consumed on $(sed -n 's/.*"consumedAt": "\([^"]*\)".*/\1/p' "$MARKER")"
  echo "A sealed set can be run exactly once. Nothing ran."
  exit 1
fi

TS="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
CONTAM="false"
[ "$SET" = "e3" ] && CONTAM="true"
cat > "$MARKER" <<EOF
{
  "set": "$SET",
  "file": "$FILE",
  "sha256": "$SHA",
  "consumedAt": "$TS",
  "ledgerId": "$ID",
  "contaminated": $CONTAM
}
EOF
echo "[holdout] consumed marker written: $MARKER"
echo "[holdout] set=$SET sha256=$SHA"

bash scripts/evidence.sh "$ID" -- env EI_HOLDOUT_SET="$SET" npx vitest run --config vitest.holdout.config.ts holdout/holdout.test.ts
