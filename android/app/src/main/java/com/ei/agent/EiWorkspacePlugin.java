package com.ei.agent;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.provider.DocumentsContract;
import androidx.activity.result.ActivityResult;
import androidx.documentfile.provider.DocumentFile;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.json.JSONObject;

/**
 * Storage Access Framework bridge. The owner picks exactly one root; ei may only
 * touch documents inside it. Every path is validated segment by segment here in
 * native code before it is resolved, so a WebView bug cannot escape the root.
 */
@CapacitorPlugin(name = "EiWorkspace")
public class EiWorkspacePlugin extends Plugin {

    private static final String PREFS = "ei-workspace";
    private static final String KEY_URI = "rootUri";
    private static final String KEY_KIND = "rootKind";
    private static final int MAX_READ_BYTES = 2 * 1024 * 1024;

    private volatile boolean copyCancelled = false;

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
        return out;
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
        String lower = rel.toLowerCase(java.util.Locale.ROOT);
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
            DocumentFile parent;
            String name;
            String[] segs = segments(rel);
            if (segs.length == 0) throw new SecurityException("cannot write the root");
            name = segs[segs.length - 1];
            StringBuilder parentRel = new StringBuilder();
            for (int i = 0; i < segs.length - 1; i++) {
                if (i > 0) parentRel.append('/');
                parentRel.append(segs[i]);
            }
            parent = resolveDir(parentRel.toString());
            DocumentFile file = parent.findFile(name);
            if (file == null) {
                String mime = name.endsWith(".json") ? "application/json"
                    : name.endsWith(".md") || name.endsWith(".txt") ? "text/plain"
                    : "application/octet-stream";
                file = parent.createFile(mime, name);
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
            DocumentFile home = root.findFile("ei-home");
            if (home == null) home = root.createDirectory("ei-home");
            if (home == null) {
                call.reject("cannot create ei-home", "EIO");
                return;
            }
            for (String sub : new String[] { "brain", "library", "traces", "canopy", "trash" }) {
                if (home.findFile(sub) == null) home.createDirectory(sub);
            }
            JSObject ret = new JSObject();
            ret.put("path", "ei-home");
            ret.put("subfolders", new JSArray().put("brain").put("library").put("traces").put("canopy").put("trash"));
            call.resolve(ret);
        } catch (SecurityException e) {
            call.reject("SECURITY_VIOLATION: " + e.getMessage(), "SECURITY_VIOLATION");
        }
    }

    @PluginMethod
    public void cancelCopy(PluginCall call) {
        copyCancelled = true;
        call.resolve();
    }

    /**
     * Copy with progress notifications. Runs on a background thread; cancelCopy
     * sets a flag the loop checks between 64 KiB chunks.
     */
    @PluginMethod
    public void copy(PluginCall call) {
        final String from = call.getString("from");
        final String to = call.getString("to");
        final String copyId = call.getString("copyId", "copy");
        copyCancelled = false;
        new Thread(() -> {
            try {
                DocumentFile src = resolve(from);
                if (src == null || !src.isFile()) {
                    call.reject("source is not a file", "ENOENT");
                    return;
                }
                String[] segs = segments(to);
                if (segs.length == 0) throw new SecurityException("bad destination");
                StringBuilder parentRel = new StringBuilder();
                for (int i = 0; i < segs.length - 1; i++) {
                    if (i > 0) parentRel.append('/');
                    parentRel.append(segs[i]);
                }
                DocumentFile parent = resolveDir(parentRel.toString());
                DocumentFile dest = parent.createFile("application/octet-stream", segs[segs.length - 1]);
                if (dest == null) {
                    call.reject("cannot create destination", "EIO");
                    return;
                }
                long total = src.length();
                long done = 0;
                try (
                    InputStream in = getContext().getContentResolver().openInputStream(src.getUri());
                    OutputStream out = getContext().getContentResolver().openOutputStream(dest.getUri(), "wt")
                ) {
                    if (in == null || out == null) throw new SecurityException("stream unavailable");
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        if (copyCancelled) {
                            dest.delete();
                            JSObject cancelled = new JSObject();
                            cancelled.put("cancelled", true);
                            cancelled.put("bytes", done);
                            call.resolve(cancelled);
                            return;
                        }
                        out.write(buf, 0, n);
                        done += n;
                        JSObject p = new JSObject();
                        p.put("copyId", copyId);
                        p.put("bytes", done);
                        p.put("total", total);
                        p.put("percent", total > 0 ? (int) (done * 100 / total) : 100);
                        notifyListeners("copyProgress", p);
                    }
                }
                JSObject ret = new JSObject();
                ret.put("cancelled", false);
                ret.put("bytes", done);
                ret.put("to", to);
                call.resolve(ret);
            } catch (SecurityException e) {
                call.reject("SECURITY_VIOLATION: " + e.getMessage(), "SECURITY_VIOLATION");
            } catch (Exception e) {
                call.reject("copy failed: " + e.getMessage(), "EIO");
            }
        }).start();
    }

    /** Moves a file into ei-home/trash with a timestamped name, then deletes it. */
    @PluginMethod
    public void trash(PluginCall call) {
        String rel = call.getString("path");
        try {
            DocumentFile src = resolve(rel);
            if (src == null || !src.isFile()) {
                call.reject("only files can be trashed right now", "EUNSUPPORTED");
                return;
            }
            DocumentFile root = root();
            DocumentFile home = root.findFile("ei-home");
            if (home == null) home = root.createDirectory("ei-home");
            DocumentFile trash = home != null ? home.findFile("trash") : null;
            if (trash == null && home != null) trash = home.createDirectory("trash");
            if (trash == null) {
                call.reject("cannot create trash", "EIO");
                return;
            }
            String name = src.getName() != null ? src.getName() : "file";
            String safeName = name.replace("/", "_");
            String destName = System.currentTimeMillis() + "-" + safeName;
            DocumentFile dest = trash.createFile("application/octet-stream", destName);
            if (dest == null) {
                call.reject("cannot create trash copy", "EIO");
                return;
            }
            try (
                InputStream in = getContext().getContentResolver().openInputStream(src.getUri());
                OutputStream out = getContext().getContentResolver().openOutputStream(dest.getUri(), "wt")
            ) {
                if (in == null || out == null) throw new SecurityException("stream unavailable");
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            }
            boolean deleted = src.delete();
            JSObject ret = new JSObject();
            ret.put("trashed", deleted);
            ret.put("to", "ei-home/trash/" + destName);
            ret.put("path", rel);
            call.resolve(ret);
        } catch (SecurityException e) {
            call.reject("SECURITY_VIOLATION: " + e.getMessage(), "SECURITY_VIOLATION");
        } catch (Exception e) {
            call.reject("trash failed: " + e.getMessage(), "EIO");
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
}
