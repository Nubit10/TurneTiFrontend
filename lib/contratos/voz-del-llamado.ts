/**
 * CONTRATO CON EL BACKEND: la VOZ DEL LLAMADO (SPEC-22 del Backend; SPEC-26
 * del Frontend). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 * El SERVIDOR arma el texto ("María López, consultorio número 3."); el
 * televisor y la pantalla del personal solo lo dicen con su propia voz.
 *
 * Ajustes (Bearer del personal y seccion `settings`; sin ella, 403):
 *
 *   GET  /api/settings/voice          -> VoiceSettings & { version, pieceOptions, previews }
 *   PUT  /api/settings/voice          VoiceSettings & { version } -> igual que GET
 *                                     409 = otro guardo antes (recargar); 400 con `message`
 *   POST /api/settings/voice/preview  VoiceSettings -> { previews }  (sin guardar)
 *   POST /api/settings/voice/test     VoiceSettings -> { ok: true }  ("Probar en los TV")
 *   POST /api/settings/voice/listen[?officeId=]  VoiceSettings -> bytes del audio (SPEC-28)
 *                                     400 con `message`, 403, 503 = sin voz del servidor
 *
 * `serverVoice` (en el GET y el PUT) es SOLO DE LECTURA: mandarlo da 400.
 * `serverVoice.speakers` (SPEC-53 del Backend; SPEC-64 del Frontend) son las
 * voces para elegir; la elegida va en `speaker` y manda sobre `gender`.
 *
 * Audio del llamado (SPEC-23 del Backend; SPEC-28 del Frontend):
 *
 *   GET /api/screens/voice/:id        Bearer del televisor -> bytes (audio/mpeg|ogg|wav)
 *   GET /api/tickets/board/voice/:id  Bearer del personal  -> bytes
 *   503 sin voz del servidor, 404 vencido (10 min): se dice `voice.text` con la voz del equipo.
 *
 * Canal en vivo (`/screens/stream`, `/realtime/stream`):
 *
 *   { type: 'ticket.called', slot, repeated, voice?: CallVoice }  voice solo con la voz encendida
 *   { type: 'voice.test', voice: CallVoice }
 *
 * Foto (`/screens/board`, `/tickets/board`): cada casilla ocupada trae
 * `voiceId` (sin texto), el `voice.id` de su ultimo llamado.
 *
 * Privacidad: `voice.text` puede traer el nombre del paciente. No se guarda
 * ni se registra.
 */

export const RUTA_VOZ_DEL_LLAMADO = '/api/settings/voice'
export const RUTA_VISTA_PREVIA_DE_LA_VOZ = '/api/settings/voice/preview'
export const RUTA_PRUEBA_DE_LA_VOZ = '/api/settings/voice/test'
export const RUTA_ESCUCHAR_LA_VOZ = '/api/settings/voice/listen'
export const rutaAudioDeLaCartelera = (vozId: string) => `/api/tickets/board/voice/${encodeURIComponent(vozId)}`

/** Lo que se espera el audio antes de decirlo con la voz del equipo. */
export const MS_ESPERA_DEL_AUDIO = 9000

export const PIEZAS_DE_VOZ_DEL_BACKEND = ['patient', 'office', 'service', 'professional', 'program', 'specialty'] as const
export type PiezaDeVozDelBackend = (typeof PIEZAS_DE_VOZ_DEL_BACKEND)[number]

export interface AjustesDeVozDelBackend {
  enabled: boolean
  /** En orden, sin repetir, al menos 1. `code` y `number` no se mandan (400 desde la fase 2; SPEC-48). */
  pieces: PiezaDeVozDelBackend[]
  /** short = primer nombre + primer apellido. */
  nameFormat: 'short' | 'full'
  /** 0,6 - 1,6 */
  speed: number
  /** 0 - 1 */
  volume: number
  bell: boolean
  gender: 'female' | 'male'
  /** El `id` de una de `serverVoice.speakers`; sin ella, la primera de ese genero. */
  speaker?: string | null
  /** Hasta 80, con {number}. Vacia = la de partida. */
  officePhrase: string
  /** serviceId -> frase (hasta 80). */
  officePhraseByService: Record<string, string>
  /** officeId -> "7" o "ruta materna" (hasta 40). */
  officeSaidAs: Record<string, string>
}

export interface VistasPreviasDelBackend {
  /** Con datos de ejemplo, nunca de un paciente. */
  example: string
  byService: Record<string, string>
  byOffice: Record<string, string>
}

export interface VozDelServidorDelBackend {
  available: boolean
  format: 'mp3' | 'opus' | 'wav'
  genders: Array<'female' | 'male'>
  /** Vacia: el servidor tiene una sola voz por genero. */
  speakers?: Array<{ id: string; name: string; gender: 'female' | 'male'; description: string }>
}

export interface RespuestaDeVozDelBackend extends AjustesDeVozDelBackend {
  version: number
  pieceOptions: PiezaDeVozDelBackend[]
  previews: VistasPreviasDelBackend
  /** Solo de lectura (SPEC-28). */
  serverVoice?: VozDelServidorDelBackend
}

/** Lo que se dice en un llamado o en la prueba. */
export interface VozDelLlamadoDelBackend {
  id: string
  text: string
  volume: number
  bell: boolean
  gender: 'female' | 'male'
  /** La voz del servidor con que se genera el audio (SPEC-64). */
  speaker?: string
  speed: number
}
