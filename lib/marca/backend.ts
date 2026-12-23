/**
 * El logo del negocio contra el Backend (SPEC-29). TypeScript puro.
 *
 * Traduce `BrandLogo` / `BrandStatus` (ver `lib/contratos/marca.ts`) y valida
 * el archivo en el navegador antes de subirlo (el servidor lo vuelve a
 * comprobar). Lo mal formado da `null`: la pantalla usa el logo de fabrica.
 */
export interface LogoDelNegocio {
  url: string
  ancho: number
  alto: number
  bajaResolucion: boolean
  cambiadoEn: string
}

export interface EstadoDeLaMarca {
  /** El nombre del negocio (SPEC-51); `null` si no vino. */
  nombre: string | null
  /** El servidor puede subir imagenes (Cloudinary configurado). */
  configurada: boolean
  /** `null` = logo de fabrica. */
  logo: LogoDelNegocio | null
}

export const MAXIMO_MB_DEL_LOGO = 5
export const FORMATOS_DEL_LOGO = ['image/png', 'image/jpeg', 'image/webp'] as const
/** Por debajo de esto (lado menor), el logo se ve borroso en el televisor. */
export const LADO_MINIMO_DEL_LOGO = 300

type Objeto = Record<string, unknown>
const esObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)
const numero = (valor: unknown): number => (typeof valor === 'number' && Number.isFinite(valor) ? valor : 0)

/** Un `BrandLogo`. Sin una `url` https no hay logo que poner. */
export function logoDesde(valor: unknown): LogoDelNegocio | null {
  if (!esObjeto(valor) || typeof valor.url !== 'string' || !/^https:\/\//.test(valor.url)) return null
  const ancho = numero(valor.width)
  const alto = numero(valor.height)
  const bajaResolucion =
    typeof valor.lowResolution === 'boolean'
      ? valor.lowResolution
      : ancho > 0 && alto > 0 && Math.min(ancho, alto) < LADO_MINIMO_DEL_LOGO
  return {
    url: valor.url,
    ancho,
    alto,
    bajaResolucion,
    cambiadoEn: typeof valor.updatedAt === 'string' ? valor.updatedAt : '',
  }
}

/** El nombre del negocio, o `null` si no vino o esta vacio. */
export function nombreDelNegocioDesde(valor: unknown): string | null {
  return typeof valor === 'string' && valor.trim() ? valor.trim() : null
}

/** Un `BrandStatus`. */
export function estadoDeLaMarcaDesde(valor: unknown): EstadoDeLaMarca {
  if (!esObjeto(valor)) return { nombre: null, configurada: false, logo: null }
  return { nombre: nombreDelNegocioDesde(valor.name), configurada: valor.configured === true, logo: logoDesde(valor.logo) }
}

/**
 * El logo que trae `brand.changed`. `null` en el mensaje = volvio el de
 * fabrica; `undefined` = no se entendio y hay que volver a pedirlo.
 */
export function logoDelAviso(valor: unknown): LogoDelNegocio | null | undefined {
  if (valor === null) return null
  return logoDesde(valor) ?? undefined
}

/** Lo que hay que decir de un archivo antes de subirlo, o `null` si sirve. */
export function problemaDelArchivoDelLogo(archivo: { type: string; size: number }): string | null {
  if (!(FORMATOS_DEL_LOGO as readonly string[]).includes(archivo.type)) return 'Sube el logo en PNG, JPG o WEBP.'
  if (archivo.size > MAXIMO_MB_DEL_LOGO * 1024 * 1024) return `El logo pesa más de ${MAXIMO_MB_DEL_LOGO} MB.`
  if (archivo.size === 0) return 'Elige la imagen del logo.'
  return null
}
