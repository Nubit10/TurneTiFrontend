/**
 * CONTRATO CON EL BACKEND: la columna "Servicio" (presentacion). Antes eran de los grupos (SPEC-25); desde
 * SPEC-34 son de cada televisor (`lib/contratos/salas.ts`). NO CAMBIAR EL
 * CONTRATO SOLO AQUI.
 */

export type MuestraDelTelevisorDelBackend = 'program' | 'specialty' | 'programOrSpecialty'
export type MuestraEnConsultorioDelBackend = 'service' | MuestraDelTelevisorDelBackend

/** La columna "Servicio" del televisor. null o {} = como la general de Ajustes. */
export interface PresentacionDelBackend {
  show?: MuestraDelTelevisorDelBackend
  showByOffice?: Record<string, MuestraEnConsultorioDelBackend>
}
