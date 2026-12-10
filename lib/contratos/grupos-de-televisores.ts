/**
 * CONTRATO CON EL BACKEND: los GRUPOS DE TELEVISORES (SPEC-21 del Backend;
 * SPEC-25 del Frontend). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 * Todo con el Bearer del personal y la seccion `screens` (sin ella, 403). Un
 * id de otro negocio, 404. Los errores traen `message` en español: se
 * muestra tal cual.
 *
 *   GET    /api/screen-groups                     -> { groups: ScreenGroup[] }  (por nombre)
 *   POST   /api/screen-groups                     { name, coverage } -> 201 { group, pin }
 *   PATCH  /api/screen-groups/:id                 UN cambio: { name } | { coverage } | { isActive } -> { group }
 *   POST   /api/screen-groups/:id/pin             -> { group, pin }  PIN nuevo
 *   POST   /api/screen-groups/:id/general-pin     -> { group, pin }  el PIN general pasa al grupo
 *   GET    /api/screen-groups/:id/presentation    -> { presentation }
 *   PUT    /api/screen-groups/:id/presentation    { presentation | null } -> { presentation }
 *   GET    /api/screen-groups/uncovered-doctors   -> { applies, professionals: { id, name, serviceId }[] }
 *   PUT    /api/screens/:id/group                 { groupId | null } -> { groupId }
 *
 * `GET /api/screens` trae ademas `groupId` en cada televisor y, en el PIN
 * general, `cededTo` (nombre del grupo o null) y `cededInUse`.
 *
 * El televisor no cambia nada: `/screens/board` y `/screens/stream` ya le
 * llegan filtrados. Al vincular, el 201 trae tambien `groupName`.
 */

export const RUTA_GRUPOS_DE_TELEVISORES = '/api/screen-groups'
export const RUTA_MEDICOS_SIN_TELEVISOR = '/api/screen-groups/uncovered-doctors'

export const rutaDelGrupo = (id: string) => `${RUTA_GRUPOS_DE_TELEVISORES}/${encodeURIComponent(id)}`
export const rutaDelPinDelGrupo = (id: string) => `${rutaDelGrupo(id)}/pin`
export const rutaDelPinGeneralAlGrupo = (id: string) => `${rutaDelGrupo(id)}/general-pin`
export const rutaDeLaPresentacionDelGrupo = (id: string) => `${rutaDelGrupo(id)}/presentation`
export const rutaDelGrupoDelTelevisor = (televisorId: string) => `/api/screens/${encodeURIComponent(televisorId)}/group`

/** Lo que un grupo cubre de UN servicio. */
export interface CoberturaDelBackend {
  serviceId: string
  /** El servicio entero (presente y futuro). */
  all: boolean
  /** Medicos SIN programa ni especialidad. */
  generalConsultation: boolean
  programIds: string[]
  specialtyIds: string[]
}

export type MuestraDelGrupoDelBackend = 'program' | 'specialty' | 'programOrSpecialty'
export type MuestraEnConsultorioDelBackend = 'service' | MuestraDelGrupoDelBackend

/** La columna "Servicio" de los televisores del grupo. null o {} = como la general de Ajustes. */
export interface PresentacionDelBackend {
  show?: MuestraDelGrupoDelBackend
  showByOffice?: Record<string, MuestraEnConsultorioDelBackend>
}

export interface GrupoDelBackend {
  id: string
  name: string
  isActive: boolean
  createdAt: string
  coverage: CoberturaDelBackend[]
  /** Televisores vinculados en el grupo. */
  screens: number
  /** Para dictarlo, como el PIN general. */
  pin: string | null
  presentation: PresentacionDelBackend | null
}

export interface MedicoSinTelevisorDelBackend {
  id: string
  name: string
  serviceId: string
}
