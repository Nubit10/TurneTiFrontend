/**
 * CONTRATO CON EL BACKEND: carga del reporte de citas, recalculo de jornadas
 * y purga (SPEC-15; en el Backend, su SPEC-10). Base `/api`, Bearer.
 * NO CAMBIAR EL CONTRATO SOLO AQUI (ver `docs/specs/SPEC-03-contrato-backend.md`).
 */

/** Tono del resultado de la carga. */
export type TonoDeCargaDelBackend = 'success' | 'with-problems' | 'nothing'

/** Una fila del reporte que no entro. Los nombres de campo aun no estan escritos. */
export interface FilaRechazadaDelBackend {
  row?: number
  patient?: string
  reason?: string
  message?: string
}

/** 201 de `POST /appointments/import`. */
export interface CargaDelBackend {
  result: {
    title: string
    message: string
    tone: TonoDeCargaDelBackend
    /** Citas guardadas que no se ven: aparte y sin tono de error. */
    hiddenNotice?: string | null
    notices?: string[]
  }
  errors?: FilaRechazadaDelBackend[]
}

/** 409 de `POST /appointments/import`: falta que el usuario confirme. */
export interface DiaPasadoDelBackend {
  requiresConfirmation: 'past-day'
  message: string
  dates: string[]
}

/** Respuesta de `POST /professionals/shifts/recalculate`. */
export interface RecalculoDelBackend {
  from: string
  to: string
  daysLooked: number
  professionalsReviewed: number
  adjustments: { id: string; name: string; before: string; after: string }[]
}

/** Respuesta de `GET` y `POST /appointments/purge`. */
export interface PurgaDelBackend {
  before: string
  days: number
  appointments: number
  tickets: number
}
