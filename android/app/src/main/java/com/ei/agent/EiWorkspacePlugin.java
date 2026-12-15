package com.ei.agent;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import androidx.documentfile.provider.DocumentFile;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Storage Access Framework bridge. The owner picks exactly one root; ei may only
 * touch documents inside it. Every path is validated segment by segment here in
 * native code before it is resolved, so a WebView bug cannot escape the root.
 *
 * Copy/move write to a hidden ".ei-part" document first and rename it into place
 * only after the last byte is written and flushed, so a half-written file is
 * never visible under its real name. If the volume disappears mid-copy (USB
 * unplugged) the loop pauses, reports "paused", and either resumes and restarts
 * the copy from scratch or is cancelled — the partial file is deleted either way.
 */
@CapacitorPlugin(name = "EiWorkspace")
public class EiWorkspacePlugin extends Plugin {

    private static final String PREFS = "ei-workspace";
    private static final String KEY_URI = "rootUri";
    private static final String KEY_KIND = "rootKind";
    private static final int MAX_READ_BYTES = 2 * 1024 * 1024;
    private static final String HOME = "ei-home";
    private static final String TRASH = HOME + "/trash";
    private static final String TRASH_INDEX = TRASH + "/index.json";
    private static final String TEMP_PREFIX = ".ei-part.";
    private static final long PAUSE_TIMEOUT_MS = 120_000L;
    private static final int COPY_RESTARTS = 2;

    private volatile boolean copyCancelled = false;
    /** Set by the debug seam only; makes the root look unavailable until then. */
    private volatile long simulateUnavailableUntilMs = 0L;

    // ---------------------------------------------------------------- root ----

    @PluginMethod
    public void pickRoot(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(
            Intent.FLAG_GRANT_READ_URI_PERMISSION
                | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
                | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION
        );
        startActivityForResult(call, intent, "treePicked");
    }

