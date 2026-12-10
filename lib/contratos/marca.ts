/**
 * CONTRATO CON EL BACKEND: el LOGO DEL NEGOCIO (SPEC-24 del Backend; SPEC-29
 * del Frontend). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 *   GET    /api/brand               Bearer del personal  -> BrandStatus
 *   GET    /api/screens/brand       Bearer del televisor -> BrandStatus
 *   GET    /api/brand/logo/:codigo  publico -> 302 a la imagen | 404 (sin logo o codigo desconocido)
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

/** La imagen del logo de un negocio sin sesion (vincular TV, entrada del medico). Pasa por el proxy. */
export function rutaDelLogoPorCodigo(codigo: string): string {
  return `${RUTA_LOGO_DE_LA_MARCA}/${encodeURIComponent(codigo)}`
}
