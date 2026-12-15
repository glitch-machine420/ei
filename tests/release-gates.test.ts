import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Release hygiene gates that live in native configuration rather than in the JS
 * bundle, so the release-hook test cannot see them.
 *
 * Each assertion names the failure it prevents:
 * - cleartext must be off in the shipping config, and loopback-only in the
 *   debug source set, so a release APK cannot be downgraded to http;
 * - WebView debugging must be derived from "is this build debuggable" rather
 *   than pinned on, so a release WebView exposes no devtools socket;
 * - the app must not declare itself debuggable;
 * - Capacitor's bridge logging must stay off, because it prints plugin
 *   payloads (that is how a provider key reached logcat once).
 */

const ROOT = resolve(__dirname, '..');
const ANDROID = join(ROOT, 'android/app/src');

const read = (...parts: string[]) => readFileSync(join(...parts), 'utf8');

describe('release hygiene: native configuration', () => {
  it('keeps cleartext off in the shipping network security config', () => {
    const config = read(ANDROID, 'main/res/xml/network_security_config.xml');
    expect(config).not.toMatch(/cleartextTrafficPermitted="true"/);
    expect(config).not.toMatch(/<domain/);
    expect(config).toMatch(/<base-config cleartextTrafficPermitted="false"/);
  });

  it('allows cleartext only to loopback, only in the debug source set', () => {
    const path = join(ANDROID, 'debug/res/xml/network_security_config.xml');
    expect(existsSync(path), 'debug network config must exist to be audited').toBe(true);
    const config = readFileSync(path, 'utf8');
    const domains = [...config.matchAll(/<domain[^>]*>([^<]+)<\/domain>/g)].map((m) =>
      m[1].trim(),
    );
    expect(domains.sort()).toEqual(['127.0.0.1', 'localhost']);
    // The debug file still refuses everything except those two domains.
    expect(config).toMatch(/<base-config cleartextTrafficPermitted="false"/);
  });

  it('trusts only system CAs in both release and debug network security configs', () => {
    for (const rel of [
      'main/res/xml/network_security_config.xml',
      'debug/res/xml/network_security_config.xml',
    ]) {
      const config = read(ANDROID, rel);
      expect(config, rel).toMatch(/<trust-anchors>/);
      const sources = [...config.matchAll(/<certificates\s+src="([^"]+)"\s*\/>/g)].map((m) => m[1]);
      expect(sources, rel).toEqual(['system']);
      expect(config, rel).not.toMatch(/src="user"/);
      expect(config, rel).not.toMatch(/@raw/);
    }
  });

  it('never trusts all certificates, pins a trust anchor, or disables hostname verification', () => {
    const javaFiles = [
      'main/java/com/ei/agent/EiFetch.java',
      'main/java/com/ei/agent/EiLibraryPlugin.java',
      'main/java/com/ei/agent/EiLibraryFetchWorker.java',
      'main/java/com/ei/agent/EiTls.java',
    ];
    const sources = javaFiles.map((rel) => [rel, read(ANDROID, rel)] as const);
    for (const [rel, source] of sources) {
      expect(source, rel).not.toMatch(/setHostnameVerifier|setDefaultHostnameVerifier/);
      expect(source, rel).not.toMatch(/HostnameVerifier/);
      expect(source, rel).not.toMatch(/TrustAll|ALLOW_ALL|trust-all/i);
      expect(source, rel).not.toMatch(/TrustManager\s*\{\s*\}/);
    }
    // Only one custom X509TrustManager exists, and it delegates every check to the platform one.
    const checking = sources.filter(([, source]) => /checkServerTrusted\s*\(/.test(source));
    expect(checking.map(([rel]) => rel)).toEqual(['main/java/com/ei/agent/EiTls.java']);
    const tls = read(ANDROID, 'main/java/com/ei/agent/EiTls.java');
    expect(tls).toMatch(/startsWith\("system:"\)/);
    expect(tls).not.toMatch(/startsWith\("user:"\)/);
    expect(tls).toMatch(/platform\.checkServerTrusted\(chain, authType\)/);
    expect(tls).toMatch(/platform\.checkServerTrusted\(alt, authType\)/);
    expect(tls).toMatch(/platform\.checkClientTrusted\(chain, authType\)/);
  });

  it('does not pin WebView debugging on for release builds', () => {
    const config = JSON.parse(read(ROOT, 'capacitor.config.json'));
    // Capacitor defaults this to "is the APK debuggable"; an explicit true would
    // also apply to release.
    expect(config.android.webContentsDebuggingEnabled).not.toBe(true);
  });

  it('never declares the application debuggable in the manifest', () => {
    const manifest = read(ANDROID, 'main/AndroidManifest.xml');
    expect(manifest).not.toMatch(/android:debuggable="true"/);
  });

  it('keeps Capacitor bridge logging off', () => {
    const config = JSON.parse(read(ROOT, 'capacitor.config.json'));
    expect(config.android.loggingBehavior).toBe('none');
  });
});
