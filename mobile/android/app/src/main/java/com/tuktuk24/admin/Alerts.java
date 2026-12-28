package com.tuktuk24.admin;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;
import org.unifiedpush.android.connector.UnifiedPush;
import org.unifiedpush.android.connector.data.PushEndpoint;

/**
 * The app's own alerts. Google's push service delivers them straight to this app, with the
 * website's push key: no Firebase project is needed, and Chrome is not involved.
 *
 * <p>Only the admin panel knows who is signed in, so it must save this phone's push address. The
 * address travels in the part of the link after "#", together with a secret word that the panel made
 * when "Turn on alerts" was pressed. The panel ignores addresses without that word.
 */
final class Alerts {
    static final String SITE = "https://tuktuk24lisbon.com";
    static final String CHANNEL = "alerts";
    /** VAPID_PUBLIC_KEY of the website. A new key there needs a new app version. */
    private static final String KEY =
            "BNTG9LarLRBUmEDAsmMVfXklfWKOz4EB_UEonoYbEqjAuqUtMlsY4_3qcjD0_Rkug3IAYg5o2wC-G1EwWIz15p0";
    private static final String INSTANCE = "default";

    /** Told once when Google answers. */
    static volatile Runnable onAnswer;

    private Alerts() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("alerts", Context.MODE_PRIVATE);
    }

    static void createChannel(Context c) {
        NotificationChannel ch =
                new NotificationChannel(
                        CHANNEL,
                        c.getString(R.string.alerts_channel),
                        NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription(c.getString(R.string.alerts_channel_description));
        ch.enableVibration(true);
        c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
    }

    static void turnOn(Context c, String word) {
        prefs(c).edit().clear().putString("word", word).apply();
        register(c);
    }

    static void refused(Context c, String word) {
        prefs(c).edit().clear().putString("word", word).putString("problem", "blocked").apply();
    }

    /** Google can change the address, so it is asked again each time the app opens. */
    static void refresh(Context c) {
        if (prefs(c).contains("endpoint")) register(c);
    }

    private static void register(Context c) {
        UnifiedPush.saveDistributor(c, c.getPackageName());
        UnifiedPush.register(c, INSTANCE, null, KEY);
    }

    static void turnOff(Context c, String word) {
        if (!word.equals(prefs(c).getString("word", null))) return;
        prefs(c).edit().clear().apply();
        UnifiedPush.unregister(c, INSTANCE);
    }

    static void saveEndpoint(Context c, PushEndpoint e) {
        if (e.getPubKeySet() == null) {
            fail(c, "failed");
            return;
        }
        prefs(c)
                .edit()
                .putString("endpoint", e.getUrl())
                .putString("p256dh", e.getPubKeySet().getPubKey())
                .putString("auth", e.getPubKeySet().getAuth())
                .remove("problem")
                .apply();
        answer();
    }

    static void fail(Context c, String problem) {
        // A failed refresh must not take away an address that still works.
        if (!prefs(c).contains("endpoint")) prefs(c).edit().putString("problem", problem).apply();
        answer();
    }

    static void forget(Context c) {
        prefs(c).edit().remove("endpoint").apply();
    }

    private static void answer() {
        Runnable r = onAnswer;
        onAnswer = null;
        if (r != null) r.run();
    }

    /** Adds this phone's push address to a link of the admin panel. */
    static Uri withAddress(Context c, Uri url) {
        SharedPreferences p = prefs(c);
        String word = p.getString("word", null);
        String endpoint = p.getString("endpoint", null);
        String problem = p.getString("problem", null);
        if (word == null
                || (endpoint == null && problem == null)
                || !"https".equals(url.getScheme())
                || !"tuktuk24lisbon.com".equals(url.getHost())) return url;
        try {
            JSONObject o = new JSONObject().put("n", word);
            if (endpoint != null)
                o.put("e", endpoint).put("p", p.getString("p256dh", "")).put("a", p.getString("auth", ""));
            else o.put("f", problem);
            String data =
                    Base64.encodeToString(
                            o.toString().getBytes(StandardCharsets.UTF_8),
                            Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
            p.edit().remove("problem").apply();
            return url.buildUpon().encodedFragment("tt24=" + data).build();
        } catch (JSONException e) {
            return url;
        }
    }
}
