# ei — Standing rules

Saved verbatim from the owner's brief (2026-12-14). These rules apply to every phase of
every run. They are not negotiable by the agent and not to be edited into something
weaker. If a rule here conflicts with a later message, the owner decides and the decision
is recorded in `docs/ei/DECISIONS.md`.

- I do not run shell commands. You do builds, adb, installs, screenshots and logs. Ask me only for physical or secret actions, batched into one message.
- Evidence: nothing is done without literal output saved under evidence/ plus a LEDGER.md row (id, command, exit code, sha256). Write UNVERIFIED instead of guessing a pass. Device claims need device proof. Never call a failure "pre-existing" without proof. Never narrow, skip or delete a test to get green.
- New evidence must not contain the device serial, local IPs, adb hostname, Wi-Fi network names or account names. Use placeholders (for example $DEVICE) instead.
- Never use blanket staging (git add -A / git add .). Commit only the files of the task. Show `git status` and `git diff --stat` before every commit.
- At the start and end of every run, check for a clean tree. Park any pre-existing uncommitted work on a branch and report it instead of committing it inside a task commit.
- Tests first.
- Git only inside the ei repo. One branch per phase, commit after every task, tag gate-<phase>, bundle backup after each gate. No force, no reset --hard, no clean, no history rewrite. Every APK is built from a clean committed tree, sha256 recorded, build stamp equal to HEAD, installed APK pulled and sha-compared.
- Scope lock per phase. Touching anything outside it means log it and stop that task.
- Zero paid model calls. Keys never appear in files, logs, traces, evidence, screenshots or commits.
- Red-team tests for anything touching files, network or keys.
- Re-read BLUEPRINT.md, PROGRESS.md, DECISIONS.md and HANDOFF.md at the start of each phase. One phase at a time; do not start a phase until the previous gate passed with evidence.
- Make decisions yourself and record each in DECISIONS.md with the reason and how to reverse it. Stop only when: a secret or device action is missing and everything else is done; a gate still fails after two honest fix attempts; or you would break a hard limit or scope lock.
- Reporting: docs/ei/reports/<phase>_REPORT.md plus a one-page docs/ei/PASTE_TO_CLAUDE.md digest I can paste to my reviewer.
- Hard limits unchanged: ei never edits its own code, permissions, reflex guards or safety invariants.
- Context protocol: after every task, commit and update docs/ei/HANDOFF.md (done, next task, open owner asks, device state). Do not start a task you cannot finish with the context you have left. Finish cleanly, write HANDOFF.md and docs/ei/RESUME_PROMPT.md (a ready-to-paste prompt that continues exactly where you stopped), and stop with "STOPPED: CONTEXT".
