/**
 * El filtro de la pestana "Intentos" de "Equipos bloqueados". Corre en el
 * navegador sobre lo que ya mando el servidor: no pide nada nuevo ni ensancha
 * lo que el administrador ve.
 */

/** Cabe un codigo de navegador o una IPv6 completa; mas largo no puede coincidir con nada. */
export const LARGO_MAXIMO_BUSQUEDA = 45

interface FilaFiltrable {
  code: string
  ip: string | null
}

const normalizar = (texto: string) => texto.trim().slice(0, LARGO_MAXIMO_BUSQUEDA).toUpperCase()

/** Por codigo del navegador o por IP, sin distinguir mayusculas. */
export function filtrarIntentos<T extends FilaFiltrable>(filas: readonly T[], busqueda: string): T[] {
  const buscado = normalizar(busqueda)
  if (!buscado) return [...filas]
  return filas.filter((fila) => fila.code.toUpperCase().includes(buscado) || (fila.ip ?? '').toUpperCase().includes(buscado))
}
