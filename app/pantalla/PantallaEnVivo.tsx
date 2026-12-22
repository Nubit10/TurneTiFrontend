'use client'

/**
 * La cartelera en vivo de la sala de espera (requerimiento seccion 10).
 *
 * LA USAN DOS PUERTAS, CON LA MISMA CARTELERA:
 *   - `/tv`, la de la app del televisor de la sala, que entra con su PIN y va
 *     por las rutas de `/api/pantallas` con su propia sesion (`app/tv/page.tsx`).
 *   - `/pantalla`, la vista previa para funcionarios CON SESION (ya no es
 *     publica: la cartelera lleva nombres de pacientes, ver `app/pantalla/page.tsx`).
 * Solo cambian de donde sale el estado y el canal; lo que se ve, cuando suena
 * la campana y como se reparte la cartelera es exactamente lo mismo.
 *
 * Todo lo que llega aqui viene ya enmascarado desde el servidor.
 *
 * DISEÑO: el turno NO se pasa solo, lo pasa el doctor o el operador al pulsar
 * "siguiente". Por eso cada casilla (UNA POR MODULO, consultorio o ventanilla)
 * solo cambia cuando llega el evento de ese modulo puntual; nunca desaparece
 * por el paso del tiempo. Se ven todas a la vez, ajustadas al televisor que
 * toque; solo si ni con la letra minima caben, se reparten en paginas que
 * rotan, y la rotacion salta a la pagina del consultorio que acaba de llamar
 * (ver `planDeCartelera` y `decidirPagina`).
 *
 * SIN PORTADA. La pantalla pinta los turnos y abre el canal en cuanto carga:
 * tras un apagon o un reinicio del PC, el televisor vuelve solo. El gesto de
 * una persona solo hace falta para el sonido, y ni eso en el kiosco (ver
 * `useAudioDelTelevisor`).
 *
 * SIN REFRESCO PERIODICO. La pantalla pide el estado completo SOLO cuando hace
 * falta: al abrir, cuando el servidor avisa que cambio algo que no es un
 * llamado (configuracion, consultorios, medicos, medianoche) y al reconectar
 * tras un corte que el servidor no pudo cubrir reenviando lo perdido.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { anotarAnuncio } from '@/lib/version/actividad'
import type { EventoTurno } from '@/lib/contratos/eventos-en-vivo'
import { crearCanalEnVivo, useReintento, type EstadoConexionEnVivo } from '@/lib/hooks'
import { crearCanalDelBackend } from '@/lib/api/canal-en-vivo'
import { CONFIGURACION_INICIAL } from '@/lib/turnos/configuracion-inicial'
import type { CasillaPantalla, ConfiguracionSistema } from '@/lib/turnos/types'
import { CampanaDeLlamado, desbloquearAudio, sonarCampana } from '@/lib/turnos/anuncio'
import { debeSonarAviso } from '@/lib/turnos/voz-del-llamado'
import FranjaDemostracion from './FranjaDemostracion'
import AvisoSinConexion from './AvisoSinConexion'
import { usePantallaSinRed } from './usePantallaSinRed'
import {
  avisoDeSonido,
  eventoPideResincronizar,
  esperaParaResincronizarCartelera,
  mensajeSinCasillas,
  motivoDeFalloPorEstado,
  type EstadoDeCarga,
  type MotivoDeFalloDeCarga,
} from '@/lib/turnos/pantalla-tv'
import { decidirLlamadoEnVivo, llamadosRecientesSinAnunciar, mezclarFotoDePantalla, origenDelLlamadoDeLaFoto, type MotivoDeLaFoto } from '@/lib/turnos/mezcla-pantalla'
import { casillaLibreDe, claveDeCasilla } from '@/lib/turnos/casillas'
import Cartelera from './Cartelera'
import { horaColombiana, useAhora } from './Reloj'
import ControlesPantalla from './ControlesPantalla'
import { useResaltes } from './useResaltes'
import { useAudioDelTelevisor } from './useAudioDelTelevisor'
import { useVozDelTelevisor } from './useVozDelTelevisor'
import { vocesDeLaFotoParaDarPorDichas } from '@/lib/voz/backend'
import { esLaAppDelTelevisor } from './motores-de-voz'
import type { OrigenDelLlamado } from '@/lib/turnos/llamados-anunciados'
import type { PantallaDelTelevisor } from '@/lib/pantallas/salas-del-backend'
import { avisarLlamadoSonando } from './llamado-sonando'

/**
 * Cuanto se espera la respuesta del estado completo antes de abandonarla.
 *
 * Sin limite, con la red degradada las consultas se quedaban colgadas minutos
 * y se iban apilando (una por reconexion): el navegador solo abre seis
 * conexiones por servidor, y con ellas ocupadas el canal en vivo ya no
 * conseguia reconectar. Abandonarla no pierde nada: se reintenta sola con
 * espera creciente.
 */
const MS_LIMITE_ESTADO = 10000

/** El cierre normal del canal del Backend reabre en 1 s: solo pasado esto se dice "sin conexion". */
const MS_GRACIA_CANAL_DEL_BACKEND = 4000

/**
 * Con que arranca la pantalla hasta que el servidor conteste.
 *
 * Los mismos valores del servidor, no una copia a mano: el volumen de la
 * campanita llego a valer una cosa aqui y otra en la base, asi que la primera
 * campanada del televisor sonaba a un volumen distinto del que el
 * administrador tenia configurado. Solo el mensaje al pie se deja vacio: es
 * texto institucional que no se puede inventar antes de leerlo.
 */
const CONFIGURACION_POR_DEFECTO: ConfiguracionSistema = { ...CONFIGURACION_INICIAL, mensajePie: '' }

/**
 * La hora del servidor que viaja con la foto, o la del televisor si no llego.
 *
 * El PC del televisor puede tener el reloj descuadrado minutos; decidir con el
 * si un llamado es "reciente" hacia sonar los viejos o callar los nuevos.
 */
