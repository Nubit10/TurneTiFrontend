/**
 * Los grupos de televisores contra el Backend (SPEC-25): traduce grupos,
 * cobertura y la columna "Servicio" entre el Backend (en ingles) y los tipos
 * en español que ya usan las piezas del panel.
 *
 * TypeScript puro: sin red ni React. Contrato: `lib/contratos/grupos-de-televisores.ts`.
 * Pruebas en `tests/grupos-del-backend.test.mjs`.
 */
import type {
  CoberturaDelBackend,
  MuestraDelGrupoDelBackend,
  MuestraEnConsultorioDelBackend,
  PresentacionDelBackend,
} from '@/lib/contratos/grupos-de-televisores'
import type { LoQueMuestraElServicio, LoQueMuestraEnConsultorio } from '@/lib/turnos/columnas-cartelera'
import type { CoberturaDeServicio, GrupoTv } from './grupos/repository'
import type { PresentacionDeGrupo } from './grupos/presentacion'

type Objeto = Record<string, unknown>
const esObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)
const texto = (valor: unknown): string | null => (typeof valor === 'string' && valor.trim() ? valor : null)
const ids = (valor: unknown): string[] => (Array.isArray(valor) ? valor.filter((v): v is string => typeof v === 'string' && v !== '') : [])

/** Un grupo como lo pintan las piezas del panel: con su PIN legible para dictarlo. */
export interface GrupoDelPanel extends GrupoTv {
  pin: string | null
  presentacion: PresentacionDeGrupo | null
}

export interface GruposParaElPanel {
  grupos: GrupoDelPanel[]
  /** televisorId -> grupoId, solo los televisores con grupo. */
  grupoDeTelevisor: Record<string, string>
}

export interface MedicoDelAviso {
  id: string
  nombre: string
  servicioId: string
}

/** Los medicos que no salen en ningun televisor de grupo. `aplica` = hay grupos activos con televisores. */
export interface AvisoDelPanel {
  aplica: boolean
  medicos: MedicoDelAviso[]
}

// --- Cobertura -------------------------------------------------------------------------

export function coberturaDesdeElBackend(valor: unknown): CoberturaDeServicio[] {
  if (!Array.isArray(valor)) return []
  return valor.flatMap((c) => {
    if (!esObjeto(c)) return []
    const servicioId = texto(c.serviceId)
    if (!servicioId) return []
    const todo = c.all === true
    return [
      {
        servicioId,
        todo,
        sinPrograma: c.generalConsultation === true,
        programaIds: todo ? [] : ids(c.programIds),
        especialidadIds: todo ? [] : ids(c.specialtyIds),
      },
    ]
  })
}

export function coberturaHaciaElBackend(cobertura: CoberturaDeServicio[]): CoberturaDelBackend[] {
  return cobertura.map((c) => ({
    serviceId: c.servicioId,
    all: c.todo,
    generalConsultation: c.sinPrograma,
    programIds: [...c.programaIds],
    specialtyIds: [...c.especialidadIds],
  }))
}

// --- Columna "Servicio" ----------------------------------------------------------------

const MUESTRA_DESDE: Record<MuestraEnConsultorioDelBackend, LoQueMuestraEnConsultorio> = {
  service: 'servicio',
  program: 'programa',
  specialty: 'especialidad',
  programOrSpecialty: 'programaOEspecialidad',
}

const MUESTRA_HACIA: Record<LoQueMuestraEnConsultorio, MuestraEnConsultorioDelBackend> = {
  servicio: 'service',
  programa: 'program',
  especialidad: 'specialty',
  programaOEspecialidad: 'programOrSpecialty',
}

const muestraEnConsultorio = (valor: unknown): LoQueMuestraEnConsultorio | null =>
  typeof valor === 'string' && valor in MUESTRA_DESDE ? MUESTRA_DESDE[valor as MuestraEnConsultorioDelBackend] : null

