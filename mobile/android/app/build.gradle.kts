import java.util.Properties

plugins {
    id("com.android.application")
}

// Release signing lives outside git: keystore.properties with storeFile, storePassword, keyAlias, keyPassword.
val signing = Properties().apply {
    val file = rootProject.file("keystore.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}

android {
    namespace = "com.tuktuk24.admin"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.tuktuk24.admin"
        minSdk = 26
        targetSdk = 35
        versionCode = 5
        versionName = "1.4.0"
        // The admin panel reads this to offer newer versions.
        manifestPlaceholders["startUrl"] =
            "https://tuktuk24lisbon.com/admin?source=android&v=$versionCode"
    }

    signingConfigs {
        if (signing.isNotEmpty()) {
            create("release") {
                storeFile = file(signing.getProperty("storeFile"))
                storePassword = signing.getProperty("storePassword")
                keyAlias = signing.getProperty("keyAlias")
                keyPassword = signing.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.5.0")
    // Alerts straight from Google's push service, without a Firebase project.
    implementation("org.unifiedpush.android:connector:3.3.6")
    implementation("org.unifiedpush.android:embedded-fcm-distributor:3.1.0")
}
