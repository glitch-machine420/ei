#!/usr/bin/env bash
# Runs the library retrieval measurement (tune + sealed) in one explicit command.
# Usage: bash scripts/library-measure.sh <ledger-id> [--dry-run]
#
# The sealed set file's sha256 is written to evidence/library-consumed/sealed-<sha>.json
# BEFORE the run; if that marker exists the script refuses (exit 1) and nothing runs.
# The first sealed set (sealed-data.json) was consumed by a harness bug before any
# query was evaluated (E4-017); it is never re-run. A fresh sealed set
# (sealed2-data.json) is sealed here and runs once.
#
# --dry-run validates every pre-check and exits without writing a marker or running
# any evaluation. Test-only overrides EI_LIBRARY_SEALED_FILE and
# EI_LIBRARY_MARKER_DIR are honoured only with --dry-run.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

ID="${1:-}"
MODE="${2:-}"
if [ -z "$ID" ]; then
  echo "usage: scripts/library-measure.sh <ledger-id> [--dry-run]" >&2
  exit 2
fi
case "$MODE" in
  ""|--dry-run) ;;
  *) echo "unknown option: $MODE (expected --dry-run)" >&2; exit 2 ;;
esac
DRY=0
[ "$MODE" = "--dry-run" ] && DRY=1

FILE="src/library/sealed2-data.json"
MARKER_DIR="evidence/library-consumed"
if [ "$DRY" = "1" ]; then
  FILE="${EI_LIBRARY_SEALED_FILE:-$FILE}"
  MARKER_DIR="${EI_LIBRARY_MARKER_DIR:-$MARKER_DIR}"
fi

[ -f "$FILE" ] || { echo "refusing: sealed set $FILE does not exist" >&2; exit 2; }
[ -r "$FILE" ] || { echo "refusing: sealed set $FILE is not readable" >&2; exit 2; }
SHA="$(sha256sum "$FILE" | cut -d' ' -f1)"
MARKER="$MARKER_DIR/sealed-$SHA.json"
if [ -f "$MARKER" ]; then
  echo "REFUSING: library sealed set (sha256 $SHA) was already consumed on $(sed -n 's/.*"consumedAt": "\([^"]*\)".*/\1/p' "$MARKER")"
  echo "A sealed set can be run exactly once. Nothing ran."
  exit 1
fi
if [ -d "$MARKER_DIR" ]; then
  [ -w "$MARKER_DIR" ] || { echo "refusing: marker directory $MARKER_DIR is not writable" >&2; exit 2; }
else
  PARENT="$(dirname "$MARKER_DIR")"
  [ -d "$PARENT" ] || { echo "refusing: marker parent directory $PARENT does not exist" >&2; exit 2; }
  [ -w "$PARENT" ] || { echo "refusing: marker parent directory $PARENT is not writable" >&2; exit 2; }
fi
[ -f "scripts/evidence.sh" ] || { echo "refusing: scripts/evidence.sh missing" >&2; exit 2; }
[ -f "vitest.library.config.ts" ] || { echo "refusing: vitest.library.config.ts missing" >&2; exit 2; }
[ -f "holdout/library-measure.test.ts" ] || { echo "refusing: holdout/library-measure.test.ts missing" >&2; exit 2; }
command -v npx >/dev/null 2>&1 || { echo "refusing: npx not available" >&2; exit 2; }
command -v sha256sum >/dev/null 2>&1 || { echo "refusing: sha256sum not available" >&2; exit 2; }

if [ "$DRY" = "1" ]; then
  echo "[library-measure] dry-run OK: file=$FILE sha256=$SHA marker=$MARKER (not consumed, evaluation not run)"
  exit 0
fi

mkdir -p "$MARKER_DIR"
TS="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
# Written immediately before evaluation starts; a failure after this still consumes it.
cat > "$MARKER" <<EOF
{
  "set": "library-sealed-v2",
  "file": "$FILE",
  "sha256": "$SHA",
  "consumedAt": "$TS",
  "ledgerId": "$ID",
  "contaminated": false
}
EOF
echo "[library-measure] consumed marker written: $MARKER"
echo "[library-measure] sealed sha256=$SHA"

bash scripts/evidence.sh "$ID" -- npx vitest run --config vitest.library.config.ts holdout/library-measure.test.ts
