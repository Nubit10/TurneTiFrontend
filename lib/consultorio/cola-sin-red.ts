/**
 * EL CONSULTORIO SIN RED.
 *
 * Un corte de internet no puede dejar al medico sin poder cerrar al paciente
 * que tiene enfrente: "Atendido" y "No se presento" se guardan en una cola
 * local y se reenvian solos, en orden, al volver la conexion. El servidor ya es
 * idempotente con los cierres (`yaAplicada`), asi que un reenvio cuya primera
 * respuesta se perdio no hace dano.
 *
 * Llamar pacientes NO se encola: un llamado que sonara en la sala minutos
 * despues, con el paciente ya ido o con otro adentro, es peor que no llamar.
 *
 * La cola es de UN medico, en UNA sesion y en UN mundo (demostracion o real).
 * Cada mundo tiene su clave; el medico y la sesion viajan dentro y, si no
 * coinciden al leerla, se descarta: nunca se reenvia con la sesion de otro.
 *
 * Modulo puro: sin React, sin `fetch`, sin `window`. El almacen y el envio se
 * inyectan.
 */
import { z } from 'zod'
import { ErrorApi } from '@/lib/api/cliente'
import { MAXIMO_CIERRES_REPORTADOS, type CierreReportado } from './cierres-sin-registrar'

export type TipoCierre = 'atendido' | 'ausente'
export type Mundo = 'demo' | 'real'

/**
 * Solo lo necesario para reenviar. Sin nombre ni documento del paciente: el
 * almacen del navegador no es lugar para ellos. El nombre para los avisos lo
 * tiene la pantalla en memoria (`useColaSinRed`).
 */
export interface CierrePendiente {
  turnoId: string
  tipo: TipoCierre
  encoladoEn: string
  /**
   * Veces que el servidor respondio con un error propio (5xx) al reenviarlo.
   * Solo alarga la espera entre reintentos (`esperaDeReintento`): no hay tope,
   * el cierre se reintenta hasta que entre.
   */
  intentos?: number
}

export interface DuenioDeCola {
  mundo: Mundo
  profesionalId: string
  /** Huella de la sesion (no el token): otra sesion no reenvia esta cola. */
  sesion: string
}

export interface ColaSinRed {
  duenio: DuenioDeCola
  cierres: CierrePendiente[]
}

export type DesenlaceDeEnvio = 'enviado' | 'reintentar' | 'fallo-del-servidor' | 'rechazado' | 'sesion-cerrada'

export interface ResultadoDeVaciado {
  /** La cola enviada, ya sin lo resuelto. */
  cola: ColaSinRed
  /** Turnos que salen de la cola: enviados, rechazados o descartados. */
  resueltos: string[]
  /** Cierres que siguen pero cambiaron (un intento mas). */
  actualizados: CierrePendiente[]
  rechazados: CierrePendiente[]
  descartadosPorSesion: CierrePendiente[]
  quedoSinRed: boolean
  /** El servidor respondio con un error propio: hay red, se reintenta tras `esperaDeReintento`. */
  falloDelServidor: boolean
}

const ESPERA_INICIAL_DE_REINTENTO_MS = 2000
/** Mientras haya red, un cierre pendiente se reintenta al menos una vez por minuto. */
export const ESPERA_MAXIMA_DE_REINTENTO_MS = 60000
/** Hasta un 25% mas, para que varias pantallas no reintenten todas a la vez. */
const VARIACION_DE_REINTENTO = 0.25

/** Espera antes del proximo reintento tras `intentos` fallos del servidor: crece, con tope. */
export function esperaDeReintento(intentos: number, azar: number = Math.random()): number {
  const base = ESPERA_INICIAL_DE_REINTENTO_MS * 2 ** Math.min(Math.max(intentos - 1, 0), 10)
  return Math.min(ESPERA_MAXIMA_DE_REINTENTO_MS, base * (1 + VARIACION_DE_REINTENTO * azar))
}

