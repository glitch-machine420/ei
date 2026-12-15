package com.ei.agent;

import android.content.Context;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.net.UnknownHostException;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.json.JSONObject;
import com.ei.agent.BuildConfig;

/**
 * Native single-hop HTTP fetch with the E4a fetch safety guard (T3/T6).
 *
 * Every hop is validated before it is requested: only http(s), no userinfo, and
 * every resolved address must be public. Redirects are NOT followed here; the
 * JS pipeline (and the WorkManager worker) validates each Location and calls
 * again, so a redirect-based SSRF is checked before the next hop. No cookies,
 * no credentials, no caches. 10 s timeouts, 2 MB cap enforced while reading.
 */
public final class EiFetch {
    private EiFetch() {}

    public static final class BlockedException extends IOException {
        public BlockedException(String msg) {
            super(msg);
        }
    }

    /** Returns true for loopback, private, link-local, CGNAT, multicast, reserved, metadata. */
    public static boolean isBlockedAddress(InetAddress addr) {
        if (addr == null) return true;
        byte[] b = addr.getAddress();
        if (b == null) return true;
        if (b.length == 4) return blockedV4(b, 0);
        if (b.length == 16) {
            boolean allZero = true;
            for (int i = 0; i < 15; i++) if (b[i] != 0) allZero = false;
            if (allZero && b[15] == 1) return true; // ::1
            if (allZero && b[15] == 0) return true; // ::
            int first = b[0] & 0xff;
            if ((first & 0xfe) == 0xfc) return true; // fc00::/7 unique local
            if (first == 0xfe && (b[1] & 0xc0) == 0x80) return true; // fe80::/10 link-local
            if (first == 0xff) return true; // multicast
            // ::ffff:a.b.c.d mapped IPv4
            boolean mapped = true;
            for (int i = 0; i < 10; i++) if (b[i] != 0) mapped = false;
            if (mapped && (b[10] & 0xff) == 0xff && (b[11] & 0xff) == 0xff) {
                return blockedV4(b, 12);
            }
        }
        return addr.isLoopbackAddress() || addr.isAnyLocalAddress() || addr.isLinkLocalAddress()
            || addr.isSiteLocalAddress() || addr.isMulticastAddress();
    }

    private static boolean blockedV4(byte[] b, int off) {
        int a = b[off] & 0xff;
        int c = b[off + 1] & 0xff;
        int d = b[off + 2] & 0xff;
        if (a == 0) return true; // 0/8
        if (a == 10) return true; // 10/8
        if (a == 127) return true; // loopback
        if (a == 100 && c >= 64 && c <= 127) return true; // CGNAT
        if (a == 169 && c == 254) return true; // link-local + 169.254.169.254
        if (a == 172 && c >= 16 && c <= 31) return true; // 172.16/12
        if (a == 192 && c == 168) return true; // 192.168/16
        if (a == 192 && c == 0 && d == 0) return true;
        if (a == 198 && (c == 18 || c == 19)) return true;
        if (a >= 224) return true; // multicast + reserved
        return false;
    }

    private static boolean blockedHostname(String host) {
        String h = host.toLowerCase(Locale.ROOT);
        if (h.equals("localhost") || h.endsWith(".localhost") || h.endsWith(".local")
            || h.endsWith(".internal") || h.equals("metadata") || h.equals("metadata.google.internal")) {
            return true;
        }
        return false;
    }

    /** Throws BlockedException/SecurityException if the URL may not be fetched. */
    public static URL validate(String raw) throws IOException {
        if (raw == null || raw.trim().isEmpty()) throw new BlockedException("empty url");
        for (int i = 0; i < raw.length(); i++) {
            char ch = raw.charAt(i);
            if (ch < 0x20 || ch == 0x7f) throw new BlockedException("control character in url");
        }
        URL url;
        try {
            url = new URL(raw);
        } catch (Exception e) {
            throw new BlockedException("not a valid url");
        }
        String proto = url.getProtocol().toLowerCase(Locale.ROOT);
        if (!proto.equals("http") && !proto.equals("https")) {
            throw new BlockedException("scheme not allowed: " + proto);
        }
        if (url.getUserInfo() != null && !url.getUserInfo().isEmpty()) {
            throw new BlockedException("credentials in url");
        }
        String host = url.getHost();
        if (host == null || host.isEmpty()) throw new BlockedException("missing host");
        String bare = host;
        if (bare.startsWith("[") && bare.endsWith("]")) bare = bare.substring(1, bare.length() - 1);
        if (blockedHostname(bare)) throw new BlockedException("blocked host: " + bare);
        List<InetAddress> addrs = new ArrayList<>();
        try {
            for (InetAddress a : InetAddress.getAllByName(bare)) addrs.add(a);
        } catch (UnknownHostException e) {
            throw new IOException("unknown host: " + bare);
        }
        for (InetAddress a : addrs) {
            if (isBlockedAddress(a)) throw new BlockedException("blocked address: " + a.getHostAddress());
        }
        return url;
    }

