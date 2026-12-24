/**
 * CONTRATO CON EL BACKEND: la cartelera de la sala (SPEC-19 del Backend;
 * SPEC-22 del Frontend). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 *   GET /api/tickets/board     la foto del dia (tickets, display, open-screen o arrivals)
 *   GET /api/settings/board    columnas, abreviaturas y fondo (settings)
 *   PUT /api/settings/board    todo junto con la `version` vista (400, 409)
 *
 * `patientName` viene siempre que haya alguien llamado (SPEC-42 del Backend).
 * `documentLast4`, `program` y `specialty` SOLO vienen si una columna activa
 * los pide: si la clave no viene, no se busca en otro lado. El documento son
 * siempre 4 digitos.
 *
 * SIN CODIGO DE TURNO (SPEC-48): `code`, `nextCode` y `nextNumber` no se leen, y
 * la columna `code` no se manda nunca (400 desde la fase 2 del Backend).
 */

import type { TipoDeFondoDelBackend } from '@/lib/contratos/galeria'

export const RUTA_FOTO_DE_LA_CARTELERA = '/api/tickets/board'
export const RUTA_AJUSTES_DE_LA_CARTELERA = '/api/settings/board'

export const CAMPOS_DEL_BACKEND = [
  'patient',
  'document',
  'service',
  'office',
  'professional',
  'calledAt',
  'program',
  'specialty',
] as const

export type CampoDelBackend = (typeof CAMPOS_DEL_BACKEND)[number]

/** Que se ve en la columna `service` (sin `show`, el servicio). */
export type MuestraDelBackend = 'program' | 'specialty' | 'programOrSpecialty'
/** En una excepcion por consultorio tambien se puede volver al servicio. */
export type MuestraPorConsultorioDelBackend = 'service' | MuestraDelBackend

/** Una casilla de la foto (o el `slot` de `ticket.called`, con `ticketId` siempre). */
export interface SlotDeLaCartelera {
  officeId: string
  officeName: string
  officeNumber: number | null
  /** `<officeId>:<professionalId>` o `<officeId>`. Clave de la fila. */
  seat: string
  serviceId: string
  /**
   * El servicio, siempre completo (SPEC-52 del Backend): con el se arma la franja,
   * y la columna `service` ya no se muestra. `program` y `specialty` si llegan abreviados.
   */
  serviceName: string
  professionalId: string | null
  professionalName: string | null
  /** `null` = consultorio libre. */
  ticketId: string | null
  calledAt: string | null
  timesCalled: number
  /** Falta en un consultorio libre; `null` en un turno viejo sin nombre. */
  patientName?: string | null
  documentLast4?: string | null
  program?: string | null
  specialty?: string | null
  /** SPEC-54 del Backend: el dibujo del lugar; `null` en una ventanilla. Una API anterior no lo manda. */
  icon?: 'tooth' | 'stethoscope' | null
}

/** Una columna tal como viaja. `serviceIcon` solo en `office`; `show`/`showByOffice` solo en `service`. */
export interface ColumnaDelBackend {
  field: CampoDelBackend
  title: string
  active: boolean
  serviceIcon?: boolean
  show?: MuestraDelBackend
  showByOffice?: Record<string, MuestraPorConsultorioDelBackend>
}

export interface FotoDeLaCarteleraDelBackend {
  slots: SlotDeLaCartelera[]
  settings: {
    /** Solo las activas, en orden. */
    columns: ColumnaDelBackend[]
    /** `''` = el de fabrica, `'none'` = liso, o una URL https. */
    background: string
    /** SPEC-30: `null` de fabrica o liso. El Frontend lo deduce tambien de la URL. */
    backgroundKind?: TipoDeFondoDelBackend
    soundEnabled: boolean
    volume: number
    footerMessage: string
  }
  /** Hora del servidor. */
  now: string
}

export interface AbreviaturaDelBackend {
  name: string
  short: string
}

export interface CampoOfrecidoDelBackend {
  field: CampoDelBackend
  title: string
  description: string
  personal?: boolean
}

/** `GET /api/settings/board` y la respuesta del PUT. */
export interface AjustesDeCarteleraDelBackend {
  /** Todas las guardadas (activas e inactivas), en orden. */
  columns: ColumnaDelBackend[]
  abbreviations: AbreviaturaDelBackend[]
  background: string
  /** SPEC-30. Solo de lectura: mandarlo en el PUT da 400. */
  backgroundKind?: TipoDeFondoDelBackend
  version: number
  fields?: CampoOfrecidoDelBackend[]
}

/** El cuerpo del PUT: todo junto, sin `fields` ni `backgroundKind` (el Backend los rechaza). */
export type CuerpoDeAjustesDeCartelera = Omit<AjustesDeCarteleraDelBackend, 'fields' | 'backgroundKind'>
