/**
 * Decisiones del televisor de la sala de espera que no dependen de React.
 *
 * Viven aqui para poder probarlas: que aviso de sonido mostrar, que decir
 * cuando todavia no hay casillas y que filas lleva la cartelera. Son reglas de
 * lo que la sala tiene que ver, no de como se dibuja.
 */
import type { EstadoDelAudio } from './anuncio'
import { leerLugarYNumero, numeroDelNombre } from './nombre-consultorio'
import type { CasillaPantalla } from './types'

/**
 * Cuanto dura el resalte (fila azul que destella) de un turno recien llamado.
 * Cada llamado tiene el suyo: varios pueden estar resaltados a la vez. Lo usa
 * tambien la rotacion de paginas, que no se va de la pagina antes.
 */
export const MS_RESALTE = 15000

/**
 * Cuanto dura la etiqueta "NUEVO" de un turno recien llamado. Quince segundos,
 * lo mismo que el resalte: a peticion del hospital, con un minuto la sala veia
 * el "NUEVO" pegado a filas que ya no lo eran y dejaba de fijarse en el.
 */
export const MS_NUEVO = 15000

/** Los llamados recientes que el televisor marca (ver `useResaltes`). */
export interface Resaltes {
  /** El ultimo llamado: la rotacion de paginas salta a su pagina. */
  ultimo: string | null
  /**
   * Sube con cada llamado, aunque sea del mismo puesto: un segundo llamado del
   * consultorio de siempre tambien tiene que saltar a su pagina.
   */
  contador?: number
  /** Filas que se pintan de azul y destellan. */
  resaltados: ReadonlySet<string>
  /** Filas que llevan la etiqueta "NUEVO". */
  nuevos: ReadonlySet<string>
}

export const SIN_RESALTES: Resaltes = { ultimo: null, contador: 0, resaltados: new Set(), nuevos: new Set() }

export type AvisoDeSonido = 'tocar_para_activar' | null

/**
 * Si hay que avisar de que el sonido esta bloqueado.
 *
 * Solo cuando alguien deberia oir la campana y el navegador no la deja: si el
 * hospital apago el audio o esta sala se dejo en mudo a proposito, no hay
 * nada que avisar. El aviso es pequeño y no tapa los turnos.
 */
export function avisoDeSonido(estado: {
  audio: EstadoDelAudio
  mudoDelTelevisor: boolean
  audioDelHospital: boolean
}): AvisoDeSonido {
  const deberiaSonar = estado.audioDelHospital && !estado.mudoDelTelevisor
  return deberiaSonar && estado.audio === 'bloqueado' ? 'tocar_para_activar' : null
}

/** En que punto esta la carga de la pantalla. */
export type EstadoDeCarga = 'cargando' | 'listo' | 'sin_conexion'

/**
 * Lo que se lee cuando no hay ninguna casilla.
 *
 * Antes, si la primera carga fallaba, la sala leia "Aun no hay consultorios ni
 * ventanillas activos" cuando lo que faltaba era conexion. Mientras no hayan
 * llegado datos, el mensaje es neutro: no alarma a la sala ni le afirma algo
 * falso. La pantalla sigue intentandolo sola.
 */
export function mensajeSinCasillas(estado: EstadoDeCarga, motivo: MotivoDeFalloDeCarga | null = null): string {
  if (estado === 'listo') return 'Aún no hay consultorios ni ventanillas activos.'
  if (estado === 'sin_conexion' && motivo) return `${MENSAJE_DEL_FALLO[motivo]} La pantalla lo vuelve a intentar sola.`
  return 'Conectando con el sistema de turnos...'
}

/**
 * Por que no llego la foto de la cartelera (el 401 no: ese vuelve al PIN). La
 * sala se quedaba en "Conectando..." sin saber si era la red o el servidor.
 */
export type MotivoDeFalloDeCarga = 'sin_red' | 'servidor_ocupado' | 'error_del_servidor'

const MENSAJE_DEL_FALLO: Record<MotivoDeFalloDeCarga, string> = {
  sin_red: 'No hay conexión con el sistema de turnos. Revisa el internet de este televisor.',
  servidor_ocupado: 'El sistema de turnos está ocupado en este momento.',
  error_del_servidor: 'El sistema de turnos tuvo un problema y no envio los turnos.',
}

/** El motivo de una respuesta que no fue buena. 429 y 503 son "espera y vuelve". */
export function motivoDeFalloPorEstado(status: number): MotivoDeFalloDeCarga {
  return status === 429 || status === 503 ? 'servidor_ocupado' : 'error_del_servidor'
}

