/**
 * Rutas que la app usa pero el Backend actual (DigiTurno API) TODAVIA NO
 * tiene: responderian 404. Las responde el propio proxy con un respaldo
 * seguro, para que nada se rompa mientras el Backend las agrega.
 *
 * Las disponibles estan en `<TURNOS_API_URL>/api/docs` (Swagger). Cuando el
 * Backend implemente una de estas, se quita de aqui y el proxy la reenvia.
 *
 * TypeScript puro: sin red ni Next, para probarlo con `node --test`.
 */
import { logoDeSiempre } from '@/lib/marca/tamanos-logo'

export type Respaldo =
  | { tipo: 'redirigir'; destino: string }
  | { tipo: 'json'; cuerpo: unknown }

const TAMANO_POR_DEFECTO = 512

function tamanoPedido(busqueda: URLSearchParams): number {
  const tam = Number(busqueda.get('tam'))
  return Number.isFinite(tam) && tam > 0 ? tam : TAMANO_POR_DEFECTO
}

/**
 * - `/api/marca/logo`: el logo de siempre de `public/img/logo/`.
 * - `/api/version`: la version de ESTE build del Frontend, que es la que
 *   sirve las pantallas; asi nunca se avisa de una actualizacion falsa.
 */
export function respaldoDeRutaPendiente(ruta: string, busqueda: URLSearchParams, versionDelFrontend: string): Respaldo | null {
  if (ruta === '/api/marca/logo') return { tipo: 'redirigir', destino: logoDeSiempre(tamanoPedido(busqueda)) }
  if (ruta === '/api/version') return { tipo: 'json', cuerpo: { version: versionDelFrontend } }
  return null
}
