# SHADOW-HOOK-PROPOSAL — P2 (for approval before any source edit)

Read-only survey (E026). **No source file has been edited.** Approval is required before Steps 1–9.
Branch `context/p2-assembly` off `context/p1-interfaces` @ `77cd381`.

## (a) Every `routeRequest` invocation site

`routeRequest` is defined once: `app/public/matey-api-router.js:1324`
(`export async function routeRequest(opts) {`).

Production call sites (bundles excluded):

| Path | File:line | Function | Notes |
|---|---|---|---|
| Legacy (counted) | `matey-agent.js:88` | `countedRouteRequest` (def `:49`) → `_attempt` | `return routeRequest(opts).catch(...)`; retry loop |
| Legacy callers | `matey-agent.js:2704`, `:3800`, `:4790` | `executeTask` & others | call `countedRouteRequest(...)` |
| Graph (default) | `matey-agent-runtime.js:508-509` | `model: async (msgs) => { ... _route({...}) }` | `const _route = window.__SD_ROUTE_REQUEST \|\| window.MateyByok.routeRequest;` |
| Test only | `test-api-router.js:31,69`; `matey-shadow-twin.js:166` | — | not production |

`window.__SD_ROUTE_REQUEST = routeRequest` (`matey-agent.js:295`); `window.__SD_COUNTED_ROUTE =
countedRouteRequest` (`:136`). **The two production runtimes do NOT share a wrapper**: legacy goes
through `countedRouteRequest` (module-local `routeRequest`), graph calls `routeRequest` directly.
There is **no single call site** that both paths funnel through except `routeRequest` itself.

## (b) Best hook location

Because there is no shared wrapper, I propose the shadow block at **both** production call sites, as
one identical flag-gated snippet (see "Proposed hook" below):

- **H1 — `countedRouteRequest` (`matey-agent.js:49`, insert at top of body):** covers the legacy path
  (`executeTask` `:3800` and `:2704`/`:4790`). At entry, `opts` holds the full `messages` + `tools` +
  model/provider config — criteria (i) satisfied. The block reads only `opts` (no closure state) —
  (ii) satisfied. Nothing existing moves — (iii) satisfied.
- **H2 — graph `model` (`matey-agent-runtime.js:508`, insert immediately before `const _route`):**
  covers the **default** graph path. At that point `msgs` + `req.tools` + `req.model/provider/mode`
  are in scope — (i)/(ii)/(iii) satisfied.

Recommendation: **H1 + H2** (both), so shadow covers legacy and the default graph path. If you want a
smaller diff, H2-only covers the default path but leaves the legacy path un-shadowed (documented gap).

Bootstrap: set `window.SDContextV2` (the context-v2 ESM namespace) once, at the top of
`matey-agent-runtime.js` (loaded as `<script type="module">`, preview.html:2490):
`import * as SDContextV2 from './context-v2/index.js'; if (typeof window!=='undefined') window.SDContextV2 = window.SDContextV2 || SDContextV2;`
Both hook blocks reference `window.SDContextV2` **guarded**, so if it is undefined the block is a
no-op and the call is byte-identical to the unmodified legacy path (flag-off requirement (b)).

## (c) Converters vs `routeRequest`

All in **one file**, `matey-api-router.js`: `convertMessages` (`:453`), `toAnthropicTools` (`:664`),
`_anthBlocks` (`:689`), `convertMessagesAnthropic` (`:696`), `routeRequest` (`:1324`). They are
**internal (not exported)** — the existing export block is at `:1577`. P2 adds an export line only.

## (d) Graph-leak lines (dated continuum memory into the system layer)

`matey-agent-runtime.js:336-342`:
```js
if (req.continuumContext) {
  var _memMsg = 'Memory from prior sessions in this workspace:\n' + req.continuumContext;
  if (!messages.some(function (m) { return m && m.role === 'system' && String(m.content || '').indexOf('Memory from prior sessions') === 0; })) {
    messages.unshift({ role: 'system', content: _memMsg });
  }
}
```
The injected string is **`'Memory from prior sessions in this workspace:\n'`** (unshifted as a
`role:'system'` message → lands in layer [1]). The v2 assembler (Step 3) strips this exact marker
from the system layer when `runtimeGraph && context.v2`; the legacy path is untouched.

## Proposed export lines (Step 1 — matey-api-router.js, export addition ONLY)

Append after the existing export block (`:1577`), one new line:
```js
export { convertMessages, convertMessagesAnthropic, toAnthropicTools };
```
This is a **pure export addition**; zero logic change. Adapters import these and drop the P1 mirrors.

## Proposed hook (Step 6 — identical guarded block at H1 and H2)

At **H1** (top of `countedRouteRequest(opts)`), and **H2** (before `const _route` in the graph
`model`, using `{ messages: msgs, tools: req.tools||[], model: req.model, provider: req.provider, mode: req.mode }`):

```js
/* P2 context-v2 shadow — flag-gated; legacy payload is ALWAYS what reaches routeRequest. */
try {
  if (typeof window !== 'undefined' && window.SDContextV2 &&
      typeof window.SDContextV2.shadowFromPayload === 'function' &&
      window.SDContextV2.isEnabled()) {
    window.SDContextV2.shadowFromPayload(<payload>);
  }
} catch (_sdErr) {
  try { if (window.SDContextV2 && window.SDContextV2.logError) window.SDContextV2.logError(_sdErr); }
  catch (__) {}
}
```
`SDContextV2.shadowFromPayload(payload)` builds the v2 NeutralMessage from `payload` (messages/tools/
model), computes `shadowDiff`, and appends it to the epoch log. It **never calls `routeRequest`** and
never returns the v2 payload. The original `routeRequest(opts)` / `_route({...})` call is unchanged.

## Enforcement mapping (Step 6 rules)

- (a) `routeRequest` always gets the legacy payload — the hook only *reads* the payload to build v2
  and log; the existing call is untouched. Verified by `shadow.test.mjs` (spy) and diff inspection.
- (b) flag off ⇒ `window.SDContextV2.isEnabled()` false ⇒ block skipped ⇒ identical to legacy.
- (c) synchronous; cost = one assembly + one sha256 per call.
- (d) any throw is caught and logged, never propagated; the legacy call proceeds.

## Risks / open points for approval

1. **Two hook sites (H1+H2) + a one-line bootstrap** touch three source files
   (`matey-api-router.js`, `matey-agent.js`, `matey-agent-runtime.js`). If you prefer a single site,
   say so and I will do H2-only (default graph path) and log the legacy-path gap.
2. `window.SDContextV2` is set in `matey-agent-runtime.js`; it loads after the agent bundle, but
   before any user task, so `countedRouteRequest` (task-time) sees it. If you want it set earlier,
   move the bootstrap line to `matey-agent-init.js` (also a one-line, ESM-safe addition).
3. `context.v2` flag: no such flag exists today. It must be defined (e.g. `localStorage['context.v2']==='1'`)
   and surfaced via `SDContextV2.isEnabled()`. This lives entirely in context-v2 (no source edit).

**Awaiting approval of: (1) hook sites H1+H2, (2) bootstrap location, (3) the export line.**
No source file will be edited until you approve.