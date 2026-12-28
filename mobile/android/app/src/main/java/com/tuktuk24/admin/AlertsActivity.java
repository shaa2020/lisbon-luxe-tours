package com.tuktuk24.admin;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

/**
 * Opened by the admin panel with tuktuk24://alerts/on?n=word or /off?n=word. Turns this app's
 * alerts on or off, then goes back to the panel.
 */
public class AlertsActivity extends Activity {
    private static final long WAIT_MS = 20_000;
    private final Handler main = new Handler(Looper.getMainLooper());
    private String word;
    private boolean finished;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Uri link = getIntent().getData();
        String n = link == null ? null : link.getQueryParameter("n");
        if (n == null || !n.matches("[A-Za-z0-9-]{16,64}")) {
            finish();
            return;
        }
        word = n;
        if ("/off".equals(link.getPath())) {
            Alerts.turnOff(this, word);
            finish();
            return;
        }
        setContentView(R.layout.activity_alerts);
        Alerts.createChannel(this);
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED) {
            if (state == null)
                requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, 1);
        } else start();
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        super.onRequestPermissionsResult(code, names, results);
        start();
    }

    private void start() {
        if (!getSystemService(NotificationManager.class).areNotificationsEnabled()) {
            Alerts.refused(this, word);
            back();
            return;
        }
        Alerts.onAnswer = () -> main.post(this::back);
        Alerts.turnOn(this, word);
        main.postDelayed(
                () -> {
                    if (finished) return;
                    Alerts.fail(this, "failed");
                    back();
                },
                WAIT_MS);
    }

    private void back() {
        if (finished) return;
        finished = true;
        Alerts.onAnswer = null;
        startActivity(
                new Intent(Intent.ACTION_VIEW, Uri.parse(Alerts.SITE + "/admin"), this, MainActivity.class));
        finish();
    }

    @Override
    protected void onDestroy() {
        main.removeCallbacksAndMessages(null);
        super.onDestroy();
    }
}
