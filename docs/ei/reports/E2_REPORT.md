# E2 — Workspace · Gate Report

**Date:** 2026-12-14
**Branch:** `phase/e2-workspace`
**Gate build commit:** `857d853d97bae3a97165e54c631e97e5727560a1` · APK sha256
`0664406566af366124f0b1a7afc43072228afa096c97c8ea01cb0494b0ab7478` (built E2-011;
evidence committed in the child commit tagged `gate-e2`, per D-015)
**Gate tag:** `gate-e2`
**Result:** PASS on the gate criteria for internal storage. USB is UNVERIFIED (no drive
attached). The file manager is partial (see §5).

---

## 1. What was built

| Requirement | Delivered |
|---|---|
| One root folder, owner-picked | `ACTION_OPEN_DOCUMENT_TREE` via a native Capacitor plugin, persistable read/write permission kept in SharedPreferences |
| Internal storage or USB | Same SAF path for both; kind is recorded (`internal` when the provider URI is the primary volume, otherwise `external`) |
| Persisted permission | Restored on every launch; if the provider revokes it, the root is cleared and the UI asks again |
| Scoped file layer | Every operation resolves a relative path through `EiWorkspacePlugin.segments()`, which rejects `..`, absolute paths, backslashes, NUL and encoded traversal |
| `ei-home/` | Created on first pick with `brain`, `library`, `traces`, `canopy`, `trash` |
| File manager | Root chips (kind/name/writability), breadcrumbs, folder list, file preview (2 MiB cap), new folder, refresh, create ei-home, delete-to-trash |
| Trash | Files are copied into `ei-home/trash/<timestamp>-<name>` and then removed from their old location; verified on device |
| Copy with progress/cancel | Native `copy` streams 64 KiB chunks, emits `copyProgress`, and `cancelCopy` deletes the partial file — **no UI surface yet** |
| Natural-language file ops | Not built (depends on the agent tool layer over this API) |
| Micro-app scaffolding | Not built (E5) |
| USB disconnect pause | Not built; USB path untested |

## 2. Tests

57 tests, 0 failures (E2-005), including a 20-vector traversal red-team suite that must block
every vector, and a guard that permits ordinary nested paths.

## 3. Evidence ledger (E2)

| id | What it proves | Exit |
|---|---|---|
| E2-001 | typecheck with the SAF bridge and files screen | 0 |
| E2-002 | tests — 6 FAILED: three corpus vectors were not real escapes and encoded traversal was unhandled | 1 |
| E2-003 | cap sync | 0 |
| E2-004 | first build with the native plugin | 0 |
| E2-005 | tests 57/57 after fixing the corpus and adding encoded-traversal rejection | 0 |
| E2-006 | build of the SAF-enabled APK | 0 |
| E2-007 | install + launch | 0 |
| E2-008 | device: SAF picker driven (Download rejected by Android as protected) | 0 |
| E2-009 | device: **Documents chosen as root**, `ei-home` created, 14 entries listed | 0 |
| E2-010 | typecheck after trash + test hook | 0 |
| E2-011 | build of the gate APK | 0 |
| E2-012 | install + launch, root persisted across reinstall | 0 |
| E2-013 | device traversal check — FAILED (shell quoting mangled the expression) | 1 |
| E2-014 | device traversal check: **8/8 escape attempts blocked**; empty path allowed as root listing | 0 |
| E2-015 | device trash check: file created, trashed, gone from root, present in `ei-home/trash` | 0 |

## 4. Device proof

- `evidence/device/e2-root.png` — files screen with `internal · Documents · read/write`,
  `ei-home` and 14 real entries.
- `evidence/device/e2-root-dom.txt` — the same listing as rendered text.
- `evidence/E2-014.txt` — native rejections: `escapes root`, `absolute path`,
  `encoded traversal`, `backslash separator`, for list, write and mkdir.
- `evidence/E2-015.txt` — trash round trip with the exact trash path.
- `evidence/device/e2-gate-*.png` — gate launch and splash after the final build.

## 5. UNVERIFIED / partial

- **USB drive**: no drive attached. The same SAF code path is used, but "USB proof" is
  UNVERIFIED and needs the owner to plug a drive in. I will list it again at E9.
- **Move/copy UI**: the native copy exists with progress and cancel; the files screen does
  not expose it yet. A move is therefore not offered to the owner.
- **Trash for folders**: files only; trash on a directory returns `EUNSUPPORTED`.
- **USB disconnect pause**: not implemented, so it cannot be honest yet.
- **Root scope is a folder the owner picks inside Documents** on this device, not the whole
  internal storage, because Android refuses to grant the storage root. That is the platform
  behaviour, not a design change.
- **Symlinks / case-insensitive traversal**: SAF document ids are opaque and DocumentFile
  does not follow symlinks, but no adversarial provider was tested. UNVERIFIED.

## 6. Deviations

- The gate's traversal proof is made both in the unit suite and by calling the real native
  plugin from the device. To allow that, the web bundle exposes the same bridge instance the
  UI uses as `window.__eiWorkspace`. This widens the in-page attack surface but not the
  native guard; it will be compiled out before release (tracked in E9).
- Trash was implemented for files only to keep the gate honest rather than claiming a
  complete file manager.

## 7. Risks carried into E3

1. The brain will live inside `ei-home/`; writes must go through the same native scope guard,
   not a second path implementation.
2. Copy progress uses listeners; the UI must not lose them across tab switches.
3. The debug bridge hook must be removed or gated before E9's security audit.
