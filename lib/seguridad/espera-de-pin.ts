/**
 * LO QUE VE QUIEN BLOQUEO SU EQUIPO escribiendo mal el PIN, igual en la
 * entrada de medicos y en la del televisor.
 *
 * Lo comparten servidor y navegador: el servidor manda el texto y HASTA
 * CUANDO dura el bloqueo (`reintentarEn`), y la pantalla se queda quieta
 * hasta esa hora, aunque se recargue. Sin dependencias de servidor a
 * proposito: lo importa la pagina.
 */
import { z } from 'zod'

const MS_POR_MINUTO = 60_000

/** El texto exacto que pidio el hospital; los minutos salen de la regla del freno. */
export function mensajeDeEquipoBloqueado(msBloqueo: number): string {
  return `Lo has bloqueado. Espera ${Math.round(msBloqueo / MS_POR_MINUTO)} minutos y vuelve a intentarlo.`
}

/** "4:12": lo que falta, en minutos y segundos. Nunca negativo. */
export function cuentaRegresiva(msQueFaltan: number): string {
  const segundos = Math.max(0, Math.ceil(msQueFaltan / 1000))
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`
}

/** Lo que dice el servidor de un equipo: bloqueado (y hasta cuando) o libre. */
export const esperaDePinSchema = z.object({
  error: z.string().optional(),
  reintentarEn: z.string().datetime().optional(),
  segundos: z.number().int().positive().max(24 * 60 * 60).optional(),
  // Backend DigiTurno (SPEC-19): `{ blockedUntil }` en `/doctor/session/lock` y `{ message }` en los errores.
  blockedUntil: z.string().datetime().nullable().optional(),
  message: z.string().optional(),
})

export interface EsperaDePin {
  mensaje: string
  /** Ms desde epoch. */
  hasta: number
}

/**
 * La espera que trae una respuesta del servidor, en el reloj de ESTE equipo,
 * o null si no trae ninguna. Cuenta con los segundos que faltan y no con la
 * hora: el reloj del televisor o del computador puede ir adelantado.
 */
export function esperaDeLaRespuesta(cuerpo: unknown, ahora = Date.now()): EsperaDePin | null {
  const leido = esperaDePinSchema.safeParse(cuerpo)
  if (!leido.success) return null
  const { error, message, reintentarEn, segundos, blockedUntil } = leido.data
  const fecha = reintentarEn ?? blockedUntil
  const hasta = segundos !== undefined ? ahora + segundos * 1000 : fecha ? Date.parse(fecha) : null
  if (hasta === null || hasta <= ahora) return null
  return { mensaje: message ?? error ?? 'Espera un momento y vuelve a intentarlo.', hasta }
}
