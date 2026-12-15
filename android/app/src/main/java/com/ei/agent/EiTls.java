package com.ei.agent;

import java.security.KeyStore;
import java.security.SecureRandom;
import java.security.cert.CertificateException;
import java.security.cert.X509Certificate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Enumeration;
import java.util.List;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLSocketFactory;
import javax.net.ssl.TrustManager;
import javax.net.ssl.TrustManagerFactory;
import javax.net.ssl.X509TrustManager;

/**
 * TLS for the native HTTP fetch path.
 *
 * Trust comes ONLY from the Android system CA store: aliases starting with
 * "system:" from AndroidCAStore. User-installed CAs are never used, and there
 * is no pinning and no accept-everything fallback.
 *
 * Android's default TrustManager cannot complete some public chains whose last
 * certificate is a cross-signed root whose legacy parent (for example the
 * SHA-1 AAA Certificate Services root removed in Android 14) is no longer in
 * the system store, even when the equivalent current self-signed root IS in the
 * system store. This class first asks the platform TrustManager to validate the
 * chain as sent. Only if that fails does it try replacing a server-sent
 * cross-signed certificate with a system-trusted self-signed anchor that has
 * the exact same subject and public key, then asks the SAME platform
 * TrustManager to validate the resulting chain. Hostname verification remains
 * the HttpsURLConnection default and is never disabled.
 */
final class EiTls {
    private EiTls() {}

    private static SSLSocketFactory cached;

    static synchronized SSLSocketFactory systemTrustSocketFactory() throws Exception {
        if (cached != null) return cached;
        List<X509Certificate> systemAnchors = loadSystemAnchors();
        if (systemAnchors.isEmpty()) throw new CertificateException("no system trust anchors");
        KeyStore filtered = KeyStore.getInstance(KeyStore.getDefaultType());
        filtered.load(null, null);
        int n = 0;
        for (X509Certificate c : systemAnchors) {
            filtered.setCertificateEntry("system-" + (n++), c);
        }
        TrustManagerFactory tmf = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
        tmf.init(filtered);
        X509TrustManager platform = null;
        for (TrustManager tm : tmf.getTrustManagers()) {
            if (tm instanceof X509TrustManager) {
                platform = (X509TrustManager) tm;
                break;
            }
        }
        if (platform == null) throw new CertificateException("no platform trust manager");
        SSLContext ctx = SSLContext.getInstance("TLS");
        ctx.init(null, new TrustManager[] { new SystemTrustFallbackManager(platform, systemAnchors) }, new SecureRandom());
        cached = ctx.getSocketFactory();
        return cached;
    }

    private static List<X509Certificate> loadSystemAnchors() throws Exception {
        List<X509Certificate> out = new ArrayList<>();
        KeyStore store = KeyStore.getInstance("AndroidCAStore");
        store.load(null, null);
        Enumeration<String> aliases = store.aliases();
        while (aliases.hasMoreElements()) {
            String alias = aliases.nextElement();
            if (alias == null || !alias.startsWith("system:")) continue;
            java.security.cert.Certificate cert = store.getCertificate(alias);
            if (cert instanceof X509Certificate) out.add((X509Certificate) cert);
        }
        return out;
    }

    /** Delegates every decision to the platform manager; only supplies a system-anchored chain. */
    private static final class SystemTrustFallbackManager implements X509TrustManager {
        private final X509TrustManager platform;
        private final List<X509Certificate> anchors;

        SystemTrustFallbackManager(X509TrustManager platform, List<X509Certificate> anchors) {
            this.platform = platform;
            this.anchors = anchors;
        }

        @Override
        public void checkClientTrusted(X509Certificate[] chain, String authType) throws CertificateException {
            platform.checkClientTrusted(chain, authType);
        }

        @Override
        public void checkServerTrusted(X509Certificate[] chain, String authType) throws CertificateException {
            try {
                platform.checkServerTrusted(chain, authType);
                return;
            } catch (CertificateException first) {
                if (chain == null || chain.length == 0) throw first;
                for (int i = chain.length - 1; i >= 0; i--) {
                    X509Certificate sent = chain[i];
                    if (isSelfSigned(sent)) continue;
                    X509Certificate anchor = matchingSystemAnchor(sent);
                    if (anchor == null) continue;
                    X509Certificate[] alt = Arrays.copyOf(chain, i + 1);
                    alt[i] = anchor;
                    try {
                        platform.checkServerTrusted(alt, authType);
                        return;
                    } catch (CertificateException ignored) {
                        // Try the next matching cert; if none validates, rethrow the original error.
                    }
                }
                throw first;
            }
        }

        private X509Certificate matchingSystemAnchor(X509Certificate sent) {
            for (X509Certificate anchor : anchors) {
                if (!isSelfSigned(anchor)) continue;
                if (!anchor.getSubjectX500Principal().equals(sent.getSubjectX500Principal())) continue;
                if (!Arrays.equals(anchor.getPublicKey().getEncoded(), sent.getPublicKey().getEncoded())) continue;
                return anchor;
            }
            return null;
        }

        private static boolean isSelfSigned(X509Certificate c) {
            return c.getSubjectX500Principal().equals(c.getIssuerX500Principal());
        }

        @Override
        public X509Certificate[] getAcceptedIssuers() {
            return platform.getAcceptedIssuers();
        }
    }
}
