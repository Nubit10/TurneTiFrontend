import {
  ESTADOS_EN_HISTORIAL,
  type CierreSinConfirmar,
  type EstadoEnHistorial,
  type FilaHistorialCita,
} from '@/lib/turnos/historial'
import type { Jornada } from '@/lib/turnos/types'

type EtiquetaDeEstado = { texto: string; tono: 'green' | 'amber' | 'slate' | 'acento' }

/** Como se dice y de que color va cada estado en las tablas del Historial. */
export const ETIQUETA_ESTADO_HISTORIAL: Record<EstadoEnHistorial, EtiquetaDeEstado> = {
  ATENDIDA: { texto: 'Atendida', tono: 'green' },
  AUSENTE: { texto: 'Llamado, no respondio', tono: 'amber' },
  SIN_CERRAR: { texto: 'Llego, sin cerrar', tono: 'acento' },
  NO_LLEGO: { texto: 'No llego', tono: 'slate' },
}

/** El mismo rotulo y tono que la agenda del consultorio usa para "Sin confirmar". */
const ETIQUETA_SIN_CONFIRMAR: Record<CierreSinConfirmar, EtiquetaDeEstado> = {
  SIGUIENTE: { texto: 'Sin confirmar', tono: 'slate' },
  FIN_DE_JORNADA: { texto: 'Sin confirmar · fin de jornada', tono: 'slate' },
}

/** Un atendido que cerro el sistema y nadie confirmo no se rotula "Atendida". */
export function etiquetaDeEstadoEnHistorial(fila: Pick<FilaHistorialCita, 'estado' | 'cierreSinConfirmar'>): EtiquetaDeEstado {
  return fila.cierreSinConfirmar ? ETIQUETA_SIN_CONFIRMAR[fila.cierreSinConfirmar] : ETIQUETA_ESTADO_HISTORIAL[fila.estado]
}

/**
 * El filtro "Estado de la cita": rotulos cortos (la etiqueta larga no cabe en
 * el campo) y en el orden en que se buscan, primero lo que se cerro. Es un
 * `Record` para que un estado nuevo del historial no quede fuera del filtro.
 */
const EN_EL_FILTRO: Record<EstadoEnHistorial, { texto: string; orden: number }> = {
  ATENDIDA: { texto: 'Atendida', orden: 1 },
  AUSENTE: { texto: 'No respondio', orden: 2 },
  NO_LLEGO: { texto: 'No llego', orden: 3 },
  SIN_CERRAR: { texto: 'Sin cerrar', orden: 4 },
}

export const OPCIONES_DEL_FILTRO_DE_ESTADO: ReadonlyArray<{ estado: EstadoEnHistorial; texto: string }> = ESTADOS_EN_HISTORIAL.map(
  (estado) => ({ estado, ...EN_EL_FILTRO[estado] }),
)
  .sort((a, b) => a.orden - b.orden)
  .map(({ estado, texto }) => ({ estado, texto }))

/** La jornada en una palabra, como en Profesionales. */
export const JORNADA_CORTA: Record<Jornada, string> = {
  MANANA: 'Mañana',
  TARDE: 'Tarde',
  COMPLETA: 'Día completo',
}
