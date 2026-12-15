# Screen: Splash

- **Name / route / entry / exit:** Splash. No route. Shown on every cold
  start over the app (`src/main.ts:55-70,76`). The user leaves by waiting;
  there is no tap-to-skip and no back handling.
- **Purpose / job:** Brand moment while the app boots; job is simply
  "wait a beat, then use the app".
- **When/how used:** Once per cold start, a few times a day. Not one-handed,
  not interactive.
- **Status:** REAL. Proof: `main.ts:55-70` (850 ms hold, 250 ms reduced
  motion, 300 ms fade); screenshot not captured (timing) — code-proven.
- **Layout today (top to bottom):** Full-screen `ei-bg` overlay, centred:
  ei wordmark SVG (168 px), then italic tagline "evolving intelligence"
  (`CAP` none; code `main.ts:59-62`, `src/core/config.ts` tagline).
- **Content/data:** Wordmark + tagline only. No data, no limits.
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | (none) | — | — | — | — | auto fade | cannot be stuck: timers only |

- **States:** First-run = same splash. Empty/loading = itself. Populated =
  n/a. Error/offline/permission = splash still dismisses (boot does not
  depend on network). Busy = it *is* the busy state. Success = fade out.
- **Rules/edge:** `prefers-reduced-motion` shortens hold and removes the
  fade transition (`app.css` splash media query). Runs before first render.
- **Known problems:** 850 ms on every cold start even when everything is
  ready; no skip for repeat opens (old audit T-09 family). UNKNOWN whether
  intentional brand pause.
- **Planned changes:** None sourced. Designer may shorten/propose skip —
  keep wordmark+tagline lockup (`docs/design/REPORT_UI_UX.md` §6).
