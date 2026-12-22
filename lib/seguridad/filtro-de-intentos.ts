/**
 * El filtro de la pestana "Intentos" de "Equipos bloqueados". Corre en el
 * navegador sobre lo que ya mando el servidor: no pide nada nuevo ni ensancha
 * lo que el administrador ve.
 */

/** Cabe un nombre completo o una IPv6. */
export const LARGO_MAXIMO_BUSQUEDA = 60

interface FilaFiltrable {
  device: string
  location: string
  identification: string | null
  ip: string | null
}

const normalizar = (texto: string) =>
  texto
    .trim()
    .slice(0, LARGO_MAXIMO_BUSQUEDA)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()

/** Por equipo, lugar, ultima persona que entro o IP, sin distinguir mayusculas ni tildes. */
export function filtrarIntentos<T extends FilaFiltrable>(filas: readonly T[], busqueda: string): T[] {
  const buscado = normalizar(busqueda)
  if (!buscado) return [...filas]
  return filas.filter((fila) => [fila.device, fila.location, fila.identification, fila.ip].some((dato) => normalizar(dato ?? '').includes(buscado)))
}
