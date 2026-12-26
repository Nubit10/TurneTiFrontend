'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import {
  MS_SILENCIO_AL_VOLVER,
  MS_SILENCIO_MAXIMO,
  RUTA_EVENTOS_EN_VIVO,
  esCambioDeDatos,
  interpretarMensaje,
} from '@/lib/realtime/canal'
import type { EventoTurno } from '@/lib/contratos/eventos-en-vivo'
import { crearUltimaPeticion, type UltimaPeticion } from '@/lib/api/ultima-peticion'
import { crearLimitador, type Limitador } from '@/lib/api/limitador'
import {
  cargarConReintento,
  crearComprobacionPeriodica,
  crearReintento,
  esperaDeReintento,
  type Reintento,
  type ResultadoDeCarga,
} from '@/lib/api/reintento'
import { fechaTrasCambioDeDia } from '@/lib/api/cambio-de-dia'
import { hoyEnColombia, irAlLoginPorSesionVencida, pedir } from '@/lib/api/cliente'
import { crearCanalDelBackend } from '@/lib/api/canal-en-vivo'
import { RUTA_CANAL_DEL_PERSONAL } from '@/lib/contratos/canal-en-vivo'
import type { Modulo, Profesional, Servicio } from '@/lib/turnos/types'
import { ordenarModulos } from '@/lib/turnos/orden-consultorios'
import { horaColombia } from '@/lib/turnos/tiempo'
import { soloNombres, type NombreDeCatalogo } from '@/lib/turnos/nombres-de-respaldo'
import { pedirConsultorios, pedirProfesionales, pedirServicios } from '@/lib/api/catalogos-del-backend'
import { avisarLogoCambiado } from '@/lib/marca/aviso-logo'
import { avisarCanalAbierto } from '@/lib/version/actividad'

/**
 * Devuelve `valor`, pero solo despues de `ms` sin que vuelva a cambiar.
 *
 * Lo usan las pantallas que buscan solas al mover un filtro: sin este retraso,
 * escribir "Pérez" en un buscador dispararia cinco consultas.
 */
export function useValorConRetraso<T>(valor: T, ms = 350): T {
  const [diferido, setDiferido] = useState(valor)

  useEffect(() => {
    const id = setTimeout(() => setDiferido(valor), ms)
    return () => clearTimeout(id)
  }, [valor, ms])

  return diferido
}

/**
 * Cuanto se espera antes de recargar por un evento, para juntar en una sola
 * recarga la rafaga de eventos que llegan casi al tiempo (a primera hora, diez
 * consultorios pasando paciente producian diez recargas seguidas para pintar
 * exactamente el mismo estado final).
 */
const MS_AGRUPAR_EVENTOS = 300

/** Como esta la conexion de eventos, para poder decirselo a quien mira. */
export type EstadoConexionEnVivo = 'en-vivo' | 'reconectando'

type CallbacksEnVivo = {
  recargar: () => void
  interesa?: (evento: EventoTurno) => boolean
  alEvento?: (evento: EventoTurno) => void
  alConectar?: () => void
  alSesionCerrada?: () => void
  alNoAutorizado?: () => void
}

type OpcionesRecargaEnVivo = {
  /** Que eventos disparan la recarga. Por defecto, todos. */
  interesa?: (evento: EventoTurno) => boolean
  /**
   * Cada evento de datos tal cual llega, antes de juntarlos en una recarga:
   * para la pantalla que tiene que reaccionar a un tipo concreto (recargar
   * los catalogos, por ejemplo) sin abrir una segunda conexion.
   */
  alEvento?: (evento: EventoTurno) => void
  /**
   * Cada vez que el canal (re)conecta, ademas de `recargar`: para lo que solo
   * se recarga con eventos concretos (los catalogos) y se pierde si ese evento
   * llego durante el corte.
   */
  alConectar?: () => void
  /** El servidor cerro la sesion de este equipo por el canal (`session.closed`). */
  alSesionCerrada?: () => void
  /** 401 al abrir el canal. Por defecto, al login (la sesion del personal vencio). */
  alNoAutorizado?: () => void
  /** Se apaga mientras la pantalla no tenga sentido (sin servicio elegido, enlace vencido). */
  activo?: boolean
  /**
   * De donde cuelga el canal. Por defecto, el del personal
   * (`RUTA_CANAL_DEL_PERSONAL`); el medico usa el suyo (`RUTA_CANAL_DEL_MEDICO`).
   */
  ruta?: string
}

