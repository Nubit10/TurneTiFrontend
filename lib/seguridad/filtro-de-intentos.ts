/**
 * El filtro del historial de intentos de PIN en la pagina "Equipos
 * bloqueados". Corre en el navegador sobre lo que ya mando el servidor: no
 * pide nada nuevo ni ensancha lo que el administrador ve.
 */
import type { PuertaConBloqueo } from '@/lib/contratos/seguridad'

export type PuertaDelFiltro = PuertaConBloqueo | 'todos'

/** Cabe un codigo de navegador o una IPv6 completa; mas largo no puede coincidir con nada. */
export const LARGO_MAXIMO_BUSQUEDA = 45

export interface FiltroDeIntentos {
  puerta: PuertaDelFiltro
  busqueda: string
}

interface FilaFiltrable {
  puerta: PuertaConBloqueo
  codigo: string
  ip: string | null
}

const normalizar = (texto: string) => texto.trim().slice(0, LARGO_MAXIMO_BUSQUEDA).toUpperCase()

function coincide(fila: FilaFiltrable, buscado: string): boolean {
  if (!buscado) return true
  return fila.codigo.toUpperCase().includes(buscado) || (fila.ip ?? '').toUpperCase().includes(buscado)
}

export function filtrarIntentos<T extends FilaFiltrable>(filas: readonly T[], { puerta, busqueda }: FiltroDeIntentos): T[] {
  const buscado = normalizar(busqueda)
  return filas.filter((fila) => (puerta === 'todos' || fila.puerta === puerta) && coincide(fila, buscado))
}
