# TukTuk24 Android app

Opens the admin panel (`https://tuktuk24lisbon.com/admin`) full screen, using the phone's own Chrome
(a "Trusted Web Activity"). Website updates appear in it by themselves; build a new APK only when
something in this folder changes.

Chrome shows the site without an address bar, and passes its alerts to the app, because the site names
this app and its signing key in `public/.well-known/assetlinks.json`. If the key ever changes, change
the fingerprint there too.

Alerts are the admin panel's normal web push (`src/lib/push.server.ts`), so there is no Firebase setup.
The phone needs Chrome. Each person turns alerts on once, on the dashboard.

## Build

    ./gradlew assembleRelease

Needs JDK 17+ and Android SDK 35. Raise `versionCode` and `versionName` in `app/build.gradle.kts` first.

To offer the new version inside the installed app, copy the APK to `public/app/TukTuk24-<version>.apk`
(remove the older one), set `code`, `name` and `file` in `public/app/version.json`, and publish the website.
Everyone then sees "New app version" on the dashboard, and in the menu behind their initial.

Signing uses `keystore.properties` in this folder (`storeFile`, `storePassword`, `keyAlias`,
`keyPassword`). It and the key are not in git. Android only installs an update that is signed with the
same key as the installed app, so keep the key file safe.
