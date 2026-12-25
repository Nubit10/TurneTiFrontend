/**
 * El canal en vivo del Backend (SSE sobre `fetch`, SPEC-21).
 *
 * POR QUE NO `EventSource`: al rehacer el canal a mano (vigia, volver la red)
 * un `EventSource` nuevo no manda `Last-Event-ID`, y el servidor no podria
 * reenviar lo perdido. Con `fetch` la cabecera va siempre. El token no: la
 * peticion sale al mismo origen y `proxy.ts` pone el Bearer.
 *
 * - Guarda el ultimo `id` y lo manda al reconectar.
 * - El servidor cierra cada 4-6 min a proposito: se reabre tras `retry`
 *   (1 s) sin avisar como caida.
 * - Vigia: `MS_SILENCIO_MAXIMO` sin ningun mensaje → se aborta y reabre. Al
 *   volver la pestaña, con mas de `MS_SILENCIO_AL_VOLVER` sin nada, se rehace.
 * - 401 → `alNoAutorizado` y se detiene. 403 → `alProhibido` y se detiene.
 *   503 → espera el `Retry-After` (15 s). Otro fallo → espera creciente.
 * - `brand.changed` → `avisarLogoCambiado` (no llega a `alEvento`).
 * - `support.changed` → `avisarSoporteCambiado` (SPEC-66; tampoco llega).
 * - `support.typing` y `support.presence` → `avisarSenalDeSoporte` (SPEC-71).
 * - `session.closed` (medico) o `screen.unlinked` (televisor) →
 *   `alSesionCerrada` y se detiene: sin sesion no hay a que volver.
 */
import type { EventoTurno } from '@/lib/contratos/eventos-en-vivo'
import { crearLectorSse } from '@/lib/tiempo-real/lector-sse'
import { esperaTrasCanalLleno, interpretarMensajeDelCanal } from '@/lib/tiempo-real/mensajes'
import { esperaDeReintento } from '@/lib/api/reintento'
import { avisarLogoCambiado } from '@/lib/marca/aviso-logo'
import { avisarSenalDeSoporte, avisarSoporteCambiado } from '@/lib/soporte/aviso'

/** Sin ningun mensaje (el latido llega cada 20 s) durante esto, la conexion esta muerta. */
export const MS_SILENCIO_MAXIMO = 65_000
/** Al volver la pestaña al frente: sin nada en este rato, se rehace el canal. */
export const MS_SILENCIO_AL_VOLVER = 25_000
/** Lo que se espera tras un cierre normal si el servidor no dijo `retry:`. */
const MS_REINTENTO_POR_DEFECTO = 1000

export interface ManejoDelCanalDelBackend {
  ruta: string
  /** `channel.ready`: con `alDia: false` hay que releer el estado completo una vez. */
  alListo: (alDia: boolean) => void
  /** Un evento de datos, ya traducido. */
  alEvento: (evento: EventoTurno) => void
  /** La conexion se cerro o fallo (puede ser el cierre normal: se reabre sola). */
  alCaer: () => void
  /** 401 al abrir. El canal no se reabre. */
  alNoAutorizado: () => void
  /** 403 al abrir (el super admin no tiene negocio). El canal no se reabre. */
  alProhibido?: () => void
  /** `session.closed` (medico) o `screen.unlinked` (televisor). El canal no se reabre. */
  alSesionCerrada?: () => void
  /** Para las pruebas. */
  pedirAlServidor?: typeof fetch
}

export interface CanalDelBackend {
  cerrar: () => void
}