export function colaVacia(duenio: DuenioDeCola): ColaSinRed {
  return { duenio, cierres: [] }
}

export function estaPendiente(cola: ColaSinRed, turnoId: string): boolean {
  return cola.cierres.some((cierre) => cierre.turnoId === turnoId)
}

/** Un turno se cierra una sola vez: el segundo cierre del mismo se ignora. */
export function encolarCierre(cola: ColaSinRed, cierre: CierrePendiente): ColaSinRed {
  if (estaPendiente(cola, cierre.turnoId)) return cola
  return { ...cola, cierres: [...cola.cierres, soloLoNecesario(cierre)] }
}

function soloLoNecesario(cierre: CierrePendiente): CierrePendiente {
  const { turnoId, tipo, encoladoEn, intentos } = cierre
  return { turnoId, tipo, encoladoEn, ...(intentos ? { intentos } : {}) }
}

/** Todos, en orden: ya no hay cierres "en revision" que se dejen de enviar. */
export function cierresPorEnviar(cola: ColaSinRed): CierrePendiente[] {
  return cola.cierres
}

/**
 * Lo que "Siguiente" le cuenta al servidor de la cola, para que avise al
 * administrador si un cierre no entra (ver `cierres-sin-registrar.ts`). Solo
 * el turno: a quien es lo saca el servidor, no se lo cree al navegador.
 */
export function reporteDePendientes(cola: ColaSinRed): CierreReportado[] {
  return cola.cierres
    .slice(0, MAXIMO_CIERRES_REPORTADOS)
    .map(({ turnoId, tipo, encoladoEn }) => ({ turnoId, tipo, encoladoEn }))
}

/**
 * Con red se llama aunque haya cierres pendientes: el medico nunca se frena por
 * ellos. Se reintentan solos y, si "Siguiente" cierra al paciente antes, el
 * cierre que llega despues corrige al automatico (ver `decidirCierre`). Sin red
 * no: un llamado que sonara minutos despues confundiria a la sala.
 */
export function puedeLlamarPacientes({ sinRed }: { sinRed: boolean; cola: ColaSinRed }): boolean {
  return !sinRed
}

/**
 * En un equipo compartido, salir con cierres sin enviar los perderia: el
 * siguiente medico tiene otra sesion y no puede reenviarlos.
 */
export function puedeCambiarDeMedico(cola: ColaSinRed | null): boolean {
  return !cola || cola.cierres.length === 0
}

export type MotivoDeDescarte = 'sesion-cerrada' | 'otra-sesion'

const CAUSA_DEL_DESCARTE: Record<MotivoDeDescarte, string> = {
  'sesion-cerrada': 'no se enviaron porque tu sesión se cerró',
  'otra-sesion': 'eran de otra sesión u otro médico en este equipo y no se enviaron',
}

/**
 * El texto del aviso. `nombres`: los de esos pacientes que la pantalla aun tenga
 * en memoria; tras recargar no los hay y se dice cuantos son.
 */
export function avisoDeDescartados(
  cierres: CierrePendiente[],
  motivo: MotivoDeDescarte,
  nombres: string[] = [],
): { titulo: string; detalle: string } {
  const quienes = nombres.length === cierres.length ? nombres.join(', ') : cierres.length === 1 ? '1 paciente' : `${cierres.length} pacientes`
  const cuales = cierres.length === 1 ? 'El cierre guardado sin red' : 'Los cierres guardados sin red'
  return {
    titulo: 'Cierres sin enviar descartados',
    detalle: `${cuales} (${quienes}) ${CAUSA_DEL_DESCARTE[motivo]}. Revisa tu lista de pacientes de hoy.`,
  }
}

// --- Clasificacion de lo que respondio el servidor -------------------------

/** Pasajeros: el servidor o un intermediario pidieron esperar. */
const ESTADOS_PARA_REINTENTAR = new Set([408, 429, 502, 503, 504])
const ESTADOS_DE_SESION_CERRADA = new Set([401, 403])

