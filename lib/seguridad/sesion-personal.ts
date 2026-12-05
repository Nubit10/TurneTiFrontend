/**
 * Vigencia de la sesion del personal (usuario + contrasena).
 *
 * Los computadores de ventanilla son compartidos: una sesion que queda abierta
 * cuando el funcionario se levanta la usa el siguiente que se sienta. Por eso
 * la sesion cae por INACTIVIDAD (3 h sin que el funcionario toque nada, 6 h
 * si es administrador) y, aunque se use sin parar, a las 12 h del login.
 *
 * Solo cuenta como actividad lo que el funcionario HACE (ver
 * `registrarActividad`), nunca una peticion automatica: el canal en vivo y las
 * recargas de las pantallas corren solos todo el dia, y si contaran la sesion
 * de un computador abandonado no caeria jamas.
 *
 * No aplica al medico: entra con PIN y su cookie es otra, con su propio
 * cierre por inactividad (ver `lib/turnos/acceso-consultorio.ts`).
 */
import { randomUUID } from 'node:crypto'

/** Jornada larga en ventanilla: ninguna sesion pasa de un dia habil desde el login. */
export const TOPE_ABSOLUTO_MS = 12 * 60 * 60 * 1000

const HORA_MS = 60 * 60 * 1000

/**
 * Cuanto aguanta la sesion sin que nadie toque nada, segun el rol (decision del
 * hospital, oct. 2026): el administrador, 6 h; el resto del personal
 * (admisiones, ventanillas, operadores), 3 h.
 */
export const INACTIVIDAD_ADMINISTRADOR_MS = 6 * HORA_MS
export const INACTIVIDAD_PERSONAL_MS = 3 * HORA_MS

export type VeredictoDeSesion = 'vigente' | 'inactiva' | 'vencida' | 'revocada'

export interface MarcasDeSesion {
  sesionId: string
  iniciada: number
  ultimaActividad: number
}

export interface ReglasDeVigencia {
  ahora: number
  inactividadMs: number
  estaRevocada: (sesionId: string) => boolean
}

/** Las marcas de una sesion que acaba de abrirse. */
export function marcasDeInicio(ahora: number): MarcasDeSesion {
  return { sesionId: randomUUID(), iniciada: ahora, ultimaActividad: ahora }
}

/** La inactividad que se le permite a un rol. Un rol desconocido recibe la mas corta. */
export function inactividadDelRol(rol: unknown): number {
  return rol === 'ADMINISTRADOR' ? INACTIVIDAD_ADMINISTRADOR_MS : INACTIVIDAD_PERSONAL_MS
}

/**
 * Las marcas vienen del token, que es entrada externa aunque este firmado: un
 * tipo inesperado se trata como sesion vencida, nunca como vigente.
 */
export function veredictoDeSesion(marcas: Partial<Record<keyof MarcasDeSesion, unknown>>, reglas: ReglasDeVigencia): VeredictoDeSesion {
  if (!sonMarcasValidas(marcas)) return 'vencida'
  if (reglas.estaRevocada(marcas.sesionId)) return 'revocada'
  if (reglas.ahora - marcas.iniciada > TOPE_ABSOLUTO_MS) return 'vencida'
  if (reglas.ahora - marcas.ultimaActividad > reglas.inactividadMs) return 'inactiva'
  return 'vigente'
}

export interface RevisionDeSesion extends ReglasDeVigencia {
  /** Si la peticion la hizo el funcionario (ver `registrarActividad`), no una automatica. */
  esActividad: boolean
}

/** Las marcas con que sigue el token, o null si la sesion ya no vale. */
export function renovarMarcas(
  marcas: Partial<Record<keyof MarcasDeSesion, unknown>>,
  revision: RevisionDeSesion,
): MarcasDeSesion | null {
  if (!sonMarcasValidas(marcas) || veredictoDeSesion(marcas, revision) !== 'vigente') return null
  const { sesionId, iniciada, ultimaActividad } = marcas
  return { sesionId, iniciada, ultimaActividad: revision.esActividad ? revision.ahora : ultimaActividad }
}

/** Hasta cuando vale la sesion si nadie hace nada: lo primero entre inactividad y tope. */
export function vigenteHasta(marcas: MarcasDeSesion, inactividadMs: number): number {
  return Math.min(marcas.ultimaActividad + inactividadMs, marcas.iniciada + TOPE_ABSOLUTO_MS)
}

export function sonMarcasValidas(marcas: Partial<Record<keyof MarcasDeSesion, unknown>>): marcas is MarcasDeSesion {
  return (
    typeof marcas.sesionId === 'string' &&
    marcas.sesionId.length > 0 &&
    Number.isFinite(marcas.iniciada) &&
    Number.isFinite(marcas.ultimaActividad)
  )
}
