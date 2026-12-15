package com.ei.agent;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.BatteryManager;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.net.URL;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONObject;

/**
 * Deferred library fetch worker (E4a T3): charging + unmetered constraints from
 * WorkManager, battery above 20% checked here, at most 3 attempts, then a
 * terminal failed result for the JS store to drain.
 */
public class EiLibraryFetchWorker extends Worker {
    private static final String PREFS = "ei-library-worker";
    private static final int MAX_ATTEMPTS = 3;
    private static final int MAX_BYTES = 2 * 1024 * 1024;
    private static final int TIMEOUT_MS = 10_000;

    public EiLibraryFetchWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @Override
    public Result doWork() {
        String url = getInputData().getString("url");
        String itemId = getInputData().getString("itemId");
        if (url == null || itemId == null) return Result.failure();
        SharedPreferences prefs = getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        int attempts = prefs.getInt("attempts-" + itemId, 0);

        BatteryManager bm = (BatteryManager) getApplicationContext().getSystemService(Context.BATTERY_SERVICE);
        int capacity = bm != null ? bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY) : -1;
        if (capacity >= 0 && capacity < 20) {
            return retryOrFail(prefs, itemId, attempts, "battery below 20%");
        }

        try {
            String current = url;
            Set<String> seen = new HashSet<>();
            seen.add(current);
            for (int hop = 0; hop <= 5; hop++) {
                JSONObject res = EiFetch.fetchOnce(current, MAX_BYTES, TIMEOUT_MS);
                int status = res.optInt("status", 0);
                if (res.optBoolean("timeout", false)) {
                    return retryOrFail(prefs, itemId, attempts, "timeout");
                }
                if (status >= 300 && status < 400) {
                    String loc = res.isNull("location") ? null : res.optString("location", null);
                    if (loc == null || hop == 5) {
                        return retryOrFail(prefs, itemId, attempts, "too many redirects");
                    }
                    String next = new URL(new URL(current), loc).toString();
                    EiFetch.validate(next); // checks every redirect target before the next hop
                    if (!seen.add(next)) {
                        writeResult(itemId, 0, null, "", 0, next, "redirect loop");
                        return Result.success();
                    }
                    current = next;
                    continue;
                }
                writeResult(
                    itemId,
                    status,
                    res.isNull("contentType") ? null : res.optString("contentType", null),
                    res.optString("body", ""),
                    res.optLong("bytes", 0),
                    current,
                    null
                );
                return Result.success();
            }
            writeResult(itemId, 0, null, "", 0, current, "too many redirects");
            return Result.success();
        } catch (Exception e) {
            return retryOrFail(prefs, itemId, attempts, e.getMessage() != null ? e.getMessage() : "fetch failed");
        }
    }

    private Result retryOrFail(SharedPreferences prefs, String itemId, int attempts, String reason) {
        if (attempts + 1 < MAX_ATTEMPTS) {
            prefs.edit().putInt("attempts-" + itemId, attempts + 1).apply();
            return Result.retry();
        }
        prefs.edit().remove("attempts-" + itemId).apply();
        writeResult(itemId, 0, null, "", 0, null, reason + " after 3 attempts");
        return Result.success();
    }

    private void writeResult(String itemId, int status, String contentType, String body, long bytes, String finalUrl, String error) {
        try {
            JSONObject out = new JSONObject();
            out.put("itemId", itemId);
            out.put("status", status);
            out.put("contentType", contentType == null ? JSONObject.NULL : contentType);
            out.put("body", body == null ? "" : body);
            out.put("bytes", bytes);
            out.put("finalUrl", finalUrl == null ? JSONObject.NULL : finalUrl);
            out.put("error", error == null ? JSONObject.NULL : error);
            EiFetch.writeResult(getApplicationContext(), out);
        } catch (Exception ignored) {
        }
    }
}
