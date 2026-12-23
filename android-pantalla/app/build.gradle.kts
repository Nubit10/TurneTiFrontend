plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

/*
 * LO QUE CAMBIA DE UNA COMPILACION A OTRA llega como propiedad de Gradle, no
 * escrito aqui: el workflow de GitHub (.github/workflows/apk-turnos-tv.yml) o
 * quien compile a mano lo pasa con -P.
 *
 *   -PservidorUrl=https://turnos.tuhospital.co   la direccion del sistema
 *   -PcodigoVersion=3                            sube con cada APK
 *   -PnombreVersion=1.0.3                        la version que se ve
 */
val servidorUrl = (findProperty("servidorUrl") as String?)?.trimEnd('/') ?: "https://CAMBIAR-POR-EL-DOMINIO"
val codigoVersion = (findProperty("codigoVersion") as String?)?.toIntOrNull() ?: 3
// 1.1: la APK es solo un cascaron (todo el diseño llega del servidor), con
// reintento 2-30 s y arranque sin red por el service worker de /tv.
// 1.2: puente `TurnosTTS` con la voz de Android, respaldo de la voz del servidor.
// 1.3: se abre sola al encender (Android 10+), pregunta la version al Backend y
// lleva la marca Turnetix (SPEC-60).
val nombreVersion = (findProperty("nombreVersion") as String?) ?: "1.3.$codigoVersion"

require(servidorUrl.startsWith("https://")) { "servidorUrl tiene que empezar por https://" }

/*
 * LA FIRMA. El keystore NUNCA va en el repositorio: llega por variables de
 * entorno (en GitHub, desde los secretos del repositorio). Sin keystore, la
 * APK de release sale firmada con la clave de depuracion: sirve para PROBAR en
 * un televisor, pero no para distribuir (cada compilacion tendria otra firma y
 * no se podria actualizar encima).
 */
val rutaKeystore: String? = System.getenv("TURNOS_KEYSTORE")

android {
    namespace = "co.hospital.turnostv"
    compileSdk = 35

    defaultConfig {
        applicationId = "co.hospital.turnostv"
        // Android 5: cubre los TV Box y Fire TV mas viejos que todavia instalan APK.
        minSdk = 21
        targetSdk = 35
        versionCode = codigoVersion
        versionName = nombreVersion
        buildConfigField("String", "SERVIDOR_URL", "\"$servidorUrl\"")
    }

    buildFeatures {
        buildConfig = true
    }

    signingConfigs {
        rutaKeystore?.let { ruta ->
            create("release") {
                storeFile = file(ruta)
                storePassword = System.getenv("TURNOS_KEYSTORE_CLAVE")
                keyAlias = System.getenv("TURNOS_KEY_ALIAS")
                keyPassword = System.getenv("TURNOS_KEY_CLAVE")
                if (ruta.endsWith(".p12")) storeType = "pkcs12"
            }
        }
    }

    buildTypes {
        release {
            // Minificado y sin recursos sobrantes: una APK de unos cientos de KB,
            // que se descarga en segundos aun con el wifi lento de la sala.
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    lint {
        // El atributo networkSecurityConfig no existe antes de Android 7: ahi
        // se ignora, y es justo lo que se quiere.
        disable += "UnusedAttribute"
    }
}