/**
 * Temporizador que se rearma: cada `rearmar()` reinicia la cuenta desde cero.
 *
 * Lo usan las dos esperas de este archivo, que son la misma mecanica: juntar
 * una rafaga de eventos en una sola recarga, y vigilar un silencio.
 */
function crearEsperaRearmable(ms: number, alCumplirse: () => void) {
  let temporizador: ReturnType<typeof setTimeout> | null = null

  const cancelar = () => {
    if (temporizador) clearTimeout(temporizador)
    temporizador = null
  }

  const rearmar = () => {
    cancelar()
    temporizador = setTimeout(() => {
      temporizador = null
      alCumplirse()
    }, ms)
  }

  // Arma solo si no hay una cuenta en curso: una sucesion de avisos (los
  // reintentos fallidos del navegador) no puede aplazar el plazo para siempre.
  const armarSiNoEsta = () => {
    if (!temporizador) rearmar()
  }

  return { rearmar, cancelar, armarSiNoEsta }
}

/**
 * Cuanto se espera antes de decir "reconectando" tras un corte del canal.
 *
 * El servidor cierra cada conexion cada pocos minutos a proposito (el
 * reciclado, ver `lib/realtime/conexion.ts`) y el navegador la reabre en un
 * segundo. Avisar en el acto ponia el semaforo en rojo en TODAS las pantallas
 * cada 4-6 minutos, y el personal aprendia a ignorarlo justo cuando importa.
 * Si en este rato no vuelve a abrir, entonces si es un corte y se avisa.
 */
const MS_GRACIA_RECONEXION = 4000

// La espera de reintento vive en `lib/api/reintento.ts`: la comparten el canal
// y el reintento de las cargas. Se reexporta para quien ya la importaba de aqui.
export { esperaDeReintento }

export type ManejoDeCanal = {
  /**
   * El canal (re)abrio. `alDia` solo puede valer `true` con `reanudable`: el
   * servidor reenvio lo que se perdio y no hace falta pedir el estado completo.
   */
  alConectar: (conexion: { alDia: boolean }) => void
  alPerderse: () => void
  alCambiarLosDatos: (evento: EventoTurno) => void
  /** Volvio la red o el primer plano: recargar ya, sin esperar a que el canal reabra. */
  alVolver?: () => void
  /** De donde cuelga el canal. Por defecto, el de los funcionarios (`RUTA_EVENTOS_EN_VIVO`). */
  ruta?: string
  /**
   * Reanudar sin resincronizar: el canal recuerda la ultima marca recibida y,
   * al rehacerse, le pide al servidor solo lo que se perdio. `alConectar`
   * espera entonces a que el servidor diga si quedo al dia (`canal.listo`).
   * Lo usa el televisor, que ya no se refresca solo cada minuto.
   */
  reanudable?: boolean
  /**
   * El servidor cerro la sesion de este equipo: desvinculo el televisor o
   * cerro la sesion del medico (`pantalla.desvinculada`, `sesion.cerrada`). El
   * canal se cierra para siempre (no reintenta: sin sesion no hay a que volver)
   * y la pantalla pide el PIN.
   */
  alDesvincular?: () => void
  /**
   * El servidor RECHAZO abrir el canal (401, 503...). La pantalla puede
   * comprobar por su lado si su sesion sigue valida (el medico revocado).
   */
  alRechazarse?: () => void
}

