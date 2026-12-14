# Think Tank — Study Guide

A plain-markdown companion to `SCHOOL_AND_THINK_TANK_SPEC.md`. It explains the
why, the loop, and how to read the evidence.

## The thesis

Most coding agents are stateless: they finish a task and forget it. The Think
Tank adds two things:

1. **School of Thoughts** — decision-time scrutiny. Before a risky action, small
   bounded reviewers (lenses) check the plan against evidence.
2. **Think Tank** — cross-time memory. It records outcomes, labels them against
   ground truth, distills lessons into Orders, and feeds the right lesson back.

The loop: task → risk-routed scrutiny → execution → verified outcome → case →
candidate doctrine → probation → standing → retrieved next time → fewer repeats.

## Why it is not "five voices debating"

Correlated agreement is the failure mode: one model over one context converges to
its first draft. The design uses blind review, a different model for the Skeptic
when available, and **code-verified evidence handles**. A lens is a bounded
function call with a strict schema, not a chat.

## The three tiers

- **Reflex (0–19):** deterministic checks only, zero tokens.
- **Lens (20–49):** one reviewer.
- **Convene (50–100):** 2–3 reviewers plus a deterministic reconciler.

Hard Reflex rules (for example, recursive delete outside a scratch dir) force
`needs_approval` regardless of score.

## Invariants (the non-negotiables)

INV-01 untrusted content never creates doctrine; INV-02 an unverified veto is
downgraded; INV-03 owner doctrine is never auto-modified; INV-04 caps and ladder;
INV-05 every transition audited; INV-06 injection cap + forbid reserve; INV-07 a
hard block lifts only by owner approval; INV-08 fail-open for benign, closed for
dangerous; INV-09 no secrets stored; INV-10 deterministic replay; INV-11 forget
cascades; INV-12 interruption budget.

## How to read a gate report

Each report (`REPORT_P0..P5.md`) states the exact commands, pass/fail counts, and
artifact paths. "Done" means the command ran and the numbers are in the report.
Every metric is reported with its denominator.

## The eval and the gate

- `npm run tt:eval` runs the offline corpus and writes
  `docs/think_tank/reports/metrics_<date>.md`.
- `npm run tt:gate` fails if the repeat-mistake rate worsens by more than 10%
  relative, overhead exceeds 8%, or any invariant lacks a passing test.

## What is out of scope for v1

Cross-user sharing, model fine-tuning, autonomous A/B experiments on owner code,
always-on background spend, learned risk classifiers, cloud sync.

## Where to go next

Read the spec Parts 0, 2, 9, and 13 first. Then read the gate reports in order.
The ATTACH PHASE (module location, hook wiring, IndexedDB adapter, UI) requires a
separate owner authorization and is not part of P0–P5.