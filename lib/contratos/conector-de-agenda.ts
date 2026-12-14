/**
 * Contrato del conector con el sistema del negocio (SPEC-42; SPEC-34 del
 * Backend). DigiTurno entra al sistema del negocio, pide la agenda cada N
 * minutos y la carga sola. Uno por negocio.
 *
 * `GET|PUT|DELETE /api/integration-connector`, `POST …/test` (no guarda),
 * `POST …/sync` (409 si ya corre). 400 de `PUT` y `test`:
 * `{ field: "mapping.listPath", message }`.
 *
 * Los secretos se mandan solo cuando cambian y NUNCA vuelven: el Backend dice
 * cuáles hay con `secretsSet`.
 */

export const RUTA_DEL_CONECTOR = '/api/integration-connector'

export type TipoDeCredencial = 'none' | 'basic' | 'bearer' | 'header' | 'login' | 'oauth2'
export type FormatoDeFecha = 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'DD-MM-YYYY' | 'YYYYMMDD' | 'ISO'
export type EstadoDeCita = 'SCHEDULED' | 'CANCELLED' | 'IGNORE'
export type TipoDePaginacion = 'none' | 'page' | 'cursor'

export interface CredencialesDelConector {
  type: TipoDeCredencial
  /** basic, login. */
  username?: string
  /** header ("X-Api-Key"). */
  headerName?: string
  /** login. */
  loginUrl?: string
  /** login: '{"usuario":"{{username}}","clave":"{{password}}"}'. */
  loginBody?: string
  /** login: '$.data.token'. */
  tokenPath?: string
  /** login: 1–1440 (30). */
  tokenTtlMinutes?: number
  /** oauth2. */
  tokenUrl?: string
  clientId?: string
  scope?: string
}

export interface SecretosDelConector {
  password?: string
  token?: string
  headerValue?: string
  clientSecret?: string
}

export type NombreDeSecreto = keyof SecretosDelConector

export interface PeticionDelConector {
  method?: 'GET' | 'POST'
  /** 'https://his.x.com/citas?fecha={{dateFormatted}}&pagina={{page}}&sede={{sede}}'. */
  url: string
  headers?: Record<string, string>
  /** Solo POST. */
  body?: string | null
  /** `{ sede: 'principal' }` → `{{sede}}`. */
  variables?: Record<string, string>
  pagination?: { type: TipoDePaginacion; startAt?: 0 | 1; cursorPath?: string; maxPages?: number }
}

export interface CamposDeLaCita {
  externalId: string
  patientDocument: string
  patientName: string
  professionalKey: string
  date: string
  /** Obligatorio salvo `dateFormat: 'ISO'`. */
  time?: string
  documentType?: string
  serviceKey?: string
  status?: string
  procedure?: string
  cups?: string
}

export interface LecturaDelConector {
  /** '$.data.citas' (sin comodines). */
  listPath: string
  dateFormat?: FormatoDeFecha
  fields: CamposDeLaCita
  /** `{ ANULADA: 'CANCELLED' }`. */
  statusMap?: Record<string, EstadoDeCita>
}

export interface CalendarioDelConector {
  /** 5–60 (10). */
  everyMinutes?: number
  /** '06:00'. */
  from?: string
  /** '20:00'. */
  to?: string
  days?: 'today' | 'todayAndTomorrow'
}

/** Lo que va en `PUT` (y en `test`, opcional). */
export interface CuerpoDelConector {
  /** Conexión de SPEC-37 con `appointments:write`. */
  integrationId: string
  /** `false` = no corre solo (Probar y Sincronizar sí). */
  isActive?: boolean
  auth: CredencialesDelConector
  /** Solo los que cambian; el que no va, se conserva. */
  secrets?: SecretosDelConector
  request: PeticionDelConector
  mapping: LecturaDelConector
  schedule?: CalendarioDelConector
}

export interface ResumenDelDia {
  date: string
  received: number
  created: number
  updated: number
  unchanged: number
  failed: number
  cancelled: number
  ignored: number
  otherDay: number
  mappingErrors: number
  /** Hasta 20. */
  errors: { externalId: string | null; field: string | null; message: string }[]
}

export type EstadoDeSincronizacion = 'ok' | 'failed' | 'stopped'

export interface Conector extends Omit<CuerpoDelConector, 'secrets'> {
  id: string
  integrationName: string | null
  secretsSet: Record<NombreDeSecreto, boolean>
  state: {
    running: boolean
    lastRunAt: string | null
    lastSuccessAt: string | null
    lastStatus: EstadoDeSincronizacion | null
    lastError: string | null
    lastSummary: { days: ResumenDelDia[] } | null
    consecutiveFailures: number
  }
  updatedAt: string | null
}

export interface CitaEntendida {
  externalId: string
  /** El documento ya viene tapado. */
  patient: { document: string; name: string; documentType?: string }
  professionalKey: string
  serviceKey?: string
  date: string
  time: string
  status?: 'CANCELLED'
}

export type ResultadoDeLaPruebaDelConector =
  | {
      ok: true
      date: string
      received: number
      valid: number
      ignored: number
      otherDay: number
      errors: { index: number; externalId: string | null; field: string; message: string }[]
      preview: CitaEntendida[]
    }
  | { ok: false; date: string; error: string }

/** `connector.changed` del canal del personal. */
export interface AvisoDelConector {
  status: EstadoDeSincronizacion
  failures: number
  message: string | null
}
