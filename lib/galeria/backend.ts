/**
 * La galeria del negocio contra el Backend (SPEC-30). TypeScript puro.
 *
 * Traduce `MediaList` / `Media` (ver `lib/contratos/galeria.ts`) y revisa el
 * archivo en el navegador antes de subirlo con los `limits` del servidor (el
 * servidor lo vuelve a comprobar). Lo mal formado se descarta.
 */
import type { MediaLimits, TipoDeMedio } from '@/lib/contratos/galeria'

export type TipoDeElemento = 'imagen' | 'video'

export interface ElementoDeGaleria {
  id: string
  tipo: TipoDeElemento
  url: string
  /** La miniatura: la imagen misma, o el primer cuadro del video. */
  miniatura: string | null
  formato: string
  ancho: number
  alto: number
  bytes: number
  /** Segundos; solo video. */
  duracion: number | null
  nombre: string
  creadoEn: string
  /** Es el fondo de la cartelera ahora. */
  enUso: boolean
}

export interface LimitesDeLaGaleria {
  bytesImagen: number
  bytesVideo: number
  segundosVideo: number
  imagenes: number
  videos: number
}

export interface Galeria {
  configurada: boolean
  limites: LimitesDeLaGaleria
  elementos: ElementoDeGaleria[]
}

const MB = 1024 * 1024

/** Los de la guia del Backend, por si la respuesta no los trae. */
export const LIMITES_DE_FABRICA: LimitesDeLaGaleria = {
  bytesImagen: 8 * MB,
  bytesVideo: 50 * MB,
  segundosVideo: 180,
  imagenes: 20,
  videos: 5,
}

export const FORMATOS_DE_IMAGEN = ['image/png', 'image/jpeg', 'image/webp'] as const
export const FORMATOS_DE_VIDEO = ['video/mp4', 'video/webm', 'video/quicktime'] as const
const EXTENSIONES_DE_IMAGEN = ['png', 'jpg', 'jpeg', 'webp']
const EXTENSIONES_DE_VIDEO = ['mp4', 'webm', 'mov']

export const ACEPTA: Record<TipoDeElemento, string> = {
  imagen: [...FORMATOS_DE_IMAGEN, ...EXTENSIONES_DE_IMAGEN.map((e) => `.${e}`)].join(','),
  video: [...FORMATOS_DE_VIDEO, ...EXTENSIONES_DE_VIDEO.map((e) => `.${e}`)].join(','),
}

type Objeto = Record<string, unknown>
const esObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)
const esTexto = (valor: unknown): valor is string => typeof valor === 'string'
const numero = (valor: unknown, porDefecto = 0): number => (typeof valor === 'number' && Number.isFinite(valor) ? valor : porDefecto)
const esHttps = (valor: unknown): valor is string => esTexto(valor) && /^https:\/\//.test(valor)

const TIPO: Record<TipoDeMedio, TipoDeElemento> = { image: 'imagen', video: 'video' }

/** Un `Media`. Sin id, tipo o `url` https, `null`. */
export function elementoDesde(valor: unknown): ElementoDeGaleria | null {
  if (!esObjeto(valor) || !esTexto(valor.id) || !valor.id || !esHttps(valor.url)) return null
  if (valor.kind !== 'image' && valor.kind !== 'video') return null
  const tipo = TIPO[valor.kind]
  const poster = esHttps(valor.posterUrl) ? valor.posterUrl : null
  return {
    id: valor.id,
    tipo,
    url: valor.url,
    miniatura: tipo === 'imagen' ? valor.url : poster,
    formato: esTexto(valor.format) ? valor.format : '',
    ancho: numero(valor.width),
    alto: numero(valor.height),
    bytes: numero(valor.bytes),
    duracion: tipo === 'video' && typeof valor.duration === 'number' && Number.isFinite(valor.duration) ? valor.duration : null,
    nombre: esTexto(valor.name) ? valor.name : '',
    creadoEn: esTexto(valor.createdAt) ? valor.createdAt : '',
    enUso: valor.inUse === true,
  }
}

