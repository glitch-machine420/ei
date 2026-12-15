import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * A provider key must never reach logcat. Capacitor's bridge logs every plugin
 * call with its full payload at verbose level, so a `saveKey` call would print
 * the raw key; disabling bridge logging is what stops that. These assertions
 * exist so the setting cannot be flipped back silently or a future plugin
 * method start logging key material itself.
 */
const root = new URL('..', import.meta.url);

const read = (rel: string) => readFileSync(new URL(rel, root), 'utf8');

describe('provider key hygiene in logs', () => {
  it('disables the Capacitor bridge log that prints plugin payloads', () => {
    const config = JSON.parse(read('capacitor.config.json'));
    expect(config.android.loggingBehavior).toBe('none');
  });

  it('keeps the native key plugin free of any logging call', () => {
    const source = read('android/app/src/main/java/com/ei/agent/EiKeysPlugin.java');
    expect(source).not.toMatch(/\bLog\.[vdiew]\s*\(/);
    expect(source).not.toMatch(/android\.util\.Log/);
    expect(source).not.toMatch(/System\.out\.print/);
  });

  it('never hands a stored key back to the page', () => {
    const source = read('src/agent/providers/keys.ts');
    // The bridge surface may save, inspect and delete; there is no read method.
    expect(source).not.toMatch(/getKey|readKey|exportKey|revealKey/);
  });
});
