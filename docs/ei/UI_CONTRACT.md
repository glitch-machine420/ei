# ei UI contract and facade (D0)

## Contract
Each screen renders through a single facade: `renderScreen(name, state)` in src/ui/contract.ts
(not yet created). Screens expose a stable data-testid surface; the facade owns
mounting, event delegation and the pixel-diff baseline hook. No visual change.

## Migration status
- [ ] Home — pending
- [ ] Library — pending
- [ ] Files — pending
- [ ] Settings and Providers — pending
- [ ] Brain inspector — pending
- [ ] Spark (Build placeholder) — pending

## Rules
- One commit per migrated screen.
- After each migration: full suite green, device smoke (screen renders + one action works),
  pixel-diff vs design-baseline screenshots == 0.
- Screens not migrated by end of this run are listed here as "pending". Later design work
  may only restyle migrated screens.
