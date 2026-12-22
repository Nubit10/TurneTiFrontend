/**
 * CONTRATO CON EL BACKEND: el LOGO DEL NEGOCIO (SPEC-24 del Backend; SPEC-29
 * del Frontend). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 *   GET    /api/brand               Bearer del personal  -> BrandStatus
 *   GET    /api/screens/brand       Bearer del televisor -> BrandStatus
 *   GET    /api/brand/logo/:negocio publico (el id del negocio) -> 302 a la imagen | 404 (sin logo o negocio desconocido)
 *   PUT    /api/brand/logo          FormData { file } (seccion Ajustes) -> BrandStatus
 *   DELETE /api/brand/logo          -> { logo: null }
 *   canal: { type: 'brand.changed', logo: BrandLogo | null }
 *
 * Errores con `message` en español: 400 (archivo), 413 (> 5 MB), 403 (sin
 * Ajustes), 503 (Cloudinary sin configurar o caido; el logo anterior sigue).
 */
export interface BrandLogo {
  /** `https://res.cloudinary.com/...`; lleva la version: cambia con cada logo. */
  url: string
  width: number
  height: number
  bytes: number
  format: 'png' | 'jpg' | 'webp'
  /** ISO. */
  updatedAt: string
  /** Lado menor < 300 px. */
  lowResolution: boolean
}

export interface BrandStatus {
  /** El servidor puede subir imagenes. */
  configured: boolean
  /** `null` = logo de fabrica. */
  logo: BrandLogo | null
}

export const RUTA_MARCA = '/api/brand'
export const RUTA_LOGO_DE_LA_MARCA = '/api/brand/logo'
export const RUTA_MARCA_DEL_TELEVISOR = '/api/screens/brand'

/**
 * La imagen del logo de un negocio sin sesion, por su `business.id` (SPEC-48:
 * ya no por su codigo). Pasa por el proxy. Hoy ninguna pantalla la necesita.
 */
export function rutaDelLogoDelNegocio(negocioId: string): string {
  return `${RUTA_LOGO_DE_LA_MARCA}/${encodeURIComponent(negocioId)}`
}
