/**
 * Lo que muestra cada televisor (SPEC-73): UNA sola lista, con los
 * consultorios y las ventanillas marcados uno por uno. La sala no decide nada:
 * solo dice donde esta el televisor.
 *
 * TypeScript puro: sin red ni React. Pruebas en `tests/que-muestra.test.mjs`.
 */
import type { PuestoDeLaSala } from '@/lib/admisiones/backend'
import { numeroEfectivo } from '@/lib/turnos/nombre-consultorio'
import type { Modulo, Servicio } from '@/lib/turnos/types'

/** Un consultorio o una ventanilla: desde donde se llama a una persona. */
export interface LugarQueLlama {
  id: string
  nombre: string
  numero: number | null
  esVentanilla: boolean
  /** El del consultorio; `null` en las ventanillas y en los que no tienen. */
  servicio: string | null
  /** La de la ventanilla; `null` en los consultorios. */
  sala: string | null
  activo: boolean
}

interface TelevisorConLista {
  id: string
  nombre: string
  /** De publicidad: no muestra turnos, tenga lo que tenga en su lista. */
  publicidad: boolean
  /** Los consultorios y las ventanillas que muestra. */
  lugarIds: readonly string[]
}

interface SalaConTelevisores {
  id: string
  nombre: string
  televisores: readonly TelevisorConLista[]
}

type SalaConVentanillas = { nombre: string; puestos: readonly Pick<PuestoDeLaSala, 'id' | 'nombre' | 'numero' | 'activo'>[] }

const porNumero = (a: LugarQueLlama, b: LugarQueLlama) =>
  (a.numero ?? Number.MAX_SAFE_INTEGER) - (b.numero ?? Number.MAX_SAFE_INTEGER) || a.nombre.localeCompare(b.nombre, 'es', { numeric: true })

// --- La lista de donde se elige -------------------------------------------------------------

/** Los consultorios del negocio, por numero. Las ventanillas salen de sus salas. */
export function consultoriosDelCatalogo(consultorios: readonly Modulo[], servicios: readonly Servicio[]): LugarQueLlama[] {
  const servicio = new Map(servicios.map((s) => [s.id, s]))
  return consultorios
    .filter((c) => !c.esVentanilla && !(c.servicioId && servicio.get(c.servicioId)?.esAdmisiones))
    .map((c) => ({
      id: c.id,
      nombre: c.nombre,
      // El que trae el nombre («CONS 05 - …») tambien lo ordena.
      numero: numeroEfectivo(c),
      esVentanilla: false,
      servicio: (c.servicioId && servicio.get(c.servicioId)?.nombre) || null,
      sala: null,
      activo: c.activo,
    }))
    .sort(porNumero)
}

/** Las ventanillas de todas las salas, por numero. */
export function ventanillasDeLasSalas(salas: readonly SalaConVentanillas[]): LugarQueLlama[] {
  return salas
    .flatMap((s) => s.puestos.map((p) => ({ id: p.id, nombre: p.nombre, numero: p.numero, esVentanilla: true, servicio: null, sala: s.nombre, activo: p.activo })))
    .sort(porNumero)
}

// --- En palabras ----------------------------------------------------------------------------

const contar = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

export const NO_MUESTRA_NADA = 'Ningún consultorio ni ventanilla'

/**
 * "5 consultorios y 2 ventanillas". Un id que no esta en `lugares` cuenta como
 * consultorio: las ventanillas llegan siempre con las salas, y el catalogo de
 * consultorios puede no haber cargado todavia.
 */
export function loQueMuestraEnPalabras(lugarIds: readonly string[], lugares: readonly Pick<LugarQueLlama, 'id' | 'esVentanilla'>[]): string {
  const deVentanilla = new Set(lugares.filter((l) => l.esVentanilla).map((l) => l.id))
  const ventanillas = lugarIds.filter((id) => deVentanilla.has(id)).length
  const consultorios = lugarIds.length - ventanillas
  const partes = [
    ...(consultorios ? [contar(consultorios, 'consultorio', 'consultorios')] : []),
    ...(ventanillas ? [contar(ventanillas, 'ventanilla', 'ventanillas')] : []),
  ]
  return partes.join(' y ') || NO_MUESTRA_NADA
}

