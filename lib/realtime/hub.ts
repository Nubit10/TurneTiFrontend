/**
 * Hub de eventos en tiempo real (en proceso).
 *
 * Usa un `EventEmitter` de Node guardado en `globalThis` para sobrevivir al
 * HMR de desarrollo y a que distintos route handlers importen este modulo de
 * forma independiente (Next.js puede crear multiples instancias de modulo).
 *
 * Sirve como puente entre las acciones del consultorio o la ventanilla
 * (POST /api/turnos/**) y la pantalla de la sala de espera, que se suscribe
 * via Server-Sent Events (SSE) en GET /api/turnos/stream.
 *
 * IMPORTANTE: lo que viaja aqui llega a una pantalla SIN sesion. Por eso los
 * eventos cargan `CasillaPantalla`, que por construccion no tiene ningun dato
 * del paciente: solo el turno, el consultorio y el doctor.
 *
 * NOTA: esto funciona en un unico proceso/servidor. Si en produccion se
 * despliega con varias instancias, habria que migrar a un bus compartido
 * (Redis pub/sub, etc.). Para el despliegue en una sola VPS es suficiente.
 */
import { EventEmitter } from 'events'
import { topeDeConexionesEnVivo } from './aforo'
import type { CasillaPantalla } from '@/lib/turnos/types'
import type { GeneroVoz } from '@/lib/turnos/voz-del-llamado'

export type EventoTurno =
  /** Se llamo (o se repitio) un turno: la pantalla lo destaca y lo anuncia. */
  | { tipo: 'turno.llamado'; casilla: CasillaPantalla; repetido: boolean }
  /** El consultorio quedo libre: la pantalla apaga esa casilla. */
  | { tipo: 'modulo.liberado'; moduloId: string; puesto?: string }
  /**
   * Cambio la fila de espera (una llegada registrada en admisiones, un turno
   * nuevo de ventanilla): quien atiende esa fila recarga sus pendientes.
   *
   * No lleva el turno ni nada del paciente a proposito: solo dice QUE fila se
   * movio, porque este mismo canal lo escucha la pantalla sin sesion.
   */
  | { tipo: 'fila.cambiada'; servicioId: string; profesionalId: string | null }
  /**
   * Cambio el "Proximo" de alguna casilla sin que nadie llamara (un paciente
   * que esperaba se paso a otro medico). El televisor vuelve a pedir su foto,
   * con una espera dispersa (ver `esperaParaResincronizarCartelera`). Sin datos
   * dentro: el canal lo escucha la pantalla sin sesion.
   */
  | { tipo: 'cartelera.cambiada' }
  /**
   * El administrador guardo la configuracion: la pantalla vuelve a pedir su
   * estado y se repinta con lo nuevo.
   *
   * SIN ESTO EL CAMBIO TARDABA HASTA UN MINUTO. El televisor solo se
   * resincroniza cada `MS_RESINCRONIZAR`, asi que al cambiarle el diseño —o el
   * mensaje del pie, o el volumen— las salas seguian con lo anterior durante
   * casi un minuto, sin ninguna señal de que algo estuviera en camino. Quien
   * acababa de guardar lo leia como que no habia funcionado, volvia a guardar,
   * y asi.
   *
   * No lleva la configuracion dentro a proposito: este canal lo escucha la
   * pantalla de la sala de espera, que no tiene sesion. El evento solo dice
   * "vuelve a preguntar", y lo que se le responde ya pasa por la ruta publica,
   * que decide que sale hacia alla.
   */
  | { tipo: 'configuracion.cambiada' }
  /**
   * El administrador cambio el logo institucional (Ajustes). Cada pantalla
   * vuelve a pedir SOLO la imagen del logo, sin resincronizar nada mas: el
   * televisor no recarga nunca la pagina y sin esto seguia con el viejo.
   */
  | { tipo: 'marca.cambiada' }
  /**
   * El panel de simulacion borro los turnos de hoy (solo pruebas). Todas las
   * pantallas vuelven a pedir su estado: sin esto, el televisor seguia
   * mostrando los turnos borrados hasta la resincronizacion del minuto.
   */
  | { tipo: 'datos.reiniciados' }
  /**
   * Cambio el dia en Colombia (medianoche): los llamados de ayer ya no van en
   * la cartelera. Lo publica UNA vez por servidor `lib/realtime/cambio-de-dia.ts`.
   *
   * EXISTE PARA QUITAR EL REFRESCO DE CADA MINUTO. El televisor pedia el estado
   * completo cada 60 s, entre otras cosas para enterarse de la medianoche: con
   * veinte pantallas eran veintiocho mil peticiones al dia para enterarse de
   * algo que pasa una vez. Ahora el servidor lo avisa y cada pantalla pregunta
   * una sola vez.
   */
  | { tipo: 'dia.cambiado' }
  /**
   * El administrador pulso "Probar en los TV" (Ajustes > Voz del llamado).
   * Solo lleva la identidad del audio de prueba (texto inventado, nunca de un
   * paciente) y como sonarlo: cada televisor lo pide y lo reproduce una vez.
   */
  | { tipo: 'voz.prueba'; id: string; volumen: number; campanaAntes: boolean; genero?: GeneroVoz }
  /** SPEC-34: cambio algo de esos televisores (`screen.changed` del Backend). */
  | { tipo: 'televisor.cambiado'; televisorIds: string[] }
  /** SPEC-39: cambio algo de admisiones en esas salas (`admissions.changed`). */
  | { tipo: 'admisiones.cambiadas'; salaIds: string[]; cambio: string | null }
  /** SPEC-42: el conector de la agenda fallo, se detuvo o volvio (`connector.changed`). */
  | { tipo: 'conector.cambiado'; status: 'ok' | 'failed' | 'stopped'; failures: number; message: string | null }

