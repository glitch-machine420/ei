# ei — Design requirements (owner, verbatim)

Saved verbatim from the owner's brief (2026-12-15, U0 kickoff). Every later
design document must trace to these requirements.

1. Quality: top-notch UI and UX from the start; the target is zero corrections after build, achieved by research first, mockups approved before building, every state designed, and quality enforced mechanically.
2. Completeness: the app must not lack anything a leading AI app offers that fits ei's purpose. Every existing, planned and future feature is reachable and well presented.
3. Extensibility: any new feature slots in without redesign, through a feature manifest/registry and a feature template that requires all states.
4. Providers: not only a few. Ship presets for all major providers (xAI Grok, Mistral, DeepSeek, Groq, Together, Fireworks, Perplexity, Cohere, Cerebras, OpenRouter and more) and let the user add ANY other provider (custom OpenAI-compatible, custom Anthropic-compatible, local servers) through a guided flow. Unsupported capabilities are marked clearly, never failing silently.
5. Colour and tone: no unpleasant, harsh or clashing shade anywhere, including error, warning, success, disabled and accent colours. Every semantic colour derives from one harmonised palette (no raw default red). Provider logos are monochrome and tinted by tokens. Error messages are calm, specific and recoverable, never alarming.
6. Truthfulness: the UI never shows anything that is not real. Honest limits are shown plainly and kindly.
7. Accessibility and ergonomics: AA contrast (verify all token pairs), 48dp touch targets, one-handed reach for primary actions, TalkBack labels, reduced-motion support, system back handling.
8. Privacy and BYOK: keys stay native, no backend, no telemetry without consent.
