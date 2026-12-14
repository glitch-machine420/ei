package com.ei.agent;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/**
 * Translucent SEND text/plain receiver (E4a T2). It takes EXTRA_TEXT only when
 * it is a non-empty string within a sane size, forwards it to MainActivity
 * (singleTask, so a warm app gets onNewIntent) and finishes immediately. A
 * malformed or oversized intent is ignored.
 */
public class ShareActivity extends Activity {
    private static final int MAX_TEXT = 20_000;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Intent in = getIntent();
        try {
            if (in != null && Intent.ACTION_SEND.equals(in.getAction())) {
                String type = in.getType();
                CharSequence cs = in.getCharSequenceExtra(Intent.EXTRA_TEXT);
                String text = cs != null ? cs.toString() : null;
                boolean okType = type == null || type.startsWith("text/");
                if (okType && text != null && !text.isEmpty() && text.length() <= MAX_TEXT) {
                    Intent forward = new Intent(this, MainActivity.class);
                    forward.setAction(Intent.ACTION_SEND);
                    forward.setType(type != null ? type : "text/plain");
                    forward.putExtra(Intent.EXTRA_TEXT, text);
                    forward.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(forward);
                }
            }
        } catch (Exception ignored) {
            // hostile/malformed intent: drop it
        }
        finish();
        overridePendingTransition(0, 0);
    }
}
