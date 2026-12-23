/**
 * Las salas y sus televisores contra el Backend (SPEC-34, SPEC-43): traduce
 * `GET /rooms`, lo que muestra cada televisor, sus aparatos, los consultorios
 * de cada sala, la columna "Servicio", el diseño y el contenido de cada
 * televisor, y `screen` de la foto del televisor, entre el Backend (en ingles)
 * y los tipos en español del panel y de `/tv`.
 *
 * TypeScript puro: sin red ni React. Contrato: `lib/contratos/salas.ts`.
 * Pruebas en `tests/salas-del-backend.test.mjs`.
 */
import { puestosDeLaSalaDesdeBackend, type PuestoDeLaSala } from '@/lib/admisiones/backend'
import type {
  MuestraDelTelevisorDelBackend,
  MuestraEnConsultorioDelBackend,
  PresentacionDelBackend,
} from '@/lib/contratos/cobertura-de-televisor'
import type { ContenidoDelBackend, DisenoDelBackend, LoQueMuestraElTelevisorDelBackend, RegionDelBackend } from '@/lib/contratos/salas'
import type { LoQueMuestraElServicio, LoQueMuestraEnConsultorio } from '@/lib/turnos/columnas-cartelera'
import type { PresentacionDeGrupo } from './grupos/presentacion'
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

export type PresentacionDelTelevisor = PresentacionDeGrupo

// --- Tipos del panel ----------------------------------------------------------------

/** 'sala' = los consultorios de su sala (de fabrica); 'consultorios' = los elegidos; 'todo' = todos los del negocio; 'ninguno' = solo admisiones. */
export type LoQueMuestraElTelevisor = 'sala' | 'consultorios' | 'todo' | 'ninguno'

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
  muestra: LoQueMuestraElTelevisor
  /** Solo con `muestra: 'consultorios'`. */
  consultorioIds: string[]
  /** Muestra las ventanillas de admisiones de su sala (SPEC-47; de fabrica, si). */
  admisiones: boolean
  /** Del mas viejo al mas nuevo. */
  aparatos: AparatoDelTelevisor[]
  aparatosConectados: number
  /** Tiene al menos un aparato. */
  vinculado: boolean
  /** Al menos un aparato con el canal abierto ahora. */
  enLinea: boolean
  /** La ultima conexion de cualquiera de sus aparatos. */
  ultimaConexion: string | null
  presentacion: PresentacionDelTelevisor | null
  diseno: DisenoDelTelevisor
  contenido: ContenidoDelTelevisor
  /** Solo de publicidad (`adsOnly`, SPEC-38): Turnos escondido. */
  publicidad: boolean
  creadoEn: string | null
}

/** Un consultorio de la sala (sin los puestos de admision). */
export interface ConsultorioDeLaSala {
  id: string
  nombre: string
  numero: number | null
  servicioId: string | null
  servicio: string | null
  activo: boolean
}

export interface Sala {
  id: string
  nombre: string
  piso: string | null
  posicion: number
  creadaEn: string | null
  televisores: TelevisorDeLaSala[]
  /** Los consultorios de la sala, por numero. */
  consultorios: ConsultorioDeLaSala[]
  /** Puestos de admision (SPEC-39), por numero; los desactivados tambien. */
  puestos: PuestoDeLaSala[]
  /** Cuantas personas esperan hoy en admisiones de esta sala. */
  admisionesEsperando: number
}

export interface ConsultorioSinTelevisor {
  id: string
  nombre: string
  numero: number | null
  servicio: string | null
  salaId: string | null
  medicoDeHoy: string | null
}

/** `aplica` = hay algun televisor con aparato conectado. */
export interface AvisoDeConsultoriosSinTelevisor {
  aplica: boolean
  consultorios: ConsultorioSinTelevisor[]
}

// --- Lo que muestra ----------------------------------------------------------------------

const MUESTRA_DEL_TELEVISOR_DESDE: Record<LoQueMuestraElTelevisorDelBackend, LoQueMuestraElTelevisor> = { room: 'sala', offices: 'consultorios', all: 'todo', none: 'ninguno' }
const MUESTRA_DEL_TELEVISOR_HACIA: Record<LoQueMuestraElTelevisor, LoQueMuestraElTelevisorDelBackend> = { sala: 'room', consultorios: 'offices', todo: 'all', ninguno: 'none' }

/** Lo que no se entiende = 'sala', el de fabrica. */
export function loQueMuestraDesdeElBackend(valor: unknown): LoQueMuestraElTelevisor {
  return typeof valor === 'string' && valor in MUESTRA_DEL_TELEVISOR_DESDE ? MUESTRA_DEL_TELEVISOR_DESDE[valor as LoQueMuestraElTelevisorDelBackend] : 'sala'
}

/** Lo que muestra el televisor, como va en el POST y en el PATCH: `officeIds` solo con 'consultorios'. */
export function cuerpoDeLoQueMuestra(muestra: LoQueMuestraElTelevisor, consultorioIds: readonly string[] = [], admisiones = true) {
  const comun = { show: MUESTRA_DEL_TELEVISOR_HACIA[muestra], showAdmissions: admisiones }
  return muestra === 'consultorios' ? { ...comun, officeIds: [...new Set(consultorioIds)] } : comun
}