export function clasificarFallo(error: unknown): DesenlaceDeEnvio {
  // Sin respuesta HTTP: fallo de red, limite de tiempo o cancelacion.
  if (!(error instanceof ErrorApi)) return 'reintentar'
  if (ESTADOS_DE_SESION_CERRADA.has(error.status)) return 'sesion-cerrada'
  if (ESTADOS_PARA_REINTENTAR.has(error.status)) return 'reintentar'
  // Un error propio del servidor no dice nada del cierre: se reintenta, sin tope.
  if (error.status >= 500) return 'fallo-del-servidor'
  return esDuplicado(error) ? 'enviado' : 'rechazado'
}

function esDuplicado(error: ErrorApi): boolean {
  const { cuerpo } = error
  return typeof cuerpo === 'object' && cuerpo !== null && 'yaAplicada' in cuerpo && cuerpo.yaAplicada === true
}

// --- Vaciado en orden ------------------------------------------------------

type Paso = 'seguir' | 'parar'
type AnotarDesenlace = (resultado: ResultadoDeVaciado, cierre: CierrePendiente) => Paso

/** Que hace el vaciado con cada desenlace: lo anota y dice si sigue con el proximo. */
const PASO_POR_DESENLACE: Record<Exclude<DesenlaceDeEnvio, 'sesion-cerrada'>, AnotarDesenlace> = {
  enviado: anotarResuelto,
  rechazado: (resultado, cierre) => {
    resultado.rechazados.push(cierre)
    return anotarResuelto(resultado, cierre)
  },
  reintentar: (resultado) => {
    resultado.quedoSinRed = true
    return 'parar'
  },
  'fallo-del-servidor': anotarFalloDelServidor,
}

function anotarResuelto(resultado: ResultadoDeVaciado, cierre: CierrePendiente): Paso {
  resultado.resueltos.push(cierre.turnoId)
  return 'seguir'
}

/** Se anota un intento mas y se para: lo que sigue espera, en orden, al proximo reintento. */
function anotarFalloDelServidor(resultado: ResultadoDeVaciado, cierre: CierrePendiente): Paso {
  resultado.actualizados.push({ ...cierre, intentos: (cierre.intentos ?? 0) + 1 })
  resultado.falloDelServidor = true
  return 'parar'
}

function resultadoVacio(cola: ColaSinRed): ResultadoDeVaciado {
  return {
    cola,
    resueltos: [],
    actualizados: [],
    rechazados: [],
    descartadosPorSesion: [],
    quedoSinRed: false,
    falloDelServidor: false,
  }
}

/**
 * Reenvia en orden. Se detiene al primer fallo de
 * red o del servidor (lo que falta se queda, en el mismo orden); un rechazo
 * definitivo sale y se sigue; una sesion cerrada descarta todo lo que queda,
 * sin intentarlo con nadie mas.
 */
export async function vaciarCola(
  cola: ColaSinRed,
  enviar: (cierre: CierrePendiente) => Promise<DesenlaceDeEnvio>,
): Promise<ResultadoDeVaciado> {
  const resultado = resultadoVacio(cola)
  for (const cierre of cierresPorEnviar(cola)) {
    const desenlace = await enviar(cierre)
    if (desenlace === 'sesion-cerrada') return descartarLoQueQueda(resultado, cola)
    if (PASO_POR_DESENLACE[desenlace](resultado, cierre) === 'parar') break
  }
  return { ...resultado, cola: aplicarVaciado(cola, resultado) }
}

function descartarLoQueQueda(resultado: ResultadoDeVaciado, cola: ColaSinRed): ResultadoDeVaciado {
  const quedan = cola.cierres.filter((cierre) => !resultado.resueltos.includes(cierre.turnoId))
  const resueltos = cola.cierres.map((cierre) => cierre.turnoId)
  return { ...resultado, resueltos, descartadosPorSesion: quedan, cola: colaVacia(cola.duenio) }
}

