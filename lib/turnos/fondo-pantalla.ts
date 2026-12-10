/**
 * Que imagen de fondo lleva el televisor de la sala, segun lo guardado en
 * `ConfiguracionSistema.fondoPantalla`.
 *
 * POR QUE "" ES LA FOTO Y NO "SIN FONDO": la columna de la base nacio con
 * `@default("")`, asi que una instalacion que nunca entro a elegir guarda "".
 * Leer "" como "sin fondo" dejaba el televisor en blanco mientras la vista
 * previa (que arranca con la configuracion inicial) mostraba la foto. Para no
 * migrar la base, "" significa "lo de siempre" y el fondo liso pasa a ser una
 * eleccion explicita: `SIN_FONDO`.
 *
 * EL ENCUADRE VA EN EL MISMO VALOR. El administrador puede mover la foto y
 * acercarla para mostrar solo una parte. Se guarda al final, despues de
 * `#encuadre=` ("/img/x.png#encuadre=50,30,140": centro horizontal y vertical
 * en %, y acercamiento en %), asi no hace falta otra columna ni migrar la
 * base. Lo que va despues de "#" nunca sale en la peticion de la imagen.
 *
 * Dato puro del dominio: no sabe de React, ni de Prisma, ni de Next.
 */

/** La imagen institucional que el hospital entrego para la sala de espera. */
export const FONDO_POR_DEFECTO = '/img/fondo-pantalla.png'

/** El administrador eligio fondo liso, sin imagen. */
export const SIN_FONDO = 'ninguno'

export const OPCIONES_FONDO = ['POR_DEFECTO', 'NINGUNO', 'GALERIA', 'PROPIO'] as const
export type OpcionFondo = (typeof OPCIONES_FONDO)[number]

// --- El encuadre -------------------------------------------------------------------

/** Que parte de la foto se ve: el punto que queda al centro (en %) y cuanto se acerca. */
export interface Encuadre {
  /** 0 = borde izquierdo de la foto, 100 = borde derecho. */
  x: number
  /** 0 = borde de arriba, 100 = borde de abajo. */
  y: number
  /** 1 = la foto llena la pantalla sin acercar; 3 = tres veces mas cerca. */
  zoom: number
}

export const ENCUADRE_CENTRADO: Encuadre = { x: 50, y: 50, zoom: 1 }
export const ZOOM_MAXIMO = 3

const MARCA_ENCUADRE = '#encuadre='
const FORMA_ENCUADRE = /^#encuadre=(\d{1,3}),(\d{1,3}),(\d{3})$/

function acotar(numero: number, minimo: number, maximo: number) {
  return Math.min(maximo, Math.max(minimo, numero))
}

/** Separa la imagen guardada de su encuadre. Sin encuadre (o uno ilegible), centrada. */
export function separarFondo(valor: string): { base: string; encuadre: Encuadre } {
  const limpio = valor.trim()
  const corte = limpio.indexOf('#')
  if (corte < 0) return { base: limpio, encuadre: ENCUADRE_CENTRADO }
  const base = limpio.slice(0, corte)
  const partes = FORMA_ENCUADRE.exec(limpio.slice(corte))
  if (!partes) return { base, encuadre: ENCUADRE_CENTRADO }
  return {
    base,
    encuadre: {
      x: acotar(Number(partes[1]), 0, 100),
      y: acotar(Number(partes[2]), 0, 100),
      zoom: acotar(Number(partes[3]) / 100, 1, ZOOM_MAXIMO),
    },
  }
}

export function encuadreDelFondo(valor: string): Encuadre {
  return separarFondo(valor).encuadre
}

/**
 * El valor a guardar: la imagen con su encuadre. Centrada no lleva nada, para
 * que lo de siempre se siga guardando igual. La foto del hospital ("") se
 * escribe con su ruta para poder colgarle el encuadre; sin fondo no tiene.
 */
export function conEncuadre(base: string, encuadre: Encuadre): string {
  const limpia = base.trim()
  if (limpia === SIN_FONDO) return SIN_FONDO
  const x = Math.round(acotar(encuadre.x, 0, 100))
  const y = Math.round(acotar(encuadre.y, 0, 100))
  const zoom = Math.round(acotar(encuadre.zoom, 1, ZOOM_MAXIMO) * 100)
  if (x === 50 && y === 50 && zoom === 100) return limpia
  return `${limpia || FONDO_POR_DEFECTO}${MARCA_ENCUADRE}${x},${y},${zoom}`
}

// --- La imagen -------------------------------------------------------------------

/**
 * La ruta de la imagen a pintar (sin el encuadre), o null si va sin fondo.
 *
 * La foto de la galeria se pide ya a la medida del televisor y en la mejor
 * calidad: si se acerca, se pide mas grande en la misma proporcion, para que
 * la parte que se ve siga en HD y no salga estirada.
 */
export function rutaDelFondo(valor: string): string | null {
  const { base, encuadre } = separarFondo(valor)
  if (base === SIN_FONDO) return null
  // Un valor guardado antes de endurecer `esFondoValido` no llega al televisor.
  if (base === '' || !esFondoValido(valor.trim())) return FONDO_POR_DEFECTO
  // Un video de fondo (SPEC-30): donde solo cabe una imagen, su primer cuadro.
  if (esVideoDeGaleria(base)) return posterDelVideo(base)
  return esFotoDeGaleria(base) ? fotoTransformada(base, tamanoTelevisor(encuadre.zoom)) : base
}

