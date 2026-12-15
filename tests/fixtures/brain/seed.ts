/**
 * Measurement corpus, seeded from ei's own history (D-026).
 *
 * Records are real decisions from docs/ei/DECISIONS.md and real defects found
 * while building E0–E1b. Cases are owner-style questions with the record keys
 * that should come back. The corpus is split into a tune set and a sealed
 * hold-out: the hold-out is hashed before any measurement and is only read once,
 * at the final run.
 */

import type { Confidence, RecordKind } from '../../../src/brain/types';

export interface SeedRecord {
  key: string;
  kind: RecordKind;
  title: string;
  text: string;
  tags: string[];
  scope?: string;
  confidence?: Confidence;
  principle?: boolean;
  evidenceRefs?: string[];
  symptoms?: string[];
  rootCause?: string;
  fix?: string;
  regressionTest?: string;
}

export interface SeedCase {
  id: string;
  query: string;
  expect: string[];
  /** Records that would be actively misleading if injected for this query. */
  forbid?: string[];
}

export const SEED_RECORDS: SeedRecord[] = [
  {
    key: 'android-first',
    kind: 'decision',
    title: 'Android first on Capacitor, Vite and TypeScript',
    text: 'Android-only for now. The UI is a Vite-built TypeScript app inside a Capacitor 7 WebView, and native capability arrives as Kotlin plugins for SAF, USB and Keystore.',
    tags: ['stack', 'android', 'capacitor', 'typescript'],
    confidence: 'high',
    principle: true,
    evidenceRefs: ['commit:29ace51'],
  },
  {
    key: 'twin-build',
    kind: 'decision',
    title: 'Twin build uses a debug applicationIdSuffix',
    text: 'Release id is com.ei.agent and the debug build appends .test, so the development APK installs alongside a release build and the FileProvider authority stays correct.',
    tags: ['build', 'android', 'twin'],
    confidence: 'high',
    evidenceRefs: ['file:android/app/build.gradle#L36-L40'],
  },
  {
    key: 'keystore-keys',
    kind: 'decision',
    title: 'Provider keys live in the Android Keystore and never return to JS',
    text: 'Keys are typed on the phone, encrypted with AES-256-GCM under a Keystore key, and the bridge only ever returns a masked suffix such as saved ····abcd. Native code attaches the key to the request.',
    tags: ['keys', 'security', 'keystore', 'providers'],
    confidence: 'high',
    principle: true,
    evidenceRefs: ['file:android/app/src/main/java/com/ei/agent/EiKeysPlugin.java#L1-L40'],
  },
  {
    key: 'https-only',
    kind: 'decision',
    title: 'Provider traffic is https only, loopback excepted in debug',
    text: 'The native plugin rejects any non-https URL, and the loopback cleartext exception exists only in the debug source set so a release APK cannot be downgraded to http.',
    tags: ['security', 'network', 'cleartext', 'release'],
    confidence: 'high',
    evidenceRefs: ['file:android/app/src/main/res/xml/network_security_config.xml#L1-L12'],
  },
  {
    key: 'models-get-only',
    kind: 'decision',
    title: 'Validation uses a models list GET, never a completion POST',
    text: 'A key is validated with the provider models-list endpoint only. The previous product sent an empty POST body to Anthropic and got 400 request body is not valid JSON: EOF while parsing, which looked like a bad key.',
    tags: ['providers', 'validation', 'anthropic', 'bug'],
    confidence: 'high',
    evidenceRefs: ['file:src/agent/providers/registry.ts#L1-L40'],
  },
  {
    key: 'honest-errors',
    kind: 'decision',
    title: 'Error classes are honest: 401/403, 429, network, malformed',
    text: 'A 401 or 403 means the key is bad, 429 means rate limited, a timeout or TLS failure is a network problem, and an html or empty body is malformed. None of these is reported as a generic failure.',
    tags: ['providers', 'errors', 'honesty'],
    confidence: 'high',
    evidenceRefs: ['test:provider-validate'],
  },
  {
    key: 'bridge-logging-off',
    kind: 'decision',
    title: 'Capacitor bridge logging stays off',
    text: 'Capacitor prints every plugin payload when logging is on. loggingBehavior is none, and a test fails if a plugin logs request or key material.',
    tags: ['security', 'logging', 'capacitor', 'keys'],
    confidence: 'high',
    evidenceRefs: ['file:capacitor.config.json#L1-L12'],
  },
  {
    key: 'trash-layout',
    kind: 'decision',
    title: 'Trash keeps an index beside the moved entries',
    text: 'Deleting a directory moves it to ei-home/trash/<millis>-<name> and records it in index.json, merged with unindexed leftovers. ei-home itself is never trashable.',
    tags: ['files', 'trash', 'workspace'],
    confidence: 'high',
    evidenceRefs: ['file:android/app/src/main/java/com/ei/agent/EiWorkspacePlugin.java'],
  },
  {
    key: 'atomic-copy',
    kind: 'decision',
    title: 'Copy is atomic: temp document then rename',
    text: 'A copy writes .ei-part.<millis>-<name> and renames after the flush. On a pause the temp document is deleted and the copy restarts from zero, so a half file never appears at the destination.',
    tags: ['files', 'copy', 'atomic', 'usb'],
    confidence: 'high',
    evidenceRefs: ['test:e2b-copy-device'],
  },
  {
    key: 'broad-root',
    kind: 'decision',
    title: 'A broad root warns but never blocks',
    text: 'Choosing a top-level container, a volume root or a folder with sixty or more entries shows a warning and withholds the file list until the owner acknowledges that uri. It never blocks the choice.',
    tags: ['files', 'root', 'warning', 'safety'],
    confidence: 'high',
    evidenceRefs: ['test:e2b-root-warning'],
  },
  {
    key: 'debug-hooks',
    kind: 'decision',
    title: 'Test hooks exist only in debug builds',
    text: '__EI_DEBUG__ is false when EI_RELEASE=1, every seam sits behind it, RELEASE_GATES.md lists each hook, and a two-way test fails if a hook ships or if a listed hook disappears from the debug bundle.',
    tags: ['release', 'hooks', 'testing'],
    confidence: 'high',
    evidenceRefs: ['test:release-hooks'],
  },
  {
    key: 'evidence-ledger',
    kind: 'decision',
    title: 'Every claim needs literal output and a ledger row',
    text: 'Nothing counts as done without the command output saved under evidence/ plus a ledger row with id, command, exit code and sha256. A guess is written as UNVERIFIED, never as a pass.',
    tags: ['process', 'evidence', 'honesty'],
    confidence: 'high',
    principle: true,
    evidenceRefs: ['file:docs/ei/STANDING_RULES.md#L1-L20'],
  },
  {
    key: 'no-paid-calls',
    kind: 'constraint',
    title: 'Zero paid model calls',
    text: 'No completion is ever sent to a paid provider during the build. Validation stops at the models list, and the mock harness stands in for the model.',
    tags: ['cost', 'providers', 'constraint'],
    confidence: 'high',
    evidenceRefs: ['file:docs/ei/STANDING_RULES.md#L1-L20'],
  },
  {
    key: 'keys-never-in-files',
    kind: 'constraint',
    title: 'Keys never appear in files, logs, traces or screenshots',
    text: 'A key may exist only in the encrypted store. Evidence, screenshots, traces and commits are scanned for key-shaped text, and a canary key proves the scan works.',
    tags: ['security', 'keys', 'constraint'],
    confidence: 'high',
    evidenceRefs: ['test:provider-logs'],
  },
  {
    key: 'one-phase-at-a-time',
    kind: 'constraint',
    title: 'One phase at a time, gated',
    text: 'A phase starts only after the previous gate passed with evidence, on its own branch, with a commit per task and a gate tag plus a bundle backup.',
    tags: ['process', 'gates', 'constraint'],
    confidence: 'high',
    evidenceRefs: ['file:docs/ei/STANDING_RULES.md#L1-L20'],
  },
  {
    key: 'hard-limits',
    kind: 'constraint',
    title: 'ei never edits its own code, permissions or guards',
    text: 'The agent may not change its own source, permissions, reflex guards or safety invariants. Anything that would is refused and reported.',
    tags: ['safety', 'constraint', 'limits'],
    confidence: 'high',
    evidenceRefs: ['file:docs/ei/STANDING_RULES.md#L1-L20'],
  },
  {
    key: 'logcat-key-leak',
    kind: 'failure',
    title: 'Provider key reached logcat through the Capacitor bridge',
    text: 'Saving a key printed the saveKey payload in logcat, so the canary appeared sixteen times. The bridge logged methodData because logging was on.',
    tags: ['security', 'keys', 'logging', 'leak'],
    symptoms: ['canary key visible in logcat', 'saveKey payload printed'],
    rootCause: 'Capacitor bridge logging was enabled and printed every plugin payload.',
    fix: 'Set android.loggingBehavior to none and add a test that fails if a plugin logs payloads.',
    regressionTest: 'tests/provider-logs.test.ts',
    confidence: 'high',
    evidenceRefs: ['test:provider-logs'],
  },
  {
    key: 'static-providers-chip',
    kind: 'failure',
    title: 'Home screen kept saying providers: none after a key was saved',
    text: 'The providers chip was rendered once at startup with a static value, so it never reflected a saved provider.',
    tags: ['ui', 'providers', 'stale', 'chip'],
    symptoms: ['chip says providers: none while settings shows a saved key'],
    rootCause: 'The chip was written at boot and no updater ran after a provider change.',
    fix: 'Add updateProviderChip and call it wherever the model chip is updated.',
    regressionTest: 'scripts/checks/e1b-ui.js',
    confidence: 'high',
    evidenceRefs: ['commit:d053b70'],
  },
  {
    key: 'adb-reverse-false-negative',
    kind: 'failure',
    title: 'A dropped adb reverse looked like a network failure',
    text: 'The wired transport flapped and dropped the reverse tunnel, so validation reported a network verdict and the matrix looked like a product bug.',
    tags: ['device', 'adb', 'network', 'false-negative'],
    symptoms: ['validation says network while the fake server is running'],
    rootCause: 'The adb reverse tunnel was gone after the transport reconnected.',
    fix: 'Re-create the tunnel before each run and use the stable wireless serial.',
    regressionTest: 'scripts/device-check.sh',
    confidence: 'high',
    evidenceRefs: ['device:E1B-011'],
  },
  {
    key: 'whole-documents-root',
    kind: 'failure',
    title: 'The workspace root was the whole Documents tree',
    text: 'Picking the Documents container made every file on the phone reachable and the file list unusable.',
    tags: ['files', 'root', 'scope', 'safety'],
    symptoms: ['file list shows every document on the device'],
    rootCause: 'The picker accepted a top-level container as the workspace root.',
    fix: 'Warn on broad roots, withhold the list until acknowledged, and keep the scope check on every path.',
    regressionTest: 'scripts/checks/e2b-root-warning.js',
    confidence: 'high',
    evidenceRefs: ['test:e2b-root-warning'],
  },
  {
    key: 'copy-cancel-flag',
    kind: 'failure',
    title: 'Cancel during a paused copy left the temp file behind',
    text: 'Cancelling while the drive was disconnected left a .ei-part document at the destination.',
    tags: ['files', 'copy', 'cancel', 'usb'],
    symptoms: ['temp file remains after cancel'],
    rootCause: 'The cancel path returned before the cleanup branch ran.',
    fix: 'Delete the temp document on every terminal state, including cancel during pause.',
    regressionTest: 'scripts/checks/e2b-pause-device.js',
    confidence: 'high',
    evidenceRefs: ['test:e2b-pause-device'],
  },
  {
    key: 'release-cleartext',
    kind: 'failure',
    title: 'Loopback cleartext was allowed in release builds',
    text: 'The network security config allowed http to 127.0.0.1 in every variant, not just the twin build.',
    tags: ['release', 'cleartext', 'security', 'network'],
    symptoms: ['release APK permits cleartext to loopback'],
    rootCause: 'The exception lived in the main source set instead of the debug source set.',
    fix: 'Move the loopback rule to src/debug and audit the built release APK.',
    regressionTest: 'tests/release-gates.test.ts',
    confidence: 'high',
    evidenceRefs: ['test:release-gates'],
  },
  {
    key: 'webview-debugging',
    kind: 'failure',
    title: 'WebView debugging was pinned on for every variant',
    text: 'capacitor.config.json set webContentsDebuggingEnabled true, which also applied to release builds.',
    tags: ['release', 'webview', 'debugging', 'security'],
    symptoms: ['release WebView exposes a devtools socket'],
    rootCause: 'The flag was pinned instead of derived from whether the APK is debuggable.',
    fix: 'Remove the flag so Capacitor derives it from the build type, and test the packaged config.',
    regressionTest: 'tests/release-gates.test.ts',
    confidence: 'high',
    evidenceRefs: ['test:release-gates'],
  },
  {
    key: 'usb-pause',
    kind: 'decision',
    title: 'A disconnected drive pauses the copy instead of failing it',
    text: 'When the destination root stops answering, the copy deletes its temp document, emits paused and shows External drive disconnected. Operation paused. Reconnecting resumes, cancelling leaves nothing.',
    tags: ['usb', 'copy', 'pause', 'files'],
    confidence: 'high',
    evidenceRefs: ['test:e2b-pause-device'],
  },
  {
    key: 'memory-cap',
    kind: 'decision',
    title: 'Injected memory is capped at 600 tokens, doctrine at 400',
    text: 'The assembler caps memory content at 600 tokens per turn and doctrine items at 400, following the inherited spec rather than the brief.',
    tags: ['memory', 'budget', 'context'],
    confidence: 'high',
    evidenceRefs: ['file:docs/ei/BRAIN_SPEC.md#L1-L40'],
  },
  {
    key: 'memory-recording-only',
    kind: 'decision',
    title: 'Memory records and indexes but does not inject yet',
    text: 'In E3a no memory text reaches a real prompt. Injection is built in E3b in shadow mode and stays off until the owner says GO.',
    tags: ['memory', 'injection', 'shadow'],
    confidence: 'high',
    evidenceRefs: ['file:docs/ei/DECISIONS.md'],
  },
];

