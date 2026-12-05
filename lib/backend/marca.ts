/**
 * Version del logo institucional, para el manifiesto de la app instalable.
 *
 * `GET /api/marca/logo` (publica, del Backend) redirige al logo de Cloudinary,
 * cuya direccion lleva la version ("/v1730000000/"). Al cambiar el logo cambia
 * la version, cambia el manifiesto, y Chrome/Android actualizan el icono.
 */
import 'server-only'
import { MS_ESPERA_BACKEND, rutaEnElBackend } from './config'

const SIN_LOGO_SUBIDO = 'original'

export async function versionDelLogo(): Promise<string> {
  try {
    const respuesta = await fetch(rutaEnElBackend('/api/marca/logo', '?para=icono&tam=192'), {
      method: 'HEAD',
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(MS_ESPERA_BACKEND),
    })
    const destino = respuesta.headers.get('location') ?? ''
    return /\/v(\d+)\//.exec(destino)?.[1] ?? SIN_LOGO_SUBIDO
  } catch {
    return SIN_LOGO_SUBIDO
  }
}