const enLista = (partes: readonly string[]): string => (partes.length < 2 ? (partes[0] ?? '') : `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`)

/**
 * Los nombres completos, sin repetir la palabra: ["Consultorios 1, 2 y 3",
 * "CONS 05 - OBSTETRICIA", "Ventanilla 1"]. En el orden de la lista.
 */
export function nombresDeLosLugares(lugares: readonly Pick<LugarQueLlama, 'nombre'>[]): string[] {
  const grupos: { palabra: string; numeros: string[] }[] = []
  const salida: (string | { palabra: string; numeros: string[] })[] = []
  for (const { nombre } of lugares) {
    const [, palabra, numero] = /^(Consultorio|Ventanilla) (\d+)$/.exec(nombre.trim()) ?? []
    if (!palabra) {
      salida.push(nombre)
      continue
    }
    const grupo = grupos.find((g) => g.palabra === palabra)
    if (grupo) grupo.numeros.push(numero)
    else {
      const nuevo = { palabra, numeros: [numero] }
      grupos.push(nuevo)
      salida.push(nuevo)
    }
  }
  return salida.map((x) => (typeof x === 'string' ? x : `${x.palabra}${x.numeros.length > 1 ? 's' : ''} ${enLista(x.numeros)}`))
}

// --- Que televisor muestra que --------------------------------------------------------------

export interface TelevisorParaElegir {
  id: string
  nombre: string
  sala: string
}

/** Los que muestran turnos (los de publicidad no se ofrecen). */
export function televisoresParaElegir(salas: readonly SalaConTelevisores[]): TelevisorParaElegir[] {
  return salas.flatMap((s) => s.televisores.filter((t) => !t.publicidad).map((t) => ({ id: t.id, nombre: t.nombre, sala: s.nombre })))
}

/** Al crear un consultorio o una ventanilla: con un solo televisor, ese; con varios, ninguno. */
export function televisoresDeEntrada(televisores: readonly TelevisorParaElegir[]): string[] {
  return televisores.length === 1 ? [televisores[0].id] : []
}

/** En cuales sale alguno de esos lugares. */
export function televisoresQueMuestran(lugarIds: readonly string[], salas: readonly SalaConTelevisores[]): TelevisorParaElegir[] {
  const buscados = new Set(lugarIds)
  return salas.flatMap((s) =>
    s.televisores.filter((t) => !t.publicidad && t.lugarIds.some((id) => buscados.has(id))).map((t) => ({ id: t.id, nombre: t.nombre, sala: s.nombre })),
  )
}

/** Los que ningun televisor muestra. Los desactivados no llaman: no cuentan. */
export function lugaresSinTelevisor<T extends Pick<LugarQueLlama, 'id' | 'activo'>>(lugares: readonly T[], salas: readonly SalaConTelevisores[]): T[] {
  const mostrados = new Set(salas.flatMap((s) => s.televisores.filter((t) => !t.publicidad).flatMap((t) => t.lugarIds)))
  return lugares.filter((l) => l.activo && !mostrados.has(l.id))
}

/** "Televisor 1", o "Televisor 1 (Sala B)" si hay otro que se llama igual. */
export function nombreDelTelevisor(t: TelevisorParaElegir, todos: readonly TelevisorParaElegir[]): string {
  return todos.some((o) => o.id !== t.id && o.nombre === t.nombre) ? `${t.nombre} (${t.sala})` : t.nombre
}

/** Marca o quita varios. Lo marcado que no esta en `lugares` (no cargo) se conserva. */
export function cambiarLugares(actuales: readonly string[], ids: readonly string[], marcar: boolean, lugares: readonly Pick<LugarQueLlama, 'id'>[]): string[] {
  const siguiente = new Set(actuales)
  for (const id of ids) {
    if (marcar) siguiente.add(id)
    else siguiente.delete(id)
  }
  const conocidos = lugares.map((l) => l.id)
  return [...conocidos.filter((id) => siguiente.has(id)), ...[...siguiente].filter((id) => !conocidos.includes(id))]
}

/** Lo que va en el `POST` y en el `PATCH` de un televisor. */
export const cuerpoDeLoQueMuestra = (lugarIds: readonly string[]) => ({ officeIds: [...new Set(lugarIds)] })
