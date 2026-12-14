# Trace Logging Schema (S8-T3)

Space Diver trace logging for consent, redaction and auditability.

## Principles

1. **Consent first.** No trace is written unless the user has opted in
   (`matey-trace-consent === 'granted'`). Consent is stored in localStorage and
   can be withdrawn at any time; withdrawing deletes all buffered traces.
2. **Redaction by default.** Provider API keys, tokens, filenames under the
   workspace root, and any value matching a secret pattern are redacted before
   a trace leaves the device. Only the dummy key `sk-ant-TEST-DUMMY-0000` may
   appear unredacted in tests.
3. **Local-first.** Traces are buffered in IndexedDB (`matey-traces` store) and
   flushed to the optional dataset pipeline only with consent. Nothing is
   uploaded without an explicit opt-in.
4. **Immutable once written.** A trace record is never edited; corrections are
   appended as new records.

## Consent

| Key | Value | Meaning |
|---|---|---|
| `matey-trace-consent` | `'granted'` | User opted into trace logging |
| `matey-trace-consent` | `'denied'` | User opted out |
| `matey-trace-consent` | `null` / absent | Not yet asked (default: no traces written) |

## Trace record schema

```json
{
  "id": "uuid-v4",
  "ts": "2026-11-08T06:50:00.000Z",
  "type": "provider.request | provider.response | write.gate | entitlement.change | purchase.verify | consent.change",
  "actor": "agent | user | system",
  "payload": { /* redacted fields only */ },
  "redacted": [ "apiKey", "workspaceRoot", "filename" ],
  "result": "ok | blocked | redacted | error",
  "latencyMs": 120
}
```

## Fields

| Field | Type | Requirement |
|---|---|---|
| `id` | string | UUID v4, unique per record |
| `ts` | string | ISO-8601 UTC timestamp |
| `type` | string | One of the enumerated types above |
| `actor` | string | Who triggered the trace |
| `payload` | object | The trace data, with secrets redacted |
| `redacted` | string[] | Names of fields that were redacted |
| `result` | string | Outcome of the traced operation |
| `latencyMs` | number | Optional duration in milliseconds |

## Redaction rules (applied before any flush or display)

- `apiKey`, `api_key`, `authorization`, `bearer`, `token`, `secret` → replaced with `[REDACTED]`
- Any value matching `sk-ant-...` → replaced with `[REDACTED]` (except the dummy test key)
- Workspace root path and any absolute file path under it → replaced with `[WORKSPACE]`
- File names provided by the user in writes → replaced with `[FILENAME]`
- Free-text prompts are NOT redacted (they are not secrets); they are logged only with consent

## Store

IndexedDB database `matey-traces`, version 1, object store `traces` with keyPath `id`.
Records older than 30 days are pruned on flush.

## Flush

Traces are flushed to the dataset pipeline endpoint (`/v1/traces`) only when
`matey-trace-consent === 'granted'`. The flush sends a batch of records and
clears the store on success. On failure the records remain in IndexedDB.

## No secret rule

No trace record may contain a provider API key, a real access token, or a key-like
string outside the dummy test key. A secret scan runs before every commit over
the staged diff, the evidence folder and the run_logged logs; only the dummy key
may match.

## No scraped page text

A trace never contains scraped page text. The agent's own words, the tool
arguments and their results, and the provider's response are in scope; the
rendered contents of a web page the agent merely viewed are not. If a page read
is needed as evidence, only the specific bytes the agent acted on are recorded,
under the same redaction rules as any other payload. Bulk page text, DOM dumps
and screenshots are never traced.

## Closed-provider outputs are non-trainable

Responses from closed providers (Anthropic, OpenAI, Google, Mistral, xAI, Cohere,
Replicate, Perplexity, Groq, OpenRouter and any hosted endpoint) are recorded
for audit only and are **non-trainable**: they may be used to debug and to prove
what the agent did, but they must never be used to train, fine-tune or distil a
model. Any dataset export carries this flag and a consumer must honour it. Local
models (Ollama and any self-hosted endpoint) are the only outputs eligible for
training use, and only with the same consent gate.
