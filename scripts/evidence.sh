#!/usr/bin/env bash
# Evidence runner for ei.
#
# Usage: scripts/evidence.sh <ledger-id> -- <command...>
#   scripts/evidence.sh E0-001 -- npm run typecheck
#
# Writes the literal combined stdout/stderr to evidence/<id>.txt, then appends
# a row to evidence/LEDGER.md containing id, command, exit code and sha256 of
# the saved output. Nothing is reported "done" without such a row.
set -uo pipefail

ID="${1:-}"
if [ -z "$ID" ] || [ "${2:-}" != "--" ]; then
  echo "usage: scripts/evidence.sh <ledger-id> -- <command...>" >&2
  exit 2
fi
shift 2

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="$ROOT/evidence"
mkdir -p "$OUT_DIR"
OUT="$OUT_DIR/$ID.txt"
LEDGER="$OUT_DIR/LEDGER.md"

CMD_DISPLAY="$(printf '%q ' "$@")"
CMD_DISPLAY="${CMD_DISPLAY% }"

{
  echo "# $ID"
  echo "# cwd: $ROOT"
  echo "# cmd: $CMD_DISPLAY"
  echo "# started: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "# --- output ---"
} > "$OUT"

set +e
"$@" >> "$OUT" 2>&1
STATUS=$?
set -e

{
  echo "# --- end ---"
  echo "# exit: $STATUS"
  echo "# ended: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
} >> "$OUT"

SHA="$(sha256sum "$OUT" | cut -d' ' -f1)"
if [ ! -f "$LEDGER" ]; then
  printf '# ei evidence ledger\n\n| id | command | exit | sha256 |\n|---|---|---|---|\n' > "$LEDGER"
fi
printf '| %s | `%s` | %s | `%s` |\n' "$ID" "$CMD_DISPLAY" "$STATUS" "$SHA" >> "$LEDGER"

echo "[evidence] $ID exit=$STATUS sha256=$SHA"
exit "$STATUS"
