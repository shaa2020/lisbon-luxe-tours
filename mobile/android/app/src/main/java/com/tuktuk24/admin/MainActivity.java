package com.tuktuk24.admin;

import android.net.Uri;
import android.os.Bundle;
import com.google.androidbrowserhelper.trusted.LauncherActivity;

/** Opens the admin panel full screen in Chrome. The address is in AndroidManifest.xml. */
public class MainActivity extends LauncherActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (savedInstanceState == null) Alerts.refresh(this);
    }

    @Override
    protected Uri getLaunchingUrl() {
        return Alerts.withAddress(this, super.getLaunchingUrl());
    }
}
