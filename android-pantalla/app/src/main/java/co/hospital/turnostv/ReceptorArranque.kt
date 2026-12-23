package co.hospital.turnostv

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Abre la cartelera al encender el televisor, para que tras un apagon la sala
 * no se quede en el menu del sistema. Tambien tras instalar una version nueva:
 * Android cierra la app para cambiarla y no la vuelve a abrir.
 *
 * Desde Android 10 el sistema bloquea que una app se abra sola, SALVO que tenga
 * el permiso "Mostrar sobre otras aplicaciones": lo pide [ArranqueSolo] la
 * primera vez que se abre la app. Sin ese permiso hay que abrirla con el control.
 */
class ReceptorArranque : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED && intent.action != Intent.ACTION_MY_PACKAGE_REPLACED) return
        try {
            context.startActivity(
                Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            )
        } catch (ignorada: RuntimeException) {
            // El sistema no lo permite: se abre a mano.
        }
    }
}
