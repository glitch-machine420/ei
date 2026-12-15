# ei — digest (paste to reviewer)

**Where the build is.** E0, E1, E2, E2b and E1b gates passed with evidence; PROGRESS says 38%.
Working tree clean at tag `gate-e1b`; gate APK sha `3f3aff10…d6b0` built from clean tree
`eeb3c20`, installed APK pulled and sha-compared, stamp == HEAD. 150 tests, 9 files, green.

**What E1b actually built** (all device-proven against a local fake provider unless noted):
1. *Keys.* Typed on the phone only, encrypted with an AES-256-GCM key inside the Android Keystore,
   stored per provider. The bridge can save, report `saved ····abcd` and delete — it has no method
   that returns a key, and the page never receives one. The request is assembled in TS and sent by
   native GET with the key in a header; a URL containing `key=` is refused, so the secret cannot
   land in a URL, a log line or a proxy.
2. *Validation.* Exactly one model-list `GET` — never a POST with an empty body (the reference
   product's Anthropic `400 EOF` bug). Per-provider URL and header shape: OpenAI/OpenRouter/custom
   `/models`, Anthropic `/v1/models` + version header, Gemini `/v1beta/models` + `x-goog-api-key`.
   Verdicts are honest classes: valid, bad key (401/403), rate limited, provider error, malformed
   body, network timeout. Provider text is echoed with the key redacted.
3. *Models.* Live list with search, refresh, a default pick and a 30-minute cache; the header chip
   shows the model that would actually run and says `mock` only in a debug build with no provider.
4. *Capabilities.* Text/image/STT badges declare their source (`api`, `table`, `unknown`);
   `unknown` is rendered as unsupported and the microphone is hidden behind a "no speech-to-text"
   note rather than guessing.
5. *Device matrix.* All 11 states on the phone: valid(3 models), 401, 403, 429, 500, HTML body,
   empty list, timeout, slow-but-ok, Anthropic(3), Gemini(1) — each matching its expected class.

**The important bug this phase found in its own work.** The canary scan found 16 logcat hits:
Capacitor's bridge logs every plugin call with its full payload at verbose level, so `saveKey`
printed the raw key where any `adb logcat` can read it. Fixed by disabling bridge logging, keeping
the native plugin free of any log call, and adding a test that fails if either changes. Re-scan on
the fixed build: 0 canary hits, 0 key-shaped hits, 0 payload lines.

**Also fixed:** the TS base-URL guard rejected the loopback fake provider so the first matrix run
failed all 11 scenarios (retained in the ledger); a native header-map type error; a static
`providers: none` home chip that contradicted a saved provider; and a dropped `adb reverse` tunnel
that produced one false-negative UI run (repeated, both runs kept).

**Honest gaps.** (a) No real provider key has ever been used — every request went to the fake
server, so one E1 point (of 18) is withheld until a real key validates a real endpoint; no paid
completion was attempted. (b) Ledger ids E1B-002 (interrupted mid-`adb pull`, truncated file) and
E1B-004 (never used) are missing; nothing was renumbered to hide it. (c) TLS failures are folded
into the `network` class, unproven on hardware. (d) E2's USB drive round trip is still UNVERIFIED.

**Next.** E3 (brain v1) — not started, and not until the owner either supplies one real key or
accepts the provider gap as carry-forward.
