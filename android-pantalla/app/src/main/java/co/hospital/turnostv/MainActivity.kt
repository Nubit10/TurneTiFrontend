package co.hospital.turnostv

import android.annotation.SuppressLint
import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Color
import android.graphics.Typeface
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.Uri
import android.net.http.SslError
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.SslErrorHandler
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextView
import android.widget.Toast
import org.json.JSONObject
import java.text.DateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.min
import kotlin.random.Random

/**
 * La app entera: un navegador a pantalla completa que abre la cartelera del
 * sistema (`/tv`) y la mantiene viva.
 *
 * LO QUE SE VE (la cartelera, el PIN) ES LA WEB DEL SERVIDOR. Asi, cambiar el
 * diseño o la configuracion no obliga a reinstalar nada: el televisor lo ve en
 * cuanto el servidor avisa. Esta capa solo pone lo que una pagina web no puede:
 *
 *   - pantalla completa, sin barras, horizontal y siempre encendida;
 *   - la campana suena sin que nadie toque la pantalla;
 *   - si la pagina no carga (sin internet, servidor caido, error 408/429/5xx,
 *     o tarda mas de 30 s), el aviso "Reconectando..." y reintentos solos con
 *     espera creciente de 2 s a 30 s, la misma politica que la pagina
 *     (`lib/api/reintento.ts`), sin que nadie toque el control;
 *   - al volver la red, reconecta en el acto (aviso del sistema, sin consultar
 *     a intervalos);
 *   - si el televisor arranco con la fecha mal (tras un apagon), lo dice y
 *     reintenta: sin la fecha buena ningun sitio seguro abre;
 *   - se abre sola al encender, y vuelve al frente si al apagar el televisor
 *     este se fue al menu (con el permiso que pide [ArranqueSolo]);
 *   - el aviso de version nueva (ver [ActualizadorApp]).
 *
 * Una vez cargada, la pagina se ocupa sola de su canal en vivo: reconecta,
 * muestra "reconectando" y se pone al dia.
 */
class MainActivity : Activity() {

    private lateinit var web: WebView
    private lateinit var aviso: TextView
    private var voz: VozDelTelevisor? = null
    private val hilo = Handler(Looper.getMainLooper())

    /** Reintentos seguidos de cargar la pagina; marca la espera del siguiente. */
    private var intentos = 0
    private var paginaCargada = false
    private var fallaEstaCarga = false
    /** Lo que se le dice a la sala mientras se reintenta. */
    private var motivoDeLaFalla = ""
    private var cuentaAtras: Runnable? = null
    private val cargaVencida = Runnable { if (!paginaCargada) falloAlCargar() }
    private var vigiaDeRed: ConnectivityManager.NetworkCallback? = null
    private var vigiaDePantalla: BroadcastReceiver? = null
    private lateinit var actualizador: ActualizadorApp
    private var yaPregunto = false
    private var ultimoAtras = 0L

    private val direccion = "${BuildConfig.SERVIDOR_URL}/tv"
    private val servidor: String? = Uri.parse(BuildConfig.SERVIDOR_URL).host
    private val origenDelSistema: Uri = Uri.parse(BuildConfig.SERVIDOR_URL)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        actualizador = ActualizadorApp(this)