const EVENTO = 'turno'

/**
 * Cuantos eventos recientes se guardan para reenviarlos a quien reconecta.
 *
 * Una jornada intensa son unos pocos llamados por minuto; doscientos cubren de
 * sobra el segundo que tarda una pantalla en volver tras el reciclado del
 * canal, y ocupan unas decenas de KB.
 */
const EVENTOS_GUARDADOS = 200

/**
 * Cuanto puede tener de viejo un evento para reenviarlo al reconectar.
 *
 * Pasado esto, la pantalla pide el estado completo en vez de recibir la
 * tanda: reenviar los llamados de un corte largo haria sonar la campana por
 * cada uno, como si acabaran de pasar. La foto completa ya sabe cuales son
 * recientes (ver `mezclarFotoDePantalla`).
 */
export const MS_REENVIABLE = 2 * 60_000

/** Un evento con su marca: `<arranque>.<numero>`, la que viaja como `id:` del SSE. */
export interface EventoMarcado {
  marca: string
  evento: EventoTurno
}

interface Guardado extends EventoMarcado {
  numero: number
  en: number
}

/** Que eventos recibe una conexion concreta (el televisor de un grupo). Sin filtro: todos. */
export type FiltroDeEventos = (evento: EventoTurno) => boolean

/** Completa un evento antes de publicarlo. Sincrono y de memoria: corre dentro de cada llamado. */
export type PreparadorDeEventos = (evento: EventoTurno) => EventoTurno

/** Quien escucha el hub. La marca solo la necesita el canal SSE. */
export type OyenteDelHub = (evento: EventoTurno, marca: string) => void

/**
 * Oyentes que no son conexiones de navegador: hoy solo la cache de la pantalla
 * publica (`lib/turnos/pantalla-cacheada.ts`), que se suscribe una vez y se
 * queda. Se deja holgura para no tener que tocar esto al añadir otro.
 */
const MARGEN_DE_OYENTES = 10

class RealtimeHub {
  private emitter = new EventEmitter()

  /**
   * Identifica a ESTE hub. Una marca de otro proceso (el servidor se
   * reinicio) o de otro hub (la demostracion) no se puede continuar.
   */
  private readonly arranque = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
  private numero = 0
  private readonly recientes: Guardado[] = []
  private preparar: PreparadorDeEventos = (evento) => evento

  constructor() {
    /*
      El tope de oyentes sale del aforo del canal, no de un numero escrito aqui.

      Cada conexion SSE engancha un oyente (mas el permanente de la cache de la
      pantalla, y de ahi el margen). Estaba fijo en 100 mientras el aforo
      admitia 200: pasando de cien televisores y consultorios conectados, Node
      avisaba de una fuga que no existia —las conexiones estaban admitidas a
      proposito— y ensuciaba el log con trazas en cada suscripcion. Ahora subir
      el aforo con `TURNOS_MAX_CANAL_EN_VIVO` sube los dos a la vez.
    */
    this.emitter.setMaxListeners(topeDeConexionesEnVivo() + MARGEN_DE_OYENTES)
  }

