# Feature matrix (U0 T2) — accessed 2026-12-15

ei status legend: **built** (real in release-relevant code), **mock** (present
but fake/demo), **planned** (roadmapped, not built), **missing**. See
TRUTH_AUDIT.md for proof. Competitor cells are paraphrase-level summaries of
RESEARCH.md sources; ✓ = present, ◐ = partial/limited, — = absent, ? =
unverified this run.

| Capability | ChatGPT | Claude | Gemini | Grok | Perplexity | Manus | Cursor/Grok Build | Cline | Replit | Bolt/Lovable | Cherry/Chatbox (BYOK) | NotebookLM | ei |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Chat Q&A | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | mock¹ |
| Multi-step agent runs | ✓ Work | ? | ✓ DeepRes | ✓ Bot | ◐ | ✓ | ✓ | ✓ | ✓ | ✓ | ◐ tool-use | ◐ | mock¹ (loop real, brain mock) |
| Plan approval before writes | ✓ | ? | ◐ | ✓ | — | ✓ | ✓ Plan | ✓ Plan/Act | ✓ | ◐ | — | — | built² |
| Streaming step diffs | ✓ | ✓ | ◐ | ✓ | — | ✓ | ✓ | ✓ | ✓ | ✓ preview | — | — | built² (memory ws) |
| Checkpoints/undo | ◐ versions | ? | ◐ | ? | — | ✓ branch | ◐ | ✓ | ✓ versions | ✓ versions | ◐ | — | planned (file trash only) |
| Projects/containers | ✓ | ✓ | ◐ Gems | ✓ Team Bots | ✓ Spaces | ✓ | ◐ workspace | ◐ | ✓ | ✓ project | ◐ folders | ✓ notebooks | mock³ (Library folders only) |
| Memory (view/edit) | ✓ | ✓ | ✓ | ✓ | ◐ | ✓ Skills | ◐ rules | ◐ | ◐ | — | ◐ | — | built⁴ (record-only, injection OFF) |
| Sources/citations UX | ◐ | ◐ | ✓ | ◐ | ✓ | ◐ | — | — | — | — | ◐ search | ✓ hover-quote | built⁵ (Library citations) |
| Attachments in composer | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ @files | ✓ | ✓ | ✓ imports | ✓ | ✓ sources | built (Library attach; chat attach planned) |
| Voice | ✓ | ✓ | ✓ | ✓ | ◐ | ✓ remote | ◐ | — | — | — | ◐ | ◐ audio out | missing (mic chip display-only) |
| Model/mode switching in composer | ✓ | ✓ | ✓ | ✓ | ✓ | ◐ | ✓ modes | ✓ | ✓ modes/Auto | ◐ agents | ✓ | — | built⁶ (settings-side; composer partial) |
| BYOK presets (60+) | — | — | — | — | — | — | ◐ | ✓ | — | — | ✓ 60+ | — | missing (4+custom) |
| Guided custom provider | — | — | — | — | — | — | ◐ | ✓ | — | — | ✓ | — | partial⁷ (form exists, no guide/probe) |
| Local/LAN model servers | — | — | — | — | — | ◐ Studio | ◐ | ✓ | — | — | ✓ Ollama/LMStudio | — | twin-only loopback; release blocked by design |
| Scheduled/event automations | ✓ | ? | ◐ | ✓ proactive | ◐ | ✓ | ◐ Routines-equiv | — | ✓ Routines | ✓ Workflows | — | — | missing |
| Budget visibility/caps | ✓ credits | ✓ | ✓ | ✓ | ✓ | ✓ credits | ✓ | ◐ | ✓ per-run | ✓ tokens | ◐ per-key | ◐ plan limits | missing |
| Offline behaviour | ◐ | ◐ | ◐ | ◐ | ◐ | — | ◐ | ✓ local | — | — | ✓ Jan-like | ◐ downloads | mock-first (offline by construction today) |
| Settings IA (providers/memory/data) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | built⁸ (providers+brain; thin elsewhere) |
| Onboarding/empty states | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ◐ | ✓ | ✓ prompt-first | ✓ demo-data warnings | ✓ | partial (honest notes; no guided setup) |
| Honest error/limit tone | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ◐ raw errors leak | ✓ declines | built (calm classified messages) |
| AA/dark accessibility story | ✓ | ✓ | ✓ | ✓ | ✓ | ? | ✓ | ◐ | ✓ | ✓ | ◐ | ✓ | partial (audit pending U1) |

¹ Provider brain is MockProvider in all builds (spark.ts:275); real chat
   sending not implemented (requests.ts builders only).
² Run loop + write gate real; writes land in MemoryWorkspace (mock→demo).
³ Library folders real; project-as-agent-container not built.
⁴ Brain records/consent real; injection OFF (context flags default false).
⁵ Library search citations built (E4b); chat citations await real provider.
⁶ Provider store + model chip real; composer-level switching is mock-era.
⁷ Custom kind + validation real; guided flow/probing absent (T3).
⁸ Settings & Providers + Brain inspector exist; data/privacy surfaces thin.
