#!/usr/bin/env bash
# Runs a sealed measurement set EXACTLY ONCE.
# Usage: bash scripts/holdout.sh <ledger-id> <e3|future> [--dry-run]
#
# A marker containing the set file's sha256 is written BEFORE the run into
# evidence/holdout-consumed/<set>-<sha256>.json. If that marker already exists
# the script refuses (exit 1) and nothing runs. The run itself goes through
# scripts/evidence.sh, so a ledger row is appended with literal output.
#
# --dry-run validates every pre-check (set name, file, sha256, marker not
# consumed, runner/config present) and exits without writing a marker or
# running any evaluation. Test-only overrides EI_HOLDOUT_FILE and
# EI_HOLDOUT_MARKER_DIR are honoured only with --dry-run.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

ID="${1:-}"
SET="${2:-}"
MODE="${3:-}"
if [ -z "$ID" ] || [ -z "$SET" ]; then
  echo "usage: scripts/holdout.sh <ledger-id> <e3|future> [--dry-run]" >&2
  exit 2
fi
case "$MODE" in
  ""|--dry-run) ;;
  *) echo "unknown option: $MODE (expected --dry-run)" >&2; exit 2 ;;
esac
DRY=0
[ "$MODE" = "--dry-run" ] && DRY=1

case "$SET" in
  e3) FILE="src/brain/holdout.ts" ;;
  future) FILE="src/brain/future.ts" ;;
  *) echo "unknown set: $SET (expected e3 or future)" >&2; exit 2 ;;
esac
MARKER_DIR="evidence/holdout-consumed"

if [ "$DRY" = "1" ]; then
  # Test-only overrides, never honoured for a real (consuming) run.
  FILE="${EI_HOLDOUT_FILE:-$FILE}"
  MARKER_DIR="${EI_HOLDOUT_MARKER_DIR:-$MARKER_DIR}"
fi

if [ ! -f "$FILE" ]; then
  echo "refusing: set file $FILE does not exist" >&2
  exit 2
fi
if [ ! -r "$FILE" ]; then
  echo "refusing: set file $FILE is not readable" >&2
  exit 2
fi
SHA="$(sha256sum "$FILE" | cut -d' ' -f1)"
MARKER="$MARKER_DIR/$SET-$SHA.json"

if [ -f "$MARKER" ]; then
  echo "REFUSING: set $SET (sha256 $SHA) was already consumed on $(sed -n 's/.*"consumedAt": "\([^"]*\)".*/\1/p' "$MARKER")"
  echo "A sealed set can be run exactly once. Nothing ran."
  exit 1
fi

# Every other pre-check must pass before any marker is written.
if [ -d "$MARKER_DIR" ]; then
  [ -w "$MARKER_DIR" ] || { echo "refusing: marker directory $MARKER_DIR is not writable" >&2; exit 2; }
else
  PARENT="$(dirname "$MARKER_DIR")"
  [ -d "$PARENT" ] || { echo "refusing: marker parent directory $PARENT does not exist" >&2; exit 2; }
  [ -w "$PARENT" ] || { echo "refusing: marker parent directory $PARENT is not writable" >&2; exit 2; }
fi
[ -f "scripts/evidence.sh" ] || { echo "refusing: scripts/evidence.sh missing" >&2; exit 2; }
[ -f "vitest.holdout.config.ts" ] || { echo "refusing: vitest.holdout.config.ts missing" >&2; exit 2; }
[ -f "holdout/holdout.test.ts" ] || { echo "refusing: holdout/holdout.test.ts missing" >&2; exit 2; }
command -v npx >/dev/null 2>&1 || { echo "refusing: npx not available" >&2; exit 2; }
command -v sha256sum >/dev/null 2>&1 || { echo "refusing: sha256sum not available" >&2; exit 2; }

if [ "$DRY" = "1" ]; then
  echo "[holdout] dry-run OK: set=$SET file=$FILE sha256=$SHA marker=$MARKER (not consumed, evaluation not run)"
  exit 0
fi

mkdir -p "$MARKER_DIR"
TS="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
CONTAM="false"
[ "$SET" = "e3" ] && CONTAM="true"
# The marker is written immediately before evaluation starts; a crash or
# failure after this point still consumes the set.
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
