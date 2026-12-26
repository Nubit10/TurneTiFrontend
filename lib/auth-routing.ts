import type { RutaInicialRol } from '@/types/auth'
import { RUTA_VINCULAR_EN_EL_PANEL } from '@/lib/pantallas/vinculacion'
import { esDeTodasLasSedes, primeraRutaPermitida, SECCION_MIS_SEDES } from '@/lib/permissions/rutas'

/**
 * Pantalla inicial de cada rol tras iniciar sesion (requerimiento seccion 6).
 *
 * Sale de `primeraRutaPermitida` para LOS DOS roles, que es el mismo calculo
 * que usa el guarda de las pantallas (`RoleShell`). Antes al administrador se
 * le mandaba fijo a '/admin/turnos' sin mirar sus secciones: si ese
 * administrador no tenia esa seccion, el guarda lo devolvia a su primera ruta
 * permitida y, si no tenia ninguna, a '/auth/login', que vuelve a mandarlo
 * aqui. Un bucle de redirecciones del que no se sale ni cerrando sesion.
 *
 * En el caso normal no cambia nada: un administrador sin secciones recortadas
 * sigue entrando por '/admin/turnos', que es la primera del catalogo.
 */
export function rutaInicialPorRol(
  rol?: string | null,
  secciones?: string[] | null,
  llevaVariasSedes = false,
): RutaInicialRol | '/auth/login' {
  if (rol === 'ADMINISTRADOR' && llevaVariasSedes) return SECCION_MIS_SEDES
  if (rol === 'ADMINISTRADOR') return primeraRutaPermitida('ADMINISTRADOR', secciones) as RutaInicialRol
  if (rol === 'ADMISIONISTA') return primeraRutaPermitida('ADMISIONISTA', secciones) as RutaInicialRol
  if (rol === 'PORTERO') return primeraRutaPermitida('PORTERO', secciones) as RutaInicialRol
  if (rol === 'DUENO') return primeraRutaPermitida('DUENO', secciones) as RutaInicialRol
  if (rol === 'PLATAFORMA') return primeraRutaPermitida('PLATAFORMA', secciones) as RutaInicialRol
  return '/auth/login'
}

/** A donde va quien entra sin `volverA` valido: la pantalla de su rol. */
const DESTINO_POR_DEFECTO = '/auth/redirect'

/**
 * A donde volver despues de iniciar sesion, a partir del `volverA` de la URL.
 *
 * `volverA` lo puede escribir cualquiera en un enlace, asi que solo se acepta
 * una ruta del MISMO sitio. Se resuelve como lo hace el navegador (`new URL`
 * contra el origen actual) y se compara el origen: la comprobacion anterior
 * ("empieza por / y no por //") dejaba pasar la barra invertida y el
 * tabulador, que el navegador normaliza a `//otro-sitio` y terminaban
 * llevando al funcionario, con la sesion recien abierta, a un sitio ajeno.
 * Se devuelve solo ruta y consulta, nunca una URL completa.
 *
 * Y LA RUTA RESUELTA TAMPOCO PUEDE EMPEZAR POR DOS BARRAS. Los segmentos con
 * punto (`/.//evil.com`, `/a/..//evil.com`) resuelven al mismo origen pero
 * dejan la ruta en `//evil.com`, y el router de Next la vuelve a resolver
 * contra la pagina actual como una direccion externa.
 */
export function destinoTrasEntrar(volverA: string | null, origen: string): string {
  if (!volverA) return DESTINO_POR_DEFECTO
  try {
    const destino = new URL(volverA, origen)
    if (destino.origin !== origen || empiezaComoOtroSitio(destino.pathname)) return DESTINO_POR_DEFECTO
    return `${destino.pathname}${destino.search}`
  } catch {
    return DESTINO_POR_DEFECTO
  }
}

/** Lo que lee el login al terminar: la pantalla de su rol, con la que pidio en `volverA` si era valida. */
export function pasoTrasEntrar(volverA: string | null, origen: string): string {
  const destino = destinoTrasEntrar(volverA, origen)
  return destino === DESTINO_POR_DEFECTO ? destino : `${DESTINO_POR_DEFECTO}?volverA=${encodeURIComponent(destino)}`
}

/**
 * A donde va una cuenta que acaba de entrar (SPEC-79). Quien administra varias
 * sedes no vuelve a la pantalla en la que estaba: el ingreso abre su sede de
 * siempre, y podria cambiar citas de una creyendo estar en otra.
 */
export function destinoDeLaCuenta(
  cuenta: { rol?: string | null; secciones?: string[] | null; llevaVariasSedes?: boolean } | null | undefined,
  volverA: string | null,
): string {
  const inicial = rutaInicialPorRol(cuenta?.rol, cuenta?.secciones, cuenta?.llevaVariasSedes)
  // El dueño tiene una sola pantalla.
  if (!cuenta || inicial === '/auth/login' || cuenta.rol === 'DUENO') return inicial
  const destino = destinoTrasEntrar(volverA, 'https://turnetix.invalid')
  const ruta = destino.split('?')[0]
  if (ruta.startsWith('/auth/')) return inicial
  // Vincular un televisor pregunta la sede por su cuenta.
  if (cuenta.llevaVariasSedes && !esDeTodasLasSedes(ruta) && ruta !== RUTA_VINCULAR_EN_EL_PANEL) return inicial
  return destino
}

/** Una ruta que el navegador leeria como "otro sitio": dos barras, o barra y barra invertida. */
function empiezaComoOtroSitio(ruta: string): boolean {
  return ruta.startsWith('//') || ruta.startsWith('/\\')
}
