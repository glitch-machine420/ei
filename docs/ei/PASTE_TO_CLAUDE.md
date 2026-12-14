# ei — digest (paste to reviewer)

**Where the build is.** E0, E1, E2 and E2b gates passed with evidence; PROGRESS says 39%.
Working tree clean at tag `gate-e2b`; gate APK sha `ae8a837d…acdc` built from clean tree
`6b2bd4a`, installed APK pulled and sha-compared, stamp == HEAD. 98 tests, 6 files, green.

**What E2b actually fixed** (all device-proven unless noted):
1. *Root safety.* Choosing all of `Documents` now produces a named warning (top-level folder,
   N entries — threshold 60 — or a volume root), the file list is withheld, and "use this folder
   anyway" is required once per root uri. It warns, it never blocks.
2. *Copy/move UI.* Destination browser, progress, cancel, result summary, conflict sheet that
   refuses to overwrite silently. Copies are byte-identical; a conflict leaves the destination
   untouched; move removes the source only after the new file is complete.
3. *Folder trash.* Folders go to `ei-home/trash/<millis>-<name>` with an index entry, restore
   brings the tree back with contents, purge needs an explicit confirm and rejects traversal
   ids, `index.json` and `ei-home` itself.
4. *Disappearing drive.* Copy writes a `.ei-part` document and renames it on completion. When
   the root stops answering, the partial temp is deleted, the UI says "External drive
   disconnected. Operation paused.", and on reconnect the copy restarts and completes (2 MiB
   verified identical). A real USB unplug is **still UNVERIFIED** — no drive was attached; the
   pause path was exercised with a twin-only seam that fails the streams.
5. *Test hooks.* `__eiWorkspace` sits behind a compile-time flag; `RELEASE_GATES.md` lists it;
   a test builds both variants and fails if the hook is in the release bundle *or missing from
   debug*; the unsigned release APK's packaged bundle was searched — no hook names.

**Bugs this phase found in its own work** (fixed, not explained away): a cancelled copy left a
stale cancel flag that made the next trash/restore write empty files; AGP 8 stopped generating
`BuildConfig` so the debug seam did not compile; trash listings showed SAF's bogus directory
size; the Files screen kept a stale listing on re-entry; "copy here" allowed the source's own
folder; the device script aborted silently when only wireless adb was present.

**Honest gaps.** (a) Physical USB round trip + real unplug/replug — the only E2 item still
unverified, one of twelve points withheld. (b) The brief said the ledger had 43 rows; it has 45
(14+16+15), all unique and sequential — reported, not "fixed". (c) Two files outside the stated
allowed paths were touched (`android/app/build.gradle`, `scripts/*`) and are recorded in D-021.

**Next.** E1b (provider settings): keys typed on the phone only, Keystore-backed, never returned
to JS; native HTTP so the key is attached natively and CORS is irrelevant; validation via the
models-list GET only (never an empty POST — the Space Diver 400-EOF bug); honest error classes;
live model lists with a 30-minute cache; capability badges that never treat "unknown" as
supported; a canary key that must appear nowhere but the encrypted store.
