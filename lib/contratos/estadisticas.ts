/**
 * CONTRATO CON EL BACKEND: ESTADISTICAS (SPEC-29 del Backend; SPEC-33 del
 * Frontend). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 *   GET /api/statistics?from&to&serviceId&professionalId   (seccion `statistics`)
 *
 * Todo opcional. Sin fechas = hoy. Hasta 92 dias (ambos incluidos). La
 * respuesta no trae datos de pacientes, solo cifras. Errores con `message`:
 * 400 (fecha, > 92 dias, desde > hasta, uuid), 403, 429 (`Retry-After`, 60
 * consultas por minuto).
 */

export const RUTA_ESTADISTICAS = '/api/statistics'

/** Minutos: `avg` con un decimal; `median` y `p90` enteros. `null` sin muestras. */
export interface TiempoDelBackend {
  avg: number | null
  median: number | null
  p90: number | null
  samples: number
}

export interface IndicadoresDelBackend {
  /** Turnos sin cancelados = attended + absent + pending. */
  tickets: number
  /** Incluye los cerrados sin confirmar. */
  attended: number
  absent: number
  /** Aun en la sala (WAITING, CALLED, IN_SERVICE). */
  pending: number
  cancelled: number
  /** Atendidos que el medico no confirmo. */
  autoClosed: number
  appointments: number
  noShows: number
  noShowPercent: number | null
  attendedPercent: number | null
  waitMin: TiempoDelBackend
  serviceMin: TiempoDelBackend
}

export interface EstadisticasDelBackend {
  period: { from: string; to: string; days: number }
  total: IndicadoresDelBackend
  byService: (IndicadoresDelBackend & { serviceId: string; name: string })[]
  byProfessional: (IndicadoresDelBackend & { professionalId: string; name: string })[]
  byCounterUser: {
    userId: string
    name: string
    tickets: number
    attended: number
    absent: number
    attendedPercent: number | null
    waitMin: TiempoDelBackend
    serviceMin: TiempoDelBackend
  }[]
  /** Todos los dias del periodo, tambien los vacios. */
  byDay: { date: string; tickets: number; attended: number; noShows: number; waitAvgMin: number | null }[]
  /** Solo las horas con llegadas (0-23, hora del negocio). */
  byHour: { hour: number; arrivals: number; waitAvgMin: number | null }[]
}