/**
 * Aplica a la cola ACTUAL lo que el vaciado resolvio, por turnoId: no toca lo
 * que se encolo mientras se enviaba, en esta pestana o en otra.
 */
export function aplicarVaciado(
  actual: ColaSinRed,
  resultado: Pick<ResultadoDeVaciado, 'resueltos' | 'actualizados'>,
): ColaSinRed {
  const resueltos = new Set(resultado.resueltos)
  const cambiados = new Map(resultado.actualizados.map((cierre) => [cierre.turnoId, cierre]))
  const quedan = actual.cierres.filter((cierre) => !resueltos.has(cierre.turnoId))
  return { ...actual, cierres: quedan.map((cierre) => cambiados.get(cierre.turnoId) ?? cierre) }
}

// --- Persistencia ----------------------------------------------------------

/** Lo que se usa de `localStorage`; inyectable para probar sin navegador. */
export interface AlmacenDeTexto {
  getItem(clave: string): string | null
  setItem(clave: string, valor: string): void
}

/** Respaldo cuando el navegador no deja usar `localStorage` (modo privado estricto). */
export function almacenEnMemoria(): AlmacenDeTexto {
  const guardado = new Map<string, string>()
  return {
    getItem: (clave) => guardado.get(clave) ?? null,
    setItem: (clave, valor) => void guardado.set(clave, valor),
  }
}

/** Una clave por mundo: la cola de la demostracion nunca se lee como real. */
export function claveDeCola(mundo: Mundo): string {
  return `turnos:consultorio:cierres-sin-red:${mundo}`
}

const esquemaCola = z.object({
  duenio: z.object({ mundo: z.enum(['demo', 'real']), profesionalId: z.string(), sesion: z.string() }),
  cierres: z.array(
    z.object({
      turnoId: z.string(),
      tipo: z.enum(['atendido', 'ausente']),
      encoladoEn: z.string(),
      intentos: z.number().int().min(0).optional(),
      // Colas guardadas por versiones anteriores: se aceptan. La marca se ignora
      // y el `codigo` de turno que traian se descarta (z.object quita lo que no
      // conoce); esos cierres se envian como cualquier otro.
      enRevision: z.boolean().optional(),
    }),
  ),
})

export interface ColaLeida {
  cola: ColaSinRed
  /** Cierres de otro medico u otra sesion: no se reenvian, se avisa. */
  descartados: CierrePendiente[]
}

export function leerCola(almacen: AlmacenDeTexto, duenio: DuenioDeCola): ColaLeida {
  const guardada = interpretar(almacen.getItem(claveDeCola(duenio.mundo)))
  if (!guardada) return { cola: colaVacia(duenio), descartados: [] }
  if (mismoDuenio(guardada.duenio, duenio)) return { cola: guardada, descartados: [] }
  return { cola: colaVacia(duenio), descartados: guardada.cierres }
}

/**
 * Escribe la cola tal como quedo, sin borrar la clave a ciegas: quien la
 * cambia la relee antes (ver `actualizarCola`) y no pisa lo de otra pestana.
 */
export function guardarCola(almacen: AlmacenDeTexto, cola: ColaSinRed): void {
  const guardable = { duenio: cola.duenio, cierres: cola.cierres.map(soloLoNecesario) }
  almacen.setItem(claveDeCola(cola.duenio.mundo), JSON.stringify(guardable))
}

/**
 * Releer, cambiar y escribir en un solo paso: dos pestanas del mismo
 * consultorio comparten el almacen y cada una aplica solo SU cambio sobre lo
 * guardado, en vez de escribir encima su copia vieja.
 */
export function actualizarCola(
  almacen: AlmacenDeTexto,
  duenio: DuenioDeCola,
  cambiar: (cola: ColaSinRed) => ColaSinRed,
): ColaSinRed {
  const nueva = cambiar(leerCola(almacen, duenio).cola)
  guardarCola(almacen, nueva)
  return nueva
}

