import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Upload key for the Play Store. Lives outside git: storeFile, storePassword, keyAlias, keyPassword.
val signing = Properties().apply {
    val file = rootProject.file("keystore.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}

android {
    namespace = "com.tuktuk24.lisbon"
    compileSdk = 36
    buildToolsVersion = "35.0.0"

    defaultConfig {
        applicationId = "com.tuktuk24.lisbon"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0.0"
        buildConfigField("String", "SITE", "\"https://tuktuk24lisbon.com\"")
        buildConfigField("String", "CATALOG", "\"https://asqounqfqanypvxnkjhx.supabase.co/rest/v1\"")
        // Public key: it can only read what the website already shows everyone.
        buildConfigField("String", "CATALOG_KEY", "\"sb_publishable_3m3EWjh1vgGS7Tc9PDJ-7Q_G3yv00jr\"")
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
        debug {
            // Tests talk to a stand-in site, never to real bookings.
            (project.findProperty("testSite") as String?)?.let { buildConfigField("String", "SITE", "\"$it\"") }
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            signingConfig = signingConfigs.findByName("release")
        }
        // The store build, but talking to a stand-in site: for trying a full booking.
        create("trial") {
            initWith(getByName("release"))
            signingConfig = signingConfigs.getByName("debug")
            matchingFallbacks += "release"
            buildConfigField("String", "SITE", "\"${project.findProperty("testSite") ?: "http://10.0.2.2:8080"}\"")
            (project.findProperty("testCatalog") as String?)?.let { buildConfigField("String", "CATALOG", "\"$it\"") }
            (project.findProperty("testKey") as String?)?.let { buildConfigField("String", "CATALOG_KEY", "\"$it\"") }
        }
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }
    testOptions {
        unitTests.isIncludeAndroidResources = true
        unitTests.all { t ->
            t.maxHeapSize = "3g"
            t.setForkEvery(1)
            t.maxParallelForks = 3
            t.systemProperty("robolectric.logging", "stdout")
            t.testLogging.showStandardStreams = true
            t.systemProperty("shots", (project.findProperty("shots") as String?).orEmpty())
            t.systemProperty("robolectric.dependency.repo.url", "https://maven-central.storage-download.googleapis.com/maven2")
        }
    }
    androidResources { localeFilters += "en" }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin { compilerOptions { jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17 } }

dependencies {
    implementation(platform("androidx.compose:compose-bom:2025.11.01"))
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended:1.7.8")
    implementation("androidx.activity:activity-compose:1.11.0")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.9.4")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.9.4")
    implementation("androidx.navigation:navigation-compose:2.9.6")
    implementation("androidx.browser:browser:1.9.0")
    implementation("androidx.core:core-splashscreen:1.0.1")
    implementation("io.coil-kt.coil3:coil-compose:3.3.0")
    implementation("io.coil-kt.coil3:coil-network-okhttp:3.3.0")
    testImplementation("junit:junit:4.13.2")
    // Draws the screens on a computer, for checks and for the Play Store pictures.
    testImplementation("org.robolectric:robolectric:4.16")
    testImplementation(platform("androidx.compose:compose-bom:2025.11.01"))
    testImplementation("androidx.compose.ui:ui-test-junit4")
    debugImplementation("androidx.compose.ui:ui-test-manifest")
}
