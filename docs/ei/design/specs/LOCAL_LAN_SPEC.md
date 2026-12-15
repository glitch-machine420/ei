# Local/LAN provider design (V6) — narrowest mechanism, implementation deferred

Implements owner ruling D-042 (local/LAN conditions). Access date for
platform facts: 2026-12-15 (developer.android.com).

## Platform facts (verified)

- ei currently targets SDK 35. On Android 17 (API 37), apps targeting
  37+ have local-network access **blocked by default**; they must either
  use a system picker (Path A) or declare + request the runtime permission
  `ACCESS_LOCAL_NETWORK` (NEARBY_DEVICES group, Path B). The block sits
  deep in the networking stack: raw sockets, OkHttp, WebView all inherit
  it. Targeting ≤36 keeps implicit access via INTERNET — do NOT declare
  the permission yet (official note).
- Sources: developer.android.com/privacy-and-security/local-network-permission;
  /about/versions/17/behavior-changes-17 (accessed 2026-12-15).

## Cleartext constraint analysis

- `HttpURLConnection` cleartext is governed by network-security-config:
  per-domain exceptions are *static XML* — user-entered dynamic IPs cannot
  be listed. The only NSC-wide switch (`cleartextTrafficPermitted=true`)
  is an **app-wide cleartext permission**, which the ruling forbids as the
  mechanism ("If the only feasible mechanism needs app-wide cleartext,
  STOP and ask me").
- A native **raw-socket HTTP/1.1 client** is not governed by NSC cleartext
  policy (NSC applies to the HTTP stacks, not bare sockets). It therefore
  achieves per-request cleartext without any app-wide permission:
  feasible, narrow, and auditable in one plugin method.

## Design (narrowest mechanism)

1. **Per-provider opt-in only.** Provider record gains
   `localCleartext: boolean` (default false), settable ONLY when the saved
   base URL parses to `http://` + IP-literal host in a private range
   (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16). DNS names, `.local`,
   link-local, loopback (release) and public IPs are rejected at save time
   AND re-validated natively on every request (defence in depth; a tampered
   record cannot widen the hole).
2. **Native gated transport.** `EiKeys` gains the raw-socket path used only
   when `localCleartext` is set for that providerId: HTTP/1.1 request with
   the stored key header (same attach rules), response read incl. chunked
   transfer-encoding, SSE line streaming forwarded exactly like
   `httpStream`. No other URL is ever opened by this path; a non-private
   or non-literal host rejects with `EBADARG` before any socket.
3. **Labelling + revocation.** UI shows "not encrypted, home network only"
   on the provider everywhere it appears (picker, chat header, settings);
   toggling the flag off (or revoking the Android permission) immediately
   disables the path. A key saved for a cloud (https) provider can never be
   used here: flag and https providers are distinct records, and the native
   check keys off the record's own flag+URL, not caller claims.
4. **Android 17 readiness.** When targetSdk moves to 37: declare
   `ACCESS_LOCAL_NETWORK`, request it (NEARBY_DEVICES group) at the moment
   the owner enables the first local provider, explain-then-ask flow;
   denial → provider stays disabled with honest state. Until then, do not
   declare it (official guidance for ≤36).
5. **No discovery by default.** No subnet scanning, no mDNS browsing in
   v1: the owner types the address (matches D-042 "addresses I add").
   Well-known-port hints (11434 Ollama, 1234 LM Studio) are UI hints only.

## Implementation status

NOT implemented this run (context-bounded stop per protocol): the raw-socket
client plus native private-range validation, JS flag plumbing and the
Android-17 permission flow are a scoped follow-up (V6b) requiring device
proof against a LAN server. Nothing in the current build permits cleartext
beyond twin-debug loopback. **Owner decision needed:** approve V6b scope as
 designed above (no app-wide cleartext is needed; the only permission added
later is Android's own `ACCESS_LOCAL_NETWORK` runtime consent at targetSdk
37, which strengthens rather than weakens the labelling model).
