# Feature registry spec (V5b) — look-independent

Implements REQUIREMENTS #3 (extensibility). Every user-facing capability of
ei is a registered feature; a feature without all required states fails lint
(DESIGN_LINT_SPEC) and cannot merge.

## Manifest fields

```ts
interface FeatureManifest {
  id: string;              // stable dotted id, e.g. "provider.add"
  title: string;           // human title (i18n key)
  icon: string;            // icon token id (resolved by the icon set)
  entryPoints: string[];   // where reachable: tab ids, settings paths, deep links
  requiredStates: ScreenState[]; // states the feature MUST implement
  permissions: string[];   // e.g. "network", "files.read", "keystore", "local"
  status: 'built' | 'mock' | 'planned' | 'missing';
  owner: string;           // module/path accountable for the feature
}
```

The table below is normative; the sketch is its shorthand.

| Field | Meaning | Rule |
|---|---|---|
| id | Stable dotted id | Never reused after removal; tombstone on retirement |
| title | Display name (i18n key) | Required, non-blank |
| icon | Icon token | Must exist in icon set; monochrome, token-tinted |
| entryPoints | Nav/tab/settings/deep-link ids | ≥1 reachable entry point for status built/mock |
| requiredStates | State list (below) | Lint-enforced completeness |
| permissions | Capability grants needed | Declared = enforced at port boundary |
| status | built/mock/planned/missing | Mock never ships as built (D-041); status drives labelling |
| owner | Owning module path | Required |

## Required states (the template)

Every built feature implements, at minimum:

- `loading` (skeleton or labelled spinner; never blank flash)
- `empty` (honest first-run/zero-data state with next action)
- `error` (calm, specific, recoverable — REQUIREMENTS #5)
- `offline` (what works without network, stated plainly)
- `permission-denied` (when a declared permission is refused/unavailable)
- `success` (the happy path)
- `partial` (some data/actions unavailable, labelled)

Plus per-feature additions declared in the manifest (e.g. `streaming`,
`awaiting-approval`, `budget-reached` for agent features).

## Registry rules

- The registry is the single source for navigation destinations, settings
  IA, deep links and the capability/feature lists in UI copy.
- Adding a feature = manifest entry + all required states + golden
  screenshot per state (deterministic capture mode) + lint pass.
- `mock` features render obtrusive honest labelling; in release builds a
  `mock` feature's entry point is hidden unless explicitly demo-flagged
  twin-only (D-042).
- Retirement: status → missing with tombstone; entry points removed in the
  same commit; tests updated (no dangling links — lint checks).

## Lint contract (mechanical)

`feature-lint` (host test) fails the build when: a built/mock feature lacks
a required state implementation, has zero entry points, references an
unknown icon token, declares a permission its port calls do not use (or
vice versa), or ships `mock` labelling removed. See DESIGN_LINT_SPEC.md.
