package com.tuktuk24.admin;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.net.Uri;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;
import org.unifiedpush.android.connector.FailedReason;
import org.unifiedpush.android.connector.PushService;
import org.unifiedpush.android.connector.data.PushEndpoint;
import org.unifiedpush.android.connector.data.PushMessage;

/** Shows each alert from the website as a normal notification of this app. */
public class AlertService extends PushService {
    @Override
    public void onMessage(PushMessage message, String instance) {
        // Only the website has the keys; anything that cannot be decrypted is not from it.
        if (!message.getDecrypted()) return;
        JSONObject o;
        try {
            o = new JSONObject(new String(message.getContent(), StandardCharsets.UTF_8));
        } catch (JSONException e) {
            return;
        }
        String title = o.optString("title", getString(R.string.app_name));
        String body = o.optString("body");
        String path = o.optString("url", "/admin");
        if (!path.startsWith("/") || path.startsWith("//")) path = "/admin";
        String tag = o.has("tag") ? o.optString("tag") : String.valueOf(System.currentTimeMillis());

        Intent open =
                new Intent(Intent.ACTION_VIEW, Uri.parse(Alerts.SITE + path), this, MainActivity.class)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        Alerts.createChannel(this);
        Notification n =
                new Notification.Builder(this, Alerts.CHANNEL)
                        .setSmallIcon(R.drawable.ic_notification)
                        .setColor(getColor(R.color.brand_red))
                        .setContentTitle(title)
                        .setContentText(body)
                        .setStyle(new Notification.BigTextStyle().bigText(body))
                        .setCategory(Notification.CATEGORY_MESSAGE)
                        .setAutoCancel(true)
                        .setContentIntent(
                                PendingIntent.getActivity(
                                        this,
                                        tag.hashCode(),
                                        open,
                                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE))
                        .build();
        getSystemService(NotificationManager.class).notify(tag, 1, n);
    }

    @Override
    public void onNewEndpoint(PushEndpoint endpoint, String instance) {
        Alerts.saveEndpoint(this, endpoint);
    }

    @Override
    public void onRegistrationFailed(FailedReason reason, String instance) {
        Alerts.fail(this, "failed");
    }

    @Override
    public void onUnregistered(String instance) {
        Alerts.forget(this);
    }
}
