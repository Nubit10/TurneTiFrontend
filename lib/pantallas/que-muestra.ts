/**
 * Lo que muestra cada televisor (SPEC-74): una o varias salas de espera DE SU
 * PISO. Los consultorios y las ventanillas salen donde sale su sala.
 *
 * TypeScript puro: sin red ni React. Pruebas en `tests/que-muestra.test.mjs`.
 */
import { numeroEfectivo } from '@/lib/turnos/nombre-consultorio'
import type { Modulo, Servicio } from '@/lib/turnos/types'

// --- Los consultorios del negocio -----------------------------------------------------------

/** Un consultorio desde donde se llama a una persona. */
export interface ConsultorioQueLlama {
  id: string
  nombre: string
  numero: number | null
  servicio: string | null
  activo: boolean
}

/** Los consultorios del negocio (sin las ventanillas), por numero. */
export function consultoriosDelCatalogo(consultorios: readonly Modulo[], servicios: readonly Servicio[]): ConsultorioQueLlama[] {
  const servicio = new Map(servicios.map((s) => [s.id, s]))
  return consultorios
    .filter((c) => !c.esVentanilla && !(c.servicioId && servicio.get(c.servicioId)?.esAdmisiones))
    .map((c) => ({
      id: c.id,
      nombre: c.nombre,
      // El que trae el nombre («CONS 05 - …») tambien lo ordena.
      numero: numeroEfectivo(c),
      servicio: (c.servicioId && servicio.get(c.servicioId)?.nombre) || null,
      activo: c.activo,
    }))
    .sort((a, b) => (a.numero ?? Number.MAX_SAFE_INTEGER) - (b.numero ?? Number.MAX_SAFE_INTEGER) || a.nombre.localeCompare(b.nombre, 'es', { numeric: true }))
}

// --- Las salas ------------------------------------------------------------------------------

interface SalaDeUnPiso {
  id: string
  nombre: string
  piso: number
  /** Los nombres de los televisores que la muestran. */
  seVeEn: readonly string[]
}

interface LoQueHayEnLaSala {
  consultorios: readonly { nombre: string }[]
  puestos: readonly { nombre: string; activo: boolean }[]
}

/** "A", "A y B", "A, B y C". */
export function enumerar(nombres: readonly string[]): string {
  if (nombres.length < 2) return nombres[0] ?? ''
  return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`
}

export const salasDelPiso = <T extends { piso: number }>(salas: readonly T[], piso: number | null): T[] => salas.filter((s) => s.piso === piso)

/** Lo que llama en una sala, por su nombre: primero los consultorios. Las ventanillas apagadas no llaman. */
export const lugaresDeLaSala = (sala: LoQueHayEnLaSala): string[] => [...sala.consultorios.map((c) => c.nombre), ...sala.puestos.filter((p) => p.activo).map((p) => p.nombre)]

/** "Consultorio 1, Consultorio 2 y Ventanilla 1"; vacia, lo dice. */
export const loQueHayEnPalabras = (sala: LoQueHayEnLaSala): string => enumerar(lugaresDeLaSala(sala)) || 'Todavía sin consultorios ni ventanillas'

export const NO_MUESTRA_NADA = 'Ninguna sala'

/** "Laboratorio y Consulta externa": las salas de un televisor, en el orden de su piso. */
export const loQueMuestraEnPalabras = (salaIds: readonly string[], salas: readonly { id: string; nombre: string }[]): string =>
  enumerar(salas.filter((s) => salaIds.includes(s.id)).map((s) => s.nombre)) || NO_MUESTRA_NADA

// --- El chip de la sala (SPEC-75) -------------------------------------------------------------

interface LoQueMuestraUnTelevisor {
  id: string
  piso: number
  salaIds: readonly string[]
  publicidad: boolean
}

/** Las salas cuyo chip va en ese televisor, en el orden del piso. Uno de publicidad no muestra turnos. */
export const salasDelTelevisor = <T extends { id: string }>(televisor: Pick<LoQueMuestraUnTelevisor, 'salaIds' | 'publicidad'>, salas: readonly T[]): T[] =>
  televisor.publicidad ? [] : salas.filter((s) => televisor.salaIds.includes(s.id))

/** Las que ningún televisor muestra: su chip se queda en «Salas de espera». */
export const salasSinTelevisor = <T extends { id: string }>(salas: readonly T[], televisores: readonly LoQueMuestraUnTelevisor[]): T[] =>
  salas.filter((s) => !televisores.some((t) => !t.publicidad && t.salaIds.includes(s.id)))

/** Se puede soltar en un televisor de su piso, con turnos, que todavía no la muestra. */
export const cabeEnElTelevisor = (sala: { id: string; piso: number }, televisor: LoQueMuestraUnTelevisor): boolean =>
  televisor.piso === sala.piso && !televisor.publicidad && !televisor.salaIds.includes(sala.id)

/** Es la única que muestra: sin ella, el televisor se queda sin turnos que mostrar. */
export const esLaUnicaDelTelevisor = (salaId: string, televisor: LoQueMuestraUnTelevisor): boolean =>
  !televisor.publicidad && televisor.salaIds.length === 1 && televisor.salaIds[0] === salaId

/** Por qué no se puede eliminar una sala; null = se puede. */
export function porQueNoSeElimina(sala: LoQueHayEnLaSala & { id: string }, televisores: readonly (LoQueMuestraUnTelevisor & { nombre: string })[]): string | null {
  if (lugaresDeLaSala(sala).length) return 'Para eliminarla, primero pasa sus consultorios y ventanillas a otra sala.'
  const solos = televisores.filter((t) => esLaUnicaDelTelevisor(sala.id, t)).map((t) => t.nombre)
  if (!solos.length) return null
  return `Para eliminarla, primero ponle otra sala a ${enumerar(solos)}: solo ${solos.length === 1 ? 'muestra' : 'muestran'} esta.`
}

/** Al vincular un televisor: con una sola sala en el piso, esa; con varias, las que todavia no salen en ninguno. */
export function salasDeEntrada(salasDelPiso: readonly SalaDeUnPiso[]): string[] {
  return (salasDelPiso.length === 1 ? salasDelPiso : salasDelPiso.filter((s) => s.seVeEn.length === 0)).map((s) => s.id)
}

/** Al crear un consultorio o una ventanilla: con una sola sala, esa; con varias, que la elijan. */
export const salaDeEntrada = (salas: readonly { id: string }[]): string | null => (salas.length === 1 ? salas[0].id : null)

/** "Elige al menos una sala.": un televisor que muestra turnos las necesita; el de publicidad no. */
export function errorDeLasSalas(salaIds: readonly string[], publicidad: boolean, hayEnElPiso = true): string | null {
  if (publicidad || salaIds.length > 0) return null
  return hayEnElPiso ? 'Marca al menos una sala: de ella salen los llamados que muestra.' : 'Este piso todavía no tiene salas de espera. Crea una para poder mostrarla.'
}

/** Marca o quita una sala; el orden es el de la lista del piso. */
export function cambiarSala(actuales: readonly string[], id: string, marcar: boolean, delPiso: readonly { id: string }[]): string[] {
  return delPiso.map((s) => s.id).filter((s) => (s === id ? marcar : actuales.includes(s)))
}
