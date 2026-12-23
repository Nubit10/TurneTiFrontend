/**
 * Las secciones de Ajustes y su direccion (SPEC-27). TypeScript puro.
 *
 * Ajustes es un indice y cada opcion abre su seccion en la misma pagina, con
 * su propia direccion: `/admin/ajustes?seccion=sala&parte=sonido`. Asi
 * "atras" vuelve al indice, recargar deja la misma seccion y el enlace se
 * puede compartir (como los Ajustes de CliqCut).
 *
 * Las direcciones viejas de la ventana de pantallas
 * (`?abrir=pantallas&pestana=sala|televisores`) siguen sirviendo.
 */

export const SECCIONES_DE_AJUSTES = ['sala', 'horarios', 'cierre', 'formatos', 'nombres'] as const
export type SeccionDeAjustes = (typeof SECCIONES_DE_AJUSTES)[number]

/** Las partes (pestanas) de "Sala de espera", en su orden. */
export const PARTES_DE_LA_SALA = ['cartelera', 'sonido', 'televisores'] as const
export type ParteDeLaSala = (typeof PARTES_DE_LA_SALA)[number]

/** La seccion abierta; `null` = el indice. */
export type SeccionAbierta = { seccion: SeccionDeAjustes; parte: ParteDeLaSala | null } | null

export const DIRECCION_DE_AJUSTES = '/admin/ajustes'

type Consulta = { get: (clave: string) => string | null }

const esSeccion = (valor: string | null): valor is SeccionDeAjustes =>
  valor !== null && (SECCIONES_DE_AJUSTES as readonly string[]).includes(valor)

const esParte = (valor: string | null): valor is ParteDeLaSala =>
  valor !== null && (PARTES_DE_LA_SALA as readonly string[]).includes(valor)

/** La pestana de la ventana vieja de pantallas, en la parte nueva. */
function parteDeLaPestanaVieja(pestana: string | null): ParteDeLaSala {
  return pestana === 'televisores' ? 'televisores' : 'sonido'
}

/**
 * Lee la seccion de la direccion. Una seccion que no existe es el indice; una
 * parte que no existe (o ninguna) es la primera de la sala.
 */
export function leerSeccion(consulta: Consulta): SeccionAbierta {
  const seccion = consulta.get('seccion')
  if (esSeccion(seccion)) {
    if (seccion !== 'sala') return { seccion, parte: null }
    const parte = consulta.get('parte')
    return { seccion, parte: esParte(parte) ? parte : PARTES_DE_LA_SALA[0] }
  }
  if (consulta.get('abrir') === 'pantallas') return { seccion: 'sala', parte: parteDeLaPestanaVieja(consulta.get('pestana')) }
  return null
}

/** La direccion de una seccion (o del indice, sin seccion). */
export function direccionDeSeccion(seccion?: SeccionDeAjustes | null, parte?: ParteDeLaSala | null): string {
  if (!seccion) return DIRECCION_DE_AJUSTES
  const consulta = new URLSearchParams({ seccion })
  if (seccion === 'sala') consulta.set('parte', parte ?? PARTES_DE_LA_SALA[0])
  return `${DIRECCION_DE_AJUSTES}?${consulta.toString()}`
}
