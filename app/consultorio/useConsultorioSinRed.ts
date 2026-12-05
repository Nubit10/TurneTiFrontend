'use client'

/**
 * El consultorio sin red, enganchado a React: escucha las senales de corte
 * (navegador, peticiones, canal en vivo), guarda la cola de cierres en
 * `localStorage` y la vacia sola al volver la conexion. Las reglas viven en
 * `lib/consultorio/cola-sin-red.ts`; aqui solo se conectan.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import type { EstadoConexionEnVivo } from '@/lib/hooks'
import {
  actualizarCola,
  almacenEnMemoria,
  avisoDeDescartados,
  clasificarFallo,
  claveDeCola,
  colaVacia,
  encolarCierre,
  esperaDeReintento,
  estaSinRed,
  leerCola,
  reporteDePendientes,
  mismoDuenio,
  redInicial,
  registrarSenal,
  vaciarAlmacen,
  type AlmacenDeTexto,
  type CierrePendiente,
  type ColaSinRed,
  type DesenlaceDeEnvio,
  type DuenioDeCola,
  type GestorDeCandados,
  type MotivoDeDescarte,
  type ResultadoDeVaciado,
  type SenalDeRed,
} from '@/lib/consultorio/cola-sin-red'
import type { CierreReportado } from '@/lib/consultorio/cierres-sin-registrar'

/** Mientras solo fallan las peticiones (el navegador dice que hay red), se sondea. */
const MS_SONDEO_SIN_RED = 15000

export interface EstadoDeRedEnPantalla {
  sinRed: boolean
  /** Desde cuando no hay red (ms), o null. */
  desde: number | null
  senal: (senal: SenalDeRed) => void
}

export interface CierresSinRed {
  cola: ColaSinRed | null
  enviando: boolean
  fijarDuenio: (duenio: DuenioDeCola) => void
  encolar: (cierre: CierrePendiente) => void
  descartarPorSesionCerrada: () => void
  /** Reintenta ya, sin esperar la proxima vuelta. Nunca lanza: lo que no entra se queda en la cola. */
  enviarAhora: () => Promise<void>
  /** Lo que sigue sin entrar, para contarselo al servidor al llamar. */
  pendientesParaReportar: () => CierreReportado[]
}

export async function enviarCierre(cierre: CierrePendiente, profesionalId: string): Promise<DesenlaceDeEnvio> {
  try {
    await pedir(`/api/consultorio/turnos/${cierre.turnoId}/${cierre.tipo}`, {
      method: 'POST',
      sinRedirigirAlLogin: true,
      body: JSON.stringify({ profesionalId }),
    })
    return 'enviado'
  } catch (error) {
    const desenlace = clasificarFallo(error)
    if (desenlace === 'rechazado') avisarRechazo(cierre, error)
    return desenlace
  }
}

function avisarRechazo(cierre: CierrePendiente, error: unknown) {
  toast.warning(`El cierre de ${cierre.codigo} no se aplico`, mensajeDeError(error))
}

function avisarDescartados(cierres: CierrePendiente[], motivo: MotivoDeDescarte) {
  if (cierres.length === 0) return
  const { titulo, detalle } = avisoDeDescartados(cierres, motivo)
  toast.error(titulo, detalle)
}

// Una sola instancia por pagina: si `localStorage` no esta disponible, todas
// las operaciones de esta pestana tienen que ver la misma cola.
const respaldo = almacenEnMemoria()

function almacen(): AlmacenDeTexto {
  try {
    return window.localStorage
  } catch {
    return respaldo
  }
}

/** `navigator.locks` solo si existe; sin el, una pestana vacia sin coordinar (como antes). */
function candadosDelNavegador(): GestorDeCandados | undefined {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  if (!locks) return undefined
  return { request: (nombre, tarea) => locks.request(nombre, tarea).then((hecho) => hecho) }
}

function redAlMontar() {
  const apagado = typeof navigator !== 'undefined' && !navigator.onLine
  return apagado ? registrarSenal(redInicial(), 'navegador-sin-red', Date.now()) : redInicial()
}

function useSenalesDelNavegador(senal: (senal: SenalDeRed) => void) {
  useEffect(() => {
    const sinRed = () => senal('navegador-sin-red')
    const conRed = () => senal('navegador-con-red')
    window.addEventListener('offline', sinRed)
    window.addEventListener('online', conRed)
    return () => {
      window.removeEventListener('offline', sinRed)
      window.removeEventListener('online', conRed)
    }
  }, [senal])
}