        web = WebView(this)
        aviso = crearAviso()
        val raiz = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }
        raiz.addView(web, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        raiz.addView(aviso, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        setContentView(raiz)
        ocultarBarras()

        val versionNavegador = versionDelNavegador()
        if (versionNavegador in 1 until VERSION_MINIMA_NAVEGADOR) {
            // Con un navegador interno tan viejo la cartelera sale en blanco: se
            // explica que hacer en vez de dejar la pantalla negra sin razon.
            mostrarAviso(textoDeNavegadorViejo(versionNavegador))
            return
        }

        configurarNavegador()
        prepararVoz()
        vigilarLaRed()
        vigilarElApagado()
        cargar()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configurarNavegador() {
        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            // La campana del llamado suena sin que nadie toque el televisor.
            mediaPlaybackRequiresUserGesture = false
            cacheMode = WebSettings.LOAD_DEFAULT
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            useWideViewPort = true
            loadWithOverviewMode = true
            // El servidor reconoce la app y su version (se ve en el panel de Televisores).
            userAgentString = "$userAgentString TurnosTV/${BuildConfig.VERSION_NAME}"
        }
        // La sesion del televisor vive en una cookie: tiene que sobrevivir a
        // reinicios y apagones.
        CookieManager.getInstance().setAcceptCookie(true)

        // La cartelera se dibuja a 1920 de ancho (ver `app/tv/page.tsx`), igual
        // que en el PC por HDMI. Aqui se escala a la pantalla real del
        // televisor, sea 1280, 1920 o la que tenga, para que quepa entera.
        val anchoPantalla = maxOf(resources.displayMetrics.widthPixels, resources.displayMetrics.heightPixels)
        web.setInitialScale(maxOf(1, Math.round(anchoPantalla * 100f / ANCHO_CARTELERA)))
        web.setBackgroundColor(Color.BLACK)
        web.isFocusable = true
        web.isFocusableInTouchMode = true
        web.webChromeClient = WebChromeClient()
        web.webViewClient = object : WebViewClient() {

            override fun onPageStarted(view: WebView, url: String?, favicon: android.graphics.Bitmap?) {
                fallaEstaCarga = false
                voz?.esOrigenDelSistema = esDelSistema(url)
            }

            override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) {
                voz?.esOrigenDelSistema = esDelSistema(url)
            }

            override fun onPageFinished(view: WebView, url: String?) {
                if (fallaEstaCarga) return
                hilo.removeCallbacks(cargaVencida)
                paginaCargada = true
                intentos = 0
                ocultarAviso()
                CookieManager.getInstance().flush()
                web.requestFocus()
                preguntarUnaVez()
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) falloAlCargar()
            }

            @Deprecated("Solo se usa antes de Android 6")
            override fun onReceivedError(view: WebView, errorCode: Int, description: String?, failingUrl: String?) {
                if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) falloAlCargar()
            }

            override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, errorResponse: WebResourceResponse) {
                // Un 502/503 mientras se reinicia el servidor, o un 429 de nginx.
                if (request.isForMainFrame && esEstadoPasajero(errorResponse.statusCode)) falloAlCargar()
            }

            /**
             * El certificado NUNCA se salta. Casi siempre es la fecha: sin pila,
             * un TV Box arranca tras un apagon en 2015 o en 1970 hasta que la
             * toma de internet. Sin esto la carga se cancelaba en silencio y la
             * sala quedaba en negro, sin aviso ni reintento.
             */
            override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, error: SslError) {
                handler.cancel()
                if (paginaCargada || !esDelSistema(error.url)) return
                falloAlCargar(if (esPorLaFecha(error)) textoDeFechaMal() else getString(R.string.certificado_malo))
            }

            // La app solo navega por el sistema de turnos: nada de abrir otros sitios.
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                request.url.host != servidor

            @Deprecated("Solo se usa antes de Android 7")
            override fun shouldOverrideUrlLoading(view: WebView, url: String): Boolean =
                Uri.parse(url).host != servidor

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                // El motor del navegador se cayo (memoria en un TV Box modesto):
                // se rehace la pantalla entera en vez de quedar en negro.
                recreate()
                return true
            }
        }
    }

    /**
     * La voz de Android, respaldo de la del servidor (ver [VozDelTelevisor]).
     * Se crea UNA vez por actividad y se libera en [onDestroy]. Arranca sin
     * permiso de hablar: lo recibe cuando la pagina principal es del sistema.
     */
    private fun prepararVoz() {
        val puente = VozDelTelevisor(this) { id -> hilo.post { avisarFinDeVoz(id) } }
        voz = puente
        web.addJavascriptInterface(puente, NOMBRE_PUENTE_VOZ)
    }

    /** `window.__turnosTtsFin?.(id)`, solo en la pagina del sistema. El id lo arma la app (`turnos-N`). */
    private fun avisarFinDeVoz(id: String) {
        if (voz?.esOrigenDelSistema != true || !::web.isInitialized) return
        val llamada = "window.__turnosTtsFin && window.__turnosTtsFin(${JSONObject.quote(id)})"
        web.evaluateJavascript(llamada, null)
    }

    /** Mismo esquema, servidor y puerto que la direccion con que se compilo la APK. */
    private fun esDelSistema(url: String?): Boolean {
        val pagina = url?.let(Uri::parse) ?: return false
        return pagina.scheme == origenDelSistema.scheme &&
            pagina.host.equals(origenDelSistema.host, ignoreCase = true) &&
            pagina.port == origenDelSistema.port
    }

    private fun cargar() {
        cancelarCuentaAtras()
        paginaCargada = false
        hilo.removeCallbacks(cargaVencida)
        hilo.postDelayed(cargaVencida, MS_LIMITE_CARGA)
        web.loadUrl(direccion)
    }

    /** Lo que se arregla esperando; un 401/404 no (la pagina pide el PIN ella sola). */
    private fun esEstadoPasajero(estado: Int): Boolean = estado == 408 || estado == 429 || estado >= 500

    /**
     * La pagina no cargo. Se avisa y se reintenta con espera creciente y un
     * poco de azar (2 s, 4 s, 8 s... hasta 30 s): si el servidor esta caido,
     * los televisores del hospital no lo martillean todos a la vez.
     */
    private fun falloAlCargar(motivo: String = getString(R.string.sin_conexion)) {
        hilo.removeCallbacks(cargaVencida)
        if (!paginaCargada && fallaEstaCarga && cuentaAtras != null) return
        motivoDeLaFalla = motivo
        fallaEstaCarga = true
        paginaCargada = false
        web.stopLoading()
        val base = min(MS_ESPERA_MAXIMA, MS_ESPERA_INICIAL shl min(intentos, 4))
        val espera = (base * (0.75 + Random.nextDouble() * 0.5)).toLong()
        intentos++
        contarHasta(espera)
    }

    /**
     * Cuenta con el reloj de encendido y no con la hora: si el televisor corrige
     * su fecha a mitad de la cuenta (de 2027 a hoy), con la hora la espera
     * duraria meses.
     */
    private fun contarHasta(espera: Long) {
        cancelarCuentaAtras()
        val fin = SystemClock.elapsedRealtime() + espera
        val paso = object : Runnable {
            override fun run() {
                val quedan = ((fin - SystemClock.elapsedRealtime()) / 1000).coerceAtLeast(0)
                if (quedan <= 0) {
                    mostrarAviso(motivoDeLaFalla + "\n\n" + getString(R.string.reconectando))
                    cargar()
                    return
                }
                mostrarAviso(motivoDeLaFalla + "\n\n" + getString(R.string.reintentando, quedan.toInt()))
                hilo.postDelayed(this, 1000)
            }
        }
        cuentaAtras = paso
        paso.run()
    }

    private fun cancelarCuentaAtras() {
        cuentaAtras?.let { hilo.removeCallbacks(it) }
        cuentaAtras = null
    }

    /**
     * Al volver la red, si se estaba esperando para reintentar, se carga YA. Es un
     * aviso del sistema: la app no pregunta nada. Con una carga en marcha no se
     * toca: este aviso llega tambien al arrancar, y cargar dos veces cancelaba la
     * primera, que Android da por terminada: la app creia tener la pagina puesta
     * y un fallo de la segunda dejaba la sala en negro, sin reintentos.
     */
    private fun vigilarLaRed() {
        val conectividad = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val vigia = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                hilo.post {
                    if (!paginaCargada && cuentaAtras != null) {
                        intentos = 0
                        cargar()
                    }
                }
            }
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                conectividad.registerDefaultNetworkCallback(vigia)
            } else {
                val pedido = NetworkRequest.Builder().addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET).build()
                conectividad.registerNetworkCallback(pedido, vigia)
            }
            vigiaDeRed = vigia
        } catch (ignorada: RuntimeException) {
            // Sin aviso del sistema quedan los reintentos con espera creciente.
        }
    }

    /**
     * Hay televisores que, al apagarlos con el control, se duermen Y se van al
     * menu: al otro dia la sala amanece sin cartelera. Al apagarse (y por si
     * acaso al encenderse) la app vuelve al frente. Desde Android 10 hace falta
     * el permiso de [ArranqueSolo]. Quien sale con ATRAS dos veces no la ve
     * volver: ahi la actividad termina y con ella este vigia.
     */
    private fun vigilarElApagado() {
        val vigia = object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) {
                hilo.removeCallbacks(volverAlFrente)
                hilo.postDelayed(volverAlFrente, MS_TRAS_APAGAR)
            }
        }
        registerReceiver(vigia, IntentFilter(Intent.ACTION_SCREEN_OFF).apply { addAction(Intent.ACTION_SCREEN_ON) })
        vigiaDePantalla = vigia
    }

    private val volverAlFrente = Runnable {
        try {
            startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (ignorada: RuntimeException) {
            // El sistema no lo permite: se abre con el control.
        }
    }

    /**
     * Las preguntas (version nueva, arranque solo) esperan a que la cartelera
     * este puesta: mientras arranca el navegador, un TV Box modesto no atiende el
     * control y Android avisa que la app "no responde". Y van de una en una.
     */
    private fun preguntarUnaVez() {
        if (yaPregunto) return
        yaPregunto = true
        hilo.postDelayed({ actualizador.comprobar { ArranqueSolo(this).ofrecer() } }, MS_ANTES_DE_PREGUNTAR)
    }

    /** La version de Chrome que trae el navegador interno, o 0 si no se sabe. */
    private fun versionDelNavegador(): Int {
        val agente = try {
            WebSettings.getDefaultUserAgent(this)
        } catch (ignorada: RuntimeException) {
            return 0
        }
        return Regex("Chrome/(\\d+)").find(agente)?.groupValues?.get(1)?.toIntOrNull() ?: 0
    }

    /**
     * Actualizar el navegador interno solo sirve desde Android 7: para los
     * anteriores Google ya no saca versiones que lleguen a la 111.
     */
    private fun textoDeNavegadorViejo(version: Int): String =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            getString(R.string.webview_vieja, version)
        } else {
            getString(R.string.televisor_viejo, Build.VERSION.RELEASE)
        }

    private fun esPorLaFecha(error: SslError): Boolean =
        error.hasError(SslError.SSL_DATE_INVALID) || error.hasError(SslError.SSL_NOTYETVALID) || error.hasError(SslError.SSL_EXPIRED)

    private fun textoDeFechaMal(): String {
        val fecha = DateFormat.getDateTimeInstance(DateFormat.LONG, DateFormat.SHORT, Locale("es", "CO")).format(Date())
        return getString(R.string.fecha_mal, fecha)
    }

    private fun crearAviso(): TextView = TextView(this).apply {
        setBackgroundColor(Color.argb(235, 2, 6, 23))
        setTextColor(Color.WHITE)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 26f)
        typeface = Typeface.DEFAULT_BOLD
        gravity = Gravity.CENTER
        val margen = (48 * resources.displayMetrics.density).toInt()
        setPadding(margen, margen, margen, margen)
        visibility = View.GONE
    }

    private fun mostrarAviso(texto: String) {
        aviso.text = texto
        aviso.visibility = View.VISIBLE
    }

    private fun ocultarAviso() {
        aviso.visibility = View.GONE
    }

    @Suppress("DEPRECATION")
    private fun ocultarBarras() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let {
                it.hide(WindowInsets.Type.systemBars())
                it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            window.decorView.systemUiVisibility = (
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    or View.SYSTEM_UI_FLAG_FULLSCREEN
                    or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                )
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) ocultarBarras()
    }

    /**
     * ATRAS no saca de la cartelera por accidente: hay que pulsarlo dos veces
     * seguidas. Asi un toque suelto del control no deja la sala sin pantalla,
     * y el tecnico sigue pudiendo salir.
     */
    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.keyCode == KeyEvent.KEYCODE_BACK) {
            if (event.action == KeyEvent.ACTION_UP) {
                val ahora = SystemClock.elapsedRealtime()
                if (ultimoAtras != 0L && ahora - ultimoAtras < MS_DOBLE_ATRAS) {
                    finish()
                } else {
                    ultimoAtras = ahora
                    Toast.makeText(this, R.string.salir, Toast.LENGTH_SHORT).show()
                }
            }
            return true
        }
        return super.dispatchKeyEvent(event)
    }

    override fun onResume() {
        super.onResume()
        if (::web.isInitialized) web.onResume()
        actualizador.alVolver()
    }

    override fun onPause() {
        // La cookie de la sesion queda escrita en disco antes de que el sistema
        // pueda cerrar la app.
        CookieManager.getInstance().flush()
        if (::web.isInitialized) web.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        hilo.removeCallbacksAndMessages(null)
        vigiaDePantalla?.let { unregisterReceiver(it) }
        vigiaDeRed?.let {
            try {
                (getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager).unregisterNetworkCallback(it)
            } catch (ignorada: RuntimeException) {
            }
        }
        voz?.liberar()
        voz = null
        if (::web.isInitialized) web.destroy()
        super.onDestroy()
    }

    private companion object {
        /** El sistema compila la web para Chrome 111 o mas nuevo (Next.js 16). */
        const val VERSION_MINIMA_NAVEGADOR = 111
        /** El ancho en que se dibuja la cartelera: el de un PC con pantalla Full HD. */
        const val ANCHO_CARTELERA = 1920
        const val MS_ESPERA_INICIAL = 2_000L
        const val MS_ESPERA_MAXIMA = 30_000L
        /** Si la pagina no termino de cargar en este tiempo, se da por fallida. */
        const val MS_LIMITE_CARGA = 30_000L
        const val MS_DOBLE_ATRAS = 2_000L
        const val MS_ANTES_DE_PREGUNTAR = 3_000L
        /** Lo que tarda el televisor en irse al menu despues de apagarse. */
        const val MS_TRAS_APAGAR = 1_500L
        /** Como la ve la pagina: `window.TurnosTTS`. */
        const val NOMBRE_PUENTE_VOZ = "TurnosTTS"
    }
}
