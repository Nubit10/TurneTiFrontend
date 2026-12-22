/**
 * CONTRATO CON EL BACKEND: cierres de consultorio que no llegaron (SPEC-17
 * del Backend, SPEC-20 aqui). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 *   GET    /api/tickets/unrecorded-closes            (JWT del personal) -> { notices }
 *   DELETE /api/tickets/unrecorded-closes/:ticketId  -> { dismissed: true }
 *   POST   /api/doctor/tickets/next  { openTicketId, pendingCloses? }  (token del medico)
 */

export type TipoDeCierreDelBackend = 'attended' | 'absent'

export interface AvisoDeCierreSinRegistrar {
  ticketId: string
  /** `null` en un turno viejo sin nombre. */
  patientName: string | null
  type: TipoDeCierreDelBackend
  queuedAt: string
  professional: string
  office: string
}

/** Un cierre que sigue en la cola local del consultorio. Maximo 50 por envio. */
export interface CierrePendienteDelMedico {
  ticketId: string
  type: TipoDeCierreDelBackend
  /** Cuando se encolo (ISO, maximo 40 caracteres). */
  queuedAt: string
}

export const RUTA_CIERRES_SIN_REGISTRAR = '/api/tickets/unrecorded-closes'
export const rutaDelAvisoDeCierre = (ticketId: string) => `${RUTA_CIERRES_SIN_REGISTRAR}/${encodeURIComponent(ticketId)}`
