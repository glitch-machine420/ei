package com.ei.agent;

import android.app.Activity;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Iterator;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.net.ssl.SSLException;

/**
 * Provider keys and provider HTTP.
 *
 * A key is typed on the phone, encrypted with an AES-256-GCM key that lives in
 * Android Keystore (non-exportable), and stored as Base64(iv):Base64(ciphertext)
 * in private preferences. It is never returned to JavaScript: the UI can only
 * learn whether a key exists and its last four characters. Model-list requests
 * are performed *here*, so the plaintext key exists only inside this process and
 * the WebView never holds it after entry.
 */
@CapacitorPlugin(name = "EiKeys")
public class EiKeysPlugin extends Plugin {

    private static final String ANDROID_KEYSTORE = "AndroidKeyStore";
    private static final String KEY_ALIAS = "ei-provider-key-v1";
    private static final String PREFS = "ei-provider-keys";
    private static final String PROVIDER_PREFIX = "key:";
    private static final String LAST4_PREFIX = "last4:";
    private static final int MAX_BODY_BYTES = 2 * 1024 * 1024;
    private static final int DEFAULT_TIMEOUT_MS = 15000;

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Activity.MODE_PRIVATE);
    }

    // ------------------------------------------------------------- keystore ----

    private SecretKey keyStoreKey() throws Exception {
        KeyStore ks = KeyStore.getInstance(ANDROID_KEYSTORE);
        ks.load(null);
        java.security.Key existing = ks.getKey(KEY_ALIAS, null);
        if (existing instanceof SecretKey) return (SecretKey) existing;

        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE);
        generator.init(
            new KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                // No user-authentication requirement: a background refresh of the
                // model list must work without waking the owner.
                .build()
        );
        return generator.generateKey();
    }

    private String encrypt(String plaintext) throws Exception {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, keyStoreKey());
        byte[] iv = cipher.getIV();
        byte[] ct = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));
        return Base64.encodeToString(iv, Base64.NO_WRAP) + ":" + Base64.encodeToString(ct, Base64.NO_WRAP);
    }

    private String decrypt(String stored) throws Exception {
        String[] parts = stored.split(":");
        if (parts.length != 2) throw new IllegalStateException("stored key is unreadable");
        byte[] iv = Base64.decode(parts[0], Base64.NO_WRAP);
        byte[] ct = Base64.decode(parts[1], Base64.NO_WRAP);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, keyStoreKey(), new GCMParameterSpec(128, iv));
        return new String(cipher.doFinal(ct), StandardCharsets.UTF_8);
    }

    // -------------------------------------------------------------- methods ----

    /** Stores a key. The value never comes back out through this bridge. */
    @PluginMethod
    public void saveKey(PluginCall call) {
        String providerId = call.getString("providerId");
        String key = call.getString("key");
        if (providerId == null || providerId.isEmpty()) {
            call.reject("missing provider id", "EBADARG");
            return;
        }
        if (key == null || key.trim().isEmpty()) {
            call.reject("the key is empty", "EBADARG");
            return;
        }
        String trimmed = key.trim();
        try {
            String enc = encrypt(trimmed);
            String last4 = trimmed.length() >= 4 ? trimmed.substring(trimmed.length() - 4) : "····";
            prefs()
                .edit()
                .putString(PROVIDER_PREFIX + providerId, enc)
                .putString(LAST4_PREFIX + providerId, last4)
                .apply();
            JSObject out = new JSObject();
            out.put("saved", true);
            out.put("last4", last4);
            call.resolve(out);
        } catch (Exception e) {
            call.reject("the key could not be stored securely: " + e.getClass().getSimpleName(), "EKEYSTORE");
        }
    }

    /** Whether a key exists, and its last four characters. Never the key. */
    @PluginMethod
    public void keyInfo(PluginCall call) {
        String providerId = call.getString("providerId");
        JSObject out = new JSObject();
        if (providerId == null || providerId.isEmpty()) {
            out.put("saved", false);
            call.resolve(out);
            return;
        }
        String stored = prefs().getString(PROVIDER_PREFIX + providerId, null);
        out.put("saved", stored != null);
        out.put("last4", stored != null ? prefs().getString(LAST4_PREFIX + providerId, "····") : "");
        call.resolve(out);
    }

    @PluginMethod
    public void deleteKey(PluginCall call) {
        String providerId = call.getString("providerId");
        if (providerId != null) {
            prefs().edit().remove(PROVIDER_PREFIX + providerId).remove(LAST4_PREFIX + providerId).apply();
        }
        JSObject out = new JSObject();
        out.put("deleted", true);
        call.resolve(out);
    }

    /**
     * GET a provider URL with the stored key attached natively. Read-only by
     * design: the models-list endpoint needs no body, so no body is ever sent.
     */
    @PluginMethod
    public void httpGet(PluginCall call) {
        final String providerId = call.getString("providerId");
        final String url = call.getString("url");
        final String headerName = call.getString("keyHeaderName");
        final String headerPrefix = call.getString("keyHeaderPrefix", "");
        Integer timeoutArg = call.getInt("timeoutMs", DEFAULT_TIMEOUT_MS);
        final int timeoutMs = timeoutArg != null ? timeoutArg : DEFAULT_TIMEOUT_MS;
        final JSObject extra = call.getObject("headers", new JSObject());
        final JSObject result = new JSObject();

        if (url == null || url.isEmpty()) {
            call.reject("missing url", "EBADARG");
            return;
        }
        if (url.toLowerCase(java.util.Locale.ROOT).contains("key=")) {
            call.reject("a key must never be placed in a URL", "EBADARG");
            return;
        }
        boolean loopback = url.startsWith("http://127.0.0.1") || url.startsWith("http://localhost");
        if (!url.startsWith("https://") && !(BuildConfig.DEBUG && loopback)) {
            call.reject("only https endpoints are allowed", "EBADARG");
            return;
        }
        String stored = providerId != null ? prefs().getString(PROVIDER_PREFIX + providerId, null) : null;
        if (stored == null) {
            call.reject("no key saved for this provider", "ENOKEY");
            return;
        }

        new Thread(() -> {
            HttpURLConnection conn = null;
            long started = System.currentTimeMillis();
            try {
                String key = decrypt(stored);
                conn = (HttpURLConnection) new URL(url).openConnection();
                conn.setRequestMethod("GET");
                conn.setRequestProperty("Accept", "application/json");
                if (headerName != null && !headerName.isEmpty()) {
                    conn.setRequestProperty(headerName, (headerPrefix == null ? "" : headerPrefix) + key);
                }
                Iterator<String> keys = extra.keys();
                while (keys.hasNext()) {
                    String h = keys.next();
                    if (h.equalsIgnoreCase(headerName)) continue;
                    conn.setRequestProperty(h, extra.optString(h, ""));
                }
                conn.setConnectTimeout(timeoutMs);
                conn.setReadTimeout(timeoutMs);
                conn.setDoInput(true);
                int status = conn.getResponseCode();
                InputStream in = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
                ReadResult read = readBody(in);
                result.put("status", status);
                result.put("body", read.body);
                result.put("truncated", read.truncated);
                result.put("ms", System.currentTimeMillis() - started);
                call.resolve(result);
            } catch (SocketTimeoutException e) {
                call.reject("timeout", "timeout");
            } catch (SSLException e) {
                call.reject("tls", "tls");
            } catch (Exception e) {
                call.reject("network: " + e.getClass().getSimpleName(), "network");
            } finally {
                if (conn != null) conn.disconnect();
            }
        }).start();
    }

    private static final class ReadResult {
        final String body;
        final boolean truncated;
        ReadResult(String body, boolean truncated) { this.body = body; this.truncated = truncated; }
    }

    private ReadResult readBody(InputStream in) throws Exception {
        if (in == null) return new ReadResult("", false);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        int total = 0;
        boolean truncated = false;
        while ((n = in.read(buf)) > 0) {
            total += n;
            if (total > MAX_BODY_BYTES) { truncated = true; break; }
            out.write(buf, 0, n);
        }
        in.close();
        return new ReadResult(new String(out.toByteArray(), StandardCharsets.UTF_8), truncated);
    }

    // ---- V3: completion transport (buffered request + SSE streaming) ----
    // All sends go through this plugin so the plaintext key never enters JS.
    // The day budget is enforced HERE before any network traffic: once the
    // persisted day counter reaches the cap, requests are refused with
    // BUDGET before a socket opens. Caps are written only by budgetSetCaps
    // (settings UI path); model/agent output has no path to raise them.

    private final java.util.concurrent.ConcurrentHashMap<String, HttpURLConnection> activeStreams =
            new java.util.concurrent.ConcurrentHashMap<>();

    private long budgetDayTokens() {
        String today = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US)
                .format(new java.util.Date());
        SharedPreferences p = prefs();
        if (!today.equals(p.getString("budget_day_key", ""))) {
            p.edit().putString("budget_day_key", today).putLong("budget_day_tokens", 0L).apply();
            return 0L;
        }
        return p.getLong("budget_day_tokens", 0L);
    }

    private long budgetDayCap() {
        return prefs().getLong("budget_day_cap", 0L);
    }

    private boolean budgetExhausted() {
        long cap = budgetDayCap();
        return cap > 0 && budgetDayTokens() >= cap;
    }

    private String checkedStoredKey(PluginCall call, String providerId) {
        if (providerId == null) {
            call.reject("missing providerId", "EBADARG");
            return null;
        }
        String stored = prefs().getString(PROVIDER_PREFIX + providerId, null);
        if (stored == null) {
            call.reject("no key saved for this provider", "ENOKEY");
            return null;
        }
        return stored;
    }

    private boolean checkUrlAllowed(PluginCall call, String url) {
        if (url == null || url.isEmpty()) {
            call.reject("missing url", "EBADARG");
            return false;
        }
        if (url.toLowerCase(java.util.Locale.ROOT).contains("key=")) {
            call.reject("a key must never be placed in a URL", "EBADARG");
            return false;
        }
        boolean loopback = url.startsWith("http://127.0.0.1") || url.startsWith("http://localhost");
        if (!url.startsWith("https://") && !(BuildConfig.DEBUG && loopback)) {
            call.reject("only https endpoints are allowed", "EBADARG");
            return false;
        }
        return true;
    }

    private HttpURLConnection openAuthed(String url, String method, String stored, String headerName,
                                         String headerPrefix, JSObject extra, int timeoutMs)
            throws Exception {
        String key = decrypt(stored);
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setRequestMethod(method == null ? "POST" : method);
        conn.setRequestProperty("Accept", "text/event-stream, application/json");
        conn.setRequestProperty("Content-Type", "application/json");
        if (headerName != null && !headerName.isEmpty()) {
            conn.setRequestProperty(headerName, (headerPrefix == null ? "" : headerPrefix) + key);
        }
        if (extra != null) {
            Iterator<String> keys = extra.keys();
            while (keys.hasNext()) {
                String h = keys.next();
                if (h.equalsIgnoreCase(headerName)) continue;
                conn.setRequestProperty(h, extra.optString(h, ""));
            }
        }
        conn.setConnectTimeout(timeoutMs);
        conn.setReadTimeout(timeoutMs);
        conn.setDoInput(true);
        return conn;
    }

    /** Buffered completion request (non-streaming dialects / fallbacks). */
    @PluginMethod
    public void httpRequest(PluginCall call) {
        final String providerId = call.getString("providerId");
        final String url = call.getString("url");
        final String method = call.getString("method", "POST");
        final String body = call.getString("body", "");
        final String headerName = call.getString("keyHeaderName");
        final String headerPrefix = call.getString("keyHeaderPrefix", "");
        Integer timeoutArg = call.getInt("timeoutMs", DEFAULT_TIMEOUT_MS);
        final int timeoutMs = timeoutArg != null ? timeoutArg : DEFAULT_TIMEOUT_MS;
        final JSObject extra = call.getObject("headers", new JSObject());
        if (!checkUrlAllowed(call, url)) return;
        if (budgetExhausted()) {
            call.reject("daily budget reached", "BUDGET");
            return;
        }
        String stored = checkedStoredKey(call, providerId);
        if (stored == null) return;
        new Thread(() -> {
            HttpURLConnection conn = null;
            long started = System.currentTimeMillis();
            try {
                conn = openAuthed(url, method, stored, headerName, headerPrefix, extra, timeoutMs);
                conn.setDoOutput(true);
                byte[] payload = (body == null ? "" : body).getBytes(StandardCharsets.UTF_8);
                conn.setFixedLengthStreamingMode(payload.length);
                conn.getOutputStream().write(payload);
                int status = conn.getResponseCode();
                InputStream in = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
                ReadResult read = readBody(in);
                JSObject result = new JSObject();
                result.put("status", status);
                result.put("body", read.body);
                result.put("truncated", read.truncated);
                result.put("ms", System.currentTimeMillis() - started);
                call.resolve(result);
            } catch (SocketTimeoutException e) {
                call.reject("timeout", "timeout");
            } catch (SSLException e) {
                call.reject("tls", "tls");
            } catch (Exception e) {
                call.reject("network: " + e.getClass().getSimpleName(), "network");
            } finally {
                if (conn != null) conn.disconnect();
            }
        }).start();
    }

    /**
     * SSE streaming completion. Lines are forwarded as httpStreamEvent
     * notifications tagged with the JS-supplied streamId; the call itself
     * resolves once the stream has started (or rejects before any traffic).
     */
    @PluginMethod
    public void httpStream(PluginCall call) {
        final String streamId = call.getString("streamId");
        final String providerId = call.getString("providerId");
        final String url = call.getString("url");
        final String body = call.getString("body", "");
        final String headerName = call.getString("keyHeaderName");
        final String headerPrefix = call.getString("keyHeaderPrefix", "");
        Integer timeoutArg = call.getInt("timeoutMs", DEFAULT_TIMEOUT_MS);
        final int timeoutMs = timeoutArg != null ? timeoutArg : DEFAULT_TIMEOUT_MS;
        final JSObject extra = call.getObject("headers", new JSObject());
        if (streamId == null || streamId.isEmpty()) {
            call.reject("missing streamId", "EBADARG");
            return;
        }
        if (!checkUrlAllowed(call, url)) return;
        if (budgetExhausted()) {
            call.reject("daily budget reached", "BUDGET");
            return;
        }
        String stored = checkedStoredKey(call, providerId);
        if (stored == null) return;
        JSObject started = new JSObject();
        started.put("started", true);
        started.put("streamId", streamId);
        call.resolve(started);
        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                conn = openAuthed(url, "POST", stored, headerName, headerPrefix, extra, timeoutMs);
                conn.setDoOutput(true);
                byte[] payload = (body == null ? "" : body).getBytes(StandardCharsets.UTF_8);
                conn.setFixedLengthStreamingMode(payload.length);
                conn.getOutputStream().write(payload);
                activeStreams.put(streamId, conn);
                int status = conn.getResponseCode();
                JSObject head = new JSObject();
                head.put("streamId", streamId);
                head.put("type", "head");
                head.put("status", status);
                notifyListeners("httpStreamEvent", head, false);
                InputStream in = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
                if (in != null) {
                    java.io.BufferedReader reader = new java.io.BufferedReader(
                            new java.io.InputStreamReader(in, StandardCharsets.UTF_8));
                    String line;
                    while ((line = reader.readLine()) != null) {
                        JSObject ev = new JSObject();
                        ev.put("streamId", streamId);
                        ev.put("type", "line");
                        ev.put("line", line);
                        notifyListeners("httpStreamEvent", ev, false);
                    }
                }
                JSObject done = new JSObject();
                done.put("streamId", streamId);
                done.put("type", "done");
                done.put("status", status);
                notifyListeners("httpStreamEvent", done, false);
            } catch (SocketTimeoutException e) {
                streamError(streamId, "timeout", "timeout");
            } catch (SSLException e) {
                streamError(streamId, "tls", "tls");
            } catch (Exception e) {
                streamError(streamId, "network", "network: " + e.getClass().getSimpleName());
            } finally {
                activeStreams.remove(streamId);
                if (conn != null) conn.disconnect();
            }
        }).start();
    }

    private void streamError(String streamId, String code, String message) {
        JSObject ev = new JSObject();
        ev.put("streamId", streamId);
        ev.put("type", "error");
        ev.put("code", code);
        ev.put("message", message);
        notifyListeners("httpStreamEvent", ev, false);
    }

    @PluginMethod
    public void httpStreamCancel(PluginCall call) {
        String streamId = call.getString("streamId");
        if (streamId != null) {
            HttpURLConnection conn = activeStreams.remove(streamId);
            if (conn != null) {
                try { conn.disconnect(); } catch (Exception ignored) { }
            }
        }
        JSObject result = new JSObject();
        result.put("cancelled", streamId != null);
        call.resolve(result);
    }

    @PluginMethod
    public void budgetGet(PluginCall call) {
        JSObject result = new JSObject();
        result.put("dayTokens", budgetDayTokens());
        result.put("dayCap", budgetDayCap());
        result.put("taskCap", prefs().getLong("budget_task_cap", 0L));
        call.resolve(result);
    }

    @PluginMethod
    public void budgetSetCaps(PluginCall call) {
        Long dayCap = call.getLong("dayCap");
        Long taskCap = call.getLong("taskCap");
        SharedPreferences.Editor e = prefs().edit();
        if (dayCap != null) e.putLong("budget_day_cap", Math.max(0L, dayCap));
        if (taskCap != null) e.putLong("budget_task_cap", Math.max(0L, taskCap));
        e.apply();
        JSObject result = new JSObject();
        result.put("saved", true);
        call.resolve(result);
    }

    @PluginMethod
    public void budgetAddTokens(PluginCall call) {
        Long tokens = call.getLong("tokens");
        long add = tokens != null ? Math.max(0L, tokens) : 0L;
        long now = budgetDayTokens() + add;
        prefs().edit().putLong("budget_day_tokens", now).apply();
        JSObject result = new JSObject();
        result.put("dayTokens", now);
        call.resolve(result);
    }
}
