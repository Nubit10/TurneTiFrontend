/**
 * Las salas y sus televisores contra el Backend (SPEC-34, SPEC-43): traduce
 * `GET /rooms`, sus aparatos, el diseño y el contenido de cada televisor, y
 * `screen` de la foto del televisor, entre el Backend (en ingles) y los tipos
 * en español del panel y de `/tv`. Lo que muestra cada uno, en `que-muestra.ts`.
 *
 * TypeScript puro: sin red ni React. Contrato: `lib/contratos/salas.ts`.
 * Pruebas en `tests/salas-del-backend.test.mjs`.
 */
import { puestosDeLaSalaDesdeBackend, type PuestoDeLaSala } from '@/lib/admisiones/backend'
import type { ContenidoDelBackend, DisenoDelBackend, RegionDelBackend } from '@/lib/contratos/salas'
import { CONTENIDO_DE_FABRICA, DISENO_DE_FABRICA, SECCIONES, esDePublicidad, type ContenidoDelTelevisor, type DisenoDelTelevisor, type Region } from './diseno-del-televisor'

type Objeto = Record<string, unknown>
const esObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)
const texto = (valor: unknown): string | null => (typeof valor === 'string' && valor.trim() ? valor : null)
const ids = (valor: unknown): string[] => (Array.isArray(valor) ? valor.filter((v): v is string => typeof v === 'string' && v !== '') : [])
const entero = (valor: unknown): number | null => (typeof valor === 'number' && Number.isInteger(valor) ? valor : null)
const fecha = (valor: unknown): string | null => {
  const t = texto(valor)
  return t && !Number.isNaN(Date.parse(t)) ? t : null
}
const numero = (valor: unknown): number | null => (typeof valor === 'number' && Number.isFinite(valor) ? valor : null)

// --- Tipos del panel ----------------------------------------------------------------

/** Un aparato fisico del televisor (hasta 3, SPEC-43). */
export interface AparatoDelTelevisor {
  id: string
  nombre: string
  /** Dice el llamado en voz alta. */
  conVoz: boolean
  vinculadoEn: string | null
  /** Canal abierto AHORA. */
  enLinea: boolean
  ultimaConexion: string | null
  versionApp: string | null
  /** El equipo visto al vincular ("Chrome en Android TV"). */
  agente: string | null
  ip: string | null
}

export interface TelevisorDeLaSala {
  id: string
  salaId: string
  nombre: string
  posicion: number
  /** Para dictarlo. null = televisor viejo migrado: "Crear PIN". */
  pin: string | null
  /** Todo lo que muestra: consultorios y ventanillas (SPEC-73). */
  lugarIds: string[]
  /** Del mas viejo al mas nuevo. */
  aparatos: AparatoDelTelevisor[]
  aparatosConectados: number
  /** Tiene al menos un aparato. */
  vinculado: boolean
  /** Al menos un aparato con el canal abierto ahora. */
  enLinea: boolean
  /** La ultima conexion de cualquiera de sus aparatos. */
  ultimaConexion: string | null
  diseno: DisenoDelTelevisor
  contenido: ContenidoDelTelevisor
  /** Solo de publicidad (`adsOnly`, SPEC-38): Turnos escondido. */
  publicidad: boolean
  creadoEn: string | null
}

export interface Sala {
  id: string
  nombre: string
  piso: string | null
  posicion: number
  creadaEn: string | null
  televisores: TelevisorDeLaSala[]
  /** Puestos de admision (SPEC-39), por numero; los desactivados tambien. */
  puestos: PuestoDeLaSala[]
  /** Cuantas personas esperan hoy en admisiones de esta sala. */
  admisionesEsperando: number
}

/** Un consultorio o una ventanilla que ningun televisor muestra. */
export interface LugarSinTelevisor {
  id: string
  nombre: string
  numero: number | null
  esVentanilla: boolean
  servicio: string | null
  /** La sala de la ventanilla. */
  sala: string | null
  medicoDeHoy: string | null
}

/** `aplica` = hay algun televisor con aparato conectado. */
export interface AvisoSinTelevisor {
  aplica: boolean
  lugares: LugarSinTelevisor[]
}

/** "2 dispositivos · 1 conectado"; sin ninguno, "Sin dispositivos". */
export function textoDeAparatos(t: Pick<TelevisorDeLaSala, 'aparatos' | 'aparatosConectados'>): string {
  const n = t.aparatos.length
  if (n === 0) return 'Sin dispositivos'
  const conectados = t.aparatosConectados === 1 ? '1 conectado' : `${t.aparatosConectados} conectados`
  return `${n === 1 ? '1 dispositivo' : `${n} dispositivos`} · ${conectados}`
}