export const NI_CONSULTORIOS_NI_ADMISIONES = 'El televisor tiene que mostrar consultorios, admisiones o las dos cosas.'

/** Lo que impide guardar; null = se puede. */
export function problemaDeLoQueMuestra(muestra: LoQueMuestraElTelevisor, consultorioIds: readonly string[], admisiones = true): string | null {
  if (muestra === 'ninguno' && !admisiones) return NI_CONSULTORIOS_NI_ADMISIONES
  return muestra === 'consultorios' && consultorioIds.length === 0 ? 'Elige al menos un consultorio, o cambia a «Los consultorios de su sala».' : null
}

/** Lo que un televisor tiene guardado, para no agregarle despues lo que no tiene (SPEC-50). */
export interface LoQueTiene {
  consultorios: boolean
  admisiones: boolean
}

export const loQueTiene = (t: { muestra: LoQueMuestraElTelevisor; admisiones: boolean }): LoQueTiene => ({ consultorios: t.muestra !== 'ninguno', admisiones: t.admisiones })

/**
 * "Copiar de otro televisor": lo que muestra el otro, sin agregarle a este lo
 * que no tiene. `null` = no comparten nada y no se copia.
 */
export function copiarLoQueMuestra(
  otro: { muestra: LoQueMuestraElTelevisor; consultorioIds: readonly string[]; admisiones: boolean },
  tiene: LoQueTiene,
): { muestra: LoQueMuestraElTelevisor; consultorioIds: string[]; admisiones: boolean } | null {
  const muestra = tiene.consultorios ? otro.muestra : 'ninguno'
  const admisiones = tiene.admisiones && otro.admisiones
  if (muestra === 'ninguno' && !admisiones) return null
  return { muestra, consultorioIds: muestra === 'consultorios' ? [...otro.consultorioIds] : [], admisiones }
}

/**
 * "Consultorios de la sala", "Admisiones", "Consultorios y admisiones",
 * "2 consultorios elegidos y admisiones"... Dice siempre lo que el televisor
 * TIENE, aunque la sala aun no tenga consultorios o ventanillas: eso va entre
 * parentesis (SPEC-50).
 */
export function loQueMuestraEnPalabras(
  muestra: LoQueMuestraElTelevisor,
  consultorioIds: readonly string[],
  sala: { consultorios: readonly unknown[]; puestos: readonly { activo: boolean }[] } | null | undefined,
  admisiones = true,
): string {
  const falta = [
    ...(muestra === 'sala' && !sala?.consultorios.length ? ['consultorios'] : []),
    ...(admisiones && !sala?.puestos.some((p) => p.activo) ? ['ventanillas'] : []),
  ]
  const nota = falta.length ? ` (la sala no tiene ${falta.join(' ni ')})` : ''
  if (muestra === 'ninguno') return `Admisiones${nota}`
  const elegidos = consultorioIds.length === 1 ? '1 consultorio elegido' : `${consultorioIds.length} consultorios elegidos`
  const cuales = { todo: 'Todos los consultorios', consultorios: elegidos, sala: admisiones ? 'Consultorios' : 'Consultorios de la sala' }[muestra]
  return `${cuales}${admisiones ? ' y admisiones' : ''}${nota}`
}

/**
 * Los consultorios que salen en un televisor con esa eleccion (SPEC-52): a esos,
 * y solo a esos, se les puede poner una excepcion en «Columna Servicio».
 */
