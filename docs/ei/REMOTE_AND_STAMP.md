# R4 notes: dirty baseline stamp + remote pre-existing main

## (a) Why the design-baseline stamp reads `ba32d5a+dirty`

The vite stamp (src/../vite.config.ts) computes `dirty` from
`git status --porcelain` excluding evidence/, artifacts/ and dist/. The
baseline build (stamp `2026-12-15 06:41Z`, head `ba32d5a`) was therefore built
with a dirty worktree.

Commit archaeology proves at least these tracked SOURCE files were dirty:
`git diff ba32d5a 1e23c1b --name-status -- src/styles src/ui` shows exactly

- `M src/styles/agent.css`
- `M src/styles/app.css`
- `M src/styles/library.css`
- `M src/styles/tokens.css`

i.e. the token-only CSS refactor that HANDOFF B4 records as "uncommitted work
swept into commit 1e23c1b, reverted in 9b743e3". Those four files are tracked
source, NOT generated or ignored files — contrary to the expectation in the
brief. Generated/ignored paths (evidence/, artifacts/, dist/) are excluded
from the stamp's dirty check and so cannot explain `+dirty`. Retrospective
proof is limited to this archaeology: no other dirty paths can be proven or
disproven after the fact, but the four CSS files are certain contributors.

Consequence: baseline screenshots may have been rendered with the (later
reverted) token CSS in the *build*, while the committed ba32d5a tree had the
pre-refactor CSS. Net committed UI diff ba32d5a..HEAD is empty, and the
06:41Z baseline build's CSS is not recoverable from git. The pre-design
captures (build 02b9b29, clean) are the trustworthy pixel references.

## (b) Remote repo pre-existing `main` (nothing changed on the remote)

`origin/main` = single commit `e2b3f94` "Initial commit" (2026-12-14,
author Glitch-machine404), unrelated history (no common ancestor with
phase/d0-foundation), containing exactly 2 files:

- `LICENSE`
- `README.md` ("# ei / mobile agent")

It is GitHub's auto-created stub, not ei code. Our pushed branches/tags are
unaffected.

## Proposal (NOT executed; owner to decide)

Make the integrated line the default branch cleanly:

1. Preserve the stub: `git push origin main:archive/pre-existing-main`
   (keeps the initial commit reachable; reversible).
2. Delete the remote default: `git push origin --delete main`
   (only after step 1; this is the one destructive step).
3. Set default branch: `gh repo edit glitch-machine420/ei --default-branch phase/d0-foundation`
   (or rename the integrated line to `main` server-side and delete the old
   phase branches later, at owner discretion).
4. Alternative if deletion is unwanted: merge unrelated histories
   (`git merge --allow-unrelated-histories`) — NOT recommended: it pollutes
   the integrated history with a stub merge for no benefit.

Until the owner decides, `main` stays as the stub; all work continues on
phase branches. No remote change was made for this report.
