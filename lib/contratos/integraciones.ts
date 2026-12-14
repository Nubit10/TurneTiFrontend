/**
 * Contrato de Integraciones con el Backend (SPEC-37; SPEC-32 del Backend).
 *
 * Panel (solo el ADMIN, seccion `integrations`): `/api/integrations…` con el
 * Bearer del personal (lo pone `proxy.ts`). Publico, sin token:
 * `GET /api/v1/integration/spec` (el manifiesto con el que se arma
 * `/desarrolladores`), `/openapi.json` y `/docs`.
 *
 * Los secretos (`apiKey`, `inboundSecret`, `webhookSecret`) llegan SOLO en la
 * respuesta de crear o rotar: no se guardan en ningun lado del navegador.
 */

export type Permiso =
  | 'appointments:read'
  | 'appointments:write'
  | 'arrivals:write'
  | 'walk-in:write'
  | 'catalog:read'
  | 'catalog:write'
  | 'tickets:read'
  | 'events:read'

export type TipoDeEvento =
  | 'appointment.created'
  | 'appointment.updated'
  | 'appointment.cancelled'
  | 'appointment.arrived'
  | 'ticket.created'
  | 'ticket.called'
  | 'ticket.attended'
  | 'ticket.absent'
  | 'ticket.cancelled'

export interface Integracion {
  id: string
  /** "Salud Plus". */
  name: string
  isActive: boolean
  scopes: Permiso[]
  /** "dtk_live_Ab12Cd34Ef56": para reconocer la llave, NO es la llave. */
  keyPrefix: string
  /** `['*']` = todos. */
  events: Array<'*' | TipoDeEvento>
  webhook: {
    /** `null` = sin webhook saliente. */
    url: string | null
    /** Fallos SEGUIDOS (vuelve a 0 con un exito). */
    failures: number
    /** Se apago solo tras 50 fallos seguidos. */
    disabled: boolean
  }
  /** Canales WebSocket abiertos ahora (max. 3). */
  websocketConnections: number
  lastUsedAt: string | null
  createdAt: string
  updatedAt: string
}

export type EstadoDeEntrega = 'PENDING' | 'DELIVERED' | 'FAILED'

export interface Entrega {
  id: string
  integrationId: string
  /** "evt_01JF…". */
  eventId: string
  eventType: TipoDeEvento | 'ping'
  status: EstadoDeEntrega
  /** Intentos hechos (max. 7). */
  attempts: number
  nextAttemptAt: string | null
  /** Lo que respondio su servidor (`null` = no respondio). */
  lastStatusCode: number | null
  lastError: string | null
  lastMs: number | null
  deliveredAt: string | null
  createdAt: string
}

/** `POST /integrations` y `PATCH /integrations/:id`. */
export interface CuerpoDeIntegracion {
  name?: string
  scopes?: Permiso[]
  isActive?: boolean
  webhookUrl?: string | null
  events?: Array<'*' | TipoDeEvento>
}

/** 201 de `POST /integrations`. */
export interface IntegracionCreada {
  integration: Integracion
  apiKey: string
  inboundSecret: string
  webhookSecret: string | null
}

/** 201 de `POST /integrations/:id/test`. */
export interface ResultadoDePrueba {
  delivered: boolean
  statusCode: number | null
  ms: number | null
  error?: string
}

export const RUTA_DE_INTEGRACIONES = '/api/integrations'
export const RUTA_DEL_MANIFIESTO = '/api/v1/integration/spec'

/** El manifiesto publico (`GET /api/v1/integration/spec`). */
export interface Manifiesto {
  name: string
  version: string
  baseUrl: string
  openapi: string
  swaggerUi: string
  websocket: string
  quickstart: string[]
  needs: { once: string; perAppointment: string[]; toReceiveEvents: string; privacy: string }
  authentication: { api: string; inboundWebhook: string; websocket: string; outboundWebhook: string }
  envelopes: { command: unknown; reply: unknown; replyError: unknown; event: unknown }
  commands: ComandoDelManifiesto[]
  events: EventoDelManifiesto[]
  scopes: Array<{ scope: string; description: string }>
  errors: Array<{ code: string; status: number; description: string }>
  limits: LimitesDelManifiesto
  rules: string[]
}

export interface ComandoDelManifiesto {
  type: string
  scope: string | null
  /** "PUT /appointments/:externalId"; vacio = sin ruta REST. */
  rest: string
  description: string
  data: Record<string, unknown>
}

export interface EventoDelManifiesto {
  type: string
  when: string
  data: unknown
}

export interface LimitesDelManifiesto {
  requestsPerMinute: number
  batchMaxItems: number
  idempotencyHours: number
  eventRetentionDays: number
  webhookTimeoutSeconds: number
  webhookRetrySeconds: number[]
  webhookMaxAttempts: number
  webhookDisableAfterFailures: number
  websocketMaxConnections: number
  websocketCloseCodes: Record<string, string>
}
