package com.ei.agent;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final int MAX_SHARE_TEXT = 20_000;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(EiWorkspacePlugin.class);
        registerPlugin(EiKeysPlugin.class);
        registerPlugin(EiLibraryPlugin.class);
        registerPlugin(EiSharePlugin.class);
        super.onCreate(savedInstanceState);
        handleShareIntent(getIntent());
    }

    @Override
    public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleShareIntent(intent);
    }

    /** Validates a SEND text/plain extra, stores it pending, and notifies live JS. */
    private void handleShareIntent(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        String type = intent.getType();
        if (type != null && !type.startsWith("text/")) return;
        CharSequence cs = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        if (cs == null) return;
        String text = cs.toString();
        if (text.isEmpty() || text.length() > MAX_SHARE_TEXT) return;
        getSharedPreferences("ei-share", MODE_PRIVATE)
            .edit()
            .putString("pendingText", text)
            .putLong("pendingAt", System.currentTimeMillis())
            .apply();
        EiSharePlugin.notifyShare(text);
    }
}