function horaDelServidor(ahora: unknown): number {
  const ms = typeof ahora === 'string' ? Date.parse(ahora) : Number.NaN
  return Number.isFinite(ms) ? ms : Date.now()
}

/** Lo que responde la ruta del estado (del propio servidor). */
interface FotoDePantalla {
  casillas?: CasillaPantalla[]
  configuracion?: ConfiguracionSistema
  ahora?: string
  /** Es la sala del hospital de demostracion (sesion de la cuenta demo). */
  demostracion?: boolean
  /**
   * Solo `/tv` (SPEC-34): el diseño y el contenido de ESTE televisor. `null`
   * o ausente = la cartelera de siempre.
   */
  pantalla?: PantallaDelTelevisor | null
}

/** Marca de la cancelacion propia, para no confundirla con un fallo de red. */
const CANCELADA_POR_LA_PANTALLA = 'cancelada-por-la-pantalla'

/**
 * El servidor no reconoce a este televisor (sin sesion, o desvinculado). No es
 * un fallo de red: reintentar no lo arregla, hay que volver a escribir el PIN.
 */
class TelevisorSinSesion extends Error {}

/** El servidor contesto, pero sin la foto: el motivo va a la sala en palabras. */
class FotoNoRecibida extends Error {
  readonly motivo: MotivoDeFalloDeCarga

  constructor(motivo: MotivoDeFalloDeCarga) {
    super(`La pantalla no pudo ponerse al dia (${motivo}).`)
    this.motivo = motivo
  }
}

/** Sin respuesta del servidor (red caida o limite de tiempo) es "sin red". */
function motivoDelFallo(error: unknown): MotivoDeFalloDeCarga {
  return error instanceof FotoNoRecibida ? error.motivo : 'sin_red'
}

/** Traduce la respuesta de `rutaEstado` a la foto que pinta la cartelera (la del Backend, SPEC-22). */
export type LectorDeFoto = (respuesta: unknown) => FotoDePantalla | null

async function pedirFotoDePantalla(
  ruta: string,
  opciones: { signal: AbortSignal; cabeceras: Record<string, string>; leerFoto?: LectorDeFoto },
): Promise<FotoDePantalla> {
  const respuesta = await fetch(ruta, { cache: 'no-store', signal: opciones.signal, headers: opciones.cabeceras })
  if (respuesta.status === 401) throw new TelevisorSinSesion()
  if (!respuesta.ok) throw new FotoNoRecibida(motivoDeFalloPorEstado(respuesta.status))
  const leida: unknown = await respuesta.json().catch(() => null)
  const foto = (opciones.leerFoto ? opciones.leerFoto(leida) : leida) as FotoDePantalla | null
  // Sin casillas no hay cartelera que pintar: antes se quedaba en "Conectando..." sin reintentar.
  if (!foto || !Array.isArray(foto.casillas)) throw new FotoNoRecibida('error_del_servidor')
  return foto
}

/**
 * Donde recuerda cada televisor si lo dejaron en mudo.
 *
 * ES UNA DECISION DE ESA SALA, NO DEL HOSPITAL, y por eso va en el navegador
 * del televisor y no en la configuracion de la base. La de la base
 * (`audioActivo`, `volumen`) la toma el administrador una vez y vale para
 * todas las salas; esta es la de la enfermera que silencia LA SUYA porque al
 * lado hay consultorios, y silenciarlas todas desde aqui seria justo lo
 * contrario de lo que pidio.
 *
 * Las dos mandan: suena solo si el hospital tiene el audio encendido Y este
 * televisor no esta en mudo (ver el llamado, mas abajo).
 */
const CLAVE_SONIDO = 'turnos-pantalla-sonido'

/**
 * Lee el mudo guardado. Ante cualquier duda, CON SONIDO.
 *
 * El navegador puede tener el almacenamiento bloqueado o lleno, o estar en
 * modo privado. Si no se sabe que se quiso, se prefiere que la sala oiga el
 * llamado: un televisor mudo por accidente hace que un paciente pierda su
 * turno, y uno que suena de mas solo molesta hasta que alguien lo silencia.
 */
function leerSonidoGuardado(): boolean {
  try {
    return localStorage.getItem(CLAVE_SONIDO) !== 'mudo'
  } catch {
    return true
  }
}

/**
 * Deja recordado el mudo de este televisor.
 *
 * Si el almacenamiento esta bloqueado o lleno no se insiste: el mudo vale para
 * esta sesion igual, solo que no sobrevive a la recarga. Silenciar la sala es
 * lo urgente; recordarlo es lo comodo, y lo comodo no puede romper lo urgente.
 */
function guardarSonido(activo: boolean) {
  try {
    localStorage.setItem(CLAVE_SONIDO, activo ? 'suena' : 'mudo')
  } catch {
    // Ver arriba.
  }
}

/**
 * Pone la casilla de un llamado en su puesto: reemplaza la de ese puesto, o
 * la casilla LIBRE de su consultorio, o se añade al final. Un consultorio
 * puede tener varios doctores a la vez y cada uno tiene su fila.
 */
function colocarLlamado(previas: CasillaPantalla[], casilla: CasillaPantalla): CasillaPantalla[] {
  const clave = claveDeCasilla(casilla)
  if (previas.some((c) => claveDeCasilla(c) === clave)) {
    return previas.map((c) => (claveDeCasilla(c) === clave ? casilla : c))
  }
  const libre = previas.findIndex((c) => c.moduloId === casilla.moduloId && !c.turnoId)
  if (libre >= 0) return previas.map((c, i) => (i === libre ? casilla : c))
  return [...previas, casilla]
}

/**
 * Libera un puesto. Si su consultorio tiene otros doctores atendiendo, la
 * fila se quita; si era el unico, la casilla queda libre como antes.
 */