  /**
   * Un solo paso sincrono que completa el evento ANTES de entregarlo a nadie
   * (hoy: el programa y la especialidad del medico en el llamado, desde
   * memoria, ver `lib/catalogo-del-medico/en-llamados.ts`). Asi la voz del
   * servidor, el televisor y la tanda de perdidos ven el mismo evento.
   */
  prepararEventosCon(preparar: PreparadorDeEventos) {
    this.preparar = preparar
  }

  publish(recibido: EventoTurno) {
    const evento = this.preparado(recibido)
    const numero = ++this.numero
    const marca = `${this.arranque}.${numero}`
    this.recientes.push({ numero, marca, evento, en: Date.now() })
    if (this.recientes.length > EVENTOS_GUARDADOS) this.recientes.shift()
    this.emitter.emit(EVENTO, evento, marca)
  }

  /** Si preparar fallara, sale el evento tal cual: un llamado nunca se pierde por un adorno. */
  private preparado(evento: EventoTurno): EventoTurno {
    try {
      return this.preparar(evento)
    } catch {
      return evento
    }
  }

  subscribe(listener: OyenteDelHub): () => void {
    this.emitter.on(EVENTO, listener)
    return () => this.emitter.off(EVENTO, listener)
  }

  /**
   * Lo que se perdio quien vio por ultima vez `marca`, en orden.
   *
   * Devuelve `null` cuando NO se puede garantizar que la tanda este completa
   * —marca de otro hub o de antes de un reinicio, eventos ya descartados del
   * guardado, o demasiado viejos (ver `MS_REENVIABLE`)—: entonces quien
   * reconecta tiene que pedir el estado completo. Una lista vacia significa
   * que no se perdio nada.
   *
   * ASI LA RECONEXION NO TOCA LA BASE. El servidor recicla cada conexion cada
   * pocos minutos; antes cada pantalla pedia el estado completo al volver, y
   * ahora solo recibe lo que paso durante el segundo que estuvo fuera.
   */
  eventosDesde(marca: string | null | undefined, ahora = Date.now(), filtro?: FiltroDeEventos): EventoMarcado[] | null {
    if (!marca) return null
    const [arranque, texto] = marca.split('.')
    const visto = Number(texto)
    if (arranque !== this.arranque || !Number.isInteger(visto) || visto < 0 || visto > this.numero) return null
    if (visto === this.numero) return []

    const primero = this.recientes[0]
    if (!primero || primero.numero > visto + 1) return null

    // Con filtro (televisor de grupo) la antiguedad se mide solo sobre lo que
    // ESTE televisor recibe: los llamados de otros grupos nunca le llegan, y si
    // contaran, cada reciclado le haria pedir la foto entera.
    const perdidos = this.recientes.filter((guardado) => guardado.numero > visto && (!filtro || filtro(guardado.evento)))
    if (perdidos.some((guardado) => ahora - guardado.en > MS_REENVIABLE)) return null
    return perdidos.map(({ marca: suya, evento }) => ({ marca: suya, evento }))
  }
}

export type { RealtimeHub }

/**
 * Un canal APARTE del de las salas reales: lo usa la cuenta de demostracion
 * (`lib/demostracion/mundo.ts`) para que sus llamados de prueba nunca suenen
 * en un televisor del hospital.
 */
export function crearHubAparte(): RealtimeHub {
  return new RealtimeHub()
}

declare global {
  var __turnosRealtimeHub: RealtimeHub | undefined
}

export const realtimeHub: RealtimeHub = globalThis.__turnosRealtimeHub ?? new RealtimeHub()

// Se guarda SIEMPRE, tambien en produccion. Guardarlo solo en desarrollo
// contradecia el motivo por el que existe: si Next evalua este modulo en dos
// contextos, quien publica el llamado y quien lo escucha por SSE terminan en
// hubs distintos y la pantalla de la sala de espera se queda congelada,
// mostrando turnos viejos sin ningun error visible.
globalThis.__turnosRealtimeHub = realtimeHub
