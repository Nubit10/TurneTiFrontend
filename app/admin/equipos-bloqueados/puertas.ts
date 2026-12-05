import type { PuertaConBloqueo } from '@/lib/contratos/seguridad'

/** Como se le nombra al administrador cada entrada con PIN. */
export const PUERTA: Record<PuertaConBloqueo, string> = { medico: 'Médico', televisor: 'Televisor' }