/**
 * Conexion de eventos que SE VIGILA A SI MISMA.
 *
 * Un SSE puede morir en silencio: el NAT vence la sesion, un firewall se traga
 * los paquetes o el equipo salta de wifi y el socket queda a medias. El
 * navegador deja la conexion en `OPEN`, no llama nunca a `onerror`, y la
 * pantalla se queda verde con la fila congelada; el doctor llama al siguiente
 * sobre una lista vieja sin ninguna senal de que algo va mal.
 *
 * Por eso el vigia: es un temporizador LOCAL (no le pide nada al servidor) que
 * se rearma con cada mensaje recibido, incluido el latido del canal. Si se
 * cumple, es que no llega ni el latido, asi que la conexion se da por muerta y
 * se rehace; al reconectar, `alConectar` vuelve a poner los datos al dia.
 *
 * Se exporta para la pantalla publica del televisor, que no encaja en
 * `useRecargaEnVivo`: no recarga entera con cada evento, aplica CADA evento a
 * la casilla que le toca y hace sonar la campana. Necesita el mismo canal que
 * se vigila a si mismo —el televisor lleva dias encendido, es el caso mas
 * expuesto a que el SSE muera en silencio— pero no la recarga completa.
 */
export function crearCanalEnVivo(manejo: ManejoDeCanal) {
  let eventos: EventSource | null = null
  let intentosFallidos = 0
  let reintento: ReturnType<typeof setTimeout> | null = null
  // La ultima marca recibida (el `id:` del SSE), para reanudar desde ahi.
  let ultimaMarca = ''
  // Cuando llego lo ultimo por el canal (apertura, latido o evento).
  let ultimoMensajeEn = Date.now()
  const ruta = manejo.ruta ?? RUTA_EVENTOS_EN_VIVO

  /*
   * Al rehacer el canal a mano se crea un `EventSource` nuevo, que ya no manda
   * `Last-Event-ID` por su cuenta: la marca va en la direccion. Cuando es el
   * navegador el que reconecta solo (el reciclado del servidor), manda la
   * cabecera, que el servidor prefiere.
   */
  function direccion(): string {
    if (!manejo.reanudable || !ultimaMarca) return ruta
    const separador = ruta.includes('?') ? '&' : '?'
    return `${ruta}${separador}desde=${encodeURIComponent(ultimaMarca)}`
  }

  const vigia = crearEsperaRearmable(MS_SILENCIO_MAXIMO, () => {
    manejo.alPerderse()
    reconectar()
  })
  const avisoDePerdida = crearEsperaRearmable(MS_GRACIA_RECONEXION, manejo.alPerderse)

  /**
   * Si la pantalla no quedo al dia (estuvo sin red, o el corte fue largo), el
   * logo pudo cambiar entretanto y su aviso se perdio: se vuelve a pedir.
   */
  function alConectar(conexion: { alDia: boolean }) {
    if (!conexion.alDia) avisarLogoCambiado()
    manejo.alConectar(conexion)
  }

  function cancelarReintento() {
    if (reintento) clearTimeout(reintento)
    reintento = null
  }

  function abrir() {
    const canal = new EventSource(direccion())
    canal.onopen = () => {
      intentosFallidos = 0
      ultimoMensajeEn = Date.now()
      avisoDePerdida.cancelar()
      vigia.rearmar()
      // Tras subir una version el servidor se reinicia y el canal reabre: el
      // aviso de version pregunta entonces (ver `AvisoDeVersion`).
      avisarCanalAbierto()
      // El reanudable espera a `canal.listo`: ahi sabe si quedo al dia.
      if (!manejo.reanudable) alConectar({ alDia: false })
    }
    canal.onerror = () => {
      // Con gracia: el reciclado del servidor reabre en un segundo y no es un
      // corte (ver `MS_GRACIA_RECONEXION`).
      avisoDePerdida.armarSiNoEsta()
      // Ante un corte de red el navegador reintenta solo (`CONNECTING`). Pero
      // si el servidor contesto con error (502/503 al reiniciar o desplegar,
      // o el aforo lleno), `EventSource` se CIERRA PARA SIEMPRE y no vuelve a
      // intentarlo: la pantalla quedaba muda hasta que el vigia despertara,
      // mas de un minuto despues. Se reprograma aqui con espera creciente.
      if (canal.readyState === EventSource.CLOSED && eventos === canal && !reintento) {
        manejo.alRechazarse?.()
        const espera = esperaDeReintento(intentosFallidos++)
        reintento = setTimeout(() => {
          reintento = null
          reconectar()
        }, espera)
      }
    }
    canal.onmessage = (mensaje: MessageEvent<string>) => {
      ultimoMensajeEn = Date.now()
      vigia.rearmar()
      if (mensaje.lastEventId) ultimaMarca = mensaje.lastEventId
      const recibido = interpretarMensaje(mensaje.data)
      if (!recibido) return
      if (recibido.tipo === 'canal.listo') {
        if (manejo.reanudable) alConectar({ alDia: recibido.alDia })
        return
      }
      // El logo no es un dato de turnos: se repinta la imagen y nada mas.
      if (recibido.tipo === 'marca.cambiada') {
        avisarLogoCambiado()
        return
      }
      if (recibido.tipo === 'pantalla.desvinculada' || recibido.tipo === 'sesion.cerrada') {
        cerrar()
        manejo.alDesvincular?.()
        return
      }
      // El latido solo demuestra que el canal sigue vivo: no trae novedades.
      if (esCambioDeDatos(recibido)) manejo.alCambiarLosDatos(recibido)
    }
    eventos = canal
    vigia.rearmar()
  }

  function soltar() {
    vigia.cancelar()
    avisoDePerdida.cancelar()
    cancelarReintento()
    eventos?.close()
    eventos = null
  }

  function reconectar() {
    soltar()
    abrir()
  }

  /*
   * Al volver la red no se espera al vigia: el socket viejo casi seguro murio
   * durante el hueco aunque el navegador diga `OPEN`. Se rehace ya, y al abrir,
   * `alConectar` pone los datos al dia.
   *
   * Al volver la pestaña/el televisor a primer plano (salvapantallas, equipo
   * suspendido, pestaña congelada) se rehace igual si el canal esta caido o si
   * lleva mas de `MS_SILENCIO_AL_VOLVER` sin recibir nada: un socket `OPEN`
   * pero muerto dejaba fuera las llegadas siguientes hasta que el vigia lo
   * detectaba, mas de un minuto despues. Con un mensaje reciente el canal
   * demostro estar vivo y solo se recargan los datos.
   */
  const alVolverLaRed = () => {
    intentosFallidos = 0
    manejo.alVolver?.()
    reconectar()
  }
  const canalVivoHacePoco = () =>
    eventos?.readyState === EventSource.OPEN && Date.now() - ultimoMensajeEn <= MS_SILENCIO_AL_VOLVER
  const alVolverAPrimerPlano = () => {
    if (document.visibilityState !== 'visible') return
    if (canalVivoHacePoco()) alConectar({ alDia: false })
    else alVolverLaRed()
  }
  window.addEventListener('online', alVolverLaRed)
  document.addEventListener('visibilitychange', alVolverAPrimerPlano)

  function cerrar() {
    window.removeEventListener('online', alVolverLaRed)
    document.removeEventListener('visibilitychange', alVolverAPrimerPlano)
    soltar()
  }

  abrir()
  return { cerrar }
}