function liberarPuesto(previas: CasillaPantalla[], clave: string): CasillaPantalla[] {
  const liberada = previas.find((c) => claveDeCasilla(c) === clave)
  if (!liberada) return previas
  const otrosDelConsultorio = previas.some((c) => c !== liberada && c.moduloId === liberada.moduloId)
  if (otrosDelConsultorio) return previas.filter((c) => c !== liberada)
  return previas.map((c) => (c === liberada ? casillaLibreDe(c) : c))
}

export interface PantallaEnVivoProps {
  /** De donde sale el estado completo (casillas y configuracion). */
  rutaEstado: string
  /** Cabeceras para pedir el estado: la sesion del televisor de demostracion (ver `rutasDelTelevisor`). */
  cabecerasEstado?: Record<string, string>
  /** De donde cuelga el canal de eventos (SSE). */
  rutaCanal: string
  /** Traduce la respuesta de `rutaEstado` (la foto del Backend, `/api/tickets/board`). */
  leerFoto?: LectorDeFoto
  /**
   * El canal es el del Backend (`/api/realtime/stream`, SPEC-21) y no el
   * propio del televisor. Con el, `office.freed` y `queue.changed` tambien
   * piden la foto (SPEC-22).
   */
  canalDelBackend?: boolean
  /**
   * El servidor ya no reconoce a este televisor (lo desvincularon, o perdio su
   * sesion). Solo la usa `/tv`, que entonces vuelve a pedir el PIN.
   */
  alQuedarSinSesion?: () => void
  /** Solo el televisor con PIN de demostracion: el boton de la franja para volver al PIN. */
  alSalirDeDemostracion?: () => void
  /**
   * Solo el televisor REAL: guarda la ultima cartelera (sin datos del
   * paciente) para arrancar con ella si no hay internet (ver
   * `lib/turnos/pantalla-sin-red.ts`). La demostracion nunca la usa.
   */
  recordarSinRed?: boolean
  /**
   * De donde se baja el audio del llamado (SPEC-28): `/api/screens/voice/:id`
   * en `/tv`, `/api/tickets/board/voice/:id` en `/pantalla`. Debe ser estable.
   */
  rutaDelAudio?: (vozId: string) => string
}

