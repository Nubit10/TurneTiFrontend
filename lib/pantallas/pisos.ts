/**
 * Los pisos del negocio (SPEC-74). Un piso es un numero de 1 a 99: siempre se
 * elige de una lista, nunca se escribe. TypeScript puro; pruebas en
 * `tests/pisos.test.mjs`.
 */

export const MAXIMO_PISO = 99
/** De a cuantos aparecen en la lista. */
const PISOS_POR_BLOQUE = 3

const esPiso = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= MAXIMO_PISO

/** El `floor` del Backend; lo que no es un piso, `null`. */
export const pisoDesdeElBackend = (valor: unknown): number | null => (esPiso(valor) ? valor : null)

export const nombreDelPiso = (piso: number): string => `Piso ${piso}`

/** "Piso 2, Laboratorio": como se le dice a una persona a donde ir. Sin nada que decir, null. */
export function pisoYSala(piso: number | null | undefined, sala: string | null | undefined): string | null {
  return [piso ? nombreDelPiso(piso) : null, sala].filter(Boolean).join(', ') || null
}

/**
 * Los que se ofrecen: 1, 2 y 3; al usar o elegir el ultimo salen los tres
 * siguientes. `enUso` son los que ya tienen salas o televisores.
 */
export function pisosParaElegir(enUso: readonly number[], elegido: number | null = null): number[] {
  const mayor = Math.max(0, ...enUso.filter(esPiso), esPiso(elegido) ? elegido : 0)
  const hasta = Math.min(MAXIMO_PISO, (Math.floor(mayor / PISOS_POR_BLOQUE) + 1) * PISOS_POR_BLOQUE)
  return Array.from({ length: hasta }, (_, i) => i + 1)
}

/** Sin repetir y de abajo hacia arriba. */
export const pisosEnUso = (...listas: (readonly { piso: number }[])[]): number[] => [...new Set(listas.flat().map((x) => x.piso))].sort((a, b) => a - b)

/** El que se propone al agregar uno: el primero que falta. */
export function pisoSiguiente(enUso: readonly number[]): number {
  for (let n = 1; n < MAXIMO_PISO; n++) if (!enUso.includes(n)) return n
  return MAXIMO_PISO
}

export interface GrupoDelPiso<T> {
  /** `null` = no se sabe (no deberia pasar): va al final. */
  piso: number | null
  elementos: T[]
}

/** Un grupo por piso, de abajo hacia arriba; adentro se conserva el orden en que vienen. */
export function agruparPorPiso<T extends { piso: number | null }>(lista: readonly T[]): GrupoDelPiso<T>[] {
  const grupos = new Map<number | null, T[]>()
  for (const x of lista) grupos.set(x.piso, [...(grupos.get(x.piso) ?? []), x])
  return [...grupos.entries()].sort(([a], [b]) => (a ?? MAXIMO_PISO + 1) - (b ?? MAXIMO_PISO + 1)).map(([piso, elementos]) => ({ piso, elementos }))
}
