/**
 * Desde que paginas se acepta una peticion que cambia algo.
 *
 * POR QUE. La sesion viaja en una cookie, y el navegador la manda sola aunque
 * la peticion la dispare otra pagina (un correo, un sitio cualquiera abierto en
 * el PC de admisiones). Sin esta comprobacion, esa otra pagina podria "llamar
 * siguiente" o cerrar turnos en nombre del funcionario. El navegador escribe
 * `Origin` en todo POST de otro sitio y esa cabecera no la puede falsear una
 * pagina; basta con compararla.
 *
 * Se acepta el propio sistema (el host de la peticion) y los origenes que se
 * declaren en `TURNOS_ORIGENES_PERMITIDOS`. Nunca "cualquiera": un `*` aqui
 * seria lo mismo que no tener la comprobacion.
 *
 * Sin dependencias de Next, para poder probarla sola.
 */

const METODOS_QUE_CAMBIAN_ESTADO = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export function esMetodoQueCambiaEstado(metodo: string): boolean {
  return METODOS_QUE_CAMBIAN_ESTADO.has(metodo.toUpperCase())
}

/** El origen normalizado (`https://host:puerto`), o null si no es una URL. */
function normalizarOrigen(texto: string): string | null {
  try {
    const url = new URL(texto.trim())
    return url.origin === 'null' ? null : url.origin
  } catch {
    return null
  }
}

/**
 * La lista de la variable de entorno, separada por comas. Lo que no es un
 * origen valido se descarta: mejor rechazar de mas que aceptar un texto raro.
 */
export function origenesDeclarados(texto: string | undefined): Set<string> {
  const origenes = (texto ?? '').split(',').map(normalizarOrigen)
  return new Set(origenes.filter((origen): origen is string => origen !== null))
}

export interface CabecerasDeOrigen {
  origen: string | null
  sitioFetch: string | null
  host: string | null
}

/** Si el origen es el propio sistema: mismo host que la peticion. */
function esElMismoHost(origen: string, host: string | null): boolean {
  if (!host) return false
  try {
    return new URL(origen).host === host.trim().toLowerCase()
  } catch {
    return false
  }
}

/** Si el origen que manda el navegador esta en la lista declarada (no el propio host). */
export function esOrigenDeclarado(origen: string | null, declarados: Set<string>): boolean {
  const normalizado = origen ? normalizarOrigen(origen) : null
  return normalizado !== null && declarados.has(normalizado)
}

/**
 * Si se acepta la peticion por su origen.
 *
 * Sin `Origin` pasa: asi llegan curl, los scripts de mantenimiento y las
 * navegaciones del propio sistema, y ninguna pagina ajena puede quitarla de un
 * POST. Pero si el navegador avisa `Sec-Fetch-Site: cross-site` sin `Origin`,
 * no se le cree: viene de otro sitio.
 */
export function esOrigenAceptado(cabeceras: CabecerasDeOrigen, declarados: Set<string>): boolean {
  const { origen, sitioFetch, host } = cabeceras
  if (!origen) return sitioFetch?.toLowerCase() !== 'cross-site'
  return esElMismoHost(origen, host) || esOrigenDeclarado(origen, declarados)
}
