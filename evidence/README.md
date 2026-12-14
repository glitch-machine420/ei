# Evidence

Nothing is "done" without a row here. Each id maps to `evidence/<id>.txt` containing the
literal command, its complete stdout/stderr and its exit code. `LEDGER.md` is append-only.

Produce a row with:

```bash
scripts/evidence.sh E1-004 -- npm test
```

Failed commands stay in the ledger. A claim without a ledger row is written `UNVERIFIED`.

Device proof lives in `evidence/device/` (UI dumps, screenshots, pulled APKs, logcat).
