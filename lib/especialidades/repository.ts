/**
 * El contrato del catalogo de especialidades (Pediatria, Ginecologia...), igual
 * en PostgreSQL y en memoria.
 *
 * Una especialidad es de UN servicio y la crea el administrador. Es del
 * MEDICO, como los programas, pero es otra cosa: un medico puede tener
 * especialidades, programas, ambos o ninguno (ninguno = consulta general).
 * Se desactivan; solo se borran si ningun medico las tiene.
 *
 * Las reglas viven en `reglas.ts`, una sola vez para las dos implementaciones.
 */
import type { ElementoDelCatalogo } from '@/lib/catalogo-del-medico/elemento'

export type Especialidad = ElementoDelCatalogo

export interface CambiosDeEspecialidad {
  nombre?: string
  activo?: boolean
}

export interface AsignacionDeEspecialidades {
  profesionalId: string
  /** El servicio del medico: todas las especialidades tienen que ser de el. */
  servicioId: string
  especialidadIds: string[]
}

export interface EspecialidadRepository {
  /** Activas e inactivas (el panel las necesita para volver a activarlas), por nombre. */
  listar(filtro?: { servicioId?: string }): Promise<Especialidad[]>
  crear(datos: { nombre: string; servicioId: string }): Promise<Especialidad>
  /** 404 si no existe; 400 si el nombre nuevo ya esta en su servicio. */
  actualizar(id: string, cambios: CambiosDeEspecialidad): Promise<Especialidad>
  /** La borra de verdad, solo si ningun medico la tiene (400 si alguno; 404 si no existe). */
  eliminar(id: string): Promise<void>

  /** Las especialidades de un medico, por nombre. */
  especialidadesDe(profesionalId: string): Promise<Especialidad[]>
  /** Las de TODOS los medicos en una sola lectura; los medicos sin ninguna no aparecen. */
  mapaPorProfesional(): Promise<Map<string, Especialidad[]>>
  /** Cambia el conjunto entero de una vez: o entra todo, o no cambia nada. */
  reemplazarDeProfesional(asignacion: AsignacionDeEspecialidades): Promise<Especialidad[]>
}
