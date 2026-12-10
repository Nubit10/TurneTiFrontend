/**
 * CONTRATO CON EL BACKEND: respuestas de seguridad (bloqueos de PIN y redes
 * del hospital). Las calcula el Backend; el Frontend solo las muestra.
 * NO CAMBIAR EL CONTRATO SOLO AQUI (ver `docs/specs/SPEC-03-contrato-backend.md`).
 */
import type { RedHospitalRegistrada } from '@/lib/turnos/redes-hospital'

/**
 * Equipos bloqueados por PIN equivocados (SPEC-17 del Backend, SPEC-20 aqui).
 * Solo el rol ADMIN; un operador recibe 403.
 *
 *   GET  /api/blocked-devices                         -> { blocks }
 *   POST /api/blocked-devices/:id/unlock              -> { unlocked: true } | 404 | 400
 *   GET  /api/blocked-devices/history?hours=&limit=   -> { hours, history, attempts }
 *        hours 1-168, limit 1-200 (fuera de rango: 400)
 *
 * Nunca hay PIN: solo la pista de a quien se parecian.
 */

/** Por que puerta se intento el PIN. Hoy el Backend solo manda `doctor`. */
export type PuertaConBloqueo = 'doctor' | 'screen' | (string & {})

/** De donde vino el intento. */
export type RedDelIntento = 'local' | 'probable' | 'outside' | 'unknown'

/** Lo que identifica al equipo: comun a un bloqueo, al historial y a los intentos. */
export interface EquipoDelIntento {
  gate: PuertaConBloqueo
  ip: string | null
  device: string
  /** Codigo del navegador: el mismo navegador siempre da el mismo. */
  code: string
  network: RedDelIntento
  location: string
  /** Ultimo que entro desde este equipo. */
  identification: string | null
  /** Pista: el medico al que se parecian los PIN equivocados. */
  looksLike: string | null
}

export interface BloqueoDeEquipo extends EquipoDelIntento {
  id: string
  from: string
  until: string
}

export interface DesbloqueoDeEquipo {
  by: string
  at: string
}

export interface EntradaDespues {
  name: string
  at: string
}

export interface BloqueoDelHistorial extends BloqueoDeEquipo {
  unlock: DesbloqueoDeEquipo | null
  /** Quien acerto despues desde el mismo navegador: la pista mas fiable. */
  enteredAfter: EntradaDespues | null
  timesBlocked: number
}

export interface IntentosDeUnEquipo extends EquipoDelIntento {
  key: string
  ipCount: number
  failedAttempts: number
  firstAttempt: string
  lastAttempt: string
  timesBlocked: number
  blockedNow: boolean
  enteredAfter: EntradaDespues | null
  unlock: DesbloqueoDeEquipo | null
}

export interface HistorialDeBloqueos {
  hours: number
  history: BloqueoDelHistorial[]
  attempts: IntentosDeUnEquipo[]
}

export const RUTA_EQUIPOS_BLOQUEADOS = '/api/blocked-devices'
export const rutaDelDesbloqueo = (id: string) => `${RUTA_EQUIPOS_BLOQUEADOS}/${encodeURIComponent(id)}/unlock`
export const rutaDelHistorialDeBloqueos = (horas: number, limite = 100) =>
  `${RUTA_EQUIPOS_BLOQUEADOS}/history?hours=${horas}&limit=${limite}`

/** Estado de la IP de quien abre "Red del hospital" en Ajustes. */
export type EstadoDeTuIp = 'registrada' | 'no-registrada' | 'no-visible' | 'interna'

export interface SugerenciaDeRed {
  ip: string
  accesos: number
  ultimo: string
}

export interface PanoramaDeRedes {
  redes: RedHospitalRegistrada[]
  tuIp: { ip: string | null; estado: EstadoDeTuIp }
  sugerencias: SugerenciaDeRed[]
}
