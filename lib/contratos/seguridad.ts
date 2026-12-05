/**
 * CONTRATO CON EL BACKEND: respuestas de seguridad (bloqueos de PIN y redes
 * del hospital). Las calcula el Backend; el Frontend solo las muestra.
 * NO CAMBIAR EL CONTRATO SOLO AQUI (ver `docs/specs/SPEC-03-contrato-backend.md`).
 */
import type { RedHospitalRegistrada } from '@/lib/turnos/redes-hospital'

/** Por que puerta se intento el PIN. */
export type PuertaConBloqueo = 'medico' | 'televisor'

/**
 * De donde vino un intento: red registrada del hospital, probable (hubo
 * accesos buenos desde ella pero nadie la registro), red local, fuera o
 * desconocida.
 */
export type RedDelIntento = 'hospital' | 'probable' | 'local' | 'fuera' | 'desconocida'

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