/*
 * FOTOS DE LA GALERIA (CLOUDINARY).
 *
 * El administrador sube fotos a la cuenta de Cloudinary del hospital y elige
 * cual va de fondo. Se guarda la direccion de la foto tal como la entrega
 * Cloudinary, y SOLO esa forma de direccion pasa: https, el dominio de
 * imagenes de Cloudinary y letras, digitos y "_-/." en el resto. Que la cuenta
 * sea la del hospital lo comprueba ademas el servidor al guardar (ver
 * `esFotoDeEstaCuenta` en `lib/fondos/cloudinary.ts`).
 */
// "," y ":" por las transformaciones que pueda traer la direccion de la galeria (`q_auto:best,w_1920`).
const URL_DE_GALERIA = /^https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/image\/upload\/(v\d+\/)?[A-Za-z0-9_\-/,:]+\.(jpg|jpeg|png|webp)$/

/** Un video de la galeria (SPEC-30): Cloudinary lo entrega ya en MP4. */
const URL_DE_VIDEO = /^https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/video\/upload\/[A-Za-z0-9_\-/,:]+\.(mp4|webm|mov)$/

/**
 * Como la pide el televisor: a la medida de una pantalla Full HD (1920x1080)
 * multiplicada por el acercamiento, hasta 4K. Sin recortar (`c_limit`: nunca
 * se agranda una foto mas alla de su tamaño real), formato automatico y la
 * MEJOR calidad: se ve a pantalla completa, de cerca, todo el dia.
 */
function tamanoTelevisor(zoom: number): string {
  const ancho = Math.min(3840, Math.round(1920 * zoom))
  const alto = Math.min(2160, Math.round(1080 * zoom))
  return `f_auto,q_auto:best,w_${ancho},h_${alto},c_limit`
}

/** Las miniaturas de la galeria en el panel. */
export const TAMANO_MINIATURA = 'f_auto,q_auto,w_480,h_270,c_fill'

/** Por debajo de esto, una foto se ve borrosa en un televisor Full HD. */
export const ANCHO_MINIMO_HD = 1280

export function esFotoDeGaleria(valor: string): boolean {
  return URL_DE_GALERIA.test(valor) && !valor.includes('..')
}

export function esVideoDeGaleria(valor: string): boolean {
  return URL_DE_VIDEO.test(valor) && !valor.includes('..')
}

/** El video del fondo guardado, o `null` si el fondo no es un video de la galeria. */
export function videoDelFondo(valor: string): string | null {
  const limpio = valor.trim()
  return esVideoDeGaleria(limpio) ? limpio : null
}

/** La transformacion con la que el Backend entrega el video (guia de SPEC-26 del Backend). */
const TRANSFORMACION_DEL_VIDEO = '/q_auto,w_1920,c_limit/'

/**
 * El primer cuadro del video, en JPG: la misma direccion con `so_0` (segundo
 * 0) y `.jpg`. Si la direccion no trae la transformacion de siempre, se pone.
 */
export function posterDelVideo(url: string): string {
  const conCuadro = url.includes(TRANSFORMACION_DEL_VIDEO)
    ? url.replace(TRANSFORMACION_DEL_VIDEO, '/so_0,q_auto,w_1920,c_limit/')
    : url.replace('/video/upload/', '/video/upload/so_0,q_auto,w_1920,c_limit/')
  return conCuadro.replace(/\.(mp4|webm|mov)$/, '.jpg')
}

/** La misma foto con una transformacion de Cloudinary (tamaño, formato). */
export function fotoTransformada(url: string, transformacion: string): string {
  return url.replace('/image/upload/', `/image/upload/${transformacion}/`)
}

/**
 * Lista blanca y no lista negra: el navegador lee "\" como "/" y borra
 * tabuladores y saltos de linea, asi que "/\evil.com" o "/<TAB>/evil.com"
 * terminan pidiendo la imagen a un servidor ajeno. Solo letras, digitos y
 * "_-./" pasan.
 */
const RUTA_DEL_SITIO = /^\/[A-Za-z0-9_\-/.]+$/

/**
 * Solo rutas de este mismo sitio o fotos de la galeria de Cloudinary, para que
 * el televisor no le pida nada a un servidor ajeno. El encuadre, si viene,
 * tiene que tener su forma exacta.
 */
export function esFondoValido(valor: string): boolean {
  const corte = valor.indexOf('#')
  const base = corte < 0 ? valor : valor.slice(0, corte)
  if (corte >= 0) {
    if (!FORMA_ENCUADRE.test(valor.slice(corte))) return false
    // Sin fondo no se encuadra, y "" no lleva encuadre (se escribe con su ruta).
    if (base === '' || base === SIN_FONDO) return false
  }
  if (base === '' || base === SIN_FONDO) return true
  if (esFotoDeGaleria(base)) return true
  // Un video no se encuadra.
  if (esVideoDeGaleria(base)) return corte < 0
  return RUTA_DEL_SITIO.test(base) && !base.includes('//') && !base.includes('..')
}

/** Que opcion ve marcada el administrador para el valor guardado. */
export function opcionDelFondo(valor: string): OpcionFondo {
  const ruta = rutaDelFondo(valor)
  if (ruta === null) return 'NINGUNO'
  if (esFotoDeGaleria(separarFondo(valor).base)) return 'GALERIA'
  return ruta === FONDO_POR_DEFECTO ? 'POR_DEFECTO' : 'PROPIO'
}

/** El valor a guardar para la opcion elegida (`rutaPropia` solo cuenta en PROPIO; `foto`, en GALERIA). */
export function valorDelFondo(opcion: OpcionFondo, rutaPropia: string, foto = ''): string {
  const VALORES: Record<OpcionFondo, string> = { POR_DEFECTO: '', NINGUNO: SIN_FONDO, GALERIA: foto.trim(), PROPIO: rutaPropia.trim() }
  return VALORES[opcion]
}
