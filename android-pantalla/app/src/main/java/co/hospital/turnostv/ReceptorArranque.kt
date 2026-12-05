package co.hospital.turnostv

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Abre la cartelera al encender el televisor, para que tras un apagon la sala
 * no se quede en el menu del sistema.
 *
 * Es un intento: desde Android 10 algunos televisores no dejan que una app se
 * abra sola. En esos, basta con abrir Turnos TV una vez con el control.
 */
class ReceptorArranque : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED) return
        try {
            context.startActivity(
                Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            )
        } catch (ignorada: RuntimeException) {
            // El sistema no lo permite: se abre a mano.
        }
    }
}