/** Solo cuenta la caida de un canal que ya estuvo en vivo (al abrir arranca "reconectando"). */
function useSenalesDelCanal(conexion: EstadoConexionEnVivo, senal: (senal: SenalDeRed) => void) {
  const anterior = useRef<EstadoConexionEnVivo>(conexion)
  useEffect(() => {
    if (conexion === 'en-vivo') senal('canal-en-vivo')
    else if (anterior.current === 'en-vivo') senal('canal-caido')
    anterior.current = conexion
  }, [conexion, senal])
}

function useSondeoMientrasFallanLasPeticiones(sinRed: boolean, recargar: () => void) {
  useEffect(() => {
    if (!sinRed) return
    const sondeo = setInterval(() => {
      if (navigator.onLine) recargar()
    }, MS_SONDEO_SIN_RED)
    return () => clearInterval(sondeo)
  }, [sinRed, recargar])
}

/** Otra pestana del mismo consultorio cambio la cola: esta la relee. */
function useCambiosDeOtraPestana(releer: (clave: string | null) => void) {
  useEffect(() => {
    const alCambiar = (evento: StorageEvent) => releer(evento.key)
    window.addEventListener('storage', alCambiar)
    return () => window.removeEventListener('storage', alCambiar)
  }, [releer])
}

/**
 * El almacen es la fuente de verdad, compartida entre pestanas: cada cambio
 * relee, aplica y escribe (`actualizarCola`), y el estado solo lo refleja.
 */
function useColaPersistida() {
  const [cola, setColaEnEstado] = useState<ColaSinRed | null>(null)
  const duenio = useRef<DuenioDeCola | null>(null)

  const setCola = useCallback((cambiar: (cola: ColaSinRed) => ColaSinRed) => {
    if (duenio.current) setColaEnEstado(actualizarCola(almacen(), duenio.current, cambiar))
  }, [])

  const fijarDuenio = useCallback((nuevo: DuenioDeCola) => {
    if (duenio.current && mismoDuenio(duenio.current, nuevo)) return
    duenio.current = nuevo
    setColaEnEstado(adoptar(nuevo))
  }, [])

  const releer = useCallback((clave: string | null) => {
    const actual = duenio.current
    if (!actual || (clave !== null && clave !== claveDeCola(actual.mundo))) return
    setColaEnEstado(leerCola(almacen(), actual).cola)
  }, [])
  useCambiosDeOtraPestana(releer)

  return { cola, duenio, setCola, fijarDuenio, releer }
}

/** Lo que dejo otro medico u otra sesion en este equipo se avisa, con sus codigos, y se descarta. */
function adoptar(duenio: DuenioDeCola): ColaSinRed {
  const { descartados } = leerCola(almacen(), duenio)
  avisarDescartados(descartados, 'otra-sesion')
  return actualizarCola(almacen(), duenio, (cola) => cola)
}

interface OpcionesDeVaciado {
  sinRed: boolean
  cola: ColaSinRed | null
  duenio: React.RefObject<DuenioDeCola | null>
  releer: (clave: string | null) => void
  senal: (senal: SenalDeRed) => void
  recargar: () => void
}

/** Hay algo que mandar en el almacen (de esta pestana o de otra). */
function hayPendientes(duenio: DuenioDeCola): boolean {
  return leerCola(almacen(), duenio).cola.cierres.length > 0
}

/** La espera antes del proximo reintento, si el servidor fallo; se reemplaza la anterior. */
function useEsperaDeReintento() {
  const [esperando, setEsperando] = useState(false)
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cancelar = useCallback(() => {
    if (temporizador.current) clearTimeout(temporizador.current)
    setEsperando(false)
  }, [])
  const programar = useCallback((ms: number) => {
    if (temporizador.current) clearTimeout(temporizador.current)
    setEsperando(true)
    temporizador.current = setTimeout(() => setEsperando(false), ms)
  }, [])
  useEffect(() => () => void (temporizador.current && clearTimeout(temporizador.current)), [])
  return { esperando, cancelar, programar }
}

/**
 * Vacia la cola, en orden, mientras haya red: al volver la conexion, al
 * encolar algo nuevo y, si el servidor falla, otra vez tras `esperaDeReintento`
 * (de 2 s a 60 s), sin tope de intentos. Nada de esto frena al medico.
 */