/** Sin canal (503, caido, 403), la pantalla relee por reloj cada tanto. */
export const MS_RELECTURA_SIN_CANAL = 15_000

/**
 * Engancha el canal del Backend (SPEC-21) a la pantalla. Devuelve como
 * soltarlo todo.
 *
 * - Cualquier evento de datos que le interese → una relectura, agrupando la
 *   rafaga en `MS_AGRUPAR_EVENTOS`.
 * - `channel.ready { upToDate: false }` → una relectura completa; con `true`
 *   el servidor ya reenvio lo perdido y no se relee nada.
 * - Canal caido mas de `MS_GRACIA_RECONEXION` (el cierre normal reabre en 1 s
 *   y no cuenta): "reconectando" y relectura cada `MS_RELECTURA_SIN_CANAL`
 *   hasta que vuelva.
 */
function engancharRecargaEnVivo(
  ultimo: RefObject<CallbacksEnVivo>,
  avisarConexion: (estado: EstadoConexionEnVivo) => void,
  ruta: string,
): () => void {
  const resincronizar = () => ultimo.current.recargar()
  const agrupador = crearEsperaRearmable(MS_AGRUPAR_EVENTOS, resincronizar)
  let relectura: ReturnType<typeof setInterval> | null = null
  const empezarRelectura = () => {
    avisarConexion('reconectando')
    relectura ??= setInterval(resincronizar, MS_RELECTURA_SIN_CANAL)
  }
  const pararRelectura = () => {
    if (relectura) clearInterval(relectura)
    relectura = null
  }
  const caida = crearEsperaRearmable(MS_GRACIA_RECONEXION, empezarRelectura)
  const leInteresa = (evento: EventoTurno) => {
    const { interesa } = ultimo.current
    return !interesa || interesa(evento)
  }

  const canal = crearCanalDelBackend({
    ruta,
    alListo: (alDia) => {
      caida.cancelar()
      pararRelectura()
      avisarConexion('en-vivo')
      if (alDia) return
      resincronizar()
      ultimo.current.alConectar?.()
    },
    alCaer: () => caida.armarSiNoEsta(),
    alEvento: (evento) => {
      ultimo.current.alEvento?.(evento)
      if (leInteresa(evento)) agrupador.rearmar()
    },
    alNoAutorizado: () => {
      caida.cancelar()
      const { alNoAutorizado } = ultimo.current
      if (alNoAutorizado) alNoAutorizado()
      else irAlLoginPorSesionVencida()
    },
    // El super admin no tiene negocio: sin canal, la pantalla se queda con el reloj.
    alProhibido: () => {
      caida.cancelar()
      empezarRelectura()
    },
    alSesionCerrada: () => {
      caida.cancelar()
      ultimo.current.alSesionCerrada?.()
    },
  })

  return () => {
    agrupador.cancelar()
    caida.cancelar()
    pararRelectura()
    canal.cerrar()
  }
}