function limitesDesde(valor: unknown): LimitesDeLaGaleria {
  if (!esObjeto(valor)) return LIMITES_DE_FABRICA
  const positivo = (dato: unknown, porDefecto: number) => {
    const n = numero(dato, porDefecto)
    return n > 0 ? n : porDefecto
  }
  return {
    bytesImagen: positivo(valor.imageBytes, LIMITES_DE_FABRICA.bytesImagen),
    bytesVideo: positivo(valor.videoBytes, LIMITES_DE_FABRICA.bytesVideo),
    segundosVideo: positivo(valor.videoSeconds, LIMITES_DE_FABRICA.segundosVideo),
    imagenes: positivo(valor.images, LIMITES_DE_FABRICA.imagenes),
    videos: positivo(valor.videos, LIMITES_DE_FABRICA.videos),
  }
}

/** Un `MediaList`. Mal formado: vacia y sin poder subir. */
export function galeriaDesde(valor: unknown): Galeria {
  if (!esObjeto(valor)) return { configurada: false, limites: LIMITES_DE_FABRICA, elementos: [] }
  const elementos = Array.isArray(valor.items)
    ? valor.items.map(elementoDesde).filter((e): e is ElementoDeGaleria => e !== null)
    : []
  return { configurada: valor.configured === true, limites: limitesDesde(valor.limits), elementos }
}

/** La galeria con `enUso` puesto segun el fondo guardado (tras guardar, sin volver a pedirla). */
export function marcarEnUso(elementos: readonly ElementoDeGaleria[], fondo: string): ElementoDeGaleria[] {
  const url = fondo.trim()
  return elementos.map((e) => (e.enUso === (e.url === url) ? e : { ...e, enUso: e.url === url }))
}

function extension(nombre: string): string {
  const punto = nombre.lastIndexOf('.')
  return punto < 0 ? '' : nombre.slice(punto + 1).toLowerCase()
}

/** Imagen o video, por el tipo que da el navegador o, sin el, por la extension. `null`: ninguno de los dos. */
export function tipoDelArchivo(archivo: { type: string; name: string }): TipoDeElemento | null {
  if ((FORMATOS_DE_IMAGEN as readonly string[]).includes(archivo.type)) return 'imagen'
  if ((FORMATOS_DE_VIDEO as readonly string[]).includes(archivo.type)) return 'video'
  if (archivo.type) return null
  const ext = extension(archivo.name)
  if (EXTENSIONES_DE_IMAGEN.includes(ext)) return 'imagen'
  if (EXTENSIONES_DE_VIDEO.includes(ext)) return 'video'
  return null
}

export const megas = (bytes: number) => `${Math.round(bytes / MB)} MB`

/**
 * Lo que hay que decir de un archivo antes de subirlo, o `null` si sirve.
 * `segundos`: la duracion del video si el navegador la pudo leer.
 */
export function problemaDelArchivo(
  archivo: { type: string; name: string; size: number },
  galeria: Pick<Galeria, 'limites' | 'elementos'>,
  segundos?: number | null,
): string | null {
  const tipo = tipoDelArchivo(archivo)
  if (!tipo) return 'Sube una imagen PNG, JPG o WEBP, o un video MP4, WEBM o MOV.'
  if (archivo.size === 0) return 'El archivo está vacío.'
  const { limites } = galeria
  const cuantos = galeria.elementos.filter((e) => e.tipo === tipo).length
  if (tipo === 'imagen') {
    if (archivo.size > limites.bytesImagen) return `La imagen pesa más de ${megas(limites.bytesImagen)}.`
    if (cuantos >= limites.imagenes) return `La galería está llena (${limites.imagenes} imágenes): borra algo antes de subir más.`
    return null
  }
  if (archivo.size > limites.bytesVideo) return `El archivo pesa más de ${megas(limites.bytesVideo)}.`
  if (cuantos >= limites.videos) return `La galería está llena (${limites.videos} videos): borra algo antes de subir más.`
  if (typeof segundos === 'number' && Number.isFinite(segundos) && segundos > limites.segundosVideo) {
    return `El video dura más de ${Math.round(limites.segundosVideo / 60)} minutos.`
  }
  return null
}

/** "1:05", "12 s". */
export function duracionLegible(segundos: number | null): string {
  if (segundos === null || !Number.isFinite(segundos) || segundos < 0) return ''
  const total = Math.round(segundos)
  if (total < 60) return `${total} s`
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}
