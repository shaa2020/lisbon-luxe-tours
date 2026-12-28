package com.tuktuk24.admin;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Base64;

/** Debug builds only: delivers an encrypted alert from adb, as Google's push service would. */
public class TestReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        c.sendBroadcast(
                new Intent("org.unifiedpush.android.connector.MESSAGE")
                        .setPackage(c.getPackageName())
                        .putExtra("token", i.getStringExtra("token"))
                        .putExtra("bytesMessage", Base64.decode(i.getStringExtra("b64"), Base64.DEFAULT)));
    }
}
