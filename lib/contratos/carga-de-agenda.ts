/**
 * CONTRATO CON EL BACKEND: carga del reporte de citas, recalculo de jornadas
 * y purga (SPEC-15; en el Backend, su SPEC-10). Base `/api`, Bearer.
 * Formatos de archivo por negocio: SPEC-58 (SPEC-49 del Backend).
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
  /** Con que formato se leyo el archivo. */
  format?: { name: string; source: 'builtin' | 'saved' }
  /** Citas que cambiaron de hora o de dia: se movieron, no se repitieron. */
  moved?: number
  /** Medicos sin consultorio: no pueden llamar a nadie hasta que se les asigne. */
  toConfigure?: { id: string; name: string }[]
}

/** 409 de `POST /appointments/import`: falta que el usuario confirme. */
export interface DiaPasadoDelBackend {
  requiresConfirmation: 'past-day'
  message: string
  dates: string[]
}

export type CampoDelArchivo =
  | 'date'
  | 'time'
  | 'professional'
  | 'patientName'
  | 'patientFirstName'
  | 'patientLastName'
  | 'document'
  | 'documentType'
  | 'procedure'
  | 'cups'

export type OrdenDeLaFecha = 'DMY' | 'MDY' | 'YMD'
export type OrdenDelNombre = 'FIRST_NAME_FIRST' | 'LAST_NAME_FIRST'

/**
 * El campo `format` (texto JSON) de `POST /appointments/import` y de su vista
 * previa. En la vista previa `name` puede faltar. 403 si lo manda quien no es
 * administrador.
 */
export interface FormatoDelArchivo {
  name?: string
  /** Dato -> titulo de la columna, tal como viene en el archivo. */
  columns: Partial<Record<CampoDelArchivo, string>>
  dateOrder: OrdenDeLaFecha
  nameOrder: OrdenDelNombre
}

/** 409 de `POST /appointments/import`: no reconoce el archivo y no escribio nada. */
export interface FormatoDesconocidoDelBackend {
  requiresConfirmation: 'unknown-format'
  message: string
  /** `columns` y `suggested` solo le llegan al administrador. */
  columns?: { header: string; samples: string[] }[]
  suggested?: Partial<Omit<FormatoDelArchivo, 'name'>>
}

/** 200 de `POST /appointments/import/preview` (multipart `file` + `format`). No escribe nada; 60 cada 10 min. */
export interface VistaPreviaDelBackend {
  format: { name: string; source: string }
  valid: number
  rejected: number
  dates: string[]
  /** Maximo 5. */
  rows: { row: number; date: string; time: string; patientName: string; patientDocument: string | null; professional: string }[]
  /** Maximo 5. */
  errors: FilaRechazadaDelBackend[]
}

/** `GET /appointment-import-formats` (solo administrador). */
export interface FormatoGuardadoDelBackend extends Required<FormatoDelArchivo> {
  id: string
  updatedAt: string
}

export const RUTA_CARGA_DE_AGENDA = '/api/appointments/import'
export const RUTA_VISTA_PREVIA_DE_CARGA = '/api/appointments/import/preview'
export const RUTA_FORMATOS_DE_CARGA = '/api/appointment-import-formats'
export const rutaDelFormatoDeCarga = (id: string) => `${RUTA_FORMATOS_DE_CARGA}/${encodeURIComponent(id)}`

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
