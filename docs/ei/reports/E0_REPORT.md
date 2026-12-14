# E0 — Foundation · Gate Report

**Date:** 2026-12-14
**Branch:** master (E0 is the root commit; phase branches start at E1)
**Gate tag:** `gate-e0`
**Result:** PASS on every programmatic check. One process deviation recorded (D-015,
build-vs-evidence commit ordering). No hard limit crossed.

---

## 1. What was built

| Area | Delivered |
|---|---|
| Repo | `git init` in `/home/prp/Downloads/ei`; own history, separate from the dotfiles repo above it |
| Inherited specs | Copied read-only into `docs/inherited/`: Canopy v3, Founder MVP v2, TRACE_SCHEMA, Space Diver blueprint, Think Tank docs + source, context/AUDIT + R-CTX material, concept mockups. No SPEC-MISSING. |
| Contract docs | `docs/ei/BLUEPRINT.md` (module map, interfaces, 5 schema families, S1–S5 + R-CTX-1…13 invariants), `DECISIONS.md` (D-001…D-015), `PROGRESS.md` (weighted) |
| Evidence tooling | `scripts/evidence.sh` (literal output, exit code, sha256, append-only ledger), `LEDGER.md` |
| Identity | Hand-built SVG wordmark (connected cursive `ei` + detached accent dot), adaptive launcher icon on true black, splash bitmaps per density, pitch-black native theme |
| Shell | Vite 7 + TypeScript 5.9 + Capacitor 7.6.11; header with wordmark and `gen 0` chip; dock home/files/spark/library/build; honest "not built yet" screens; visible build stamp injected from git |
| Android | `com.ei.agent` release id, debug twin `com.ei.agent.test`, minSdk 23 / target 35, `allowBackup=false`, IME resize |
| Tests | Vitest: identity, kill-switch default, and a shipped-code scan for inherited names/ids (4/4 green) |

## 2. Evidence ledger (this phase)

| id | What it proves | Exit |
|---|---|---|
| E0-001 | first typecheck — FAILED on the injected global type | 2 |
| E0-002 | first build — FAILED on a stale script reference | 1 |
| E0-003 | web build green after both fixes | 0 |
| E0-004 | `npm test` — 4/4 | 0 |
| E0-005 | first Android build (initial commit) | 0 |
| E0-006 | install attempt — FAILED, adb saw two transports for one phone | 1 |
| E0-007 | install + launch on the phone, built sha == installed sha | 0 |
| E0-008 | rebuild after stamp fixes, clean tree | 0 |
| E0-009 | install + launch, splash, UI dump, logcat | 0 |
| E0-010 | install with CDP DOM dump proving the stamp on device | 0 |
| E0-011 | `aapt badging`: package, label, icon, SDK levels | 0 |
| E0-012 | **gate build** at `0ba3a7c`, sha256 `e107ab2b…a080` | 0 |
| E0-013 | gate install — install + sha match OK, then the run was SIGKILLed by a hanging uiautomator dump | 137 |
| E0-014 | **gate install** retry with cold start + dump timeout: sha == built, stamp == HEAD, splash + home captured | 0 |

Failed attempts stay in the ledger by design. E0-013 is the honest record of the hang.

## 3. Gate criteria

| Criterion | Result | Proof |
|---|---|---|
| Clean-tree APK builds | PASS | E0-012 (`artifacts/build-info.json`, `gitHead` == build commit) |
| Installs on the phone as the twin | PASS | E0-014: `package:com.ei.agent.test`, built sha == pulled installed sha |
| Launches | PASS | E0-014 screenshot + CDP DOM; no `FATAL EXCEPTION` in 400 error log lines |
| Splash shows the ei wordmark | PASS | `evidence/device/gate-e0-splash.png` |
| Build stamp equals HEAD | PASS | `evidence/device/gate-e0-dom.txt`: `build 0.1.0 · 0ba3a7c · … · com.ei.agent.test` |
| Launcher label is lowercase `ei` | PASS | E0-011: `application-label:'ei'` |
| No inherited names/ids in shipped code | PASS | E0-004 test, plus zero hits in APK label/package |
| Tests green | PASS | E0-004 |

## 4. Device proof

- `evidence/device/gate-e0-splash.png` — splash: wordmark + "evolving intelligence".
- `evidence/device/gate-e0-screen.png` — Home: header wordmark, `gen 0`, honest
  foundation note, build stamp, five-item dock.
- `evidence/device/gate-e0-dom.txt` — rendered DOM text from the WebView via CDP:
  `build 0.1.0 · 0ba3a7c · 2026-12-14 06:48Z · com.ei.agent.test`.
- `evidence/device/gate-e0-logcat-errors.txt` — no ei/AndroidRuntime fatal errors.
- `evidence/device/gate-e0-installed.apk` — the binary pulled back from the device,
  sha256 `e107ab2baad582f9177d265780350eccdab71218dbba52eddd35081f1729a080`, equal to
  `artifacts/build-info.json`.

Build commit `0ba3a7c5fe3dc19913073945ba06c8a1a5b81e19`; APK
`artifacts/ei-twin-0ba3a7c5fe3d.apk`, 3,954,718 bytes.

## 5. UNVERIFIED

- **uiautomator text**: the WebView exposes no accessibility text without enabling it, so
  `UI TEXT` is empty in E0-013. Device text proof therefore comes from the CDP DOM dump
  and screenshots. A view-hierarchy-based proof will be added when the UI becomes
  interactive (E1), where it matters for approve/reject.
- **Tablet/landscape layout**: not checked in E0 (E8 owns the full posture audit).
- **Release variant** (`com.ei.agent`): not built; signing is deferred to E9 (D-007).
- **USB drive**: none attached; E2 will need one from the owner.

## 6. Deviations

- **D-015 (process):** an APK cannot be built from a tree that already contains the
  evidence of its own build, because writing evidence dirties the tree. The gate APK is
  therefore built at a clean commit `A` and the resulting evidence is committed in the
  immediate child `B`, which carries the `gate-e0` tag. `A`'s sha, stamp and the installed
  sha are all recorded in `artifacts/build-info.json`, E0-012 and E0-013.
- **Build tooling:** AGP installed build-tools 34.0.0 automatically on first build (the
  template pins it); compileSdk remains 35. No source effect.
- **Two adb transports for one phone** (USB + wireless): scripts pin the wired transport.

## 7. Risks carried into E1

1. **WebView text is invisible to uiautomator.** E1's approve/reject device proof needs
   either accessibility enabled for the WebView or CDP-driven interaction. CDP is already
   proven working; E1 will drive taps through it and corroborate with screenshots.
2. **Evidence-vs-build commit ordering** (D-015) must stay explicit in every report, or the
   "stamp == HEAD" claim becomes misleading.
3. **Twin and release share a launcher label** (`ei`), per the identity rule. Two
   identically labelled icons can coexist on the device; the About stamp distinguishes
   them. If the owner prefers a visible suffix on the twin, that is an identity decision to
   rule on, and it would change D-003.
4. **No CSP yet.** The WebView currently loads only bundled assets, but E5's sandbox will
   need a strict CSP; E1 should introduce the CSP meta tag early so later phases inherit it.
