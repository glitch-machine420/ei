package com.ei.agent;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(EiWorkspacePlugin.class);
        registerPlugin(EiKeysPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
