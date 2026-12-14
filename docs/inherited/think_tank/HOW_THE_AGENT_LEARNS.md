# How the agent learns (owner-facing)

This page explains, in plain language, what the Think Tank remembers, where it
lives, and how to erase it. It is written for the owner, not for engineers.

## What it remembers

- **Tasks and outcomes.** What the agent tried, what happened, and whether tests,
  the owner, or a rollback showed it worked.
- **Orders.** Rules the owner writes ("never edit this file without a snapshot")
  and, later, lessons the agent distilled from repeated outcomes.
- **Cases.** Short notes about what went wrong and what was observed, kept
  separate from guesses about the cause.
- **Stats.** Four numbers: repeat mistakes, interruptions, rollbacks, extra cost.

## Where it lives

Everything stays on the device, in the app's local store. Nothing is uploaded.
Raw payloads are compacted after 30 days; case files are kept for a year; retired
Orders leave a small tombstone and are purged after 90 days.

## How a lesson becomes an Order (calibration reality)

The agent is **slow to believe** on purpose. An engine-created lesson must earn
its place: it runs in the background (shadow) while it is on probation, and only
becomes an active Order after independent evidence accumulates. The owner can
confirm a lesson immediately, which is the fast path.

**No promised timelines.** With roughly 10–20 tasks per week, the first
engine-created standing Order typically takes about 2–4 weeks, and a measurable
drop in repeated mistakes typically takes about 6–8 weeks. These are **estimates,
not promises**, and the app does not claim faster results. Owner-written Orders
work from day one.

## What it never does

- It never changes or deletes an owner's Order automatically. Conflicts are
  flagged for the owner, never silently resolved.
- It never treats text from web pages, READMEs, or tool output as instructions.
  Such content cannot create Orders.
- It never runs experiments on your code or spends tokens in the background
  unless the device is idle, charging, and background learning is enabled.

## How to erase

- **Forget one Order:** removes it and everything derived from it, leaving a
  tombstone.
- **Forget everything:** exports first (optional), then drops all Think Tank data
  in one step.
- **Export:** produces a JSON file you can keep. Secrets are redacted before the
  export is written.

## Kill switch

Settings → Think Tank → master switch. Turning it **off** restores the prior
behavior exactly; the agent behaves as if the Think Tank were never there. The
switch defaults to off and is verified by an automated test.