/** La parte de `navigator.locks` que se usa; inyectable para probar. */
export interface GestorDeCandados {
  request<T>(nombre: string, tarea: () => Promise<T>): Promise<T>
}

/** Sin candados (navegador viejo) la tarea corre igual, como antes. */
export function conCandado<T>(
  candados: GestorDeCandados | undefined,
  nombre: string,
  tarea: () => Promise<T>,
): Promise<T> {
  return candados ? candados.request(nombre, tarea) : tarea()
}

export interface PedidoDeVaciado {
  almacen: AlmacenDeTexto
  duenio: DuenioDeCola
  candados?: GestorDeCandados
  enviar: (cierre: CierrePendiente) => Promise<DesenlaceDeEnvio>
}

/**
 * Una sola pestana vacia a la vez. La que espera el candado relee el almacen
 * al entrar: lo que la otra ya envio no esta y no se manda dos veces.
 */
export function vaciarAlmacen({ almacen, duenio, candados, enviar }: PedidoDeVaciado): Promise<ResultadoDeVaciado> {
  return conCandado(candados, claveDeCola(duenio.mundo), async () => {
    const resultado = await vaciarCola(leerCola(almacen, duenio).cola, enviar)
    const cola = actualizarCola(almacen, duenio, (actual) => aplicarVaciado(actual, resultado))
    return { ...resultado, cola }
  })
}

function interpretar(texto: string | null): ColaSinRed | null {
  if (!texto) return null
  try {
    const leida = esquemaCola.safeParse(JSON.parse(texto))
    return leida.success ? leida.data : null
  } catch {
    return null
  }
}

export function mismoDuenio(a: DuenioDeCola, b: DuenioDeCola): boolean {
  return a.mundo === b.mundo && a.profesionalId === b.profesionalId && a.sesion === b.sesion
}

// --- Estado de la red ------------------------------------------------------

/** De donde puede venir la noticia de que no hay red. */
type FuenteDeCorte = 'navegador' | 'peticion' | 'canal'

export type SenalDeRed =
  | 'navegador-sin-red'
  | 'navegador-con-red'
  | 'peticion-caida'
  | 'peticion-ok'
  | 'canal-caido'
  | 'canal-en-vivo'

export interface EstadoDeRed {
  caidas: FuenteDeCorte[]
  /** Desde cuando no hay red (ms), o null si hay. */
  desde: number | null
}

/**
 * Que hace cada senal. Una peticion que responde prueba que el servidor esta
 * ahi: limpia tambien el canal, que puede seguir caido por su propio aforo.
 */
const EFECTO_DE_SENAL: Record<SenalDeRed, { cae?: FuenteDeCorte; vuelven: FuenteDeCorte[] }> = {
  'navegador-sin-red': { cae: 'navegador', vuelven: [] },
  'navegador-con-red': { vuelven: ['navegador'] },
  'peticion-caida': { cae: 'peticion', vuelven: [] },
  'peticion-ok': { vuelven: ['peticion', 'canal'] },
  'canal-caido': { cae: 'canal', vuelven: [] },
  'canal-en-vivo': { vuelven: ['canal'] },
}

export function redInicial(): EstadoDeRed {
  return { caidas: [], desde: null }
}

export function estaSinRed(red: EstadoDeRed): boolean {
  return red.caidas.length > 0
}

export function registrarSenal(red: EstadoDeRed, senal: SenalDeRed, ahora: number): EstadoDeRed {
  const { cae, vuelven } = EFECTO_DE_SENAL[senal]
  const caidas = new Set(red.caidas.filter((fuente) => !vuelven.includes(fuente)))
  if (cae) caidas.add(cae)
  // Sin cambio, el mismo objeto: la pantalla no se vuelve a pintar por nada.
  if (caidas.size === red.caidas.length && red.caidas.every((fuente) => caidas.has(fuente))) return red
  if (caidas.size === 0) return redInicial()
  return { caidas: [...caidas], desde: red.desde ?? ahora }
}