/**
 * Las filas de la cartelera: TODOS los consultorios con turno en curso, CADA
 * UNO EN SU SITIO FIJO.
 *
 * Antes iban del llamado mas reciente al mas antiguo, asi que con cada llamado
 * las filas cambiaban de lugar: el paciente que ya habia ubicado a su doctor
 * lo perdia de vista, y la sala veia la tabla entera moverse. Ahora el orden
 * no cambia en toda la jornada: al llamar solo cambia el paciente de ESA fila
 * (y se resalta).
 *
 * MANDA EL NUMERO DE LA PUERTA, sea del servicio que sea (el dueño, SPEC-63):
 * 1, 2, 3, 5... y si llaman en el 4, entra entre el 3 y el 5. Antes iba primero
 * el nombre del servicio y Odontologia 5 quedaba despues de Consulta externa 9.
 * Al final, los que no tienen numero («Obstetricia»), por nombre, y las
 * ventanillas de admisiones.
 *
 * `masReciente` es el ultimo llamado, para lo que la cabecera dice del servicio.
 */
export function filasDeCartelera(casillas: CasillaPantalla[]): {
  filas: CasillaPantalla[]
  masReciente: CasillaPantalla | null
} {
  const llamados = casillas.filter((casilla) => Boolean(casilla.turnoId))
  const masReciente = llamados.reduce<CasillaPantalla | null>(
    (ultimo, c) => (!ultimo || (c.horaLlamado ?? '') > (ultimo.horaLlamado ?? '') ? c : ultimo),
    null,
  )
  const orden = new Intl.Collator('es', { numeric: true, sensitivity: 'base' })
  const filas = [...llamados].sort(
    (a, b) =>
      Number(Boolean(a.esAdmision)) - Number(Boolean(b.esAdmision)) ||
      numeroDeLaPuerta(a) - numeroDeLaPuerta(b) ||
      orden.compare(a.moduloNombre, b.moduloNombre) ||
      orden.compare(a.profesionalNombre ?? '', b.profesionalNombre ?? '') ||
      orden.compare(a.puesto ?? a.moduloId, b.puesto ?? b.moduloId),
  )
  return { filas, masReciente }
}

/** Mas alla de cualquier puerta (1 a 999). */
const SIN_NUMERO = 1_000_000

/**
 * El numero por el que se ordena. Con «Nombre en la pantalla» el servidor manda
 * `null`: «Consultorio 4B» sigue siendo el 4, pero «Rayos X 2» no es el 2.
 */
function numeroDeLaPuerta({ moduloNumero, moduloNombre, esAdmision }: CasillaPantalla): number {
  if (esAdmision) return SIN_NUMERO
  if (typeof moduloNumero === 'number') return moduloNumero
  const { numero } = leerLugarYNumero(moduloNombre)
  if (numero) return Number(numero)
  const loDiceElNombre = moduloNumero === undefined || /^\s*cons/i.test(moduloNombre)
  return (loDiceElNombre ? numeroDelNombre(moduloNombre) : null) ?? SIN_NUMERO
}

/**
 * Hasta cuanto espera un televisor antes de pedir la foto tras
 * `cartelera.cambiada`. Se dispersa para que ~20 televisores detras de la misma
 * IP del hospital no la pidan todos en el mismo instante (y el freno por IP no
 * los corte); un "Proximo" que tarda unos segundos en corregirse no le cambia
 * nada a nadie.
 */
export const MS_DISPERSION_CARTELERA = 4000

/** `aleatorio` en [0, 1): `Math.random()` en la pantalla, fijo en las pruebas. */
export function esperaParaResincronizarCartelera(aleatorio: number): number {
  return Math.round(aleatorio * MS_DISPERSION_CARTELERA)
}

/** Los eventos que no traen casilla y obligan al televisor a pedir la foto entera. */
const EVENTOS_QUE_RESINCRONIZAN: ReadonlySet<string> = new Set([
  'configuracion.cambiada',
  'datos.reiniciados',
  'dia.cambiado',
  // SPEC-34: cambio el diseño, el contenido o lo que muestra este televisor.
  'televisor.cambiado',
])

/**
 * Si el evento obliga a resincronizar: el administrador cambio la
 * configuracion (o un servicio, consultorio o medico), la simulacion reinicio
 * el dia, o llego la medianoche. Resincronizar nunca suena por
 * si mismo: solo suenan los llamados recientes que la foto traiga y la
 * pantalla no hubiera visto (ver `mezclarFotoDePantalla`).
 */
export function eventoPideResincronizar(evento: { tipo: string }): boolean {
  return EVENTOS_QUE_RESINCRONIZAN.has(evento.tipo)
}