    private static Charset charsetOf(String contentType) {
        if (contentType != null) {
            for (String part : contentType.split(";")) {
                String p = part.trim();
                if (p.toLowerCase(Locale.ROOT).startsWith("charset=")) {
                    String name = p.substring("charset=".length()).replace("\"", "").trim();
                    try {
                        return Charset.forName(name);
                    } catch (Exception ignored) {
                    }
                }
            }
        }
        return StandardCharsets.UTF_8;
    }

    /**
     * One GET hop, no redirect follow. Returns {status, location, contentType, body,
     * bytes, finalUrl, timeout}. Throws BlockedException for a blocked target.
     */
    public static JSONObject fetchOnce(String rawUrl, int maxBytes, int timeoutMs) throws Exception {
        URL url = validate(rawUrl);
        if ("https".equalsIgnoreCase(url.getProtocol()) && BuildConfig.DEBUG) {
            debugLogTlsChain(url.getHost(), url.getPort() == -1 ? 443 : url.getPort());
        }
        JSONObject out = new JSONObject();
        out.put("status", 0);
        out.put("location", JSONObject.NULL);
        out.put("contentType", JSONObject.NULL);
        out.put("body", "");
        out.put("bytes", 0);
        out.put("finalUrl", rawUrl);
        out.put("timeout", false);

        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) url.openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setUseCaches(false);
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(timeoutMs);
            conn.setReadTimeout(timeoutMs);
            conn.setRequestProperty("User-Agent", "ei-library/1.0");
            conn.setRequestProperty("Accept", "text/html, application/xhtml+xml, text/plain");
            conn.setRequestProperty("Accept-Language", "en");
            int status = conn.getResponseCode();
            out.put("status", status);
            String location = conn.getHeaderField("Location");
            if (location != null) out.put("location", location);
            String ct = conn.getContentType();
            if (ct != null) out.put("contentType", ct);
            long declared = conn.getContentLengthLong();
            if (declared > maxBytes) {
                out.put("bytes", declared > Integer.MAX_VALUE ? Integer.MAX_VALUE : (int) declared + 1);
                conn.disconnect();
                return out;
            }
            InputStream in = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
            if (in != null) {
                ByteArrayOutputStream buf = new ByteArrayOutputStream();
                byte[] chunk = new byte[16384];
                int n;
                int total = 0;
                boolean tooBig = false;
                while ((n = in.read(chunk)) > 0) {
                    total += n;
                    if (total > maxBytes) {
                        tooBig = true;
                        break;
                    }
                    buf.write(chunk, 0, n);
                }
                in.close();
                if (tooBig) {
                    out.put("bytes", maxBytes + 1);
                } else {
                    out.put("bytes", total);
                    out.put("body", new String(buf.toByteArray(), charsetOf(ct)));
                }
            }
            return out;
        } catch (SocketTimeoutException e) {
            out.put("timeout", true);
            return out;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    /** Exception class plus a redacted message for diagnostics; never includes credentials. */
    public static String describeError(Throwable e) {
        if (e == null) return "unknown";
        Throwable root = e;
        int guard = 0;
        while (root.getCause() != null && root.getCause() != root && guard++ < 8) root = root.getCause();
        String cls = root.getClass().getSimpleName();
        if (cls.isEmpty()) cls = root.getClass().getName();
        String outer = e.getClass().getSimpleName();
        String prefix = outer.equals(cls) ? cls : outer + " (cause " + cls + ")";
        String msg = redactMessage(root.getMessage());
        return msg.isEmpty() ? prefix : prefix + ": " + msg;
    }

    static String redactMessage(String raw) {
        if (raw == null) return "";
        String s = raw.replaceAll("(?i)(bearer\\s+)[A-Za-z0-9._~+/=-]+", "$1[redacted]");
        s = s.replaceAll("(?i)((?:api[_-]?key|key|token|secret|password|authorization)\\s*[=:]\\s*)[^&\\s,;]+", "$1[redacted]");
        int q = s.indexOf('?');
        if (q >= 0) s = s.substring(0, q) + "?[redacted]";
        s = s.replaceAll("[\\p{Cntrl}]", " ").trim();
        return s.length() > 240 ? s.substring(0, 240) + "..." : s;
    }

    private static void debugLogTlsChain(String host, int port) {
        javax.net.ssl.SSLSocket socket = null;
        try {
            javax.net.ssl.SSLSocketFactory f = (javax.net.ssl.SSLSocketFactory) javax.net.ssl.SSLSocketFactory.getDefault();
            socket = (javax.net.ssl.SSLSocket) f.createSocket(host, port);
            socket.setSoTimeout(8000);
            try {
                socket.startHandshake();
            } catch (Exception handshake) {
                android.util.Log.d("EiTlsDiag", "handshake failed: " + handshake);
            }
            java.security.cert.Certificate[] chain = null;
            try {
                chain = socket.getSession().getPeerCertificates();
            } catch (Exception ignored) {
            }
            if (chain == null) {
                android.util.Log.d("EiTlsDiag", "no peer certificates for " + host);
                return;
            }
            java.security.KeyStore store = java.security.KeyStore.getInstance("AndroidCAStore");
            store.load(null, null);
            java.util.Enumeration<String> aliases = store.aliases();
            java.util.List<String> systemSubjects = new java.util.ArrayList<>();
            while (aliases.hasMoreElements()) {
                String a = aliases.nextElement();
                if (a != null && a.startsWith("system:")) {
                    java.security.cert.Certificate c = store.getCertificate(a);
                    if (c instanceof java.security.cert.X509Certificate) {
                        systemSubjects.add(((java.security.cert.X509Certificate) c).getSubjectX500Principal().getName());
                    }
                }
            }
            android.util.Log.d("EiTlsDiag", "systemSubjects=" + systemSubjects.size() + (systemSubjects.isEmpty() ? "" : " sample=" + systemSubjects.get(0)));
            for (int i = 0; i < chain.length; i++) {
                if (!(chain[i] instanceof java.security.cert.X509Certificate)) continue;
                java.security.cert.X509Certificate c = (java.security.cert.X509Certificate) chain[i];
                String keyId = java.util.Base64.getEncoder().encodeToString(
                        java.security.MessageDigest.getInstance("SHA-256").digest(c.getPublicKey().getEncoded()));
                keyId = keyId.substring(0, 16);
                boolean issuerInStore = false;
                for (String subj : systemSubjects) {
                    if (subj.equals(c.getIssuerX500Principal().getName())) {
                        issuerInStore = true;
                        break;
                    }
                }
                android.util.Log.d("EiTlsDiag", "chain[" + i + "] subject=" + c.getSubjectX500Principal().getName()
                        + " issuer=" + c.getIssuerX500Principal().getName()
                        + " sigAlg=" + c.getSigAlgName()
                        + " keyId=" + keyId
                        + " issuerInSystemStore=" + issuerInStore);
            }
        } catch (Exception e) {
            android.util.Log.d("EiTlsDiag", "diagnostic failed for " + host + ": " + e);
        } finally {
            if (socket != null) try { socket.close(); } catch (Exception ignored) { }
        }
    }

    /** Writes a worker result JSON into app-private storage for JS to drain. */
    public static void writeResult(Context ctx, JSONObject result) {
        try {
            java.io.File dir = new java.io.File(ctx.getFilesDir(), "ei-library/results");
            if (!dir.exists()) dir.mkdirs();
            String itemId = result.optString("itemId", "unknown").replaceAll("[^A-Za-z0-9_-]", "_");
            java.io.File f = new java.io.File(dir, itemId + ".json");
            java.io.FileOutputStream os = new java.io.FileOutputStream(f);
            os.write(result.toString().getBytes(StandardCharsets.UTF_8));
            os.close();
        } catch (Exception ignored) {
        }
    }
}
