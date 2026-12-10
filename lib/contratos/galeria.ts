/**
 * CONTRATO CON EL BACKEND: la GALERIA DEL NEGOCIO (SPEC-26 del Backend; SPEC-30
 * del Frontend). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 *   GET    /api/media[?kind=image|video]   -> MediaList
 *   POST   /api/media   FormData { file }  -> Media (201). Imagen o video se detecta solo.
 *   DELETE /api/media/:id                  -> 204
 *
 * Errores con `message` en español: 400 (sin archivo, formato, dañado, "El
 * video dura más de 3 minutos."), 409 (galeria llena), 413 (pesa demasiado),
 * 403 (sin Ajustes), 503 (sin Cloudinary o caido).
 *
 * El fondo se elige con `PUT /api/settings/board` poniendo en `background` la
 * `url`. `GET/PUT /settings/board` y la foto traen `backgroundKind`
 * (`'image' | 'video' | null`), que NO se manda de vuelta (400).
 * Borrar el elemento en uso devuelve el fondo al de fabrica (`settings.changed`).
 */
export type TipoDeMedio = 'image' | 'video'

export interface Media {
  id: string
  kind: TipoDeMedio
  /** Cloudinary. Video: ya en MP4 y a lo sumo 1920 px de ancho. */
  url: string
  /** Video: su primer cuadro (JPG); imagen: null. */
  posterUrl: string | null
  /** png, jpg, webp, mp4, webm, mov */
  format: string
  width: number
  height: number
  bytes: number
  /** Segundos (solo video). */
  duration: number | null
  /** Nombre del archivo subido. */
  name: string
  createdAt: string
  /** Es el fondo de la cartelera ahora. */
  inUse: boolean
}

export interface MediaLimits {
  imageBytes: number
  videoBytes: number
  videoSeconds: number
  images: number
  videos: number
}

export interface MediaList {
  /** false: no se puede subir (sin Cloudinary). */
  configured: boolean
  limits: MediaLimits
  /** La mas reciente primero. */
  items: Media[]
}

export type TipoDeFondoDelBackend = TipoDeMedio | null

export const RUTA_GALERIA = '/api/media'

export const rutaDelMedio = (id: string) => `${RUTA_GALERIA}/${encodeURIComponent(id)}`
