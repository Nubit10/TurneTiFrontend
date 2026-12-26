/**
 * Los MODULOS DE ADMISIONES (SPEC-50): una sala con ventanillas. TypeScript
 * puro; la pantalla es `app/admin/admisiones`.
 *
 * Quien atiende cada ventanilla lo guarda el Backend (su SPEC-44). Una API
 * anterior no manda `assignedTo`: ahi `asignadaA` es `undefined` y no se ofrece
 * elegir a la persona.
 */
import type { Sala } from '@/lib/pantallas/salas-del-backend'
import { SECCION_ADMISIONES } from '@/lib/permissions/rutas'
import type { Usuario } from '@/lib/usuarios/types'
import { siguienteNumeroLibre, type PuestoDeLaSala } from './backend'

export const MAXIMO_NUMERO_DE_VENTANILLA = 999

type SalaConVentanillas = Pick<Sala, 'id' | 'nombre' | 'puestos'>

/** Las salas que ya son un modulo (con ventanillas, aunque esten desactivadas) y las que no. */
export function separarModulos<T extends SalaConVentanillas>(salas: readonly T[]): { modulos: T[]; sinVentanillas: T[] } {
  return { modulos: salas.filter((s) => s.puestos.length > 0), sinVentanillas: salas.filter((s) => s.puestos.length === 0) }
}

/** Si el servidor sabe quien atiende cada ventanilla. Sin ninguna ventanilla no se sabe: se supone que si. */
export const permiteAsignar = (salas: readonly SalaConVentanillas[]): boolean => salas.every((s) => s.puestos.every((p) => p.asignadaA !== undefined))

export interface VentanillaDeLaPersona {
  ventanilla: PuestoDeLaSala
  sala: { id: string; nombre: string }
}

/** La ventanilla de cada persona, por el id de su usuario. */
export function ventanillaDeCadaPersona(salas: readonly SalaConVentanillas[]): Map<string, VentanillaDeLaPersona> {
  const mapa = new Map<string, VentanillaDeLaPersona>()
  for (const sala of salas) {
    for (const ventanilla of sala.puestos) {
      if (ventanilla.activo && ventanilla.asignadaA) mapa.set(ventanilla.asignadaA.usuarioId, { ventanilla, sala: { id: sala.id, nombre: sala.nombre } })
    }
  }
  return mapa
}

/**
 * Las que pueden atender una ventanilla, por nombre: admisionistas activas con
 * «Atención». La que solo trabaja con los consultorios no necesita una (SPEC-65).
 */
export function admisionistasActivas(usuarios: readonly Usuario[]): Usuario[] {
  const atiende = (u: Usuario) => !u.secciones || u.secciones.includes(SECCION_ADMISIONES) || Boolean(u.ventanilla)
  return usuarios.filter((u) => u.rol === 'ADMISIONISTA' && u.activo && atiende(u)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
}

/** El siguiente numero libre en TODO el negocio (no se repite entre modulos), sin los ya escritos. */
export function siguienteNumeroDelNegocio(salas: readonly SalaConVentanillas[], escritos: readonly string[] = []): number {
  return siguienteNumeroLibre([...salas.flatMap((s) => s.puestos), ...escritos.map((n) => ({ numero: Number(n), activo: true }))])
}

// --- Crear un modulo --------------------------------------------------------------------------

export interface BorradorDeVentanilla {
  clave: number
  numero: string
  nombre: string
  usuarioId: string
}

/** Lo que impide guardar una ventanilla; `null` = se puede. */
export function problemaDeLaVentanilla(b: Pick<BorradorDeVentanilla, 'numero'>, otros: readonly string[] = []): string | null {
  const n = Number(b.numero)
  if (!b.numero.trim() || !Number.isInteger(n) || n < 1 || n > MAXIMO_NUMERO_DE_VENTANILLA) return `El número va de 1 a ${MAXIMO_NUMERO_DE_VENTANILLA}.`
  return otros.some((o) => Number(o) === n) ? `El número ${n} está repetido.` : null
}

/** El cuerpo de `POST /rooms/:id/desks`; `userId` solo si se eligio a alguien, y `screenIds` si se pregunto en que televisor sale. */
export function cuerpoDeVentanillaNueva(b: Pick<BorradorDeVentanilla, 'numero' | 'nombre' | 'usuarioId'>, televisorIds?: readonly string[]): Record<string, unknown> {
  return {
    number: Number(b.numero),
    ...(b.nombre.trim() ? { name: b.nombre.trim() } : {}),
    ...(b.usuarioId ? { userId: b.usuarioId } : {}),
    ...(televisorIds ? { screenIds: [...televisorIds] } : {}),
  }
}
