package co.hospital.turnostv

import android.app.Activity
import android.app.PendingIntent
import android.content.Intent
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.widget.Toast
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/**
 * Avisa si hay una version nueva de la app.
 *
 * Se pregunta UNA sola vez, con la cartelera ya puesta
 * (`/api/screens/app-version`), nunca a intervalos. Si hay una mas nueva:
 *   - si el servidor la ofrece como `.apk` (servida desde la VPS), se descarga
 *     y Android pide confirmar la instalacion con el control;
 *   - si es otro enlace (MediaFire), solo se avisa que hay que reinstalar con
 *     Downloader.
 * Android nunca deja instalar en silencio: siempre hay un "Instalar" que pulsar.
 *
 * El aviso se quita solo al minuto (`mostrarPorUnRato`): si nadie tiene el control a
 * mano, no puede quedarse tapando la cartelera toda la jornada.
 */
class ActualizadorApp(private val actividad: Activity) {

    private data class Version(val codigo: Int, val nombre: String, val url: String?)

    /** La descarga que quedo esperando el permiso de instalar aplicaciones. */
    private var pendiente: String? = null

    /** [alTerminar] corre si no habia nada que ofrecer, o si se dejo para mas tarde. */
    fun comprobar(alTerminar: () -> Unit) {
        Thread {
            val publicada = try {
                leerVersionPublicada()
            } catch (ignorada: Exception) {
                null // Sin red o sin servidor: ya se preguntara en el proximo arranque.
            }
            actividad.runOnUiThread {
                if (actividad.isFinishing) return@runOnUiThread
                if (publicada != null && publicada.codigo > BuildConfig.VERSION_CODE) ofrecer(publicada, alTerminar) else alTerminar()
            }
        }.start()
    }

    /** Al volver de los ajustes: con el permiso dado, la actualizacion sigue sola. */
    fun alVolver() {
        val url = pendiente ?: return
        pendiente = null
        if (puedeInstalar()) instalar(url)
    }

    private fun puedeInstalar(): Boolean =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.O || actividad.packageManager.canRequestPackageInstalls()

    private fun leerVersionPublicada(): Version? {
        val conexion = URL("${BuildConfig.SERVIDOR_URL}/api/screens/app-version").openConnection() as HttpURLConnection
        conexion.connectTimeout = 10_000
        conexion.readTimeout = 10_000
        try {
            if (conexion.responseCode != 200) return null
            val json = JSONObject(conexion.inputStream.bufferedReader().use { it.readText() })
            // Sin version publicada llegan `null`: `optString` los volveria el texto "null".
            val nombre = if (json.isNull("version")) "" else json.optString("version")
            val url = if (json.isNull("url")) null else json.optString("url").takeIf { it.startsWith("https://") }
            return Version(json.optInt("versionCode", 0), nombre, url)
        } finally {
            conexion.disconnect()
        }
    }

    private fun ofrecer(version: Version, alTerminar: () -> Unit) {
        val nombre = version.nombre.ifBlank { version.codigo.toString() }
        val mensaje = actividad.getString(R.string.version_nueva_mensaje, nombre, BuildConfig.VERSION_NAME)
        val apk = version.url?.takeIf { it.substringBefore('?').endsWith(".apk") }

        val dialogo = preguntaEnPantalla(actividad).setTitle(R.string.version_nueva_titulo)
        if (apk != null) {
            dialogo.setMessage(mensaje)
                .setPositiveButton(R.string.actualizar) { _, _ -> instalar(apk) }
                .setNegativeButton(R.string.mas_tarde) { _, _ -> alTerminar() }
        } else {
            dialogo.setMessage(mensaje + actividad.getString(R.string.version_nueva_downloader))
                .setPositiveButton(R.string.entendido) { _, _ -> alTerminar() }
        }
        dialogo.mostrarPorUnRato(actividad)
    }

    private fun instalar(url: String) {
        if (!puedeInstalar()) {
            // Android 8+: la primera vez hay que permitirle a la app instalar
            // aplicaciones. Se abre el ajuste exacto y se explica.
            pendiente = url
            Toast.makeText(actividad, R.string.permitir_instalar, Toast.LENGTH_LONG).show()
            try {
                actividad.startActivity(
                    Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${actividad.packageName}")),
                )
            } catch (ignorada: Exception) {
                // Algunos televisores no tienen esa pantalla: queda Downloader.
                pendiente = null
            }
            return
        }

        Toast.makeText(actividad, R.string.descargando, Toast.LENGTH_LONG).show()
        Thread {
            try {
                descargarEInstalar(url)
            } catch (ignorada: Exception) {
                actividad.runOnUiThread {
                    Toast.makeText(actividad, R.string.fallo_actualizacion, Toast.LENGTH_LONG).show()
                }
            }
        }.start()
    }

    /**
     * Descarga la APK directo a una sesion del instalador de Android, sin
     * guardarla en ningun sitio publico. Al terminar, Android muestra su propia
     * pantalla de "Instalar" (ver [ReceptorInstalacion]).
     */
    private fun descargarEInstalar(url: String) {
        val instalador = actividad.packageManager.packageInstaller
        val parametros = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
        val sesionId = instalador.createSession(parametros)
        val conexion = URL(url).openConnection() as HttpURLConnection
        conexion.connectTimeout = 15_000
        conexion.readTimeout = 30_000
        try {
            check(conexion.responseCode == 200) { "La descarga respondio ${conexion.responseCode}" }
            instalador.openSession(sesionId).use { sesion ->
                sesion.openWrite("turnos-tv.apk", 0, -1).use { salida ->
                    conexion.inputStream.use { entrada -> entrada.copyTo(salida) }
                    sesion.fsync(salida)
                }
                val banderas = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    // MUTABLE: el sistema le agrega el resultado de la instalacion.
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
                } else {
                    PendingIntent.FLAG_UPDATE_CURRENT
                }
                val aviso = PendingIntent.getBroadcast(
                    actividad,
                    sesionId,
                    Intent(actividad, ReceptorInstalacion::class.java),
                    banderas,
                )
                sesion.commit(aviso.intentSender)
            }
        } catch (error: Exception) {
            instalador.abandonSession(sesionId)
            throw error
        } finally {
            conexion.disconnect()
        }
    }
}
