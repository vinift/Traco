/* Traço Nativo — casca Android do Traço Notas (v1.0+). Ver CLAUDE.md, seção "App nativo". */
plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val vCode = (findProperty("vCode") as String?)?.toIntOrNull() ?: 1
val vName = (findProperty("vName") as String?) ?: "1.0.0-dev"
val ksPath = System.getenv("TRACO_KS")

android {
    namespace = "io.github.vinift.traco.nativo"
    compileSdk = 35
    defaultConfig {
        applicationId = "io.github.vinift.traco.nativo"
        minSdk = 29
        targetSdk = 35
        versionCode = vCode
        versionName = vName
        ndk { abiFilters += listOf("arm64-v8a") } /* v2.21: o ML Kit traz bibliotecas para 4 processadores (+34 MB); o Pad 7 é arm64 */
    }
    ndkVersion = "27.0.12077973"
    externalNativeBuild { ndkBuild { path = file("src/main/cpp/Android.mk") } } /* v2.48: modelo das sugestões (cpp/lm.c) */
    signingConfigs {
        if (ksPath != null) create("release") {
            storeFile = file(ksPath)
            storePassword = System.getenv("TRACO_KS_PASS")
            keyAlias = "traco"
            keyPassword = System.getenv("TRACO_KS_PASS")
        }
    }
    buildTypes {
        debug { /* v2.20: "Traço Dev" — instala AO LADO do Traço Nativo (outro pacote, outras notas) e abre a página servida pelo notebook (adb reverse tcp:8765) */
            applicationIdSuffix = ".dev"
            buildConfigField("String", "HOME", "\"http://localhost:8765/Traco/\"")
            buildConfigField("String", "HOST", "\"localhost\"")
        }
        release {
            buildConfigField("String", "HOME", "\"https://vinift.github.io/Traco/\"")
            buildConfigField("String", "HOST", "\"vinift.github.io\"")
            isMinifyEnabled = false
            if (ksPath != null) signingConfig = signingConfigs.getByName("release")
        }
    }
    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.graphics:graphics-core:1.0.1")
    implementation("androidx.input:input-motionprediction:1.0.0") /* v2.15: previsão do traço */
    implementation("com.google.android.gms:play-services-auth:21.2.0")
    implementation("com.google.mlkit:digital-ink-recognition:19.0.0") /* v2.21: leitura da escrita no aparelho (corretor/completar) */
}