    @ActivityCallback
    public void treePicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("no folder chosen", "CANCELLED");
            return;
        }
        Uri uri = result.getData().getData();
        if (uri == null) {
            call.reject("no folder chosen", "CANCELLED");
            return;
        }
        try {
            getContext()
                .getContentResolver()
                .takePersistableUriPermission(
                    uri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                );
        } catch (SecurityException e) {
            call.reject("the provider did not grant persistent access", "NO_PERSISTENCE");
            return;
        }
        String kind = uri.toString().contains("primary") ? "internal" : "external";
        prefs()
            .edit()
            .putString(KEY_URI, uri.toString())
            .putString(KEY_KIND, kind)
            .apply();
        call.resolve(rootJson());
    }

    @PluginMethod
    public void getRoot(PluginCall call) {
        call.resolve(rootJson());
    }

    @PluginMethod
    public void forgetRoot(PluginCall call) {
        prefs().edit().remove(KEY_URI).remove(KEY_KIND).apply();
        call.resolve();
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Activity.MODE_PRIVATE);
    }

    private JSObject rootJson() {
        JSObject out = new JSObject();
        String uri = prefs().getString(KEY_URI, null);
        if (uri == null) {
            out.put("selected", false);
            return out;
        }
        Uri u = Uri.parse(uri);
        boolean granted = false;
        for (android.content.UriPermission p : getContext()
            .getContentResolver()
            .getPersistedUriPermissions()) {
            if (p.getUri().equals(u) && p.isReadPermission()) {
                granted = true;
                break;
            }
        }
        if (!granted) {
            prefs().edit().remove(KEY_URI).remove(KEY_KIND).apply();
            out.put("selected", false);
            out.put("reason", "permission lost");
            return out;
        }
        DocumentFile root = DocumentFile.fromTreeUri(getContext(), u);
        out.put("selected", true);
        out.put("uri", uri);
        out.put("kind", prefs().getString(KEY_KIND, "internal"));
        out.put("name", root != null ? root.getName() : null);
        out.put("writable", root != null && root.canWrite());
        // A tree uri for a volume root has no child document id of its own.
        out.put("volumeRoot", uri.contains("documentId=primary%3A") || uri.contains("documentId=primary:"));
        return out;
    }

    /**
     * Root facts the UI needs to judge breadth: name, kind, and how many entries
     * already live there. Counting is capped so a huge folder cannot stall the
     * bridge; the caller only needs "many".
     */
    @PluginMethod
    public void inspectRoot(PluginCall call) {
        JSObject out = rootJson();
        if (!out.optBoolean("selected", false)) {
            call.resolve(out);
            return;
        }
        int cap = 500;
        int count = -1;
        try {
            DocumentFile root = root();
            DocumentFile[] children = root.listFiles();
            count = Math.min(children.length, cap);
            out.put("writable", root.canWrite());
        } catch (Exception e) {
            count = -1;
        }
        out.put("entryCount", count);
        call.resolve(out);
    }

    /** Cheap liveness probe used by the UI when it thinks a drive came back. */
    @PluginMethod
    public void rootAvailable(PluginCall call) {
        JSObject out = new JSObject();
        out.put("available", rootIsAvailable());
        call.resolve(out);
    }

    // ------------------------------------------------------------ security ----

    private DocumentFile root() throws SecurityException {
        String uri = prefs().getString(KEY_URI, null);
        if (uri == null) throw new SecurityException("no root selected");
        DocumentFile root = DocumentFile.fromTreeUri(getContext(), Uri.parse(uri));
        if (root == null) throw new SecurityException("root unavailable");
        return root;
    }

    /** Splits and validates a workspace-relative path. Never resolves "..". */
    private String[] segments(String rel) throws SecurityException {
        if (rel == null) throw new SecurityException("missing path");
        if (rel.isEmpty()) return new String[0];
        if (rel.startsWith("/")) throw new SecurityException("absolute path");
        if (rel.indexOf('\\') >= 0) throw new SecurityException("backslash separator");
        if (rel.indexOf('\0') >= 0) throw new SecurityException("nul byte");
        String lower = rel.toLowerCase(Locale.ROOT);
        if (lower.contains("%2e") || lower.contains("%2f") || lower.contains("%5c")) {
            throw new SecurityException("encoded traversal");
        }
        String[] raw = rel.split("/", -1);
        List<String> out = new ArrayList<>();
        for (String s : raw) {
            if (s.isEmpty() || s.equals(".")) continue;
            if (s.equals("..")) throw new SecurityException("escapes root");
            out.add(s);
        }
        return out.toArray(new String[0]);
    }

    private String normalize(String rel) {
        String[] segs = segments(rel);
        return String.join("/", segs);
    }

    private DocumentFile resolve(String rel) throws SecurityException {
        DocumentFile cur = root();
        for (String seg : segments(rel)) {
            cur = cur.findFile(seg);
            if (cur == null) return null;
        }
        return cur;
    }

    private DocumentFile resolveDir(String rel) throws SecurityException {
        DocumentFile dir = resolve(rel);
        if (dir == null || !dir.isDirectory()) throw new SecurityException("not a folder: " + rel);
        return dir;
    }

    private String parentOf(String rel) {
        int i = rel.lastIndexOf('/');
        return i < 0 ? "" : rel.substring(0, i);
    }

    private String nameOf(String rel) {
        int i = rel.lastIndexOf('/');
        return i < 0 ? rel : rel.substring(i + 1);
    }

    private boolean rootIsAvailable() {
        if (System.currentTimeMillis() < simulateUnavailableUntilMs) return false;
        try {
            DocumentFile root = root();
            return root.exists() && root.canRead();
        } catch (Exception e) {
            return false;
        }
    }

    // --------------------------------------------------------------- files ----

    @PluginMethod
    public void list(PluginCall call) {
        String rel = call.getString("path", "");
        try {
            DocumentFile dir = resolveDir(rel);
            List<DocumentFile> children = new ArrayList<>();
            for (DocumentFile f : dir.listFiles()) children.add(f);
            Collections.sort(
                children,
                (a, b) -> {
                    if (a.isDirectory() != b.isDirectory()) return a.isDirectory() ? -1 : 1;
                    String an = a.getName() != null ? a.getName() : "";
                    String bn = b.getName() != null ? b.getName() : "";
                    return an.compareToIgnoreCase(bn);
                }
            );
            JSArray entries = new JSArray();
            for (DocumentFile f : children) {
                JSObject o = new JSObject();
                o.put("name", f.getName());
                o.put("path", rel.isEmpty() ? f.getName() : rel + "/" + f.getName());
                o.put("isDirectory", f.isDirectory());
                o.put("size", f.length());
                o.put("lastModified", f.lastModified());
                entries.put(o);
            }
            JSObject ret = new JSObject();
            ret.put("path", rel);
            ret.put("entries", entries);
            call.resolve(ret);
        } catch (SecurityException e) {
            call.reject("SECURITY_VIOLATION: " + e.getMessage(), "SECURITY_VIOLATION");
        } catch (Exception e) {
            call.reject("list failed: " + e.getMessage(), rootIsAvailable() ? "EIO" : "EUNAVAILABLE");
        }
    }

    @PluginMethod
    public void readText(PluginCall call) {
        String rel = call.getString("path");
        try {
            DocumentFile f = resolve(rel);
            if (f == null || !f.isFile()) {
                call.reject("not a file", "ENOENT");
                return;
            }
            InputStream in = getContext().getContentResolver().openInputStream(f.getUri());
            if (in == null) {
                call.reject("cannot open", "EIO");
                return;
            }
            byte[] buf = new byte[8192];
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            int n;
            int total = 0;
            while ((n = in.read(buf)) > 0) {
                total += n;
                if (total > MAX_READ_BYTES) {
                    in.close();
                    call.reject("file larger than 2 MiB", "ETOOBIG");
                    return;
                }
                out.write(buf, 0, n);
            }
            in.close();
            JSObject ret = new JSObject();
            ret.put("path", rel);
            ret.put("text", new String(out.toByteArray(), StandardCharsets.UTF_8));
            call.resolve(ret);
        } catch (SecurityException e) {
            call.reject("SECURITY_VIOLATION: " + e.getMessage(), "SECURITY_VIOLATION");
        } catch (Exception e) {
            call.reject("read failed: " + e.getMessage(), "EIO");
        }
    }

    @PluginMethod
    public void writeText(PluginCall call) {
        String rel = call.getString("path");
        String text = call.getString("content", "");
        try {
            String[] segs = segments(rel);
            if (segs.length == 0) throw new SecurityException("cannot write the root");
            String name = segs[segs.length - 1];
            String norm = String.join("/", segs);
            DocumentFile parent = resolveDir(parentOf(norm));
            DocumentFile file = parent.findFile(name);
            if (file == null) {
                file = parent.createFile(mimeFor(name), name);
            }
            if (file == null) {
                call.reject("could not create file", "EIO");
                return;
            }
            OutputStream os = getContext().getContentResolver().openOutputStream(file.getUri(), "wt");
            if (os == null) {
                call.reject("could not open for writing", "EIO");
                return;
            }
            os.write(text.getBytes(StandardCharsets.UTF_8));
            os.close();
            JSObject ret = new JSObject();
            ret.put("path", rel);
            ret.put("bytes", text.getBytes(StandardCharsets.UTF_8).length);
            call.resolve(ret);
        } catch (SecurityException e) {
            call.reject("SECURITY_VIOLATION: " + e.getMessage(), "SECURITY_VIOLATION");
        } catch (Exception e) {
            call.reject("write failed: " + e.getMessage(), "EIO");
        }
    }

    private String mimeFor(String name) {
        String lower = name.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".md") || lower.endsWith(".txt")) return "text/plain";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        return "application/octet-stream";
    }

    @PluginMethod
    public void mkdir(PluginCall call) {
        String rel = call.getString("path");
        try {
            String[] segs = segments(rel);
            if (segs.length == 0) throw new SecurityException("cannot create the root");
            DocumentFile parent = root();
            for (int i = 0; i < segs.length - 1; i++) {
                DocumentFile next = parent.findFile(segs[i]);
                if (next == null) next = parent.createDirectory(segs[i]);
                if (next == null) throw new SecurityException("cannot create " + segs[i]);
                parent = next;
            }
            DocumentFile dir = parent.findFile(segs[segs.length - 1]);
            if (dir == null) dir = parent.createDirectory(segs[segs.length - 1]);
            if (dir == null) {
                call.reject("mkdir failed", "EIO");
                return;
            }
            JSObject ret = new JSObject();
            ret.put("path", rel);
            call.resolve(ret);
        } catch (SecurityException e) {
            call.reject("SECURITY_VIOLATION: " + e.getMessage(), "SECURITY_VIOLATION");
        }
    }

    @PluginMethod
    public void rename(PluginCall call) {
        String rel = call.getString("path");
        String newName = call.getString("name");
        try {
            if (newName == null || newName.isEmpty() || newName.contains("/") || newName.equals("..")) {
                throw new SecurityException("bad name");
            }
            DocumentFile f = resolve(rel);
            if (f == null) {
                call.reject("not found", "ENOENT");
                return;
            }
            if (!f.renameTo(newName)) {
                call.reject("rename refused by provider", "EIO");
                return;
            }
            JSObject ret = new JSObject();
            ret.put("path", rel);
            ret.put("name", newName);
            call.resolve(ret);
        } catch (SecurityException e) {
            call.reject("SECURITY_VIOLATION: " + e.getMessage(), "SECURITY_VIOLATION");
        }
    }

    @PluginMethod
    public void initHome(PluginCall call) {
        try {
            DocumentFile root = root();
            DocumentFile home = root.findFile(HOME);
            if (home == null) home = root.createDirectory(HOME);
            if (home == null) {
                call.reject("cannot create ei-home", "EIO");
                return;
            }
            JSArray subs = new JSArray();
            for (String sub : new String[] { "brain", "library", "traces", "canopy", "trash" }) {
                if (home.findFile(sub) == null) home.createDirectory(sub);
                subs.put(sub);
            }
            JSObject ret = new JSObject();
            ret.put("path", HOME);
            ret.put("subfolders", subs);
            call.resolve(ret);
        } catch (SecurityException e) {
            call.reject("SECURITY_VIOLATION: " + e.getMessage(), "SECURITY_VIOLATION");
        }
    }

    // -------------------------------------------------------------- copy -------

    @PluginMethod
    public void cancelCopy(PluginCall call) {
        copyCancelled = true;
        call.resolve();
    }

    /**
     * Copy one document (file or folder) with progress. Blocks the calling
     * thread until done, so it runs on its own thread. Conflicts are reported as
     * ECONFLICT instead of overwriting; the UI must ask first.
     */
    @PluginMethod
    public void copy(PluginCall call) {
        final String from = call.getString("from");
        final String to = call.getString("to");
        final String copyId = call.getString("copyId", "copy");
        final boolean overwrite = Boolean.TRUE.equals(call.getBoolean("overwrite", false));
        final boolean move = Boolean.TRUE.equals(call.getBoolean("move", false));
        copyCancelled = false;
        new Thread(() -> transfer(call, from, to, copyId, overwrite, move)).start();
    }

    private void transfer(PluginCall call, String from, String to, String copyId, boolean overwrite, boolean move) {
        try {
            DocumentFile src = resolve(from);
            if (src == null) {
                call.reject("source not found", "ENOENT");
                return;
            }
            String destRel = normalize(to);
            String destName = nameOf(destRel);
            if (destRel.isEmpty()) throw new SecurityException("bad destination");
            DocumentFile parent = resolveDir(parentOf(destRel));
            DocumentFile existing = parent.findFile(destName);
            if (existing != null && !overwrite) {
                JSObject conflict = new JSObject();
                conflict.put("state", "conflict");
                conflict.put("copyId", copyId);
                conflict.put("conflict", true);
                conflict.put("to", destRel);
                conflict.put("name", destName);
                call.reject("destination already exists", "ECONFLICT");
                notifyListeners("copyState", conflict);
                return;
            }
            long total = sizeOf(src);
            long[] done = new long[] { 0 };
            // Fresh copy into a hidden temp document, then rename into place. The
            // holder lets the pause path delete and recreate the temp document so
            // no partial file ever sits in the destination folder.
            String tempName = TEMP_PREFIX + System.currentTimeMillis() + "-" + destName;
            DocumentFile[] temp = new DocumentFile[] { createDocument(parent, tempName, src.isDirectory()) };
            try {
                if (!copyInto(src, parent, tempName, temp, copyId, total, done)) {
                    if (temp[0] != null) deleteTree(temp[0], true);
                    emitState(copyId, "cancelled", done[0], total);
                    JSObject cancelled = new JSObject();
                    cancelled.put("cancelled", true);
                    cancelled.put("bytes", done[0]);
                    call.resolve(cancelled);
                    return;
                }
                if (existing != null) deleteTree(existing, true);
                if (!temp[0].renameTo(destName)) {
                    call.reject("could not finalise the copy", "EIO");
                    return;
                }
                if (move) {
                    deleteTree(src, true);
                }
                emitState(copyId, "done", done[0], total);
                JSObject ret = new JSObject();
                ret.put("cancelled", false);
                ret.put("bytes", done[0]);
                ret.put("to", destRel);
                ret.put("moved", move);
                call.resolve(ret);
            } catch (Exception e) {
                if (temp[0] != null) deleteTree(temp[0], true);
                throw e;
            }
        } catch (SecurityException e) {
            call.reject("SECURITY_VIOLATION: " + e.getMessage(), "SECURITY_VIOLATION");
        } catch (UnavailableException e) {
            emitState(copyId, "failed", 0, 0);
            call.reject("external drive disconnected", "EUNAVAILABLE");
        } catch (Exception e) {
            emitState(copyId, "failed", 0, 0);
            call.reject("copy failed: " + e.getMessage(), "EIO");
        }
    }

    private DocumentFile createDocument(DocumentFile parent, String name, boolean directory) throws Exception {
        DocumentFile f = directory
            ? parent.createDirectory(name)
            : parent.createFile(mimeFor(name), name);
        if (f == null) throw new IOException("could not create " + name);
        return f;
    }

    private long sizeOf(DocumentFile f) {
        if (f.isFile()) return f.length();
        long sum = 0;
        for (DocumentFile c : f.listFiles()) sum += sizeOf(c);
        return sum;
    }

    /**
     * Recursively copies src into the already-created dest document.
     * Returns false only when cancelled. Throws UnavailableException when the
     * volume stays gone past the pause window, and IOException otherwise.
     */
    private boolean copyInto(
        DocumentFile src,
        DocumentFile parent,
        String tempName,
        DocumentFile[] temp,
        String copyId,
        long total,
        long[] done
    ) throws Exception {
        int restarts = 0;
        while (true) {
            try {
                copyIntoOnce(src, temp[0], copyId, total, done);
                return !copyCancelled;
            } catch (IOException e) {
                if (copyCancelled) return false;
                if (rootIsAvailable()) throw e;
                if (restarts++ >= COPY_RESTARTS) throw new UnavailableException();
                // Remove the partial temp document entirely: while paused there is
                // no ei file at all, partial or complete, under any name.
                if (temp[0] != null) deleteTree(temp[0], true);
                temp[0] = null;
                emitState(copyId, "paused", done[0], total);
                if (!waitForRoot()) {
                    if (copyCancelled) return false;
                    throw new UnavailableException();
                }
                temp[0] = createDocument(parent, tempName, src.isDirectory());
                done[0] = 0;
                emitState(copyId, "resumed", done[0], total);
            }
        }
    }

    private void copyIntoOnce(DocumentFile src, DocumentFile dest, String copyId, long total, long[] done)
        throws Exception {
        if (src.isDirectory()) {
            for (DocumentFile child : src.listFiles()) {
                String name = child.getName();
                if (name == null) continue;
                DocumentFile target = dest.findFile(name);
                if (target == null) target = createDocument(dest, name, child.isDirectory());
                copyIntoOnce(child, target, copyId, total, done);
            }
            return;
        }
        try (
            InputStream in = getContext().getContentResolver().openInputStream(src.getUri());
            OutputStream out = getContext().getContentResolver().openOutputStream(dest.getUri(), "wt")
        ) {
            if (in == null || out == null) throw new IOException("stream unavailable");
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) {
                if (copyCancelled) return;
                if (System.currentTimeMillis() < simulateUnavailableUntilMs) {
                    throw new IOException("simulated unavailable root");
                }
                out.write(buf, 0, n);
                done[0] += n;
                emitProgress(copyId, done[0], total);
            }
            out.flush();
        }
    }

    private boolean waitForRoot() {
        long deadline = System.currentTimeMillis() + PAUSE_TIMEOUT_MS;
        while (System.currentTimeMillis() < deadline) {
            if (copyCancelled) return false;
            if (rootIsAvailable()) return true;
            try {
                Thread.sleep(400);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return false;
            }
        }
        return false;
    }

    private void emitProgress(String copyId, long done, long total) {
        JSObject p = new JSObject();
        p.put("copyId", copyId);
        p.put("bytes", done);
        p.put("total", total);
        p.put("percent", total > 0 ? (int) Math.min(100, done * 100 / total) : 0);
        notifyListeners("copyProgress", p);
    }

    private void emitState(String copyId, String state, long done, long total) {
        JSObject p = new JSObject();
        p.put("copyId", copyId);
        p.put("state", state);
        p.put("bytes", done);
        p.put("total", total);
        notifyListeners("copyState", p);
    }

    private void deleteChildren(DocumentFile dir) {
        for (DocumentFile child : dir.listFiles()) child.delete();
    }

    private void deleteTree(DocumentFile f, boolean includeSelf) {
        if (f.isDirectory()) {
            for (DocumentFile child : f.listFiles()) deleteTree(child, true);
        }
        if (includeSelf) f.delete();
    }

    static class UnavailableException extends Exception {}

    // ------------------------------------------------------------- trash ------

    private JSONArray readIndex() {
        try {
            DocumentFile idx = resolve(TRASH_INDEX);
            if (idx == null || !idx.isFile()) return new JSONArray();
            InputStream in = getContext().getContentResolver().openInputStream(idx.getUri());
            if (in == null) return new JSONArray();
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            in.close();
            String text = new String(out.toByteArray(), StandardCharsets.UTF_8).trim();
            return text.isEmpty() ? new JSONArray() : new JSONArray(text);
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    private void writeIndex(JSONArray arr) throws Exception {
        DocumentFile trash = resolveDir(TRASH);
        DocumentFile idx = trash.findFile("index.json");
        if (idx == null) idx = trash.createFile("application/json", "index.json");
        if (idx == null) throw new IOException("cannot write the trash index");
        OutputStream os = getContext().getContentResolver().openOutputStream(idx.getUri(), "wt");
        if (os == null) throw new IOException("cannot open the trash index");
        os.write(arr.toString().getBytes(StandardCharsets.UTF_8));
        os.close();
    }

    private DocumentFile ensureTrash() throws Exception {
        DocumentFile home = root().findFile(HOME);
        if (home == null) home = root().createDirectory(HOME);
        DocumentFile trash = home != null ? home.findFile("trash") : null;
        if (trash == null && home != null) trash = home.createDirectory("trash");
        if (trash == null) throw new IOException("cannot create trash");
        return trash;
    }

    private String trashIdFor(DocumentFile src) {
        String base = src.getName() != null ? src.getName() : "item";
        base = base.replace("/", "_").replace("\\", "_");
        return System.currentTimeMillis() + "-" + base;
    }

    /** Moves a file or a whole folder into ei-home/trash and records it in the index. */
    @PluginMethod
    public void trash(PluginCall call) {
        String rel = call.getString("path");
        try {
            String norm = normalize(rel);
            if (norm.isEmpty()) throw new SecurityException("cannot trash the root");
            if (norm.equals(HOME) || norm.startsWith(HOME + "/")) {
                throw new SecurityException("cannot trash ei's own home");
            }
            DocumentFile src = resolve(norm);
            if (src == null) {
                call.reject("not found", "ENOENT");
                return;
            }
            DocumentFile trash = ensureTrash();
            String id = trashIdFor(src);
            // Trash and restore are not cancellable operations: clear the flag so a
            // cancel from an earlier copy can never silently truncate this one.
            copyCancelled = false;
            boolean isDir = src.isDirectory();
            DocumentFile dest = createDocument(trash, id, isDir);
            long total = sizeOf(src);
            long[] moved = new long[] { 0 };
            if (isDir) {
                copyIntoOnce(src, dest, "trash", total, moved);
            } else {
                copyFile(src, dest);
                moved[0] = src.length();
            }
            if (copyCancelled || moved[0] == 0 && total > 0) {
                deleteTree(dest, true);
                call.reject("the copy into trash was incomplete", "EIO");
                return;
            }
            long bytes = moved[0];
            boolean deleted = deleteTreeConfirmed(src);
            if (!deleted) {
                deleteTree(dest, true);
                call.reject("the item could not be removed after copying to trash", "EIO");
                return;
            }
            JSONArray index = readIndex();
            JSONObject entry = new JSONObject();
            entry.put("id", id);
            entry.put("name", src.getName());
            entry.put("kind", isDir ? "directory" : "file");
            entry.put("originalPath", norm);
            entry.put("trashedAt", System.currentTimeMillis());
            entry.put("bytes", bytes);
            index.put(entry);
            writeIndex(index);
            JSObject ret = new JSObject();
            ret.put("trashed", true);
            ret.put("id", id);
            ret.put("kind", isDir ? "directory" : "file");
            ret.put("to", TRASH + "/" + id);
            ret.put("path", norm);
            call.resolve(ret);
        } catch (SecurityException e) {
            call.reject("SECURITY_VIOLATION: " + e.getMessage(), "SECURITY_VIOLATION");
        } catch (Exception e) {
            call.reject("trash failed: " + e.getMessage(), "EIO");
        }
    }

    private void copyFile(DocumentFile src, DocumentFile dest) throws Exception {
        try (
            InputStream in = getContext().getContentResolver().openInputStream(src.getUri());
            OutputStream out = getContext().getContentResolver().openOutputStream(dest.getUri(), "wt")
        ) {
            if (in == null || out == null) throw new IOException("stream unavailable");
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            out.flush();
        }
    }

    private boolean deleteTreeConfirmed(DocumentFile f) {
        if (f.isDirectory()) {
            for (DocumentFile child : f.listFiles()) deleteTreeConfirmed(child);
        }
        return f.delete();
    }

    /** Lists what is in the trash, merging the index with unindexed leftovers. */
    @PluginMethod
    public void trashList(PluginCall call) {
        try {
            JSArray entries = new JSArray();
            JSONArray index = readIndex();
            java.util.Map<String, JSONObject> byId = new java.util.HashMap<>();
            for (int i = 0; i < index.length(); i++) {
                JSONObject e = index.optJSONObject(i);
                if (e != null) byId.put(e.optString("id", ""), e);
            }
            DocumentFile trash = resolve(TRASH);
            if (trash != null && trash.isDirectory()) {
                for (DocumentFile f : trash.listFiles()) {
                    String name = f.getName();
                    if (name == null || name.equals("index.json")) continue;
                    JSObject o = entryJson(name, f.isDirectory() ? "directory" : "file", f.length(), byId.get(name));
                    entries.put(o);
                }
            }
            JSObject ret = new JSObject();
            ret.put("entries", entries);
            call.resolve(ret);
        } catch (SecurityException e) {
            call.reject("SECURITY_VIOLATION: " + e.getMessage(), "SECURITY_VIOLATION");
        } catch (Exception e) {
            call.reject("trash list failed: " + e.getMessage(), "EIO");
        }
    }

    private JSObject entryJson(String id, String kind, long bytes, JSONObject meta) {
        JSObject o = new JSObject();
        o.put("id", id);
        o.put("kind", kind);
        o.put("bytes", bytes);
        if (meta != null) {
            o.put("name", meta.optString("name", id));
            o.put("originalPath", meta.optString("originalPath", ""));
            o.put("trashedAt", meta.optLong("trashedAt", 0));
            // SAF reports a meaningless size for a directory, so trust the byte
            // count recorded when the item was actually copied into the trash.
            o.put("bytes", meta.optLong("bytes", bytes));
            o.put("indexed", true);
        } else {
            o.put("name", id);
            o.put("originalPath", "");
            o.put("trashedAt", 0);
            o.put("indexed", false);
        }
        return o;
    }

    /**
     * A trash item may only ever be touched by its bare id, and the resolved
     * document must live directly inside ei-home/trash. Everything else is a
     * security violation, not an error.
     */
    private DocumentFile resolveTrashItem(String id) throws SecurityException {
        if (id == null || id.isEmpty() || id.contains("/") || id.contains("\\") || id.equals("..")
            || id.equals("index.json")) {
            throw new SecurityException("bad trash id");
        }
        String rel = TRASH + "/" + id;
        String norm = normalize(rel);
        if (!norm.startsWith(TRASH + "/")) throw new SecurityException("outside the trash");
        DocumentFile item = resolve(norm);
        if (item == null) throw new SecurityException("trash item not found");
        return item;
    }

    @PluginMethod
    public void restore(PluginCall call) {
        String id = call.getString("id");
        try {
            DocumentFile item = resolveTrashItem(id);
            JSONArray index = readIndex();
            String original = null;
            for (int i = 0; i < index.length(); i++) {
                JSONObject e = index.optJSONObject(i);
                if (e != null && id.equals(e.optString("id"))) {
                    original = e.optString("originalPath", null);
                    break;
                }
            }
            String target = call.getString("to", original);
            if (target == null || target.isEmpty()) {
                call.reject("this item has no recorded original location", "EORIGIN");
                return;
            }
            String destRel = normalize(target);
            if (destRel.startsWith(TRASH + "/") || destRel.equals(TRASH)) {
                throw new SecurityException("cannot restore into the trash");
            }
            DocumentFile parent = resolveDir(parentOf(destRel));
            String destName = nameOf(destRel);
            if (parent.findFile(destName) != null) {
                call.reject("something already exists at " + destRel, "ECONFLICT");
                return;
            }
            copyCancelled = false;
            boolean isDir = item.isDirectory();
            long total = sizeOf(item);
            long[] moved = new long[] { 0 };
            DocumentFile dest = createDocument(parent, destName, isDir);
            copyIntoOnce(item, dest, "restore", total, moved);
            if (copyCancelled || moved[0] == 0 && total > 0) {
                deleteTree(dest, true);
                call.reject("the restore was incomplete, nothing was removed from the trash", "EIO");
                return;
            }
            deleteTree(item, true);
            JSONArray next = new JSONArray();
            for (int i = 0; i < index.length(); i++) {
                JSONObject e = index.optJSONObject(i);
                if (e == null || !id.equals(e.optString("id"))) next.put(e);
            }
            writeIndex(next);
            JSObject ret = new JSObject();
            ret.put("restored", true);
            ret.put("id", id);
            ret.put("to", destRel);
            ret.put("bytes", moved[0]);
            call.resolve(ret);
        } catch (SecurityException e) {
            call.reject("SECURITY_VIOLATION: " + e.getMessage(), "SECURITY_VIOLATION");
        } catch (Exception e) {
            call.reject("restore failed: " + e.getMessage(), "EIO");
        }
    }

    /** Permanent delete. The UI must confirm first; the id is re-validated here. */
    @PluginMethod
    public void purge(PluginCall call) {
        String id = call.getString("id");
        try {
            if (!Boolean.TRUE.equals(call.getBoolean("confirm", false))) {
                call.reject("purge requires explicit confirmation", "ECONFIRM");
                return;
            }
            DocumentFile item = resolveTrashItem(id);
            boolean ok = deleteTreeConfirmed(item);
            JSONArray index = readIndex();
            JSONArray next = new JSONArray();
            for (int i = 0; i < index.length(); i++) {
                JSONObject e = index.optJSONObject(i);
                if (e == null || !id.equals(e.optString("id"))) next.put(e);
            }
            writeIndex(next);
            JSObject ret = new JSObject();
            ret.put("purged", ok);
            ret.put("id", id);
            call.resolve(ret);
        } catch (SecurityException e) {
            call.reject("SECURITY_VIOLATION: " + e.getMessage(), "SECURITY_VIOLATION");
        } catch (Exception e) {
            call.reject("purge failed: " + e.getMessage(), "EIO");
        }
    }

    @PluginMethod
    public void delete(PluginCall call) {
        String rel = call.getString("path");
        try {
            DocumentFile f = resolve(rel);
            if (f == null) {
                call.reject("not found", "ENOENT");
                return;
            }
            boolean ok = f.delete();
            if (ok) {
                JSObject retOk = new JSObject();
                retOk.put("deleted", true);
                retOk.put("path", rel);
                call.resolve(retOk);
                return;
            }
            JSObject ret = new JSObject();
            ret.put("deleted", ok);
            ret.put("path", rel);
            call.resolve(ret);
        } catch (SecurityException e) {
            call.reject("SECURITY_VIOLATION: " + e.getMessage(), "SECURITY_VIOLATION");
        }
    }

    // -------------------------------------------------------- debug seam ------

    /**
     * Twin-build only: make the root look unavailable for N seconds so the pause
     * path can be exercised without unplugging a real drive. Inert in release.
     */
    @PluginMethod
    public void debugSimulateUnavailable(PluginCall call) {
        if (!BuildConfig.DEBUG) {
            call.reject("debug seam is not available in this build", "EUNSUPPORTED");
            return;
        }
        int seconds = call.getInt("seconds", 5);
        simulateUnavailableUntilMs = System.currentTimeMillis() + Math.max(0, seconds) * 1000L;
        JSObject ret = new JSObject();
        ret.put("available", false);
        ret.put("seconds", seconds);
        call.resolve(ret);
    }
}