export function consultoriosQueMuestra(
  muestra: LoQueMuestraElTelevisor,
  elegidos: readonly string[],
  sala: { consultorios: readonly { id: string }[] } | null | undefined,
  todos: readonly { id: string }[],
): Set<string> {
  if (muestra === 'ninguno') return new Set()
  if (muestra === 'consultorios') return new Set(elegidos)
  return new Set((muestra === 'todo' ? todos : (sala?.consultorios ?? [])).map((c) => c.id))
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

// --- Consultorios de la sala -----------------------------------------------------------------

function consultorioDeLaSalaDesde(valor: unknown): ConsultorioDeLaSala | null {
  if (!esObjeto(valor)) return null
  const id = texto(valor.id)
  const nombre = texto(valor.name)
  if (!id || !nombre) return null
  return { id, nombre, numero: entero(valor.number), servicioId: texto(valor.serviceId), servicio: texto(valor.serviceName), activo: valor.isActive !== false }
}

const porNumero = (a: { numero: number | null; nombre: string }, b: { numero: number | null; nombre: string }) =>
  (a.numero ?? Number.MAX_SAFE_INTEGER) - (b.numero ?? Number.MAX_SAFE_INTEGER) || a.nombre.localeCompare(b.nombre, 'es', { numeric: true })

export function consultoriosDeLaSalaDesdeElBackend(valor: unknown): ConsultorioDeLaSala[] {
  if (!Array.isArray(valor)) return []
  return valor.map(consultorioDeLaSalaDesde).filter((c): c is ConsultorioDeLaSala => c !== null).sort(porNumero)
}

/** La sala de cada consultorio, segun `GET /rooms`. */
export function salaDeCadaConsultorio(salas: readonly Pick<Sala, 'id' | 'nombre' | 'consultorios'>[]): Map<string, { id: string; nombre: string }> {
  const mapa = new Map<string, { id: string; nombre: string }>()
  for (const s of salas) for (const c of s.consultorios) mapa.set(c.id, { id: s.id, nombre: s.nombre })
  return mapa
}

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

// --- Columna "Servicio" ----------------------------------------------------------------

const MUESTRA_DESDE: Record<MuestraEnConsultorioDelBackend, LoQueMuestraEnConsultorio> = {
  service: 'servicio',
  program: 'programa',
  specialty: 'especialidad',
  programOrSpecialty: 'programaOEspecialidad',
}

const MUESTRA_HACIA: Record<LoQueMuestraEnConsultorio, MuestraEnConsultorioDelBackend> = {
  servicio: 'service',
  programa: 'program',
  especialidad: 'specialty',
  programaOEspecialidad: 'programOrSpecialty',
}

const muestraEnConsultorio = (valor: unknown): LoQueMuestraEnConsultorio | null =>
  typeof valor === 'string' && valor in MUESTRA_DESDE ? MUESTRA_DESDE[valor as MuestraEnConsultorioDelBackend] : null

/** `null`, `{}` o lo que no sirve = como la general de Ajustes. */
export function presentacionDesdeElBackend(valor: unknown): PresentacionDelTelevisor | null {
  if (!esObjeto(valor)) return null
  const general = muestraEnConsultorio(valor.show)
  const muestra = general && general !== 'servicio' ? (general as LoQueMuestraElServicio) : undefined
  const excepciones: Record<string, LoQueMuestraEnConsultorio> = {}
  if (esObjeto(valor.showByOffice)) {
    for (const [consultorio, crudo] of Object.entries(valor.showByOffice)) {
      const una = muestraEnConsultorio(crudo)
      if (consultorio && una) excepciones[consultorio] = una
    }
  }
  const hayExcepciones = Object.keys(excepciones).length > 0
  if (!muestra && !hayExcepciones) return null
  return { ...(muestra ? { muestra } : {}), ...(hayExcepciones ? { muestraPorConsultorio: excepciones } : {}) }
}

/** Lo que se manda: `null` vuelve a la general. */
export function presentacionHaciaElBackend(presentacion: PresentacionDelTelevisor | null): PresentacionDelBackend | null {
  if (!presentacion) return null
  const show = presentacion.muestra ? (MUESTRA_HACIA[presentacion.muestra] as MuestraDelTelevisorDelBackend) : undefined
  const excepciones = Object.entries(presentacion.muestraPorConsultorio ?? {})
  if (!show && excepciones.length === 0) return null
  return {
    ...(show ? { show } : {}),
    ...(excepciones.length ? { showByOffice: Object.fromEntries(excepciones.map(([id, m]) => [id, MUESTRA_HACIA[m]])) } : {}),
  }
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
  const muestra = loQueMuestraDesdeElBackend(valor.show)
  const aparatos = aparatosDesdeElBackend(valor.devices)
  const conectados = entero(valor.connectedDevices) ?? aparatos.filter((a) => a.enLinea).length
  return {
    id,
    salaId: texto(valor.roomId) ?? salaId,
    nombre: texto(valor.name) ?? 'Televisor sin nombre',
    posicion: entero(valor.position) ?? 0,
    pin: texto(valor.pin),
    muestra,
    consultorioIds: muestra === 'consultorios' ? ids(valor.officeIds) : [],
    admisiones: valor.showAdmissions !== false,
    aparatos,
    aparatosConectados: Math.max(0, conectados),
    vinculado: aparatos.length > 0,
    enLinea: conectados > 0,
    ultimaConexion: laMasReciente(aparatos.map((a) => a.ultimaConexion)),
    presentacion: presentacionDesdeElBackend(valor.presentation),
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
    consultorios: consultoriosDeLaSalaDesdeElBackend(valor.offices),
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
export function avisoDesdeElBackend(respuesta: unknown): AvisoDeConsultoriosSinTelevisor {
  if (!esObjeto(respuesta) || respuesta.applies !== true) return { aplica: false, consultorios: [] }
  const consultorios = Array.isArray(respuesta.offices)
    ? respuesta.offices.flatMap((c) => {
        if (!esObjeto(c)) return []
        const id = texto(c.id)
        const nombre = texto(c.name)
        return id && nombre
          ? [{ id, nombre, numero: entero(c.number), servicio: texto(c.serviceName), salaId: texto(c.roomId), medicoDeHoy: texto(c.doctorToday) }]
          : []
      })
    : []
  return { aplica: true, consultorios: consultorios.sort(porNumero) }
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