export function crearCanalDelBackend(manejo: ManejoDelCanalDelBackend): CanalDelBackend {
  const pedirAlServidor = manejo.pedirAlServidor ?? ((url, init) => fetch(url, init))
  let ultimoId: string | null = null
  let msReintento = MS_REINTENTO_POR_DEFECTO
  let fallos = 0
  let detenido = false
  let control: AbortController | null = null
  let reapertura: ReturnType<typeof setTimeout> | null = null
  let vigia: ReturnType<typeof setTimeout> | null = null
  let ultimoMensajeEn = Date.now()

  function limpiarTemporizadores() {
    if (reapertura) clearTimeout(reapertura)
    if (vigia) clearTimeout(vigia)
    reapertura = null
    vigia = null
  }

  function armarVigia() {
    if (vigia) clearTimeout(vigia)
    vigia = setTimeout(() => {
      vigia = null
      rehacer()
    }, MS_SILENCIO_MAXIMO)
  }

  function reabrirEn(ms: number) {
    if (detenido) return
    limpiarTemporizadores()
    reapertura = setTimeout(() => {
      reapertura = null
      void abrir()
    }, ms)
  }

  function detener() {
    detenido = true
    limpiarTemporizadores()
    control?.abort()
    control = null
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', alVolverLaRed)
      document.removeEventListener('visibilitychange', alVolverAlFrente)
    }
  }

  function rehacer() {
    if (detenido) return
    control?.abort()
    control = null
    manejo.alCaer()
    void abrir()
  }

  function alMensaje(datos: string, id: string | null) {
    ultimoMensajeEn = Date.now()
    armarVigia()
    if (id !== null) ultimoId = id
    const mensaje = interpretarMensajeDelCanal(datos)
    if (!mensaje) return
    if (mensaje.tipo === 'listo') {
      fallos = 0
      // Lo perdido no se pudo reenviar: el logo pudo cambiar entretanto (SPEC-29).
      if (!mensaje.alDia) {
        avisarLogoCambiado()
        avisarSoporteCambiado()
      }
      manejo.alListo(mensaje.alDia)
    } else if (mensaje.tipo === 'sesion-cerrada') {
      detener()
      manejo.alSesionCerrada?.()
    } else if (mensaje.tipo === 'soporte') {
      avisarSoporteCambiado(mensaje.aviso)
    } else if (mensaje.tipo === 'soporte-ahora') {
      avisarSenalDeSoporte(mensaje.senal)
    } else if (mensaje.tipo === 'evento') {
      // El logo no es un dato de turnos: se repinta la imagen y nada mas (SPEC-29).
      if (mensaje.evento.tipo === 'marca.cambiada') avisarLogoCambiado(mensaje.evento.logo, mensaje.evento.nombre)
      else manejo.alEvento(mensaje.evento)
    }
  }

  function trasRechazo(respuesta: Response) {
    if (respuesta.status === 401) {
      detener()
      return manejo.alNoAutorizado()
    }
    if (respuesta.status === 403) {
      detener()
      return manejo.alProhibido?.()
    }
    manejo.alCaer()
    if (respuesta.status === 503) return reabrirEn(esperaTrasCanalLleno(respuesta.headers.get('retry-after')))
    reabrirEn(esperaDeReintento(fallos++))
  }

  async function abrir() {
    if (detenido) return
    if (reapertura) clearTimeout(reapertura)
    reapertura = null
    control?.abort()
    const propio = new AbortController()
    control = propio
    armarVigia()
    const cabeceras: Record<string, string> = { accept: 'text/event-stream', 'cache-control': 'no-cache' }
    if (ultimoId) cabeceras['last-event-id'] = ultimoId

    let respuesta: Response
    try {
      respuesta = await pedirAlServidor(manejo.ruta, { headers: cabeceras, signal: propio.signal, cache: 'no-store', credentials: 'same-origin' })
    } catch {
      if (control !== propio) return
      manejo.alCaer()
      return reabrirEn(esperaDeReintento(fallos++))
    }
    if (control !== propio) return
    if (!respuesta.ok || !respuesta.body) {
      void respuesta.body?.cancel().catch(() => {})
      return trasRechazo(respuesta)
    }

    const lector = crearLectorSse(
      (mensaje) => {
        if (control === propio) alMensaje(mensaje.datos, mensaje.id)
      },
      (ms) => {
        msReintento = ms
      },
    )
    const decodificador = new TextDecoder()
    const flujo = respuesta.body.getReader()
    try {
      for (;;) {
        const { done, value } = await flujo.read()
        if (done || control !== propio) break
        lector.leer(decodificador.decode(value, { stream: true }))
      }
    } catch {
      if (control !== propio) return
      manejo.alCaer()
      return reabrirEn(esperaDeReintento(fallos++))
    }
    if (control !== propio) return
    // Cierre del servidor (el normal, cada 4-6 min): se reabre en silencio.
    control = null
    manejo.alCaer()
    reabrirEn(msReintento)
  }

  function alVolverLaRed() {
    fallos = 0
    rehacer()
  }

  function alVolverAlFrente() {
    if (document.visibilityState !== 'visible') return
    if (Date.now() - ultimoMensajeEn > MS_SILENCIO_AL_VOLVER) rehacer()
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('online', alVolverLaRed)
    document.addEventListener('visibilitychange', alVolverAlFrente)
  }
  void abrir()
  return { cerrar: detener }
}
