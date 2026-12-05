/**
 * LO QUE ATIENDE UN MEDICO, para las pantallas de trabajo (la suya en
 * /consultorio, su tarjeta en Citas, la lista de "Nueva cita"). El servicio
 * (Consulta Externa, Odontologia) es lo general; lo que lo distingue son sus
 * especialidades y programas VIGENTES (`vigentes`: activos y de su servicio).
 * Sin ninguno, "Consulta general".
 *
 * Distinto de `anunciado.ts` (voz y cartelera del TV), que solo usa el UNICO
 * vigente y solo si Ajustes lo pide: aqui van todos, siempre.
 *
 * Puro: no lee la base ni el hub; lo usan el servidor y el navegador.
 */
import type { ElementoDelCatalogo } from './elemento'
import { ordenarPorNombre, vigentes } from './reglas'

export interface LoQueAtiende {
  especialidades: string[]
  programas: string[]
}

export const NADA_EN_PARTICULAR: LoQueAtiende = { especialidades: [], programas: [] }

type MapaPorProfesional = ReadonlyMap<string, readonly ElementoDelCatalogo[]>

/** Todo lo asignado a todos los medicos, vigente o no: la vigencia se decide con el medico en la mano. */
export interface CatalogoCompleto {
  programas: MapaPorProfesional
  especialidades: MapaPorProfesional
}

export const CATALOGO_COMPLETO_VACIO: CatalogoCompleto = { programas: new Map(), especialidades: new Map() }

const SEPARADOR = ' · '

export function loQueAtiende(medico: { id: string; servicioId: string }, catalogo: CatalogoCompleto): LoQueAtiende {
  const nombres = (mapa: MapaPorProfesional) => nombresVigentes(medico.servicioId, mapa.get(medico.id) ?? [])
  return { especialidades: nombres(catalogo.especialidades), programas: nombres(catalogo.programas) }
}

function nombresVigentes(servicioId: string, elementos: readonly ElementoDelCatalogo[]): string[] {
  return ordenarPorNombre(vigentes(servicioId, [...elementos])).map((e) => e.nombre)
}

/**
 * Sin programa NI especialidad: el mismo nombre de la casilla de los grupos de
 * TV (`lib/pantallas/grupos/panel.ts` lo reexporta), en cualquier servicio.
 */
export const ROTULO_CONSULTA_GENERAL = 'Consulta general'

/** Especialidades primero y luego programas: el orden en que se leen y se buscan. */
export function nombresDeLoQueAtiende(atiende: LoQueAtiende | undefined): string[] {
  return atiende ? [...atiende.especialidades, ...atiende.programas] : []
}

/**
 * Lo que va bajo el nombre del medico: "Pediatría · PyM". El servicio ya no
 * va ahi; sin nada en particular (o sin el dato), "Consulta general".
 */
export function rotuloDeLoQueAtiende(atiende: LoQueAtiende | undefined): string {
  const nombres = nombresDeLoQueAtiende(atiende)
  return nombres.length > 0 ? nombres.join(SEPARADOR) : ROTULO_CONSULTA_GENERAL
}

export interface DatoDeLoQueAtiende {
  tipo: 'especialidad' | 'programa'
  etiqueta: string
  valor: string
}

/** Los datos de la tarjeta del paciente: uno por lista que tenga algo. */
export function datosDeLoQueAtiende(atiende: LoQueAtiende): DatoDeLoQueAtiende[] {
  const datos: DatoDeLoQueAtiende[] = [
    dato('especialidad', ['Especialidad', 'Especialidades'], atiende.especialidades),
    dato('programa', ['Programa', 'Programas'], atiende.programas),
  ]
  return datos.filter((d) => d.valor !== '')
}

function dato(tipo: DatoDeLoQueAtiende['tipo'], [singular, plural]: [string, string], nombres: string[]): DatoDeLoQueAtiende {
  return { tipo, etiqueta: nombres.length > 1 ? plural : singular, valor: nombres.join(SEPARADOR) }
}