/** `null`, `{}` o lo que no sirve = como la general de Ajustes. */
export function presentacionDesdeElBackend(valor: unknown): PresentacionDeGrupo | null {
  if (!esObjeto(valor)) return null
  const general = muestraEnConsultorio(valor.show)
  const muestra = general && general !== 'servicio' ? (general as LoQueMuestraElServicio) : undefined
  const excepciones: Record<string, LoQueMuestraEnConsultorio> = {}
  if (esObjeto(valor.showByOffice)) {
    for (const [consultorio, crudo] of Object.entries(valor.showByOffice)) {
      const una = muestraEnConsultorio(crudo)
      if (consultorio && una) excepciones[consultorio] = una
    }
  }
  const hayExcepciones = Object.keys(excepciones).length > 0
  if (!muestra && !hayExcepciones) return null
  return { ...(muestra ? { muestra } : {}), ...(hayExcepciones ? { muestraPorConsultorio: excepciones } : {}) }
}

/** Lo que se manda en el PUT: `null` vuelve a la general. */
export function presentacionHaciaElBackend(presentacion: PresentacionDeGrupo | null): PresentacionDelBackend | null {
  if (!presentacion) return null
  const show = presentacion.muestra ? (MUESTRA_HACIA[presentacion.muestra] as MuestraDelGrupoDelBackend) : undefined
  const excepciones = Object.entries(presentacion.muestraPorConsultorio ?? {})
  if (!show && excepciones.length === 0) return null
  return {
    ...(show ? { show } : {}),
    ...(excepciones.length ? { showByOffice: Object.fromEntries(excepciones.map(([id, m]) => [id, MUESTRA_HACIA[m]])) } : {}),
  }
}

// --- Grupos ----------------------------------------------------------------------------

/** Un grupo del Backend; sin `id` o sin nombre no se puede mostrar ni editar: se descarta. */
export function grupoDesdeElBackend(valor: unknown): GrupoDelPanel | null {
  if (!esObjeto(valor)) return null
  const id = texto(valor.id)
  const nombre = texto(valor.name)
  if (!id || !nombre) return null
  return {
    id,
    nombre,
    activo: valor.isActive !== false,
    creadoEn: texto(valor.createdAt) ?? '',
    creadoPor: null,
    cobertura: coberturaDesdeElBackend(valor.coverage),
    televisores: typeof valor.screens === 'number' && valor.screens > 0 ? Math.floor(valor.screens) : 0,
    pin: texto(valor.pin),
    presentacion: presentacionDesdeElBackend(valor.presentation),
  }
}

/** `GET /screen-groups` (ya llega por nombre). */
export function gruposDesdeElBackend(respuesta: unknown): GrupoDelPanel[] {
  if (!esObjeto(respuesta) || !Array.isArray(respuesta.groups)) return []
  return respuesta.groups.map(grupoDesdeElBackend).filter((g): g is GrupoDelPanel => g !== null)
}

/** El grupo de cada televisor de `GET /screens` (`groupId`). */
export function grupoDeCadaTelevisor(televisores: { id: string; grupoId: string | null }[]): Record<string, string> {
  return Object.fromEntries(televisores.filter((t) => t.grupoId).map((t) => [t.id, t.grupoId as string]))
}

/** `GET /screen-groups/uncovered-doctors`. */
export function avisoDesdeElBackend(respuesta: unknown): AvisoDelPanel {
  if (!esObjeto(respuesta) || respuesta.applies !== true) return { aplica: false, medicos: [] }
  const medicos = Array.isArray(respuesta.professionals)
    ? respuesta.professionals.flatMap((m) => {
        if (!esObjeto(m)) return []
        const id = texto(m.id)
        const nombre = texto(m.name)
        return id && nombre ? [{ id, nombre, servicioId: texto(m.serviceId) ?? '' }] : []
      })
    : []
  return { aplica: true, medicos }
}

/** El id del grupo en `{ group }` (201 de crear, PATCH, PIN). */
export function idDelGrupoRespondido(respuesta: unknown): string | null {
  return esObjeto(respuesta) && esObjeto(respuesta.group) ? texto(respuesta.group.id) : null
}
