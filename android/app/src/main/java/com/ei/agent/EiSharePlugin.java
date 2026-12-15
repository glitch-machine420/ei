package com.ei.agent;

import android.app.Activity;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Share intake bridge (E4a T2). MainActivity stores a validated EXTRA_TEXT from
 * a text/plain SEND intent into SharedPreferences; the WebView calls
 * consumePending on launch and listens for live 'share' events. returnToSource
 * sends the app back to the app it was shared from.
 */
@CapacitorPlugin(name = "EiShare")
public class EiSharePlugin extends Plugin {
    private static EiSharePlugin instance;
    private static final String PREFS = "ei-share";

    @Override
    public void load() {
        instance = this;
    }

    static void notifyShare(String text) {
        EiSharePlugin p = instance;
        if (p == null) return;
        new Handler(Looper.getMainLooper()).post(() -> {
            JSObject data = new JSObject();
            data.put("text", text);
            p.notifyListeners("share", data, true);
        });
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Activity.MODE_PRIVATE);
    }

    /** Returns the pending shared text (or null) WITHOUT clearing it. */
    @PluginMethod
    public void peekPending(PluginCall call) {
        String text = prefs().getString("pendingText", null);
        JSObject out = new JSObject();
        out.put("text", text == null ? JSONObjectNull() : text);
        call.resolve(out);
    }

    /** Returns and clears the pending shared text. */
    @PluginMethod
    public void consumePending(PluginCall call) {
        String text = prefs().getString("pendingText", null);
        prefs().edit().remove("pendingText").remove("pendingAt").apply();
        JSObject out = new JSObject();
        out.put("text", text == null ? JSONObjectNull() : text);
        call.resolve(out);
    }

    private Object JSONObjectNull() {
        return org.json.JSONObject.NULL;
    }

    /** Returns to the source app after the sheet closes (Done, auto-close or Undo). */
    @PluginMethod
    public void returnToSource(PluginCall call) {
        prefs().edit().remove("pendingText").remove("pendingAt").apply();
        Activity activity = getActivity();
        if (activity != null) {
            activity.runOnUiThread(() -> {
                if (!activity.moveTaskToBack(true)) activity.finish();
            });
        }
        call.resolve();
    }
}