/**
 * Mantiene una pantalla al dia releyendo cuando el Backend avisa por el canal
 * en vivo (SPEC-21). Sin canal, relee cada `MS_RELECTURA_SIN_CANAL`.
 *
 * Devuelve el estado de la conexion para que la pantalla pueda mostrarlo: si
 * el funcionario esta viendo datos viejos, tiene que saberlo.
 */
export function useRecargaEnVivo(
  recargar: () => void,
  opciones: OpcionesRecargaEnVivo = {},
): EstadoConexionEnVivo {
  const { activo = true, ruta = RUTA_CANAL_DEL_PERSONAL, ...callbacks } = opciones
  const [conexion, setConexion] = useState<EstadoConexionEnVivo>('reconectando')
  // Los callbacks se leen desde una ref para que un `interesa` escrito en linea
  // no vuelva a abrir la conexion en cada render.
  const ultimo = useRef<CallbacksEnVivo>({ recargar, ...callbacks })

  useEffect(() => {
    ultimo.current = { recargar, ...callbacks }
  })

  useEffect(() => {
    if (!activo) return

    const soltar = engancharRecargaEnVivo(ultimo, setConexion, ruta)
    return () => {
      soltar()
      setConexion('reconectando')
    }
  }, [activo, ruta])

  return conexion
}