function useVaciado({ sinRed, cola, duenio, releer, senal, recargar }: OpcionesDeVaciado) {
  const [enviando, setEnviando] = useState(false)
  const espera = useEsperaDeReintento()
  const { programar } = espera

  const vaciar = useCallback(
    async (recargarAlTerminar: boolean) => {
      const propio = duenio.current
      if (!propio || !hayPendientes(propio)) return
      setEnviando(true)
      try {
        const enviar = (cierre: CierrePendiente) => enviarCierre(cierre, propio.profesionalId)
        const resultado = await vaciarAlmacen({ almacen: almacen(), duenio: propio, candados: candadosDelNavegador(), enviar })
        alTerminarElVaciado(resultado, { releer, senal, programar })
      } finally {
        setEnviando(false)
        if (recargarAlTerminar) recargar()
      }
    },
    [duenio, releer, senal, programar, recargar],
  )

  useEffect(() => {
    if (sinRed || enviando || espera.esperando || !cola || cola.cierres.length === 0) return
    void vaciar(true).catch(() => {})
  }, [sinRed, enviando, espera.esperando, cola, vaciar])

  return { enviando, vaciar, cancelarEspera: espera.cancelar }
}

function alTerminarElVaciado(
  resultado: ResultadoDeVaciado,
  { releer, senal, programar }: Pick<OpcionesDeVaciado, 'releer' | 'senal'> & { programar: (ms: number) => void },
) {
  releer(null)
  avisarDescartados(resultado.descartadosPorSesion, 'sesion-cerrada')
  if (resultado.quedoSinRed) senal('peticion-caida')
  if (resultado.falloDelServidor) programar(esperaDeReintento(resultado.cola.cierres[0]?.intentos ?? 1))
}

/**
 * "Siguiente" intenta mandar antes lo pendiente, pero no espera mas que esto:
 * si no entra, se llama igual y el cierre se sigue reintentando solo.
 */
const MS_MAXIMO_ENVIO_ANTES_DE_LLAMAR = 5000

function conLimiteDeTiempo(tarea: Promise<void>, ms: number): Promise<void> {
  return Promise.race([tarea.catch(() => {}), new Promise<void>((listo) => setTimeout(listo, ms))])
}

/** Recarga la fila cuando vuelve la red y no hay cola que vaciar antes. */
function useRecargaAlVolver(sinRed: boolean, hayCola: boolean, recargar: () => void) {
  const estabaSinRed = useRef(sinRed)
  useEffect(() => {
    if (estabaSinRed.current && !sinRed && !hayCola) recargar()
    estabaSinRed.current = sinRed
  }, [sinRed, hayCola, recargar])
}

/**
 * Si hay red y desde cuando no. Va aparte de la cola porque la carga de la
 * pantalla tiene que poder avisar (`senal`) antes de que exista el canal.
 */
export function useEstadoDeRed(): EstadoDeRedEnPantalla {
  const [red, setRed] = useState(redAlMontar)
  const senal = useCallback((nueva: SenalDeRed) => setRed((actual) => registrarSenal(actual, nueva, Date.now())), [])
  useSenalesDelNavegador(senal)
  return { sinRed: estaSinRed(red), desde: red.desde, senal }
}

export function useCierresSinRed({
  red,
  conexion,
  recargar,
}: {
  red: EstadoDeRedEnPantalla
  conexion: EstadoConexionEnVivo
  recargar: () => void
}): CierresSinRed {
  const { sinRed, senal } = red
  useSenalesDelCanal(conexion, senal)
  useSondeoMientrasFallanLasPeticiones(sinRed, recargar)

  const { cola, duenio, setCola, fijarDuenio, releer } = useColaPersistida()
  const { enviando, vaciar, cancelarEspera } = useVaciado({ sinRed, cola, duenio, releer, senal, recargar })
  useRecargaAlVolver(sinRed, cola ? cola.cierres.length > 0 : false, recargar)

  const encolar = useCallback((cierre: CierrePendiente) => setCola((previa) => encolarCierre(previa, cierre)), [setCola])
  const descartarPorSesionCerrada = useCallback(() => {
    if (duenio.current) avisarDescartados(leerCola(almacen(), duenio.current).cola.cierres, 'sesion-cerrada')
    setCola((previa) => colaVacia(previa.duenio))
  }, [duenio, setCola])
  // Sin recargar al terminar: quien la pide (p. ej. "Siguiente") recarga despues
  // de su propia accion, y una recarga en medio le pisaria la pantalla.
  const enviarAhora = useCallback(() => {
    cancelarEspera()
    return conLimiteDeTiempo(vaciar(false), MS_MAXIMO_ENVIO_ANTES_DE_LLAMAR)
  }, [cancelarEspera, vaciar])

  // Relee el almacen: tras `enviarAhora` la cola del estado puede ir un paso atras.
  const pendientesParaReportar = useCallback(
    () => (duenio.current ? reporteDePendientes(leerCola(almacen(), duenio.current).cola) : []),
    [duenio],
  )

  return { cola, enviando, fijarDuenio, encolar, descartarPorSesionCerrada, enviarAhora, pendientesParaReportar }
}
