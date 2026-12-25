package com.tachlesit.app;

import android.Manifest;
import android.os.Build;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ShellPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // The notice that stays visible while a shift shares the location.
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 7);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                // An open panel closes like with Escape, so it can still warn about unsaved changes.
                WebView web = getBridge().getWebView();
                web.evaluateJavascript(
                    "(()=>{const d=[...document.querySelectorAll('dialog[open]')].pop();if(!d)return false;d.dispatchEvent(new Event('cancel',{cancelable:true}));return true})()",
                    closed -> {
                        if ("true".equals(closed)) return;
                        if (web.canGoBack()) web.goBack();
                        else moveTaskToBack(true);
                    }
                );
            }
        });
    }
}
