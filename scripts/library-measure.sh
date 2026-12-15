#!/usr/bin/env bash
# Runs the library retrieval measurement (tune + sealed) in one explicit command.
# Usage: bash scripts/library-measure.sh <ledger-id>
#
# The sealed set file's sha256 is written to evidence/library-consumed/sealed-<sha>.json
# BEFORE the run; if that marker exists the script refuses (exit 1) and nothing runs.
# The run itself goes through scripts/evidence.sh so a ledger row captures the output.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

ID="${1:-}"
if [ -z "$ID" ]; then
  echo "usage: scripts/library-measure.sh <ledger-id>" >&2
  exit 2
fi

FILE="src/library/sealed-data.json"
[ -f "$FILE" ] || { echo "refusing: sealed set $FILE does not exist" >&2; exit 2; }
SHA="$(sha256sum "$FILE" | cut -d' ' -f1)"
MARKER_DIR="evidence/library-consumed"
MARKER="$MARKER_DIR/sealed-$SHA.json"
mkdir -p "$MARKER_DIR"
if [ -f "$MARKER" ]; then
  echo "REFUSING: library sealed set (sha256 $SHA) was already consumed on $(sed -n 's/.*"consumedAt": "\([^"]*\)".*/\1/p' "$MARKER")"
  echo "A sealed set can be run exactly once. Nothing ran."
  exit 1
fi
TS="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
cat > "$MARKER" <<EOF
{
  "set": "library-sealed",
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