export default function PantallaEnVivo({
  rutaEstado,
  cabecerasEstado,
  rutaCanal,
  leerFoto,
  canalDelBackend = false,
  alQuedarSinSesion,
  alSalirDeDemostracion,
  recordarSinRed = false,
  rutaDelAudio,
}: PantallaEnVivoProps) {
  const [conexion, setConexion] = useState<EstadoConexionEnVivo>('reconectando')
  // Desde cuando se cayo el canal en vivo, para decirlo en pantalla.
  const [sinConexionDesde, setSinConexionDesde] = useState<Date | null>(null)
  // Cuando llego por ultima vez la cartelera del servidor (o cuando se guardo
  // la que se muestra sin red): la sala sabe de que hora es lo que ve.
  const [ultimaActualizacion, setUltimaActualizacion] = useState<Date | null>(null)
  const sinRed = usePantallaSinRed(recordarSinRed)
  /*
    Arranca con sonido y se corrige al montar, como el resto de lo que depende
    del navegador: en el servidor no hay `localStorage` que leer, y pintar en
    el servidor una cosa y en el cliente otra rompe la hidratacion.
  */
  const [sonidoActivo, setSonidoActivo] = useState(true)
  const [pantallaCompleta, setPantallaCompleta] = useState(false)

  const [configuracion, setConfiguracion] = useState<ConfiguracionSistema>(CONFIGURACION_POR_DEFECTO)
  // El diseño de este televisor (SPEC-34); null en `/pantalla` o con un Backend sin `screen`.
  const [pantallaDelTelevisor, setPantallaDelTelevisor] = useState<PantallaDelTelevisor | null>(null)
  // Televisor de publicidad (SPEC-38): sin llamados, campana ni voz aunque llegara un evento.
  const publicidadRef = useRef(false)

  /**
   * Si el servidor ya dijo QUE ASPECTO tiene que tener esta pantalla.
   *
   * EXISTE PARA NO ENSEÑAR EL DISEÑO EQUIVOCADO. `CONFIGURACION_POR_DEFECTO`
   * trae un diseño de partida, asi que sin esto el televisor podia pintar
   * un diseño y saltar al otro un instante
   * despues, cuando llegaba la respuesta. En la sala de espera eso se ve como
   * un parpadeo a la configuracion anterior, y parece que el cambio no se
   * hubiera guardado.
   *
   * No afecta al resto de la configuracion: el volumen o el mensaje del pie
   * pueden empezar con el valor de por defecto sin que se note. Lo que no
   * admite provisionalidad es el aspecto, porque cambia la pantalla entera.
   */
  const [configuracionCargada, setConfiguracionCargada] = useState(false)
  // Si esta pantalla muestra el hospital de demostracion: se marca en grande,
  // para que nadie la confunda con la sala real.
  const [demostracion, setDemostracion] = useState(false)
  // Si ya llegaron datos del servidor. Sin esto, una primera carga fallida se
  // leia en la sala como "no hay consultorios" (ver `mensajeSinCasillas`).
  const [estadoDeCarga, setEstadoDeCarga] = useState<EstadoDeCarga>('cargando')
  // Por que fallo la ultima carga, para decirselo a la sala mientras reintenta.
  const [motivoDeFallo, setMotivoDeFallo] = useState<MotivoDeFalloDeCarga | null>(null)
  // Una entrada por modulo activo, en el mismo orden que entrega el servidor.
  // Nunca se reordena ni se quita por tiempo: solo cambia el contenido de la
  // casilla cuyo modulo llamo o se libero.
  const [casillas, setCasillas] = useState<CasillaPantalla[]>([])
  // Los llamados recientes, cada uno con su reloj: varios pueden quedar
  // resaltados a la vez (ver `useResaltes`).
  const { resaltes, resaltar } = useResaltes()

  // Un unico reloj para los dos diseños (ver `useAhora`): la cartelera
  // lo recibe ya formateado.
  const ahora = useAhora()

  // Inicializacion perezosa: una sola campana por montaje, sin recrearla en
  // cada render. Ella misma reparte la rafaga: si varios consultorios llaman
  // casi al tiempo, suena una campanada por cada uno, separadas un segundo para
  // que no se pisen (ver `MS_SEPARACION`).
  const [campana] = useState(() => new CampanaDeLlamado(sonarCampana))
  const sonidoRef = useRef(sonidoActivo)
  const configuracionRef = useRef(configuracion)
  // Si el canal ya dijo que quedo al dia: lo que llega antes es el reenvio de
  // un corte y la voz solo lo dice si es de hace segundos (ver `identidadParaHablar`).
  const canalAlDiaRef = useRef(false)
  // Cuanto va el reloj del servidor por delante del de este televisor, medido
  // con cada foto: "de hace segundos" se decide con la hora del servidor.
  const desfaseDelServidorRef = useRef(0)
  // Cuantos eventos en vivo ha recibido cada modulo. Sirve para saber que
  // casillas de una resincronizacion que ya venia de camino quedaron obsoletas
  // (ver `cargarEstado`). Solo cuentan los eventos que cambian una casilla.
  const eventosPorModuloRef = useRef<Map<string, number>>(new Map())
  // Lo pintado AHORA MISMO, al dia en el instante (el estado de React solo lo
  // esta tras el siguiente render). Los eventos y la resincronizacion escriben
  // aqui y en el estado a la vez, para que ninguno trabaje sobre una copia
  // vieja del otro.
  const casillasRef = useRef<CasillaPantalla[]>([])
  // La consulta de estado en curso, para cancelarla si sale otra mas nueva, y
  // el numero de la ultima, para ignorar respuestas que lleguen desordenadas.
  const consultaRef = useRef<AbortController | null>(null)
  // La resincronizacion por `cartelera.cambiada` que ya esta programada.
  const resincronizacionPendienteRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => {
    if (resincronizacionPendienteRef.current) clearTimeout(resincronizacionPendienteRef.current)
  }, [])
  const ultimaConsultaRef = useRef(0)
  // Quien avisa de que el televisor se quedo sin sesion, siempre el ultimo
  // recibido sin volver a crear el canal cuando cambia.
  const alQuedarSinSesionRef = useRef(alQuedarSinSesion)
  // En una ref: un objeto nuevo en cada render no puede rehacer la carga ni el canal.
  const cabecerasEstadoRef = useRef(cabecerasEstado ?? {})

  useEffect(() => {
    alQuedarSinSesionRef.current = alQuedarSinSesion
    cabecerasEstadoRef.current = cabecerasEstado ?? {}
  }, [alQuedarSinSesion, cabecerasEstado])

  // El mudo de ESTE televisor, recuperado al montar.
  //
  // Sin esto se perdia en cada recarga, y un televisor de sala de espera se
  // recarga mas de lo que parece: corte de luz, reinicio del equipo, o
  // simplemente porque lo vuelven a abrir cada mañana. La sala que alguien
  // dejo en silencio a proposito amanecia sonando otra vez.
  useEffect(() => {
    setSonidoActivo(leerSonidoGuardado())
  }, [])

  useEffect(() => {
    sonidoRef.current = sonidoActivo
    // Al silenciar hay que vaciar la cola: si no, las campanadas que ya estaban
    // esperando su segundo salen igual despues de pulsar el boton de mudo.
    if (!sonidoActivo) campana.reiniciar()
  }, [sonidoActivo, campana])

  /**
   * Silencia o devuelve el sonido a ESTE televisor, y lo deja recordado.
   *
   * Guardar fuera del actualizador de estado y no dentro: React puede llamar
   * al actualizador dos veces para comprobar que es puro, y escribir en el
   * almacenamiento desde ahi es justo lo que esa comprobacion busca cazar.
   * Aqui el valor siguiente se calcula una vez y se usa para las dos cosas.
   */
  const alternarSonido = useCallback(() => {
    // `sonidoRef` va siempre al dia (lo sincroniza el efecto de arriba), asi
    // que sirve para leer el valor actual sin volver a crear este manejador en
    // cada cambio: la barra de controles esta memoizada y una funcion nueva la
    // haria repintarse cada vez que alguien toca el mudo.
    const siguiente = !sonidoRef.current
    setSonidoActivo(siguiente)
    guardarSonido(siguiente)
    // Es un gesto: se aprovecha para soltar el audio del navegador.
    if (siguiente) void desbloquearAudio()
  }, [])

  // Al cerrar la pantalla no puede quedar ningun temporizador de campana vivo.
  useEffect(() => {
    return () => campana.reiniciar()
  }, [campana])
  useEffect(() => {
    configuracionRef.current = configuracion
  }, [configuracion])
  const aplicarCasillas = useCallback((cambiar: (previas: CasillaPantalla[]) => CasillaPantalla[]) => {
    const siguientes = cambiar(casillasRef.current)
    casillasRef.current = siguientes
    setCasillas(siguientes)
  }, [])

  const puedeSonar = useCallback(() => sonidoRef.current && configuracionRef.current.audioActivo, [])
  // El aviso (tin tin) solo con el interruptor de Ajustes encendido: tambien cubre la campana previa a la voz.
  const tocarCampana = useCallback(() => {
    if (!debeSonarAviso(configuracionRef.current.vozLlamado)) return false
    return campana.anunciar(configuracionRef.current.volumen) !== 'descartado'
  }, [campana])
  // La campana que pide la voz del servidor (`voice.bell`) y la del llamado sin voz (SPEC-26): solo mira el sonido.
  const tocarCampanaDelServidor = useCallback(() => campana.anunciar(configuracionRef.current.volumen) !== 'descartado', [campana])
  const casillasActuales = useCallback(() => casillasRef.current, [])
  const configuracionActual = useCallback(() => configuracionRef.current, [])
  const cabecerasDeLaVoz = useCallback(() => cabecerasEstadoRef.current, [])
  const ajustesDeSonido = useCallback(
    () => ({
      sonidoActivo: sonidoRef.current,
      audioDelHospital: configuracionRef.current.audioActivo,
      volumen: configuracionRef.current.volumen,
      sonidoDeAviso: debeSonarAviso(configuracionRef.current.vozLlamado),
    }),
    [],
  )
  const { audio, activarSonido } = useAudioDelTelevisor(ajustesDeSonido)
  // Solo pide la voz la pantalla que puede sonar: otra abierta sin gesto o en mudo no deja muda a la sala.
  // En la app del televisor el audio suena sin gesto: el AudioContext no la deja muda.
  const puedeHablar = (audio === 'permitido' || esLaAppDelTelevisor()) && sonidoActivo && configuracion.audioActivo
  const voz = useVozDelTelevisor({
    casillasActuales,
    configuracionActual,
    puedeSonar,
    puedeHablar,
    sonarCampana: tocarCampana,
    sonarCampanaDelServidor: tocarCampanaDelServidor,
    cabeceras: cabecerasDeLaVoz,
    rutaDelAudio,
  })
  // Al silenciar, la voz se calla en el acto, como la campana; tambien al pasar a publicidad.
  const esDePublicidad = pantallaDelTelevisor?.publicidad === true
  useEffect(() => {
    if (!sonidoActivo || esDePublicidad) voz.callar()
  }, [sonidoActivo, esDePublicidad, voz])

  const aviso = avisoDeSonido({ audio, mudoDelTelevisor: !sonidoActivo, audioDelHospital: configuracion.audioActivo })

  // Si una carga falla, se reintenta sola con espera creciente hasta lograrlo,
  // sin esperar a que el canal se reconecte.
  const cargarEstadoRef = useRef<(motivo: MotivoDeLaFoto) => void>(() => {})
  const reintentoDeCarga = useReintento()

  /**
   * El aviso de un llamado: la voz, si se encarga (llamado en vivo y nuevo,
   * ver `useVozDelTelevisor`), o una campanada, si este televisor y la
   * configuracion lo permiten.
   */
  const anunciar = useCallback((llamado?: { casilla: CasillaPantalla; origen: OrigenDelLlamado }) => {
    // Tambien sin sonido: el numero se resalta igual, y el aviso de version no
    // debe recargar el televisor en medio de un llamado.
    anotarAnuncio()
    if (llamado && voz.anunciarLlamado(llamado.casilla, llamado.origen, Date.now() + desfaseDelServidorRef.current)) return
    if (puedeSonar()) tocarCampana()
  }, [voz, puedeSonar, tocarCampana])

  /** Los modulos que recibieron un evento desde `eventosAlPedir`: su foto ya es vieja. */
  const modulosTocadosDesde = useCallback((eventosAlPedir: Map<string, number>) => {
    const tocados = new Set<string>()
    for (const [moduloId, cuenta] of eventosPorModuloRef.current) {
      if (eventosAlPedir.get(moduloId) !== cuenta) tocados.add(moduloId)
    }
    return tocados
  }, [])

  /**
   * Aplica la foto del servidor. Los llamados que traia y la pantalla no habia
   * visto (ocurridos durante un corte) suenan una vez cada uno, como si
   * hubieran llegado en vivo; el resalte va al mas reciente.
   */
  const aplicarFoto = useCallback(
    (estado: FotoDePantalla, eventosAlPedir: Map<string, number>, motivo: MotivoDeLaFoto) => {
      if (estado.configuracion) setConfiguracion(estado.configuracion)
      if ('pantalla' in estado) {
        publicidadRef.current = estado.pantalla?.publicidad === true
        setPantallaDelTelevisor(estado.pantalla ?? null)
      }
      setDemostracion(estado.demostracion === true)
      setUltimaActualizacion(new Date())
      // Ya se sabe que aspecto toca, aunque la respuesta venga sin
      // configuracion: la buena es entonces la de por defecto.
      setConfiguracionCargada(true)
      if (!Array.isArray(estado.casillas)) return
      setEstadoDeCarga('listo')

      const tocados = modulosTocadosDesde(eventosAlPedir)
      const fotoCasillas = estado.casillas
      const ahoraMs = horaDelServidor(estado.ahora)
      desfaseDelServidorRef.current = ahoraMs - Date.now()
      // Un llamado de hace segundos que trae la foto es el evento que viene en
      // camino: se dice ya. En la recarga o la reconexion solo habla si es de
      // hace segundos y nunca sono aqui (ver `origenDelLlamadoDeLaFoto` e
      // `identidadParaHablar`); lo viejo sigue callado.
      const contextoDeLaFoto = { ahoraMs, canalAlDia: canalAlDiaRef.current, motivo }
      // SPEC-26: la foto no trae el texto de la voz. Sus llamados viejos se dan
      // por dichos; los de hace segundos esperan su evento, que si lo trae.
      if (canalDelBackend) voz.darPorDichas(vocesDeLaFotoParaDarPorDichas(fotoCasillas, ahoraMs))
      let llamados: string[] = []
      let mezcladas: CasillaPantalla[] = []
      aplicarCasillas((previas) => {
        const mezcla = mezclarFotoDePantalla(previas, fotoCasillas, tocados, ahoraMs)
        llamados = mezcla.llamadosNuevos
        mezcladas = mezcla.casillas
        return mezcla.casillas
      })
      // Una campanada y un resalte (con su "NUEVO") por cada llamado. Vienen
      // por hora, asi que el ultimo resaltado es el mas reciente y la
      // rotacion de paginas salta al suyo.
      for (const clave of llamados) {
        const casilla = mezcladas.find((c) => claveDeCasilla(c) === clave)
        // Con el Backend la foto no suena: el evento trae la voz, y sin voz su campana.
        if (canalDelBackend) anotarAnuncio()
        else anunciar(casilla ? { casilla, origen: origenDelLlamadoDeLaFoto(casilla, contextoDeLaFoto) } : undefined)
        resaltar(clave)
      }
      if (canalDelBackend) return
      // Lo de hace segundos que la mezcla no anuncio (el arranque, o ya pintado
      // sin sonar) va SOLO a la voz: si nunca sono aqui, se dice; sin campana.
      for (const casilla of llamadosRecientesSinAnunciar(mezcladas, llamados, ahoraMs)) {
        voz.anunciarLlamado(casilla, origenDelLlamadoDeLaFoto(casilla, contextoDeLaFoto), ahoraMs)
      }
    },
    [aplicarCasillas, anunciar, resaltar, modulosTocadosDesde, voz, canalDelBackend],
  )

  /**
   * No se pudo preguntar (servidor caido, red, limite de tiempo). Se sigue con
   * lo que ya se ve —una sala con la pantalla en blanco es peor que una con el
   * diseño de siempre— y se reintenta sola con espera creciente.
   */
  const alFallarLaCarga = useCallback((motivo: MotivoDeFalloDeCarga, pedidaPor: MotivoDeLaFoto) => {
    setConfiguracionCargada(true)
    setMotivoDeFallo(motivo)
    setEstadoDeCarga((actual) => (actual === 'listo' ? actual : 'sin_conexion'))
    reintentoDeCarga.programar(() => cargarEstadoRef.current(pedidaPor))
  }, [reintentoDeCarga])

  /**
   * Resincronizacion completa, sin pisar lo que acaba de pasar.
   *
   * La foto es del momento en que el servidor respondio. Si mientras viajaba
   * llega un llamado por SSE, aplicarla despues BORRARIA ese llamado: por eso
   * se cuenta cuantos eventos recibio cada consultorio y los que cambiaron
   * durante el viaje conservan lo pintado (ver `mezclarFotoDePantalla`).
   *
   * Una respuesta que no sea la ultima pedida se ignora, y la cancelacion
   * PROPIA (otra consulta mas nueva, o la pantalla que se cierra) no cuenta
   * como fallo: no programa reintentos. Un televisor sin sesion tampoco
   * reintenta: vuelve a pedir el PIN.
   */
  const cargarEstado = useCallback((motivo: MotivoDeLaFoto) => {
    consultaRef.current?.abort(CANCELADA_POR_LA_PANTALLA)
    const consulta = new AbortController()
    consultaRef.current = consulta
    const numero = ++ultimaConsultaRef.current
    const limite = setTimeout(() => consulta.abort(), MS_LIMITE_ESTADO)
    const eventosAlPedir = new Map(eventosPorModuloRef.current)
    const esLaUltima = () => numero === ultimaConsultaRef.current && consulta.signal.reason !== CANCELADA_POR_LA_PANTALLA

    pedirFotoDePantalla(rutaEstado, { signal: consulta.signal, cabeceras: cabecerasEstadoRef.current, leerFoto })
      .then((estado) => {
        if (!esLaUltima()) return
        reintentoDeCarga.exito()
        setMotivoDeFallo(null)
        aplicarFoto(estado, eventosAlPedir, motivo)
      })
      .catch((error: unknown) => {
        if (!esLaUltima()) return
        if (error instanceof TelevisorSinSesion && alQuedarSinSesionRef.current) {
          // Desvinculado: lo guardado de esta sala ya no le corresponde.
          sinRed.olvidar()
          alQuedarSinSesionRef.current()
          return
        }
        alFallarLaCarga(motivoDelFallo(error), motivo)
      })
      .finally(() => {
        clearTimeout(limite)
        if (consultaRef.current === consulta) consultaRef.current = null
      })
  }, [rutaEstado, leerFoto, aplicarFoto, alFallarLaCarga, reintentoDeCarga, sinRed])

  useEffect(() => {
    cargarEstadoRef.current = cargarEstado
  }, [cargarEstado])

  useEffect(() => {
    return () => consultaRef.current?.abort(CANCELADA_POR_LA_PANTALLA)
  }, [])

  /*
   * SIN INTERNET AL ARRANCAR: mientras llega la primera respuesta se pinta la
   * ultima cartelera guardada (sin datos del paciente), en vez de una pantalla
   * en blanco. La foto real la reemplaza en cuanto llega (`aplicarFoto`).
   */
  useEffect(() => {
    const guardada = sinRed.leer()
    if (!guardada || casillasRef.current.length > 0) return
    aplicarCasillas(() => guardada.casillas)
    setUltimaActualizacion(new Date(guardada.guardadaEn))
    setConfiguracion((actual) => ({ ...actual, ...guardada.cartelera }))
    setConfiguracionCargada(true)
  }, [sinRed, aplicarCasillas])

  useEffect(() => {
    cargarEstado('arranque')
  }, [cargarEstado])

  // Cada cambio de la cartelera REAL queda guardado para la proxima vez sin red.
  useEffect(() => {
    if (estadoDeCarga === 'listo' && !demostracion) sinRed.guardar({ casillas, configuracion })
  }, [sinRed, estadoDeCarga, demostracion, casillas, configuracion])

  const manejarEvento = useCallback((evento: EventoTurno) => {
    // Se cuenta ANTES de aplicar nada: cualquier resincronizacion que este de
    // camino trae una foto anterior a este evento y no debe pisar la casilla de
    // ese modulo. Solo cuentan los eventos que cambian una casilla: una
    // llegada registrada en admision no tiene por que invalidar nada.
    const contar = (moduloId: string) => {
      const mapa = eventosPorModuloRef.current
      mapa.set(moduloId, (mapa.get(moduloId) ?? 0) + 1)
    }

    // El servidor ya no le manda llamados ni pruebas de voz; si llegaran, se ignoran.
    if (publicidadRef.current && (evento.tipo === 'turno.llamado' || evento.tipo === 'voz.prueba')) return

    if (evento.tipo === 'turno.llamado') {
      const { casilla } = evento
      const clave = claveDeCasilla(casilla)
      contar(clave)
      // El video de la sala (SPEC-34) baja el volumen mientras suena el llamado.
      avisarLlamadoSonando()

      // Un llamado de un modulo que no esta en la cuadricula.
      //
      // La cuadricula se arma con los modulos ACTIVOS del momento en que se
      // pidio el estado. Si el administrador activa un consultorio despues, su
      // casilla no existe aqui todavia: el `map` de abajo no encuentra a quien
      // reemplazar, asi que sonaba la campana y en la pantalla no aparecia
      // nada. Pedir el estado completo trae la casilla nueva de inmediato.
      const pintada = casillasRef.current.find((c) => claveDeCasilla(c) === clave)
      if (!pintada) cargarEstado('resincronizacion')

      // Solo se reemplaza la casilla de ESE puesto (consultorio + doctor); las
      // demas quedan intactas. Si el puesto es nuevo (el primer llamado de ese
      // doctor en ese consultorio), ocupa la casilla libre del consultorio o se
      // añade: varios doctores pueden atender a la vez en el mismo consultorio.
      aplicarCasillas((previas) => colocarLlamado(previas, casilla))

      // La resincronizacion pudo traer este mismo llamado un instante antes que
      // el evento (se publica despues de guardarse), y ya sono: no se repite.
      const yaPintado = decidirLlamadoEnVivo(pintada, casilla) === 'reemplazar_en_silencio'

      // SPEC-26: el texto lo arma el servidor y se dice una vez por `voice.id`,
      // aunque la foto lo haya pintado antes (la foto no trae el texto). Sin
      // voz (apagada), solo la campana si el sonido esta encendido.
      if (canalDelBackend) {
        if (!yaPintado) resaltar(clave)
        anotarAnuncio()
        if (evento.voz) voz.decirDelServidor(evento.voz)
        else if (!yaPintado && puedeSonar()) tocarCampanaDelServidor()
        return
      }

      if (yaPintado) return
      resaltar(clave)

      // UNA campanita POR LLAMADO, no una por tanda.
      //
      // Si dos o tres consultorios pasan paciente casi al tiempo, sus eventos
      // llegan aqui con milisegundos de diferencia. La campana se encarga de
      // separarlos un segundo entre si (ver `MS_SEPARACION`): asi la sala
      // cuenta de oido cuantos turnos pasaron, en vez de oir las tres campanadas
      // solapadas como un solo sonido. Que turno es y a que consultorio va lo
      // sigue diciendo la pantalla.
      anunciar({ casilla, origen: canalAlDiaRef.current ? 'en-vivo' : 'reenvio' })
      return
    }

    if (evento.tipo === 'voz.prueba') {
      avisarLlamadoSonando()
      if (evento.voz) voz.probarDelServidor(evento.voz)
      else voz.probar(evento)
      return
    }

    // El administrador guardo la configuracion o cambio un consultorio, un
    // servicio o un medico, o llego la medianoche: puede haber cambiado el
    // diseño, las columnas, el mensaje del pie, el volumen o los nombres. No
    // viene nada dentro del evento (el canal publico no tiene sesion): se
    // vuelve a pedir el estado, que es el unico sitio que decide que sale
    // hacia aqui.
    if (eventoPideResincronizar(evento)) {
      cargarEstado('resincronizacion')
      return
    }

    // Un paciente que esperaba se paso a otro medico: el "Proximo" cambio. Se
    // pide la foto tras una espera dispersa y UNA sola vez aunque lleguen
    // varios avisos seguidos (ver `esperaParaResincronizarCartelera`).
    const resincronizarDisperso = () => {
      if (resincronizacionPendienteRef.current) return
      resincronizacionPendienteRef.current = setTimeout(() => {
        resincronizacionPendienteRef.current = null
        cargarEstado('resincronizacion')
      }, esperaParaResincronizarCartelera(Math.random()))
    }

    // Con el Backend, la fila que cambio mueve el "Sigue" de su casilla: se pide la foto.
    if (evento.tipo === 'cartelera.cambiada' || (canalDelBackend && evento.tipo === 'fila.cambiada')) {
      resincronizarDisperso()
      return
    }

    if (evento.tipo === 'modulo.liberado') {
      const clave = evento.puesto ?? evento.moduloId
      contar(clave)
      aplicarCasillas((previas) => liberarPuesto(previas, clave))
      // El Backend pide releer: la casilla libre trae el medico de la jornada y su "Sigue".
      if (canalDelBackend) resincronizarDisperso()
    }
  }, [aplicarCasillas, anunciar, resaltar, cargarEstado, voz, canalDelBackend, puedeSonar, tocarCampanaDelServidor])

  /**
   * El canal de eventos, el MISMO que vigila el resto del sistema.
   *
   * Aqui se abria un `EventSource` a mano que solo reaccionaba a `onerror`, y
   * un SSE se muere en silencio mas a menudo de lo que parece: vence el NAT,
   * un proxy se traga los paquetes, el televisor salta de wifi. El navegador
   * deja la conexion en `OPEN` y no avisa nunca. En este televisor —encendido
   * dias seguidos— ese es el fallo esperable, no el raro, y su consecuencia no
   * es cosmetica: sin evento NO SUENA LA CAMPANA, porque la campana solo la
   * dispara un llamado. La sala de espera no levanta la vista y el paciente
   * pierde su turno.
   *
   * `crearCanalEnVivo` trae el vigia que rehace la conexion cuando deja de
   * llegar hasta el latido, y deja el indicador diciendo la verdad.
   *
   * REANUDABLE: al volver (el reciclado del servidor cada pocos minutos, o un
   * corte corto) el servidor reenvia lo que se perdio y dice si quedo al dia.
   * Solo si no pudo cubrirlo se pide el estado completo: la reconexion de
   * rutina ya no toca la base.
   *
   * LA CAMPANA SUENA UNA VEZ POR LLAMADO: por el evento en vivo, o por la
   * resincronizacion cuando trae llamados recientes que la pantalla no vio
   * (ocurridos durante un corte, ver `mezclarFotoDePantalla`). Si los dos
   * traen el mismo llamado, el segundo ya no suena (ver
   * `decidirLlamadoEnVivo`). El latido queda filtrado dentro del canal.
   */
  useEffect(() => {
    if (canalDelBackend) return engancharCanalDelBackend()
    const canal = crearCanalEnVivo({
      ruta: rutaCanal,
      reanudable: true,
      alConectar: ({ alDia }) => {
        canalAlDiaRef.current = true
        setConexion('en-vivo')
        setSinConexionDesde(null)
        setUltimaActualizacion(new Date())
        // Si el servidor no pudo reenviar lo perdido, se pide el estado entero.
        // Es una foto de RECONEXION: lo perdido en el corte no habla, aunque
        // el canal ya este abierto (ver `origenDelLlamadoDeLaFoto`).
        if (!alDia) cargarEstado('reconexion')
      },
      alPerderse: () => {
        canalAlDiaRef.current = false
        setConexion('reconectando')
        setSinConexionDesde((desde) => desde ?? new Date())
      },
      alCambiarLosDatos: manejarEvento,
      alDesvincular: () => alQuedarSinSesionRef.current?.(),
    })

    return () => {
      canal.cerrar()
      setConexion('reconectando')
    }

    /**
     * El canal del Backend (SPEC-21). Cierra cada 4-6 min a proposito y
     * reabre en 1 s: la caida solo se dice tras `MS_GRACIA_CANAL_DEL_BACKEND`.
     */
    function engancharCanalDelBackend() {
      let gracia: ReturnType<typeof setTimeout> | null = null
      const cancelarGracia = () => {
        if (gracia) clearTimeout(gracia)
        gracia = null
      }
      const perderse = () => {
        canalAlDiaRef.current = false
        setConexion('reconectando')
        setSinConexionDesde((desde) => desde ?? new Date())
      }
      const conexionDelBackend = crearCanalDelBackend({
        ruta: rutaCanal,
        alListo: (alDia) => {
          cancelarGracia()
          canalAlDiaRef.current = true
          setConexion('en-vivo')
          setSinConexionDesde(null)
          setUltimaActualizacion(new Date())
          if (!alDia) cargarEstado('reconexion')
        },
        alCaer: () => {
          gracia ??= setTimeout(perderse, MS_GRACIA_CANAL_DEL_BACKEND)
        },
        alEvento: manejarEvento,
        alNoAutorizado: () => {
          cancelarGracia()
          alQuedarSinSesionRef.current?.()
        },
        // `screen.unlinked`: desvincularon el televisor (SPEC-23). Lo guardado de la sala ya no le corresponde.
        alSesionCerrada: () => {
          cancelarGracia()
          sinRed.olvidar()
          alQuedarSinSesionRef.current?.()
        },
        alProhibido: () => {
          cancelarGracia()
          perderse()
        },
      })
      return () => {
        cancelarGracia()
        conexionDelBackend.cerrar()
        setConexion('reconectando')
      }
    }
  }, [rutaCanal, canalDelBackend, manejarEvento, cargarEstado, sinRed])

  /**
   * Pantalla completa real (sin barra de direcciones ni pestañas), que es
   * como debe quedar en el televisor de la sala de espera. El navegador solo
   * la concede dentro de un gesto del usuario, por eso se pide desde un
   * clic y nunca automaticamente al cargar.
   */
  const alternarPantallaCompleta = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {})
    } else {
      void document.documentElement.requestFullscreen().catch(() => {})
    }
  }, [])

  // El usuario tambien puede salir con Escape o F11: hay que seguir el estado
  // real del navegador, no solo el de nuestro boton.
  useEffect(() => {
    const alCambiar = () => setPantallaCompleta(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', alCambiar)
    return () => document.removeEventListener('fullscreenchange', alCambiar)
  }, [])

  /*
   * EL ASPECTO LO ELIGE EL ADMINISTRADOR, Y SE DECIDE AQUI.
   *
   * Los dos diseños reciben EXACTAMENTE los mismos datos y el mismo resalte:
   * este punto solo escoge como se dibujan. Por eso cambiar de diseño no puede
   * alterar a quien se llama, en que orden, ni cuando suena la campana —todo
   * eso ya paso mas arriba, antes de llegar a esta linea.
   *
   * La campana y la resincronizacion viven en el componente padre justamente
   * para eso: si cada diseño llevara la suya, cambiar de aspecto podria dejar
   * una sala sin aviso sonoro y nadie lo notaria hasta que un paciente se
   * pasara el turno.
   */
  /*
   * Mientras no se sepa el aspecto, NO se dibuja ninguno de los dos.
   *
   * Es una espera de milisegundos contra el propio servidor, y se resuelve
   * sola tanto si contesta como si falla (ver `cargarEstado`). Preferir un
   * instante de fondo liso a pintar un diseño y saltar al otro:
   * el salto se lee desde la sala como un fallo del sistema.
   */
  if (!configuracionCargada) {
    return <main className="h-screen bg-[var(--turnos-bg)]" aria-busy="true" />
  }

  return (
    <>
    {demostracion ? <FranjaDemostracion alSalir={alSalirDeDemostracion} /> : null}
    {sinConexionDesde ? <AvisoSinConexion desde={sinConexionDesde} ultimaActualizacion={ultimaActualizacion} /> : null}
    <Cartelera
      pantallaDelTelevisor={pantallaDelTelevisor}
      casillas={casillas}
      configuracion={configuracion}
      resaltes={resaltes}
      hora={ahora ? horaColombiana(ahora) : null}
      conexion={conexion}
      mensajeSinLlamados={estadoDeCarga === 'listo' ? 'Aun no se ha llamado ningun turno.' : mensajeSinCasillas(estadoDeCarga, motivoDeFallo)}
      controles={
        <ControlesPantalla
          conexion={conexion}
          avisoSonido={aviso}
          activarSonido={activarSonido}
          sonidoActivo={sonidoActivo}
          alternarSonido={alternarSonido}
          pantallaCompleta={pantallaCompleta}
          alternarPantallaCompleta={alternarPantallaCompleta}
          tono="oscuro"
        />
      }
    />
    </>
  )
}
