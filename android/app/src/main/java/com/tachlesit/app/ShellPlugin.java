package com.tachlesit.app;

import android.content.Intent;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;

/** The web app asks here which Android version is installed, and lets it fetch a newer one. */
@CapacitorPlugin(name = "Shell")
public class ShellPlugin extends Plugin {

    @PluginMethod
    public void info(PluginCall call) {
        call.resolve(new JSObject().put("version", BuildConfig.VERSION_CODE));
    }

    /** Downloads the newest APK and opens Android's own install window. The address is fixed, so a page can never choose what is installed, and Android refuses an APK without our signature. */
    @PluginMethod
    public void update(PluginCall call) {
        new Thread(() -> {
            try {
                File apk = new File(getContext().getCacheDir(), "Tachles.apk");
                HttpURLConnection c = (HttpURLConnection) new URL(BuildConfig.APK_URL).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
                try (InputStream in = c.getInputStream()) {
                    Files.copy(in, apk.toPath(), StandardCopyOption.REPLACE_EXISTING);
                }
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
                getContext().startActivity(new Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION));
                call.resolve();
            } catch (Exception e) {
                call.reject(e.toString());
            }
        }).start();
    }
}