/**
 * "La ultima peticion gana" para las recargas de una pantalla (ver
 * `lib/api/ultima-peticion.ts`). La misma instancia en todos los renders, y la
 * peticion en curso se cancela al desmontar.
 */
export function useUltimaPeticion(): UltimaPeticion {
  const [peticiones] = useState(crearUltimaPeticion)
  useEffect(() => () => peticiones.cancelar(), [peticiones])
  return peticiones
}

/**
 * Como mucho una carga cada `msMinimo` (ver `lib/api/limitador.ts`): la misma
 * instancia en todos los renders, siempre con la `cargar` mas reciente, y lo
 * pendiente se cancela al desmontar.
 */
export function useLimitador(msMinimo: number, cargar: () => void): Limitador {
  const ultima = useRef(cargar)
  useEffect(() => {
    ultima.current = cargar
  })
  // Mismo patron que `useReintento`: se crea al montar y se entrega una
  // fachada estable, para no leer refs durante el render.
  const actual = useRef<Limitador | null>(null)
  useEffect(() => {
    const limitador = crearLimitador(msMinimo, () => ultima.current())
    actual.current = limitador
    return () => limitador.cancelar()
  }, [msMinimo])
  const [fachada] = useState<Limitador>(() => ({
    pedir: () => actual.current?.pedir(),
    cancelar: () => actual.current?.cancelar(),
  }))
  return fachada
}

/**
 * Reintento autonomo de una carga (ver `lib/api/reintento.ts`): la misma
 * instancia en todos los renders, y lo pendiente se cancela al desmontar.
 */
export function useReintento(): Reintento {
  // Uno NUEVO por montaje: `cancelar()` es definitivo, y en desarrollo React
  // monta, desmonta y vuelve a montar; reusar el cancelado dejaria la pantalla
  // sin reintento.
  const actual = useRef<Reintento | null>(null)
  useEffect(() => {
    const reintento = crearReintento()
    actual.current = reintento
    return () => reintento.cancelar()
  }, [])
  const [fachada] = useState<Reintento>(() => ({
    programar: (accion) => actual.current?.programar(accion),
    exito: () => actual.current?.exito(),
    cancelar: () => actual.current?.cancelar(),
  }))
  return fachada
}

/**
 * Una carga de pantalla que se reintenta sola si falla.
 *
 * `cargar` pinta lo que corresponda (datos o aviso) y LANZA si fallo; este
 * hook decide si reintentar: si el fallo es pasajero, vuelve a cargar con
 * espera creciente hasta lograrlo, sin depender de que llegue un evento del
 * canal. Un 401/403 no se reintenta (ver `esReintentable`).
 *
 * Devuelve la funcion con la que la pantalla recarga en todos lados (al
 * montar, en cada evento, tras cada accion), estable entre renders.
 */
export function useCargaConReintento(
  cargar: () => Promise<ResultadoDeCarga>,
  opciones: { omitirReintento?: () => boolean } = {},
): () => Promise<void> {
  const ultima = useRef({ cargar, omitir: opciones.omitirReintento })
  useEffect(() => {
    ultima.current = { cargar, omitir: opciones.omitirReintento }
  })

  const reintento = useReintento()

  const recargar = useCallback(async function recargarConReintento(): Promise<void> {
    await cargarConReintento(() => ultima.current.cargar(), reintento, () => {
      // Hay una accion en curso (el doctor esta llamando o cerrando): esa accion
      // recarga al terminar, y un reintento en medio le pisaria la pantalla.
      if (ultima.current.omitir?.()) return
      void recargarConReintento()
    })
  }, [reintento])

  return recargar
}

/**
 * Mientras `activo`, vuelve a llamar a `comprobar` cada tanto (ver
 * `crearComprobacionPeriodica`), siempre con la `comprobar` mas reciente. Lo
 * usa la pantalla del doctor con el enlace rechazado: un rechazo pasajero se
 * recupera solo en vez de dejarla en rojo hasta que alguien pulse F5.
 */
