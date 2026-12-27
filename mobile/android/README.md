# TukTuk24 Android app

A small Android app that opens the admin panel (`https://tuktuk24lisbon.com/admin`) in its own window.
Website updates appear in it by themselves; build a new APK only when something in this folder changes.

What it adds to the website (`app/src/main/res/raw/bridge.js` and `MainActivity.java`):

- CSV exports are saved to Downloads, copy buttons use the phone's clipboard, print opens Android's print screen
- photo uploads open the phone's picker
- WhatsApp, phone, map and other outside links open in their own app or the browser
- a "No connection" screen with a retry button

Only `https://tuktuk24lisbon.com` loads inside the app. It has no push notifications: a WebView does not
support web push, so those still need the admin panel opened in Chrome.

## Build

    ./gradlew testReleaseUnitTest assembleRelease

Needs JDK 17+ and Android SDK 35. Raise `versionCode` and `versionName` in `app/build.gradle.kts` first.

Signing uses `keystore.properties` in this folder (`storeFile`, `storePassword`, `keyAlias`,
`keyPassword`). It and the key are not in git. Android only installs an update that is signed with the
same key as the installed app, so keep the key file safe.
