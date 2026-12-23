package co.hospital.turnostv

import android.app.Activity
import android.app.ActivityManager
import android.app.AlertDialog
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.StateListDrawable
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.widget.Button
import android.widget.Toast

/** Cuanto dura en pantalla una pregunta que nadie contesta. */
private const val MS_AVISO_VISIBLE = 60_000L

/** El azul de la marca. */
private const val AZUL = 0xFF0B5ED7.toInt()

/** Pregunta con el aspecto actual de Android: el tema de la app es negro y sin estilo. */
internal fun preguntaEnPantalla(actividad: Activity) =
    AlertDialog.Builder(actividad, android.R.style.Theme_Material_Light_Dialog_Alert)

/**
 * Muestra la pregunta y la quita sola: en la sala casi nunca hay alguien con el
 * control, y una ventana abierta taparia la cartelera toda la jornada.
 */
internal fun AlertDialog.Builder.mostrarPorUnRato(actividad: Activity) {
    val ventana = show()
    listOf(AlertDialog.BUTTON_POSITIVE, AlertDialog.BUTTON_NEGATIVE, AlertDialog.BUTTON_NEUTRAL)
        .mapNotNull { ventana.getButton(it) }
        .forEach { it.marcarAlElegirlo() }
    // Sin esto el control empieza en la barra y el primer OK no hace nada. El "modo
    // tactil" es el de arranque de muchos TV Box, aunque nadie toque la pantalla.
    ventana.getButton(AlertDialog.BUTTON_POSITIVE)?.apply {
        isFocusableInTouchMode = true
        requestFocus()
    }
    Handler(Looper.getMainLooper()).postDelayed({
        if (ventana.isShowing && !actividad.isFinishing && !actividad.isDestroyed) ventana.dismiss()
    }, MS_AVISO_VISIBLE)
}

/** Se maneja con las flechas y se ve desde lejos: el boton elegido va relleno. */
private fun Button.marcarAlElegirlo() {
    val elegido = intArrayOf(android.R.attr.state_focused)
    val pulsado = intArrayOf(android.R.attr.state_pressed)
    val relleno = GradientDrawable().apply {
        setColor(AZUL)
        cornerRadius = 4 * resources.displayMetrics.density
    }
    background = StateListDrawable().apply {
        addState(elegido, relleno)
        addState(pulsado, relleno)
    }
    setTextColor(ColorStateList(arrayOf(elegido, pulsado, intArrayOf()), intArrayOf(Color.WHITE, Color.WHITE, AZUL)))
}

/**
 * El permiso para que [ReceptorArranque] pueda abrir la cartelera al encender.
 *
 * Desde Android 10 una app no puede abrirse sola en segundo plano, y tampoco al
 * encender, salvo que una persona le conceda "Mostrar sobre otras aplicaciones".
 * Se pregunta al abrir la app, que es cuando el tecnico tiene el control en la
 * mano: tres veces como mucho, y ninguna mas si contesta "Ahora no".
 *
 * Los equipos con muy poca memoria (Android Go) no conceden ese permiso a nadie:
 * ahi no se pregunta, y la app se abre con el control.
 */
class ArranqueSolo(private val actividad: Activity) {

    private val ajustes = actividad.getSharedPreferences("arranque", Context.MODE_PRIVATE)

    fun ofrecer() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || Settings.canDrawOverlays(actividad)) return
        val veces = ajustes.getInt(VECES, 0)
        if (veces >= MAXIMO_DE_VECES || tienePocaMemoria()) return
        recordar(veces + 1)
        preguntaEnPantalla(actividad)
            .setTitle(R.string.arranque_titulo)
            .setMessage(R.string.arranque_mensaje)
            .setPositiveButton(R.string.arranque_permitir) { _, _ -> abrirElAjuste() }
            .setNegativeButton(R.string.arranque_no) { _, _ -> recordar(MAXIMO_DE_VECES) }
            .mostrarPorUnRato(actividad)
    }

    private fun recordar(veces: Int) = ajustes.edit().putInt(VECES, veces).apply()

    private fun tienePocaMemoria(): Boolean =
        (actividad.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).isLowRamDevice

    private fun abrirElAjuste() {
        try {
            actividad.startActivity(
                Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${actividad.packageName}")),
            )
        } catch (ignorada: Exception) {
            recordar(MAXIMO_DE_VECES)
            Toast.makeText(actividad, R.string.arranque_sin_ajuste, Toast.LENGTH_LONG).show()
        }
    }

    private companion object {
        const val VECES = "veces"
        const val MAXIMO_DE_VECES = 3
    }
}