export const TUNE_CASES: SeedCase[] = [
  { id: 't01', query: 'why is the app Android only?', expect: ['android-first'], forbid: ['twin-build'] },
  { id: 't02', query: 'how do provider keys stay off the JS side?', expect: ['keystore-keys'], forbid: ['bridge-logging-off'] },
  { id: 't03', query: 'why did the key show up in logcat?', expect: ['logcat-key-leak'], forbid: ['keys-never-in-files'] },
  { id: 't04', query: 'why does validation only fetch the models list?', expect: ['models-get-only'], forbid: ['honest-errors'] },
  { id: 't05', query: 'what happens when I pick the whole Documents folder?', expect: ['whole-documents-root', 'broad-root'], forbid: ['trash-layout'] },
  { id: 't06', query: 'why does the copy leave a temp file?', expect: ['atomic-copy'] },
  { id: 't07', query: 'what does a 429 mean when I validate a key?', expect: ['honest-errors'], forbid: ['models-get-only'] },
  { id: 't08', query: 'why did the home screen still say providers none?', expect: ['static-providers-chip'], forbid: ['keystore-keys'] },
  { id: 't09', query: 'is http allowed to the fake provider server?', expect: ['https-only', 'release-cleartext'], forbid: ['no-paid-calls'] },
  { id: 't10', query: 'how are deleted files restored?', expect: ['trash-layout'], forbid: ['atomic-copy'] },
  { id: 't11', query: 'what happens if I unplug the USB drive during a copy?', expect: ['usb-pause'], forbid: ['copy-cancel-flag'] },
  { id: 't12', query: 'why did the device check report a network error?', expect: ['adb-reverse-false-negative'] },
  { id: 't13', query: 'can test hooks end up in a release build?', expect: ['debug-hooks'], forbid: ['webview-debugging'] },
  { id: 't14', query: 'why is WebView debugging a release problem?', expect: ['webview-debugging'], forbid: ['https-only'] },
  { id: 't15', query: 'how much memory can be injected into a prompt?', expect: ['memory-cap'] },
  { id: 't16', query: 'why does the debug build install next to the release one?', expect: ['twin-build'], forbid: ['android-first'] },
  { id: 't17', query: 'what are the rules about paid model calls?', expect: ['no-paid-calls'], forbid: ['honest-errors'] },
  { id: 't18', query: 'can ei change its own safety guards?', expect: ['hard-limits'], forbid: ['evidence-ledger'] },
];
