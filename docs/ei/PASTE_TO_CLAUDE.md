# D0 digest (paste to reviewer)

Branch phase/d0-foundation, HEAD eef6c75, tag gate-d0 (local). Tests 373, typecheck clean.

Done: TLS honest handling + 20-host probe; real provider fixtures (OpenAI 401, Anthropic 401, Gemini 400, OpenRouter 200/936KB); trust-store discrimination (platform path-building limit, not stale store, D-037); OpenRouter transport bug fixed (512KB cap -> 2MB, truncated flag); Gemini 400 bad-key on marker only; UI inventory + contract (all screens pending); baseline docs.

Blocked: push (gh only zerocopies, repo 404). Owner must log out of GitHub in browser, log in as glitch-machine420, then push. No history rewrite (D-036).

Pending for next run: C2 device regression tests, C5 screen migrations (6), C6 tokens redo.