// --- Aparatos ---------------------------------------------------------------------------

/** Un aparato de `devices`; sin `id` se descarta. */
export function aparatoDesdeElBackend(valor: unknown, posicion = 0): AparatoDelTelevisor | null {
  if (!esObjeto(valor)) return null
  const id = texto(valor.id)
  if (!id) return null
  return {
    id,
    nombre: texto(valor.name) ?? `Dispositivo ${posicion + 1}`,
    conVoz: valor.voice !== false,
    vinculadoEn: fecha(valor.linkedAt),
    enLinea: valor.connected === true,
    ultimaConexion: fecha(valor.lastConnectionAt),
    versionApp: texto(valor.appVersion),
    agente: texto(valor.agent),
    ip: texto(valor.ip),
  }
}

export function aparatosDesdeElBackend(valor: unknown): AparatoDelTelevisor[] {
  if (!Array.isArray(valor)) return []
  return valor.map((a, i) => aparatoDesdeElBackend(a, i)).filter((a): a is AparatoDelTelevisor => a !== null)
}

/** `{ device, screen }` de `PATCH /screen-devices/:id`. */
export function aparatoRespondido(respuesta: unknown): { aparato: AparatoDelTelevisor | null; televisor: TelevisorDeLaSala | null } {
  if (!esObjeto(respuesta)) return { aparato: null, televisor: null }
  return { aparato: aparatoDesdeElBackend(respuesta.device), televisor: televisorDeLaSalaDesdeElBackend(respuesta.screen) }
}

/** La mas reciente de las fechas (ISO), o null. */
function laMasReciente(fechas: (string | null)[]): string | null {
  let mejor: string | null = null
  for (const f of fechas) if (f && (!mejor || Date.parse(f) > Date.parse(mejor))) mejor = f
  return mejor
}

// --- Orden y grupos ---------------------------------------------------------------------

const porNumero = (a: { numero: number | null; nombre: string }, b: { numero: number | null; nombre: string }) =>
  (a.numero ?? Number.MAX_SAFE_INTEGER) - (b.numero ?? Number.MAX_SAFE_INTEGER) || a.nombre.localeCompare(b.nombre, 'es', { numeric: true })

/** Agrupa por servicio (los sin servicio al final, "Sin servicio"), en el orden del nombre. */
export function agruparPorServicio<T extends { servicio: string | null; numero: number | null; nombre: string }>(lista: readonly T[]): { servicio: string; consultorios: T[] }[] {
  const grupos = new Map<string, T[]>()
  for (const c of lista) {
    const clave = c.servicio ?? ''
    grupos.set(clave, [...(grupos.get(clave) ?? []), c])
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'es')))
    .map(([servicio, consultorios]) => ({ servicio: servicio || 'Sin servicio', consultorios: [...consultorios].sort(porNumero) }))
}

// --- Diseño y contenido -----------------------------------------------------------------

const CLAVE_DEL_BACKEND = { turnos: 'queue', video: 'video', imagenes: 'images' } as const

function regionDesde(valor: unknown, deFabrica: Region): Region {
  if (!esObjeto(valor)) return { ...deFabrica }
  const x = entero(valor.x)
  const y = entero(valor.y)
  const w = entero(valor.w)
  const h = entero(valor.h)
  if (x === null || y === null || w === null || h === null) return { ...deFabrica }
  return { visible: valor.visible === true, x, y, w, h }
}

/**
 * El diseño del Backend; lo que falte o no sirva, de fabrica (el servidor
 * nunca manda null). Sin `showHeader`, con encabezado. Si llegaran las tres
 * escondidas, Turnos se ve (la pantalla no puede quedar vacia).
 */
export function disenoDesdeElBackend(valor: unknown): DisenoDelTelevisor {
  const crudo = esObjeto(valor) ? valor : {}
  const diseno = {
    ...Object.fromEntries(SECCIONES.map((clave) => [clave, regionDesde(crudo[CLAVE_DEL_BACKEND[clave]], DISENO_DE_FABRICA[clave])])),
    encabezado: crudo.showHeader !== false,
  } as unknown as DisenoDelTelevisor
  if (!SECCIONES.some((k) => diseno[k].visible)) diseno.turnos.visible = true
  return diseno
}

/** `adsOnly` del servidor; si no viene, Turnos escondido. */
const esDePublicidadSegun = (valor: Objeto, diseno: DisenoDelTelevisor): boolean =>
  typeof valor.adsOnly === 'boolean' ? valor.adsOnly : esDePublicidad(diseno)

const regionHacia = (r: Region): RegionDelBackend => ({ visible: r.visible, x: r.x, y: r.y, w: r.w, h: r.h })

