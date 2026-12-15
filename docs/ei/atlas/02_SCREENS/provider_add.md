# Screen: Settings — Add provider form

- **Name / route / entry / exit:** Settings sheet view. Entry: **add
  provider** (list) or Spark hint. Exit: **back** to list; **save and
  validate** creates the provider (stays in sheet, notice shown).
- **Purpose / job:** "Register a new AI provider and prove its key works."
- **Status:** REAL (presets + custom OpenAI-compatible). Proof:
  `settings.ts:146-175` (renderAdd form — note same function name as
  detail render in other files; form fields `ei-kind`, name, base URL,
  `ei-key`); device walk opened form and switched kind to custom.
  `CAP-settings-add`.
- **Layout today (top→bottom):** "ADD PROVIDER" kicker → kind select
  (OpenAI / Anthropic / Gemini / OpenRouter / OpenAI-compatible) → name
  input (prefilled from kind, e.g. `OpenAI`) → base URL input (prefilled
  from preset registry `registry.ts`, e.g. sample `https://api.openai.com/v1`)
  → API key password input (placeholder "paste the key from your
  provider") → note "The key is encrypted with a Keystore-held AES key.
  Validation spends no tokens: it reads the model list with one GET." →
  **save and validate** (primary, disabled while busy), **back**.
- **Content/data:** Kind determines preset base URL + dialect
  (`registry.ts` PROV presets). Name/base URL editable (custom path).
  Key never read back.
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Kind select | dropdown | Pick preset/custom; refills name+URL defaults | `ei-kind` change → registry defaults | none | fields repopulate | Anthropic-compatible custom: absent (PLANNED) |
  | Name input | text | Display name for provider | store record | — | — | empty → kind name fallback UNKNOWN |
  | Base URL input | text | Endpoint override | `validateProvider` uses it | — | — | bad URL → classified refusal at validate; release build refuses non-https/local by design (spec) |
  | Key input | password | Secret to store+test | `saveKey` native (Keystore) | typed once, never shown again | after save: "saved ····last4" in detail | empty key → validation refused before send |
  | Save and validate | "save and validate" | Save key natively, then GET model list to classify | `saveAndValidate` → `validateProvider` | saving is immediate (delete in detail to undo) | verdict/notice text (05_MESSAGES) | bad key → "key rejected…" classified; unreachable → "could not reach…" ; owner may still keep provider (use-anyway path in detail validate) |
  | Back | "back" | Return to list (unsaved key discarded) | `data-view=list` | — | list view | typed key lost silently |

- **States:** First-run: empty key. Loading: button disabled, sheet header
  "working…". Error: verdict strip with specific cause. Offline: validate
  classified unreachable. Success: provider in list, default model may be
  set from detail. Permission: n/a.
- **Rules/edge:** One GET for validation (documented on screen). Keys are
  handed straight to native store; JS keeps only keyRef+last4.
- **Known problems:** Dense single form (kind+name+URL+key at once, no
  guidance wizard — req 4 "guided flow" unmet); switching kind after typing
  overwrites name/URL without warning (UNKNOWN from walk — code refills
  defaults on kind change; designer must confirm); no paste-URL auto-detect;
  no "show endpoint that will be called" preview.
- **Planned changes:** Catalogue-preset picker, guided add, import/export
  config — PLANNED (`PROVIDER_SYSTEM_SPEC.md`, 06_FEATURES).
