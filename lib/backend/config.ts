/**
 * Donde vive el Backend externo.
 *
 * El Frontend no tiene base de datos ni logica de negocio: todo lo pide al
 * Backend por REST (ver `docs/arquitectura/frontend.md`). Cambiar de Backend
 * es SOLO cambiar `TURNOS_API_URL`.
 *
 * Variable de servidor (sin `NEXT_PUBLIC_`): el navegador nunca habla directo
 * con el Backend, pasa por el proxy del Frontend (`proxy.ts`), que le pone el
 * token de la sesion. Asi el token no queda al alcance del JavaScript de la
 * pagina.
 */
const URL_POR_DEFECTO = 'http://localhost:3010'

/**
 * La raiz del Backend, sin `/` final y sin `/api`: las rutas del contrato ya
 * empiezan por `/api/...`. Se acepta la URL escrita con o sin `/api` (el
 * Swagger la da con `/api`), para no terminar pidiendo `/api/api/...`.
 */
export function urlDelBackend(): string {
  const valor = process.env.TURNOS_API_URL?.trim() || URL_POR_DEFECTO
  return valor.replace(/\/+$/, '').replace(/\/api$/i, '')
}

/** URL absoluta en el Backend para una ruta del contrato (`/api/...`). */
export function rutaEnElBackend(ruta: string, busqueda = ''): URL {
  const relativa = ruta.startsWith('/') ? ruta : `/${ruta}`
  return new URL(`${urlDelBackend()}${relativa}${busqueda}`)
}

/**
 * Un Backend de desarrollo expuesto con ngrok gratis contesta a los
 * navegadores con una pagina de aviso en HTML en vez de la API. Esta cabecera
 * la salta; cualquier otro Backend la ignora.
 */
export const CABECERA_SIN_AVISO_NGROK = 'ngrok-skip-browser-warning'

/** Cuanto se espera al Backend desde el servidor del Frontend. */
export const MS_ESPERA_BACKEND = 15_000