/** Las TRES secciones, tambien las escondidas (el servidor las exige), y `showHeader`. */
export function disenoHaciaElBackend(diseno: DisenoDelTelevisor): DisenoDelBackend {
  return {
    queue: regionHacia(diseno.turnos),
    video: regionHacia(diseno.video),
    images: regionHacia(diseno.imagenes),
    showHeader: diseno.encabezado,
  }
}

const idsONulo = (valor: unknown): string[] | null => (valor === null || valor === undefined ? null : ids(valor))

export function contenidoDesdeElBackend(valor: unknown): ContenidoDelTelevisor {
  if (!esObjeto(valor)) return { ...CONTENIDO_DE_FABRICA }
  const segundos = entero(valor.slideSeconds)
  return {
    videoIds: idsONulo(valor.videoIds),
    imagenIds: idsONulo(valor.imageIds),
    segundosPorImagen: segundos !== null && segundos >= 3 && segundos <= 120 ? segundos : CONTENIDO_DE_FABRICA.segundosPorImagen,
    videoSinSonido: typeof valor.videoMuted === 'boolean' ? valor.videoMuted : CONTENIDO_DE_FABRICA.videoSinSonido,
  }
}

export function contenidoHaciaElBackend(contenido: ContenidoDelTelevisor): ContenidoDelBackend {
  return {
    videoIds: contenido.videoIds ? [...contenido.videoIds] : null,
    imageIds: contenido.imagenIds ? [...contenido.imagenIds] : null,
    slideSeconds: contenido.segundosPorImagen,
    videoMuted: contenido.videoSinSonido,
  }
}

// --- Salas y televisores -------------------------------------------------------------------

/** Un televisor de `GET /rooms`; sin `id` no se puede editar: se descarta. */
export function televisorDeLaSalaDesdeElBackend(valor: unknown, salaId = ''): TelevisorDeLaSala | null {
  if (!esObjeto(valor)) return null
  const id = texto(valor.id)
  if (!id) return null
  const diseno = disenoDesdeElBackend(valor.layout)
  const aparatos = aparatosDesdeElBackend(valor.devices)
  const conectados = entero(valor.connectedDevices) ?? aparatos.filter((a) => a.enLinea).length
  return {
    id,
    salaId: texto(valor.roomId) ?? salaId,
    nombre: texto(valor.name) ?? 'Televisor sin nombre',
    posicion: entero(valor.position) ?? 0,
    pin: texto(valor.pin),
    lugarIds: ids(valor.officeIds),
    aparatos,
    aparatosConectados: Math.max(0, conectados),
    vinculado: aparatos.length > 0,
    enLinea: conectados > 0,
    ultimaConexion: laMasReciente(aparatos.map((a) => a.ultimaConexion)),
    diseno,
    contenido: contenidoDesdeElBackend(valor.media),
    publicidad: esDePublicidadSegun(valor, diseno),
    creadoEn: fecha(valor.createdAt),
  }
}

const porPosicion = <T extends { posicion: number }>(a: T, b: T) => a.posicion - b.posicion

/** Una sala de `GET /rooms`; sin `id` o sin nombre se descarta. */
export function salaDesdeElBackend(valor: unknown): Sala | null {
  if (!esObjeto(valor)) return null
  const id = texto(valor.id)
  const nombre = texto(valor.name)
  if (!id || !nombre) return null
  const televisores = Array.isArray(valor.screens)
    ? valor.screens.map((t) => televisorDeLaSalaDesdeElBackend(t, id)).filter((t): t is TelevisorDeLaSala => t !== null)
    : []
  return {
    id,
    nombre,
    piso: texto(valor.floor)?.trim() ?? null,
    posicion: entero(valor.position) ?? 0,
    creadaEn: fecha(valor.createdAt),
    televisores: televisores.sort(porPosicion),
    puestos: puestosDeLaSalaDesdeBackend(valor.desks),
    admisionesEsperando: Math.max(0, entero(valor.admissionsWaiting) ?? 0),
  }
}

/** `GET /rooms` y `PUT /rooms/order`, en su orden. */
export function salasDesdeElBackend(respuesta: unknown): Sala[] {
  if (!esObjeto(respuesta) || !Array.isArray(respuesta.rooms)) return []
  return respuesta.rooms.map(salaDesdeElBackend).filter((s): s is Sala => s !== null).sort(porPosicion)
}

/** `{ room }` de crear, editar, reordenar televisores o el diseño de la sala. */
export function salaRespondida(respuesta: unknown): Sala | null {
  return esObjeto(respuesta) ? salaDesdeElBackend(respuesta.room) : null
}

