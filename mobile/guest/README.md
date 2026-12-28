# TukTuk24 guest app

The public Android app for guests (Play Store id `com.tuktuk24.lisbon`), written in Kotlin with Jetpack Compose.
The team's admin app is a different one, in `mobile/android`.

- Tours, prices, meeting points and questions are read from the same public tables the website shows.
- Times, bookings and payment go through the website at `/api/public/app` (`src/routes/api/public/app.ts`),
  which reuses the website's own checkout. Without that address live, the app offers "Book on our website".
- Trips and contact details stay on the phone. There are no accounts, ads or tracking.

## Build

    ./gradlew bundleRelease     # app-release.aab, for the Play Store

Needs JDK 17+ and Android SDK 36. Raise `versionCode` and `versionName` in `app/build.gradle.kts` for every upload.
Signing uses `keystore.properties` in this folder (`storeFile`, `storePassword`, `keyAlias`, `keyPassword`); it and
the key are not in git. The Play Store refuses updates signed with another upload key until it is reset there.

## Try it

`./gradlew assembleTrial -PtestSite=http://10.0.2.2:8080` makes the store build talk to a local website.
`./gradlew testDebugUnitTest -Pshots=/some/folder -PtestSite=http://localhost:8080` books a tour on three screen
sizes and saves a picture of every screen. Never point tests at the live site: they make real bookings.

Texts, pictures and form answers for the Play Store are in `store/`.
