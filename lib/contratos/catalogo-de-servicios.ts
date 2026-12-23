/**
 * CONTRATO CON EL BACKEND: servicios y su catalogo (programas y especialidades).
 * NO CAMBIAR EL CONTRATO SOLO AQUI (ver `docs/specs/SPEC-03-contrato-backend.md`
 * y `docs/specs/SPEC-07-programas-y-especialidades.md`).
 *
 * Servicios:
 *   GET    /api/services?all=true          -> 200, activos e inactivos
 *   POST   /api/services                   { name, queueMode, isActive? } -> 201
 *   PATCH  /api/services/:id               { name?, queueMode?, isActive? } -> 200
 *   DELETE /api/services/:id               -> 204; 400 si tiene programas o
 *          especialidades (aunque esten inactivos): el mensaje se muestra tal cual.
 *   `prefix` es interno del Backend: puede venir en la respuesta, no se lee
 *   ni se manda (SPEC-48).
 *
 * Programas y especialidades (mismas reglas, solo cambia la ruta):
 *   GET    /api/programs[?serviceId=uuid]  -> 200, activos e inactivos, por nombre
 *   POST   /api/programs                   { name, serviceId } -> 201
 *   PATCH  /api/programs/:id               { name?, isActive? } -> 200
 *          (mandar `serviceId` da 400: el servicio no se cambia)
 *   DELETE /api/programs/:id               -> 204; si da 400 se ofrece desactivar
 *   Igual con /api/specialties.
 *
 * Nombre de 2 a 60 caracteres, unico dentro del servicio sin distinguir
 * mayusculas. Errores `{ message, error, statusCode }` (`message` string o
 * array). Listar pide la seccion `services`, `offices` o `professionals`;
 * crear, editar y borrar, `services`.
 */

export type ModoDeFilaDelBackend = 'SHARED' | 'BY_PROFESSIONAL'

export interface ServicioDelBackend {
  id: string
  name: string
  queueMode: ModoDeFilaDelBackend
  isActive: boolean
  /** El de las ventanillas de admisiones (Backend SPEC-46): se maneja en Ventanillas. */
  isAdmissions?: boolean
  createdAt?: string
  updatedAt?: string
}

export interface ElementoDelCatalogoDelBackend {
  id: string
  name: string
  serviceId: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export const RUTA_SERVICIOS = '/api/services'
export const RUTA_PROGRAMAS = '/api/programs'
export const RUTA_ESPECIALIDADES = '/api/specialties'

/** Seccion del Backend que permite crear, editar y borrar servicios y su catalogo. */
export const SECCION_SERVICIOS = 'services'
