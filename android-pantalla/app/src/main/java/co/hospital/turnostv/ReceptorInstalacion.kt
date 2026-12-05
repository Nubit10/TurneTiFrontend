package co.hospital.turnostv

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Build
import android.widget.Toast

/**
 * Recibe el resultado de la instalacion de una version nueva (ver
 * [ActualizadorApp]). Cuando Android necesita que alguien confirme, abre su
 * pantalla de "Instalar"; si falla, se avisa.
 */
class ReceptorInstalacion : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        when (intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                val confirmar = confirmacion(intent) ?: return
                confirmar.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(confirmar)
            }
            PackageInstaller.STATUS_SUCCESS -> Unit // La app se reinicia sola con la version nueva.
            else -> Toast.makeText(context, R.string.fallo_actualizacion, Toast.LENGTH_LONG).show()
        }
    }

    @Suppress("DEPRECATION")
    private fun confirmacion(intent: Intent): Intent? =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java)
        } else {
            intent.getParcelableExtra(Intent.EXTRA_INTENT)
        }
}
