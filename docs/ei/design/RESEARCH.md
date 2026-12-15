# Competitive research (U0 T2) — accessed 2026-12-15

Method: official help/docs and vendor news pages fetched/searched 2026-12-15;
everything below is paraphrased synthesis, no copied text or screenshots.
Items marked *(general knowledge)* were not re-fetched this run and should be
re-verified before mockup sign-off. Source URLs listed per section.

## General assistants

### ChatGPT (+ Work, Codex) — help.openai.com (fetched)
- Surfaces: Chat / Work / Codex tabs; Projects keep chats+files+instructions
  together, with project-only memory options; Scheduled tasks (one-time,
  recurring, monitoring, event-triggered via connected apps e.g. Gmail/
  Slack/GitHub webhooks).
- Agent mode retired: multi-step work now goes through "Work" (cloud browser,
  files, deliverables like docs/sheets/sites); progress reviewable, questions
  answered and actions approved mid-task. Desktop Work can use local files
  with permission scoping; web/mobile cannot.
- Composer: model picker, file/context attach, voice mode, tools menu;
  projects scope context and instructions (project instructions override
  global custom instructions).
- Memory: view/edit/delete memories; memory not in custom GPTs.
- Praise/complaints *(general knowledge)*: strong capability; complaints
  centre on opaque limits/credits and sync confusion between Chat/Work/Codex.

### Claude *(general knowledge)*
- Projects with per-project knowledge/instructions; artifacts side pane for
  documents/code; connectors/MCP; long-context positioning. Verify current
  agent/background-work naming before mockups (see Agents below).

### Gemini *(general knowledge)*
- Gems (custom assistants), Canvas-style co-editing, Deep Research reports,
  NotebookLM notebooks usable as context in Gemini ("Gemini Notebook").

### Grok / Grok Bot — x.ai news + docs (fetched)
- Grok Bot (beta Aug 2026, 1.0 Nov 2026 trajectory in sources): AI teammates
  with own cloud computer, message-like-thread UX on phone/desktop, parallel
  bots incl. chief-of-staff pattern, group chats where bots hand off work,
  proactive suggestions, shared Team Bots with per-user private chats,
  context+plugins+credentials+memories model, approvals before sensitive
  actions. Included beyond SuperGrok on Cursor plans per vendor pages.
- Copy tone: teammate/colleague framing, "nothing to set up" onboarding.

### Perplexity *(general knowledge)*
- Answer-engine UX: inline citations, sources panel, Spaces (collections with
  instructions/files), Discover feed; citation trust is the signature.

### Microsoft Copilot / Meta AI / DeepSeek *(general knowledge)*
- Copilot: Microsoft 365 grounding, Pages/canvas artifacts, voice.
- Meta AI: social-graph personalisation, memory across surfaces.
- DeepSeek: frugal open-model positioning, reasoning modes surfaced in
  composer; minimal chrome.

## Agent products (existence verified)

- **Manus** (manus.im docs/blog fetched 2026-12-15): general task agent in a
  sandbox ("virtual computer"): plan → execute → deliver; Projects, Skills,
  Parallel Tasks, Branch from any reply, Wide Research (many parallel
  agents), Automations (schedule + event triggers), Studio (work with local
  files/terminal/apps), Computer Use + phone Remote Control by voice, Cloud
  Computer (always-on), Cue (separate personal-agents app, invite-gated),
  connectors incl. MCP/Zapier/GitHub/Notion. Credit-metered; intermediate
  results reviewable before continuing.
- **ChatGPT Work/Codex**: agent mode replaced by Work (above); Codex for
  repos with cloud tasks continuable across devices.
- **Claude background-work agent**: *(general knowledge — verify)* Claude
  Code/background agents pattern: long-running sessions, worktrees, PR-style
  review. UNVERIFIED this run.
- **Grok Bot teammates**: verified above (xAI).
- **Meta Muse**: *(general knowledge)* Meta's agent/coding assistant
  surface was announced in Meta AI contexts; NOT verified this run —
  treat existence/capabilities as UNVERIFIED. A follow-up check is listed in
  PASTE_TO_CLAUDE questions/notes.

## Builders & coding agents

- **Cursor / Grok Build** (cursor.com docs fetched): modes Agent/Ask/Plan/
  Debug (Shift+Tab cycle); Plan = clarifying questions + editable plan file
  ("Save to workspace") before building; edits stream into diff view;
  interrupt via Stop; per-mode fresh context.
