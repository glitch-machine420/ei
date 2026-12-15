# ei — release gates

Things that exist only so tests can reach inside the app, and the checks that stop
them reaching a release. Every new hook must be added to this table in the same
commit that adds it; `tests/release-hooks.test.ts` reads this file, so a hook that
is listed here and still present in a release bundle fails the suite.

## Build flag

`__EI_DEBUG__` is a compile-time constant (see `vite.config.ts`, `src/core/debug.ts`).

| build | command | `__EI_DEBUG__` | hooks |
|---|---|---|---|
| twin / debug | `bash scripts/android-build.sh` | `true` | present |
| release bundle | `EI_RELEASE=1 npm run build` | `false` | removed by dead-code elimination |

A hook is only ever registered inside `if (EI_DEBUG) { … }`, so with
`__EI_DEBUG__ === false` the registration is unreachable and the minifier drops it.
The names therefore do not appear anywhere in a release bundle.

## Hooks

| hook | where | why it exists | proof it is absent from release |
|---|---|---|---|
| `__eiWorkspace` | `src/workspace/native.ts` | the device harness has no other way to call the SAF bridge directly, which is what proves native path rejection, trash round trips and the pause path | `tests/release-hooks.test.ts` builds `EI_RELEASE=1` and greps the bundle |
| `__eiKeys` | `src/agent/providers/keys.ts` | proves the Keystore store never returns a key, and drives the native HTTP path with the fake provider server | same test |
| `__eiProviders` | `src/agent/providers/debug.ts` | runs the real validation pipeline against every error state without a real provider | same test |
| `__eiBrain` | `src/brain/debug.ts` | proposes and confirms two memory records so the Brain inspector, snapshot export/import and delete cascade can be proven on device | `tests/release-hooks.test.ts` |
| `__eiLibrary` | `src/library/debug.ts` | seeds the library, applies fake fetch outcomes and drives snapshot export/import so the Library page, dedupe and tamper path can be proven on device | `tests/release-hooks.test.ts` |

## Native seams

| seam | where | gate | note |
|---|---|---|---|
| `debugSimulateUnavailable` | `EiWorkspacePlugin.java` | rejects unless `BuildConfig.DEBUG` | makes the root look unavailable for N seconds so the pause/resume path can be proven on the twin without unplugging a real drive. The Java class is still compiled into a release APK (Capacitor has no per-class flavour split in this project), so the guard — not the absence of the symbol — is what protects release. |

## Native release gates

Each of these is enforced twice: by `tests/release-gates.test.ts` (static, runs in
`npm test`) and by `scripts/checks/release-apk-audit.sh` (builds the release variant
and inspects what actually ships). The audit prints PASS/FAIL per gate and exits
non-zero on any failure.

| gate | shipping rule | how it is proven |
|---|---|---|
| cleartext | `android/app/src/main/res/xml/network_security_config.xml` permits no cleartext and lists no host exception. The loopback exception lives only in `android/app/src/debug/res/xml/` (same resource name, debug source set), so a release APK cannot talk http to any host, loopback included. | test asserts the main file has no `true` domain; audit dumps the compiled `res/xml/network_security_config.xml` from the release APK and fails on any permitted cleartext or `<domain>` |
| WebView debugging | `capacitor.config.json` does not pin `android.webContentsDebuggingEnabled`; Capacitor then derives it from whether the APK is debuggable (release → off). | test asserts the key is not `true`; audit reads the packaged config and fails if it is `true` |
| not debuggable | the release APK carries no `application-debuggable` flag. | audit greps `aapt2 dump badging` |
| bridge logging | `android.loggingBehavior` stays `none`, because Capacitor otherwise prints every plugin payload (this is how a provider key reached logcat once). | `tests/provider-logs.test.ts`, plus the audit on the packaged config |
| plugin payload logging | no ei plugin logs request or key material (`EiKeysPlugin`, `EiWorkspacePlugin` contain no `Log.*` or `System.out`). | `tests/provider-logs.test.ts` |
| test hooks | see the hooks table above. | `tests/release-hooks.test.ts`, plus the audit's bundle scan |
| TLS trust | All variants trust only system CAs: both main and debug `network_security_config.xml` declare `<trust-anchors><certificates src="system" /></trust-anchors>` and no user CA or bundled CA. No trust-all, no pinning, no hostname-verification override. `EiTls.java` only adds a fallback that replaces a server-sent cross-signed root with a system-trusted self-signed anchor having the identical subject and public key, then validates the chain through the platform TrustManager; it never accepts a chain the platform TrustManager would reject. | `tests/release-gates.test.ts` asserts system-only anchors in both configs, no `user`/`@raw` sources, no `HostnameVerifier` override, and only one delegating `X509TrustManager` (`EiTls.java`, AndroidCAStore `system:` aliases only). Device proof in D0 evidence: `https://example.com` plus OpenAI/Anthropic/Gemini/OpenRouter unauthenticated endpoints succeed, wrong-host/self-signed hosts fail. |

## Checks run at every gate

1. `npm test` — includes the release-hook test, which fails if a listed hook name is
   found in a release bundle, and also fails if a listed hook has vanished from the
   debug bundle (so the check cannot pass by the hook simply being deleted).
2. `npm run typecheck`.
3. APK built from a clean committed tree; sha256 recorded; installed APK pulled and
   sha-compared; build stamp equal to HEAD.
4. Canary scan when provider work is in scope: the canary key must appear nowhere in `dist/`,
   `artifacts/`, the installed app's data directory or `adb logcat`. `android.loggingBehavior`
   stays `none` (Capacitor's bridge otherwise prints every plugin payload), and
   `tests/provider-logs.test.ts` enforces both.
