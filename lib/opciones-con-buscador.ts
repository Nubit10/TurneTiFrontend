/**
 * La lista de un selector con buscador (ver `components/admin/SeleccionConBuscador`).
 * Puro, para poder probarlo sin pantalla.
 *
 * Se compara sin tildes ni mayusculas porque en recepcion se escribe rapido:
 * "angel" tiene que encontrar a "Ángel", y "PEREZ" a "Pérez".
 */

export interface OpcionConBuscador {
  valor: string
  /** Lo que se ve en la lista: el nombre, con "(inactivo)" si ya no atiende. */
  texto: string
  /** Contra lo que se busca: solo el nombre, sin el rotulo de inactivo. */
  nombre: string
}

type Elegible = { id: string; nombre: string; activo?: boolean }

const ROTULO_INACTIVO = ' (inactivo)'

const porNombre = (a: OpcionConBuscador, b: OpcionConBuscador) =>
  a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' })

export function sinTildesNiMayusculas(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es')
}

function comoOpcion({ id, nombre, activo }: Elegible): OpcionConBuscador {
  return { valor: id, nombre, texto: activo === false ? `${nombre}${ROTULO_INACTIVO}` : nombre }
}

/** Ordenadas por nombre; sin el dato `activo` se toma como activo. */
export function opcionesDelSelector(elegibles: ReadonlyArray<Elegible>): OpcionConBuscador[] {
  return elegibles.map(comoOpcion).sort(porNombre)
}

/** Las que contienen lo escrito en cualquier parte del nombre. Sin texto, todas. */
export function opcionesQueCoinciden(
  opciones: ReadonlyArray<OpcionConBuscador>,
  consulta: string,
): OpcionConBuscador[] {
  const buscado = sinTildesNiMayusculas(consulta.trim())
  return opciones.filter((o) => sinTildesNiMayusculas(o.nombre).includes(buscado))
}
