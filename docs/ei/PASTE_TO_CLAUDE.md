# ei — digest for review (E2)

**Phase E2 (workspace) — gate PASS on internal storage.** Branch `phase/e2-workspace`,
tag `gate-e2`.

Built: native Storage Access Framework plugin (one persisted root, internal or external);
segment-by-segment native path guard rejecting `..`, absolute paths, backslashes, NUL and
percent-encoded traversal; 20-vector client red-team suite; `ei-home/` with brain, library,
traces, canopy, trash; files screen with root chips, breadcrumbs, preview, new folder and
delete-to-trash; native copy with 64 KiB progress events and cancel (no UI yet).

On-device proof (Pixel 8a, internal storage / Documents):
- root chosen through the real SAF picker (DocumentsUI driven by adb taps; Download is
  blocked by Android as protected), `ei-home` created, 14 entries listed (E2-009, e2-root).
- 8/8 escape attempts through the real native bridge rejected with SECURITY_VIOLATION
  (E2-014); empty path allowed only as the root listing.
- file → trash round trip: created, trashed, gone from root, present in `ei-home/trash`
  (E2-015).
- 57/57 tests, APK built from a committed tree, install sha matches.

UNVERIFIED: USB drive (none attached — same SAF path, but no hardware proof); move/copy
UI; trash for folders; USB-disconnect pause; adversarial provider/symlink behaviour.

Next: E3 brain v1 — decision/failure memory, Project DNA, minimal world graph, evidence gate
and the context assembler in shadow mode with R-CTX invariants.