- **Cline** (third-party comparison fetched): Plan→Act modes; approval-gated
  edits/commands by default with auto-approve opt-in; edits saved as
  checkpoints (undo); BYOK-friendly incl. local models; MCP servers via JSON.
- **Replit Agent** (docs.replit.com fetched): Plan mode produces ordered task
  list for approval ("Start building"); Agent modes trade cost/capability
  (Free/Power/Max, intelligent routing "Auto", effort levels); per-run budgets;
  live preview beside chat; settings are per-user not per-project.
- **Bolt** (support.bolt.new fetched): prompt → build in browser IDE with live
  preview; imports (Figma, Stitch, GitHub, Lovable); token-metered; publish
  one-click; code view desktop-only on mobile.
- **Lovable** (docs.lovable.dev fetched): prompt-first home; chat+preview
  editor; every change a restorable version; publish = snapshot (preview ≠
  live until Publish); workflows (scheduled steps, test runs warn they touch
  real data); device toggle for preview sizes.
- **Zed** *(general knowledge)*: editor-native agent panel, threaded
  interaction; verify current agent features before citing specifics.

## BYOK clients (provider-flow focus; details in PROVIDERS_RESEARCH.md)

- **Cherry Studio** (official docs fetched): 60+ presets; custom provider =
  name + API format (OpenAI/Anthropic/Gemini/Responses endpoints selectable)
  + base URL + key; fetch-or-manual models; per-key entries (labels,
  enable/disable, desktop round-robin); base-URL `#` escape hatch; Check
  button; new providers start disabled.
- **Chatbox** (docs.chatboxai.app fetched): presets + custom (name, API mode
  OpenAI-compatible/Gemini-compatible, key, host, optional path default
  /v1/chat/completions); per-model capability flags (unconfigured = text-only);
  Check button; aggregator (Chatbox AI) + local (Ollama/LM Studio) stories
  explained in onboarding docs.
- **LobeChat, Jan, Msty, LibreChat, big-AGI, NextChat, TypingMind, Enchanted**:
  *(general knowledge)* all follow preset+custom patterns with varying depth;
  Jan emphasises local-first/offline; TypingMind emphasises polished
  settings/search; Enchanted is Apple-platform native. Verify flows before
  mockups if adopted as pattern sources.

## Knowledge & sources

- **NotebookLM / Gemini Notebook** (Google support fetched): notebooks of
  up to 50 sources (docs/PDF/web/YouTube/audio/paste/Drive); chat grounded in
  selected sources with hover-to-quote inline citations that navigate to the
  passage; source checkboxes scope answers; answers decline outside sources;
  Studio outputs (audio/video overviews, mind maps, reports, flashcards).
- **Perplexity Spaces** *(general knowledge)*: collections with instructions
  and files; source-grounded answers.
- **Notion AI / Obsidian** *(general knowledge)*: Notion = workspace-native
  AI over pages/databases; Obsidian = local-vault, plugin-mediated AI,
  privacy-first framing (relevant to ei's BYOK/no-backend stance).

## Design systems

- **Material 3 + Expressive** (m3.material.io + Android Authority fetched):
  token/role colour system (45 roles), dynamic colour from seed/wallpaper,
  three contrast levels tokenised; Expressive adds spring motion, shape
  morphing, emphasized type, button groups/split buttons/floating toolbars/
  wavy progress; Compose material3 1.5.0 stable (Nov 2026 reporting) with
  most Expressive APIs stable; no expressive *dark* scheme (dark uses regular
  scheme) — relevant caution for ei's dark-first tuning.
- **Apple HIG** (developer.apple.com fetched): respect system appearance
  (avoid app-only appearance settings), label-colour hierarchy, vibrancy on
  materials, ≥4.5:1 contrast minimum (7:1 for custom small text), materials
  chosen by semantics not apparent colour.
- **Admired dark UIs** *(general knowledge)*: Linear/Raycast-style restraint
  (single accent, hairline borders, dense-but-calm type) as taste references;
  verify via screenshots at mockup stage, unverified here.

## Cross-cutting observations

- Every leading product makes **mode + model visible in/near the composer**
  and scopes runs to a project/container with its own instructions/files.
- Agent UX converged on: plan card → approval → streaming steps → diffs →
  checkpoints/undo → final deliverable; budgets/limits stated *before* spend.
- Citations are first-class UI (hover/click to passage), not footnotes.
- BYOK onboarding lives or dies on base-URL guidance and a working "Check".
- Error/limit tone at leaders: calm, specific, next-action-offering
  (matches REQUIREMENTS #5/#6); raw vendor errors are wrapped, not shown.