export function useComprobacionPeriodica(activo: boolean, comprobar: () => Promise<unknown>) {
  const ultima = useRef(comprobar)
  useEffect(() => {
    ultima.current = comprobar
  })

  useEffect(() => {
    if (!activo) return
    const comprobacion = crearComprobacionPeriodica(() => ultima.current())
    return () => comprobacion.detener()
  }, [activo])
}

/**
 * Llama a `leer` al montar, cada `ms` y al volver a la pestana (la pestana
 * oculta no relee: el navegador frena sus temporizadores, y al volver lo que
 * importa es ver lo de ahora, no esperar al siguiente turno del reloj). Lo
 * usan el aviso de bloqueos de PIN del panel y la pagina "Equipos bloqueados",
 * al mismo ritmo.
 */
export function useRelecturaPeriodica(leer: () => Promise<unknown>, ms: number) {
  const ultima = useRef(leer)
  useEffect(() => {
    ultima.current = leer
  })

  useEffect(() => {
    const releer = () => void ultima.current()
    const alVolver = () => {
      if (document.visibilityState === 'visible') releer()
    }
    releer()
    const id = setInterval(releer, ms)
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [ms])
}

/** Cada cuanto se relee lo que hay bloqueado por PIN (un bloqueo dura 5 minutos). */
export const MS_RELECTURA_BLOQUEOS = 20_000

/** Cada cuanto se mira si ya cambio el dia en Colombia. */
const MS_REVISAR_CAMBIO_DE_DIA = 60_000

/**
 * Hace que una fecha que estaba en "hoy" pase sola al dia siguiente a
 * medianoche (ver `fechaTrasCambioDeDia`). La fecha que se eligio a mano no se
 * toca.
 */
export function useFechaQueSigueAHoy(setFecha: (cambiar: (actual: string) => string) => void) {
  useEffect(() => {
    let hoy = hoyEnColombia()
    const id = setInterval(() => {
      const nuevo = hoyEnColombia()
      if (nuevo === hoy) return
      const anterior = hoy
      hoy = nuevo
      setFecha((actual) => fechaTrasCambioDeDia(actual, anterior, nuevo))
    }, MS_REVISAR_CAMBIO_DE_DIA)
    return () => clearInterval(id)
  }, [setFecha])
}

const MS_REFRESCAR_HORA = 60_000

/**
 * La hora de Colombia ("HH:MM") que se refresca cada minuto mientras el
 * componente esta montado. Un modal que se deja abierto no se queda
 * ofreciendo franjas que ya pasaron.
 */
export function useHoraDeColombiaQueAvanza(): string {
  const [hora, setHora] = useState(() => horaColombia(new Date()))
  useEffect(() => {
    const id = setInterval(() => setHora(horaColombia(new Date())), MS_REFRESCAR_HORA)
    return () => clearInterval(id)
  }, [])
  return hora
}

/**
 * Servicios y modulos para los filtros de las pantallas de consulta (reportes,
 * historico).
 *
 * Antes cada pantalla los pedia por su cuenta y un fallo se tragaba en silencio:
 * los selectores quedaban vacios y la tabla (y el PDF) ponian "—" como nombre
 * de cada consultorio, sin ningun aviso. Ahora se reintenta solo y `fallo`
 * dice si todavia no se pudieron cargar, para mostrarlo.
 */
export function useCatalogosDeTurnos() {
  const [servicios, setServicios] = useState<Servicio[]>([])
  const [modulos, setModulos] = useState<Modulo[]>([])
  // Para poner nombre al medico de cada turno (reportes).
  const [profesionales, setProfesionales] = useState<Profesional[]>([])
  const [fallo, setFallo] = useState(false)

  const cargar = useCallback(async () => {
    try {
      // Con los inactivos (`all=true`): un turno viejo puede ser de algo ya dado de baja.
      // Los filtros usan solo los activos; los inactivos ponen nombre (ver `nombres`).
      const [s, m, p] = await Promise.all([
        pedirServicios({ todos: true }),
        pedirConsultorios({ todos: true }),
        pedirProfesionales({ todos: true }),
      ])
      setServicios(s)
      setModulos(ordenarModulos(m, s))
      setProfesionales(p)
      setFallo(false)
    } catch (error) {
      setFallo(true)
      throw error
    }
  }, [])

  const recargar = useCargaConReintento(cargar)
  useEffect(() => {
    void recargar()
  }, [recargar])

  const nombres = useMemo(
    () => ({
      servicios: soloNombres(servicios),
      modulos: soloNombres(modulos),
      profesionales: soloNombres(profesionales),
    }),
    [servicios, modulos, profesionales],
  )
  const activos = useMemo(
    () => ({
      servicios: servicios.filter((x) => x.activo),
      modulos: modulos.filter((x) => x.activo),
      profesionales: profesionales.filter((x) => x.activo),
    }),
    [servicios, modulos, profesionales],
  )

  const salas = useMemo(() => salasDeLosConsultorios(modulos), [modulos])

  return { ...activos, nombres, salas, fallo }
}

type NombresDeRespaldo = Record<'servicios' | 'modulos' | 'profesionales', NombreDeCatalogo[]>
const SIN_RESPALDO: NombresDeRespaldo = { servicios: [], modulos: [], profesionales: [] }

/** Las salas de espera, sacadas de los consultorios: no pide el permiso de verlas en Ajustes. */
export interface SalaDelCatalogo {
  id: string
  nombre: string
  piso: number
}

function salasDeLosConsultorios(modulos: readonly Modulo[]): SalaDelCatalogo[] {
  const porId = new Map(modulos.flatMap((m) => (m.sala ? [[m.sala.id, m.sala] as const] : [])))
  return [...porId.values()].sort((a, b) => a.piso - b.piso || a.nombre.localeCompare(b.nombre, 'es', { numeric: true }))
}

/**
 * Nombres de servicios, consultorios y medicos ya desactivados, para que un
 * turno viejo no salga con "—". Si no se pueden traer se sigue como antes.
 */
export function useNombresDeRespaldo(): NombresDeRespaldo {
  const [respaldo, setRespaldo] = useState<NombresDeRespaldo>(SIN_RESPALDO)
  useEffect(() => {
    // Los inactivos de cada catalogo (`all=true`); antes, `/api/turnos/catalogo/nombres` del monolito.
    const inactivos = <T extends NombreDeCatalogo & { activo: boolean }>(lista: T[]) => soloNombres(lista.filter((x) => !x.activo))
    Promise.all([pedirServicios({ todos: true }), pedirConsultorios({ todos: true }), pedirProfesionales({ todos: true })]).then(
      ([servicios, modulos, profesionales]) =>
        setRespaldo({ servicios: inactivos(servicios), modulos: inactivos(modulos), profesionales: inactivos(profesionales) }),
      () => undefined,
    )
  }, [])
  return respaldo
}

/**
 * Si el elemento ya quedo POR ENCIMA de la pantalla al bajar.
 *
 * Solo por encima: lo que todavia no se ha alcanzado no cuenta. Asi un boton
 * flotante que reemplaza a otro aparece cuando el original se perdio de vista
 * al bajar, y no al abrir una pantalla corta donde nunca se llego a ver.
 */
export function useQuedoArriba(ref: RefObject<HTMLElement | null>): boolean {
  const [quedoArriba, setQuedoArriba] = useState(false)
  useEffect(() => {
    const elemento = ref.current
    if (!elemento) return
    const observador = new IntersectionObserver(([entrada]) => {
      if (entrada) setQuedoArriba(!entrada.isIntersecting && entrada.boundingClientRect.top < 0)
    })
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [ref])
  return quedoArriba
}
