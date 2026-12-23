/**
 * Las abreviaturas, una fila por cada programa o especialidad del negocio
 * (SPEC-59): solo se escribe la abreviatura, nunca el nombre. Se guarda la
 * misma lista de siempre (`Abreviatura[]`).
 *
 * TypeScript puro: sin red ni React. Pruebas en `tests/abreviaturas-por-nombre.test.mjs`.
 */
import { abreviarEspecialidad, normalizarTexto, type Abreviatura } from '@/lib/turnos/columnas-cartelera'
import type { DatoQueSeAbrevia } from './datos-de-la-tarjeta'

export interface FilaDeAbreviatura {
  nombre: string
  /** De que es; los dos, si un programa y una especialidad se llaman igual. */
  datos: DatoQueSeAbrevia[]
  /** La suya. Vacia = la que diga `sinLaSuya`. */
  abreviatura: string
  /** Como se ve en blanco: el nombre completo, o abreviado por el de otro («Odontología» abrevia «Odontología PYM»). */
  sinLaSuya: string
}

const claveDe = (abreviatura: Abreviatura) => normalizarTexto(abreviatura.nombre)

/** Una fila por nombre, en orden alfabetico. Solo de los datos que se piden. */
export function filasDeAbreviaturas(nombres: Partial<Record<DatoQueSeAbrevia, readonly string[]>>, abreviaturas: readonly Abreviatura[]): FilaDeAbreviatura[] {
  const filas = new Map<string, FilaDeAbreviatura>()
  for (const [dato, suyos] of Object.entries(nombres) as [DatoQueSeAbrevia, readonly string[]][]) {
    for (const crudo of suyos) {
      const nombre = crudo.trim()
      const clave = normalizarTexto(nombre)
      if (!clave) continue
      const repetida = filas.get(clave)
      if (repetida) {
        if (!repetida.datos.includes(dato)) repetida.datos.push(dato)
        continue
      }
      filas.set(clave, {
        nombre,
        datos: [dato],
        abreviatura: abreviaturas.find((a) => claveDe(a) === clave)?.abreviatura ?? '',
        sinLaSuya: abreviarEspecialidad(
          nombre,
          abreviaturas.filter((a) => claveDe(a) !== clave),
        ),
      })
    }
  }
  return [...filas.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
}

/** Pone, cambia o (en blanco) quita la abreviatura de un nombre. Las demas quedan igual. */
export function conAbreviatura(abreviaturas: readonly Abreviatura[], nombre: string, abreviatura: string): Abreviatura[] {
  const clave = normalizarTexto(nombre)
  if (!abreviatura.trim()) return abreviaturas.filter((a) => claveDe(a) !== clave)
  if (!abreviaturas.some((a) => claveDe(a) === clave)) return [...abreviaturas, { nombre: nombre.trim(), abreviatura }]
  return abreviaturas.map((a) => (claveDe(a) === clave ? { ...a, abreviatura } : a))
}
