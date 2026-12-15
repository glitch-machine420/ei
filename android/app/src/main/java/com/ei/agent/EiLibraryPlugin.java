package com.ei.agent;

import android.content.Context;
import androidx.work.BackoffPolicy;
import androidx.work.Constraints;
import androidx.work.Data;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.concurrent.TimeUnit;
import org.json.JSONObject;

/**
 * Library native bridge: one-hop native HTTP (never WebView), cookie-free,
 * redirects unfollowed; plus WorkManager deferred retry and result draining.
 */
@CapacitorPlugin(name = "EiLibrary")
public class EiLibraryPlugin extends Plugin {

    @PluginMethod
    public void fetchOnce(PluginCall call) {
        final String url = call.getString("url");
        final int maxBytes = call.getInt("maxBytes", 2 * 1024 * 1024);
        final int timeoutMs = call.getInt("timeoutMs", 10_000);
        if (url == null) {
            call.reject("missing url", "EINVALID");
            return;
        }
        new Thread(() -> {
            try {
                JSONObject res = EiFetch.fetchOnce(url, maxBytes, timeoutMs);
                call.resolve(toJs(res));
            } catch (EiFetch.BlockedException e) {
                call.reject(e.getMessage(), "EBLOCKED");
            } catch (Exception e) {
                call.reject("network: " + EiFetch.describeError(e), "ENETWORK");
            }
        }).start();
    }

    private JSObject toJs(JSONObject o) {
        JSObject out = new JSObject();
        out.put("status", o.optInt("status", 0));
        out.put("location", o.isNull("location") ? null : o.optString("location", null));
        out.put("contentType", o.isNull("contentType") ? null : o.optString("contentType", null));
        out.put("body", o.optString("body", ""));
        out.put("bytes", o.optLong("bytes", 0));
        out.put("finalUrl", o.optString("finalUrl", ""));
        out.put("timeout", o.optBoolean("timeout", false));
        return out;
    }

    /** Schedules a deferred retry under WorkManager: charging, unmetered, battery >20%. */
    @PluginMethod
    public void scheduleFetch(PluginCall call) {
        String url = call.getString("url");
        String itemId = call.getString("itemId");
        if (url == null || itemId == null) {
            call.reject("missing url or itemId", "EINVALID");
            return;
        }
        try {
            EiFetch.validate(url);
        } catch (Exception e) {
            call.reject(e.getMessage(), "EBLOCKED");
            return;
        }
        Constraints constraints = new Constraints.Builder()
            .setRequiresCharging(true)
            .setRequiredNetworkType(NetworkType.UNMETERED)
            .setRequiresBatteryNotLow(true)
            .build();
        Data input = new Data.Builder().putString("url", url).putString("itemId", itemId).build();
        OneTimeWorkRequest req = new OneTimeWorkRequest.Builder(EiLibraryFetchWorker.class)
            .setConstraints(constraints)
            .setInputData(input)
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
            .build();
        WorkManager.getInstance(getContext()).enqueueUniqueWork(
            "ei-library-" + itemId, ExistingWorkPolicy.REPLACE, req
        );
        JSObject ret = new JSObject();
        ret.put("scheduled", true);
        call.resolve(ret);
    }

    /** Returns worker results written to app-private files and deletes them. */
    @PluginMethod
    public void drainResults(PluginCall call) {
        JSArray arr = new JSArray();
        try {
            File dir = new File(getContext().getFilesDir(), "ei-library/results");
            File[] files = dir.listFiles();
            if (files != null) {
                for (File f : files) {
                    if (!f.isFile() || !f.getName().endsWith(".json")) continue;
                    try {
                        String text = new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8);
                        arr.put(new JSONObject(text));
                    } catch (Exception ignored) {
                    }
                    //noinspection ResultOfMethodCallIgnored
                    f.delete();
                }
            }
        } catch (Exception e) {
            call.reject("drain failed: " + e.getMessage(), "EIO");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("results", arr);
        call.resolve(ret);
    }
}
