/**
 * Traduce servicios, programas y especialidades entre el Backend (en ingles)
 * y los tipos del Frontend. TypeScript puro: sin red ni React.
 *
 * Contrato: `lib/contratos/catalogo-de-servicios.ts`.
 */
import type {
  ElementoDelCatalogoDelBackend,
  ModoDeFilaDelBackend,
  ServicioDelBackend,
} from '@/lib/contratos/catalogo-de-servicios'
import type { ModoFila, Servicio } from '@/lib/turnos/types'
import type { ElementoDelCatalogo } from './elemento'

type Objeto = Record<string, unknown>

function esObjeto(valor: unknown): valor is Objeto {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

/**
 * La lista de una respuesta: el arreglo tal cual, o dentro de `data` o
 * `items` si el Backend la pagina. Cualquier otra cosa es una lista vacia.
 */
export function listaDeLaRespuesta(cuerpo: unknown): unknown[] {
  if (Array.isArray(cuerpo)) return cuerpo
  if (esObjeto(cuerpo)) {
    for (const clave of ['data', 'items', 'results']) {
      const valor = cuerpo[clave]
      if (Array.isArray(valor)) return valor
    }
  }
  return []
}

const MODO_DESDE_BACKEND: Record<ModoDeFilaDelBackend, ModoFila> = {
  SHARED: 'COMPARTIDA',
  BY_PROFESSIONAL: 'POR_PROFESIONAL',
}

const MODO_HACIA_BACKEND: Record<ModoFila, ModoDeFilaDelBackend> = {
  COMPARTIDA: 'SHARED',
  POR_PROFESIONAL: 'BY_PROFESSIONAL',
}

export function servicioDesdeBackend(dto: ServicioDelBackend): Servicio {
  return {
    id: dto.id,
    nombre: dto.name,
    prefijo: dto.prefix,
    modoFila: MODO_DESDE_BACKEND[dto.queueMode] ?? 'COMPARTIDA',
    activo: dto.isActive,
  }
}

/** Solo los elementos que traen lo minimo; uno mal formado no tumba la lista. */
export function serviciosDesdeBackend(cuerpo: unknown): Servicio[] {
  return listaDeLaRespuesta(cuerpo)
    .filter((e): e is ServicioDelBackend => esObjeto(e) && typeof e.id === 'string' && typeof e.name === 'string')
    .map(servicioDesdeBackend)
}

export interface DatosDeServicio {
  nombre?: string
  prefijo?: string
  modoFila?: ModoFila
  activo?: boolean
}

/** El cuerpo de POST o PATCH de un servicio: solo lo que viene. */
export function cuerpoDeServicio(datos: DatosDeServicio): Partial<Omit<ServicioDelBackend, 'id'>> {
  const cuerpo: Partial<Omit<ServicioDelBackend, 'id'>> = {}
  if (datos.nombre !== undefined) cuerpo.name = datos.nombre.trim()
  if (datos.prefijo !== undefined) cuerpo.prefix = datos.prefijo.trim().toUpperCase()
  if (datos.modoFila !== undefined) cuerpo.queueMode = MODO_HACIA_BACKEND[datos.modoFila]
  if (datos.activo !== undefined) cuerpo.isActive = datos.activo
  return cuerpo
}

export function elementoDesdeBackend(dto: ElementoDelCatalogoDelBackend): ElementoDelCatalogo {
  return {
    id: dto.id,
    nombre: dto.name,
    servicioId: dto.serviceId,
    activo: dto.isActive,
    creadoEn: dto.createdAt,
  }
}

/** La lista de programas o especialidades, ya traducida. */
export function elementosDesdeBackend(cuerpo: unknown): ElementoDelCatalogo[] {
  return listaDeLaRespuesta(cuerpo)
    .filter(
      (e): e is ElementoDelCatalogoDelBackend =>
        esObjeto(e) && typeof e.id === 'string' && typeof e.name === 'string' && typeof e.serviceId === 'string',
    )
    .map(elementoDesdeBackend)
}

/** POST de un programa o especialidad. */
export function cuerpoNuevoElemento(nombre: string, servicioId: string) {
  return { name: nombre.trim(), serviceId: servicioId }
}

/**
 * PATCH de un programa o especialidad. Nunca lleva `serviceId`: el Backend
 * responde 400 si viene (el servicio no se cambia).
 */
export function cuerpoDeCambiosDelElemento(cambios: { nombre?: string; activo?: boolean }) {
  const cuerpo: { name?: string; isActive?: boolean } = {}
  if (cambios.nombre !== undefined) cuerpo.name = cambios.nombre.trim()
  if (cambios.activo !== undefined) cuerpo.isActive = cambios.activo
  return cuerpo
}

/**
 * Si el usuario puede crear, editar y borrar servicios y su catalogo: el
 * administrador con las secciones de su rol (`null`), o quien tenga la
 * seccion `services` del Backend (o la pantalla `/admin/servicios`).
 */
export function puedeEditarServicios(usuario: { rol: string; secciones: string[] | null | undefined }): boolean {
  if (usuario.secciones == null) return usuario.rol === 'ADMINISTRADOR'
  return usuario.secciones.includes('services') || usuario.secciones.includes('/admin/servicios')
}