/** `{ screen }` (y `pin`, al crear o cambiar el PIN). */
export function televisorRespondido(respuesta: unknown): { televisor: TelevisorDeLaSala | null; pin: string | null } {
  if (!esObjeto(respuesta)) return { televisor: null, pin: null }
  const televisor = televisorDeLaSalaDesdeElBackend(respuesta.screen)
  return { televisor, pin: texto(respuesta.pin) ?? televisor?.pin ?? null }
}

/** `GET /screens/uncovered-offices`. */
export function avisoDesdeElBackend(respuesta: unknown): AvisoSinTelevisor {
  if (!esObjeto(respuesta) || respuesta.applies !== true) return { aplica: false, lugares: [] }
  const lugares = Array.isArray(respuesta.offices)
    ? respuesta.offices.flatMap((c) => {
        if (!esObjeto(c)) return []
        const id = texto(c.id)
        const nombre = texto(c.name)
        return id && nombre
          ? [
              {
                id,
                nombre,
                numero: entero(c.number),
                esVentanilla: c.isDesk === true,
                servicio: texto(c.serviceName),
                sala: texto(c.roomName),
                medicoDeHoy: texto(c.doctorToday),
              },
            ]
          : []
      })
    : []
  return { aplica: true, lugares: lugares.sort((a, b) => Number(a.esVentanilla) - Number(b.esVentanilla) || porNumero(a, b)) }
}

// --- El televisor (`/tv`) ---------------------------------------------------------------------

export interface MedioDeLaPantalla {
  id: string
  url: string
  miniatura: string | null
  ancho: number
  alto: number
  duracion: number | null
  nombre: string
}

/** `screen` de `GET /screens/board`: quien es este televisor y como se pinta. */
export interface PantallaDelTelevisor {
  id: string
  nombre: string
  sala: string
  piso: string | null
  /** El aparato que pide la foto (SPEC-43); null = Backend viejo o vista previa. */
  aparato?: { id: string; nombre: string; conVoz: boolean } | null
  diseno: DisenoDelTelevisor
  /** Solo de publicidad: sin Turnos, sin aviso de llamado, sin campana ni voz. */
  publicidad: boolean
  videos: MedioDeLaPantalla[]
  imagenes: MedioDeLaPantalla[]
  segundosPorImagen: number
  videoSinSonido: boolean
}

function mediosDesde(valor: unknown): MedioDeLaPantalla[] {
  if (!Array.isArray(valor)) return []
  return valor.flatMap((m) => {
    if (!esObjeto(m)) return []
    const id = texto(m.id)
    const url = texto(m.url)
    if (!id || !url || !url.startsWith('https://')) return []
    const miniatura = texto(m.posterUrl)
    return [
      {
        id,
        url,
        miniatura: miniatura?.startsWith('https://') ? miniatura : null,
        ancho: numero(m.width) ?? 0,
        alto: numero(m.height) ?? 0,
        duracion: numero(m.duration),
        nombre: texto(m.name) ?? '',
      },
    ]
  })
}

/** Sin `screen` (Backend viejo o `/pantalla` del personal): `null`, se pinta como siempre. */
export function pantallaDelTelevisorDesdeElBackend(valor: unknown): PantallaDelTelevisor | null {
  if (!esObjeto(valor)) return null
  const id = texto(valor.id)
  if (!id) return null
  const media = esObjeto(valor.media) ? valor.media : {}
  const contenido = contenidoDesdeElBackend({ slideSeconds: media.slideSeconds, videoMuted: media.videoMuted })
  const diseno = disenoDesdeElBackend(valor.layout)
  const aparato = esObjeto(valor.device) ? valor.device : null
  const aparatoId = aparato ? texto(aparato.id) : null
  return {
    id,
    nombre: texto(valor.name) ?? 'Televisor',
    sala: texto(valor.roomName) ?? '',
    piso: texto(valor.floor),
    aparato: aparato && aparatoId ? { id: aparatoId, nombre: texto(aparato.name) ?? 'Dispositivo', conVoz: aparato.voice !== false } : null,
    diseno,
    publicidad: esDePublicidadSegun(valor, diseno),
    videos: mediosDesde(media.videos),
    imagenes: mediosDesde(media.images),
    segundosPorImagen: contenido.segundosPorImagen,
    videoSinSonido: contenido.videoSinSonido,
  }
}

/** El 201 de `POST /screens/link`: "TV entrada — Sala de espera (Piso 1)". */
export function vinculoDesdeElBackend(cuerpo: unknown): { nombre: string; sala: string | null; piso: string | null } {
  if (!esObjeto(cuerpo)) return { nombre: 'Televisor', sala: null, piso: null }
  return { nombre: texto(cuerpo.name) ?? 'Televisor', sala: texto(cuerpo.roomName), piso: texto(cuerpo.floor) }
}
