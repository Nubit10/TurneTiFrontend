/**
 * El nombre de un consultorio dentro del grupo de su servicio, en la ficha del
 * usuario (SPEC-56): bajo «Consulta externa», «CONS 01- CONSULTA EXTERNA» se lee
 * «CONS 01». Asi caben tres por fila y no se repite el titulo del grupo.
 *
 * TypeScript puro: sin red ni React. Pruebas en `tests/nombre-corto.test.mjs`.
 */
import { normalizar } from '@/lib/turnos/nombre-consultorio'

/** Sin el servicio al final y sin el guion que lo unia; si no queda nada que lo distinga, el nombre entero. */
export function nombreSinElServicio(nombre: string, servicio: string): string {
  const entero = nombre.normalize('NFC').trim()
  const clave = normalizar(entero)
  const final = normalizar(servicio).trim()
  // Mismo largo: cortar por posicion solo vale si normalizar no agrego letras.
  if (!final || clave.length !== entero.length || !clave.endsWith(final)) return entero
  const corte = entero.length - final.length
  if (corte > 0 && /[\p{L}\p{N}]/u.test(entero[corte - 1])) return entero
  const corto = entero.slice(0, corte).replace(/[\s\-–—_·.,:/]+$/u, '')
  return /\d/.test(corto) ? corto : entero
}

/** Los nombres cortos de un grupo, en su orden. Dos que quedarian iguales van con su nombre entero. */
export function nombresCortos(nombres: readonly string[], servicio: string): string[] {
  const cortos = nombres.map((nombre) => nombreSinElServicio(nombre, servicio))
  const veces = new Map<string, number>()
  for (const corto of cortos) veces.set(normalizar(corto), (veces.get(normalizar(corto)) ?? 0) + 1)
  return cortos.map((corto, i) => ((veces.get(normalizar(corto)) ?? 0) > 1 ? nombres[i].trim() : corto))
}
