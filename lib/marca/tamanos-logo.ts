/**
 * A que tamaños (en pixeles reales) se sirve el logo en su circulo.
 *
 * Los comparten la ruta que lo entrega (`app/api/marca/logo`) y la imagen que
 * lo pide (`LogoInstitucional`): el navegador elige de esta lista el que
 * corresponde al tamaño en pantalla y a su densidad, y nunca tiene que encoger
 * mucho una imagen grande, que es lo que volvia borrosas las letras del aro.
 */
export const TAMANOS_LOGO = [96, 128, 192, 256, 384, 512, 768, 1024] as const

export function esTamanoDeLogo(valor: number): boolean {
  return (TAMANOS_LOGO as readonly number[]).includes(valor)
}

/**
 * EL LOGO DE SIEMPRE, YA REDUCIDO Y ENFOCADO a cada tamaño (`public/img/logo/`).
 * Es el que se ve sin logo subido y en el televisor sin red. Salieron de
 * `logo-hospital-circulo.png` (512 px) con reduccion Lanczos y enfoque, igual
 * que hace Cloudinary con el subido; por encima de 512 se usa el de 512.
 */
const TAMANOS_DE_SIEMPRE = [96, 128, 192, 256, 384, 512] as const

export function logoDeSiempre(lado: number): string {
  const elegido = TAMANOS_DE_SIEMPRE.find((tamano) => tamano >= lado) ?? 512
  return `/img/logo/circulo-${elegido}.png`
}

export function juegoDeSiempre(): string {
  return TAMANOS_DE_SIEMPRE.map((lado) => `${logoDeSiempre(lado)} ${lado}w`).join(', ')
}
