/**
 * Nombres personalizados de las secciones (pedido del hospital, oct. 2026).
 *
 * El administrador cambia en Ajustes como se LLAMA cada seccion en la
 * interfaz ("Consultorios" -> "Salas de atencion") sin tocar codigo. Solo
 * cambia el texto mostrado: la llave de permiso (`href`) no se toca nunca,
 * asi que renombrar no da ni quita acceso a nadie.
 *
 * Se guardan SOLO los cambiados, `{ [href]: nombre }`; lo que no esta se
 * llama como de fabrica (el `label` de `secciones`). Restaurar es quitar la
 * llave. Es texto plano: React lo escapa al pintarlo.
 *
 * Las reglas estan cubiertas en `tests/nombres-secciones.test.mjs`.
 */
import { z } from 'zod'
import { secciones, type SeccionSistema } from './rutas'

/** href -> nombre elegido por el hospital. Solo las secciones renombradas. */
export type NombresSecciones = Record<string, string>

export const MAXIMO_NOMBRE_SECCION = 40

/*
 * Controles C0/C1 y los que invierten la direccion del texto: un nombre con
 * ellos se veria distinto de lo que se escribio (o partiria el menu en dos
 * lineas), y en un menu hospitalario el nombre tiene que ser el que se lee.
 */
const CARACTERES_PROHIBIDOS = /[\u0000-\u001f\u007f-\u009f‎‏‪-‮⁦-⁩]/

const nombreSchema = z
  .string()
  .trim()
  .min(1, 'Cada nombre necesita al menos una letra. Para volver al de fabrica, usa "Restaurar".')
  .max(MAXIMO_NOMBRE_SECCION, `Cada nombre puede tener como mucho ${MAXIMO_NOMBRE_SECCION} caracteres.`)
  .refine((nombre) => !CARACTERES_PROHIBIDOS.test(nombre), 'El nombre tiene caracteres que no se pueden mostrar.')

function nombreDeFabrica(href: string): string | undefined {
  return secciones.find((seccion) => seccion.href === href)?.label
}

/** Quita los que quedaron igual que el de fabrica: guardarlos no cambia nada. */
function soloLosCambiados(nombres: Record<string, string | undefined>): NombresSecciones {
  const cambiados: NombresSecciones = {}
  for (const [href, nombre] of Object.entries(nombres)) {
    if (nombre !== undefined && nombre !== nombreDeFabrica(href)) cambiados[href] = nombre
  }
  return cambiados
}

/** Lista cerrada: solo las secciones del catalogo admiten nombre. */
const SECCION_INEXISTENTE = 'Uno de los nombres es de una sección que no existe.'

export const nombresSeccionesSchema = z
  .strictObject(Object.fromEntries(secciones.map((seccion) => [seccion.href, nombreSchema.optional()])), {
    error: (issue) => (issue.code === 'unrecognized_keys' ? SECCION_INEXISTENTE : undefined),
  })
  .transform(soloLosCambiados)

/**
 * Los nombres guardados, validados al leerlos. Tolerante a proposito: una
 * entrada que no sirve (seccion retirada, valor tocado a mano) se descarta
 * sola y las demas siguen; nunca deja el menu sin nombres.
 */
export function normalizarNombresSecciones(valor: unknown): NombresSecciones {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return {}
  const validos: Record<string, string | undefined> = {}
  for (const { href } of secciones) {
    const nombre = nombreSchema.safeParse(Reflect.get(valor, href))
    if (nombre.success) validos[href] = nombre.data
  }
  return soloLosCambiados(validos)
}

/**
 * Como se muestra una seccion: el nombre personalizado si lo hay; si no, el
 * `respaldo` (el titulo propio de una pagina) o el de fabrica.
 */
export function nombreDeSeccion(href: string, nombres?: NombresSecciones | null, respaldo?: string): string {
  if (nombres && Object.hasOwn(nombres, href)) return nombres[href]
  return respaldo ?? nombreDeFabrica(href) ?? href
}

/** La misma lista con el nombre a mostrar; href, grupo y rol no cambian. */
export function conNombresPersonalizados<T extends Pick<SeccionSistema, 'href' | 'label'>>(
  lista: readonly T[],
  nombres?: NombresSecciones | null,
): T[] {
  return lista.map((seccion) => ({ ...seccion, label: nombreDeSeccion(seccion.href, nombres, seccion.label) }))
}

/** Las que el administrador puede renombrar: todas menos las del usuario de prueba y las del dueño. */
export const seccionesRenombrables: SeccionSistema[] = secciones.filter((seccion) => !seccion.soloUsuarioDePrueba && !seccion.soloVariasSedes)

/** Lo que impide guardar los nombres, con las mismas reglas que el servidor, o null. */
export function problemaDeNombres(nombres: NombresSecciones): string | null {
  const resultado = nombresSeccionesSchema.safeParse(nombres)
  return resultado.success ? null : (resultado.error.issues[0]?.message ?? 'Revisa los nombres.')
}
