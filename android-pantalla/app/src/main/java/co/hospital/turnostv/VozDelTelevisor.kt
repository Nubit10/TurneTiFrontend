package co.hospital.turnostv

import android.content.Context
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.webkit.JavascriptInterface
import java.util.Locale
import java.util.concurrent.atomic.AtomicInteger

/**
 * La voz de Android como RESPALDO de la voz del servidor (Piper).
 *
 * La cartelera pide primero el audio al servidor; si no llega (Piper no
 * instalado, colgado o sin red hacia la VPS), lo dice con el motor de voz del
 * propio televisor. Se expone a la pagina como `window.TurnosTTS` con SOLO tres
 * metodos: `hablar`, `detener` y `disponible`. Nada mas del sistema queda al
 * alcance de JavaScript.
 *
 * SOLO RESPONDE A LA PAGINA DEL SISTEMA. `addJavascriptInterface` pone el
 * objeto en cualquier pagina que cargue el navegador; por eso cada metodo
 * mira antes [esOrigenDelSistema], que la actividad mantiene al dia con la
 * URL de la pagina principal. Si por lo que sea se cargara otro sitio, el
 * puente no habla y contesta `false`.
 *
 * El idioma se busca en este orden: español de Colombia, de Estados Unidos y
 * de España. Si el televisor no trae ninguno, `disponible()` es `false` y la
 * pagina cae a la campana: nunca se lee en ingles un nombre en español.
 *
 * EL GENERO DE LA VOZ (Ajustes > Voz del llamado) NO PASA POR AQUI, a
 * proposito: la firma `hablar(texto, velocidad, volumen)` no cambia, para que
 * los APK ya instalados sigan sirviendo sin reinstalar. Con Piper en la VPS
 * (`PIPER_MODEL_MUJER` / `PIPER_MODEL_HOMBRE`) el genero llega a los TV en el
 * audio del servidor, que es lo primero que se reproduce. Este respaldo habla
 * con la voz por defecto del televisor (Ajustes de Android > Texto a voz).
 *
 * CONTRATO CON LA PAGINA (`app/pantalla/motores-de-voz.ts`):
 *   - `disponible(): boolean`: true solo cuando el motor termino de arrancar
 *     (onInit SUCCESS) y quedo puesto un idioma es-*;
 *   - `hablar(texto, velocidad, volumen): String`: velocidad multiplicador
 *     (1 = normal), volumen 0 a 1 (`KEY_PARAM_VOLUME`), `QUEUE_FLUSH`.
 *     Devuelve el id de la locucion aceptada, o "" si no esta disponible, el
 *     texto viene vacio o `speak` contesta ERROR: la pagina pasa entonces al
 *     siguiente motor en vez de esperar una voz que no va a sonar;
 *   - `detener(): void`.
 * Aviso de fin: al terminar cada locucion se llama
 * `window.__turnosTtsFin?.(id)` con el id que devolvio `hablar`; si falla
 * despues de aceptada, con `id + SUFIJO_ERROR` y la pagina pasa al siguiente
 * motor. La pagina solo atiende el aviso de la locucion actual; la duracion
 * estimada queda como tope por si el aviso no llega.
 */
class VozDelTelevisor(contexto: Context, private val alTerminar: (id: String) -> Unit) {

    @Volatile
    var esOrigenDelSistema = false

    @Volatile
    private var lista = false

    @Volatile
    private var liberada = false

    private val locuciones = AtomicInteger()

    private lateinit var motor: TextToSpeech

    init {
        // Algunos motores avisan dentro del mismo constructor, antes de que
        // `motor` tenga valor: el idioma se elige en la siguiente vuelta del hilo.
        val hilo = Handler(Looper.getMainLooper())
        motor = TextToSpeech(contexto.applicationContext) { estado ->
            hilo.post { if (!liberada) lista = estado == TextToSpeech.SUCCESS && elegirIdioma() }
        }
        motor.setOnUtteranceProgressListener(AvisoDeFin())
    }

    private fun elegirIdioma(): Boolean = IDIOMAS.any { idioma ->
        motor.isLanguageAvailable(idioma) >= TextToSpeech.LANG_AVAILABLE &&
            motor.setLanguage(idioma) >= TextToSpeech.LANG_AVAILABLE
    }

    @JavascriptInterface
    fun disponible(): Boolean = esOrigenDelSistema && lista

    /**
     * Dice `texto` cortando lo que estuviera sonando: un llamado viejo nunca
     * se lee encima de uno nuevo. `velocidad` 1 es la normal; `volumen` de 0 a 1.
     * El id de la locucion si el motor la acepto; "" si no.
     */
    @JavascriptInterface
    fun hablar(texto: String?, velocidad: Double, volumen: Double): String {
        val frase = texto?.trim()?.take(MAX_CARACTERES)
        if (!disponible() || frase.isNullOrEmpty()) return SIN_LOCUCION
        motor.setSpeechRate(velocidad.toFloat().coerceIn(VELOCIDAD_MINIMA, VELOCIDAD_MAXIMA))
        val parametros = Bundle().apply {
            putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, volumen.toFloat().coerceIn(0f, 1f))
        }
        val id = "$PREFIJO_LOCUCION${locuciones.incrementAndGet()}"
        val aceptada = motor.speak(frase, TextToSpeech.QUEUE_FLUSH, parametros, id) == TextToSpeech.SUCCESS
        return if (aceptada) id else SIN_LOCUCION
    }

    @JavascriptInterface
    fun detener() {
        if (esOrigenDelSistema) motor.stop()
    }

    fun liberar() {
        liberada = true
        lista = false
        motor.stop()
        motor.shutdown()
    }

    /** Llega en un hilo del motor; quien recibe `alTerminar` lo pasa al hilo principal. */
    private inner class AvisoDeFin : UtteranceProgressListener() {
        override fun onStart(id: String?) {}

        override fun onDone(id: String?) {
            avisar(id, "")
        }

        @Deprecated("Solo se usa antes de Android 5")
        override fun onError(id: String?) {
            avisar(id, SUFIJO_ERROR)
        }

        override fun onError(id: String?, codigo: Int) {
            avisar(id, SUFIJO_ERROR)
        }

        private fun avisar(id: String?, sufijo: String) {
            if (!liberada && id != null && id.startsWith(PREFIJO_LOCUCION)) alTerminar(id + sufijo)
        }
    }

    private companion object {
        val IDIOMAS = listOf(Locale("es", "CO"), Locale("es", "US"), Locale("es", "ES"))
        /** Un llamado son unas pocas palabras; el tope evita que la pagina mande un libro. */
        const val MAX_CARACTERES = 300
        const val VELOCIDAD_MINIMA = 0.5f
        const val VELOCIDAD_MAXIMA = 2f
        const val PREFIJO_LOCUCION = "turnos-"
        /** Debe coincidir con `MARCA_DE_ERROR` de `lib/turnos/locucion-del-puente.ts`. */
        const val SUFIJO_ERROR = "#error"
        const val SIN_LOCUCION = ""
    }
}
