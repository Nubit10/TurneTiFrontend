/**
 * La voz del llamado contra el Backend (SPEC-26): traduce los ajustes, las
 * vistas previas y lo que se dice en cada llamado, y decide que llamados de la
 * foto se dan por dichos.
 *
 * TypeScript puro: sin red ni React. Contrato: `lib/contratos/voz-del-llamado.ts`.
 * Pruebas en `tests/voz-del-backend.test.mjs`.
 */
import type {
  AjustesDeVozDelBackend,
  PiezaDeVozDelBackend,
  VozDelLlamadoDelBackend,
} from '@/lib/contratos/voz-del-llamado'

type Objeto = Record<string, unknown>
const esObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)
const texto = (valor: unknown): string | null => (typeof valor === 'string' && valor.trim() ? valor : null)
const numero = (valor: unknown, min: number, max: number, siNo: number) =>
  typeof valor === 'number' && Number.isFinite(valor) ? Math.min(max, Math.max(min, valor)) : siNo

// --- Piezas ----------------------------------------------------------------------------

export const PIEZAS_DE_VOZ = ['nombre', 'consultorio', 'servicio', 'medico', 'programa', 'especialidad'] as const
export type PiezaDeVoz = (typeof PIEZAS_DE_VOZ)[number]

const PIEZA_DESDE: Record<PiezaDeVozDelBackend, PiezaDeVoz> = {
  patient: 'nombre',
  office: 'consultorio',
  service: 'servicio',
  professional: 'medico',
  program: 'programa',
  specialty: 'especialidad',
}
const PIEZA_HACIA = Object.fromEntries(Object.entries(PIEZA_DESDE).map(([fuera, dentro]) => [dentro, fuera])) as Record<PiezaDeVoz, PiezaDeVozDelBackend>

export const NOMBRE_DE_LA_PIEZA: Record<PiezaDeVoz, string> = {
  nombre: 'Nombre del paciente',
  consultorio: 'Consultorio',
  servicio: 'Servicio',
  medico: 'Médico',
  programa: 'Programa',
  especialidad: 'Especialidad',
}

/** Las del codigo del turno (SPEC-48): en su lugar se dice el nombre, como hace el Backend desde su fase 2. */
const PIEZAS_DEL_CODIGO: readonly unknown[] = ['code', 'number']

/** En orden y sin repetir; lo desconocido se descarta. */
function piezasDesde(valor: unknown): PiezaDeVoz[] {
  if (!Array.isArray(valor)) return []
  const leidas: PiezaDeVoz[] = []
  for (const crudo of valor) {
    const conocida = typeof crudo === 'string' && crudo in PIEZA_DESDE ? PIEZA_DESDE[crudo as PiezaDeVozDelBackend] : null
    const pieza = PIEZAS_DEL_CODIGO.includes(crudo) ? 'nombre' : conocida
    if (pieza && !leidas.includes(pieza)) leidas.push(pieza)
  }
  return leidas
}

/** Las de `pieceOptions` que aun no estan en la lista: las que ofrece el boton "+". */
export function piezasQueFaltan(piezas: PiezaDeVoz[], opciones: PiezaDeVoz[]): PiezaDeVoz[] {
  return opciones.filter((opcion) => !piezas.includes(opcion))
}

/** Sube (-1) o baja (+1) una pieza; fuera de rango, la misma lista. */
export function moverPieza(piezas: PiezaDeVoz[], indice: number, paso: -1 | 1): PiezaDeVoz[] {
  const destino = indice + paso
  if (indice < 0 || indice >= piezas.length || destino < 0 || destino >= piezas.length) return piezas
  const nuevas = [...piezas]
  ;[nuevas[indice], nuevas[destino]] = [nuevas[destino], nuevas[indice]]
  return nuevas
}

/** Quita una pieza, salvo la ultima: siempre se dice al menos una. */
export function quitarPieza(piezas: PiezaDeVoz[], pieza: PiezaDeVoz): PiezaDeVoz[] {
  return piezas.length <= 1 ? piezas : piezas.filter((p) => p !== pieza)
}

// --- Ajustes -----------------------------------------------------------------------------

export type GeneroDeLaVoz = 'mujer' | 'hombre'

export interface AjustesDeVoz {
  activa: boolean
  piezas: PiezaDeVoz[]
  formatoNombre: 'corto' | 'completo'
  velocidad: number
  volumen: number
  campana: boolean
  genero: GeneroDeLaVoz
  /** El `id` de una de las voces del servidor (SPEC-64); `null` = la primera de su genero. */
  vozElegida: string | null
  /** Con {number}. Vacia = la de partida. */
  fraseDelConsultorio: string
  /** servicioId -> frase. */
  frasePorServicio: Record<string, string>
  /** consultorioId -> "7" o "ruta materna". */
  consultorioDicho: Record<string, string>
}

export interface VistasPrevias {
  ejemplo: string
  porServicio: Record<string, string>
  porConsultorio: Record<string, string>
}

/** Una voz del servidor, como se ofrece en Ajustes. */
export interface VozParaElegir {
  id: string
  nombre: string
  genero: GeneroDeLaVoz
  detalle: string
}

/** `serverVoice` (SPEC-28): solo de lectura, nunca se manda de vuelta. */
export interface VozDelServidorDisponible {
  disponible: boolean
  formato: 'mp3' | 'opus' | 'wav' | null
  generos: GeneroDeLaVoz[]
  /** Las que se pueden elegir (SPEC-64); vacia si solo distingue el genero. */
  voces: VozParaElegir[]
}

export interface LecturaDeLaVoz {
  ajustes: AjustesDeVoz
  version: number
  opciones: PiezaDeVoz[]
  vistas: VistasPrevias
  /** `null` si el Backend no lo dice (version anterior a su SPEC-23). */
  vozDelServidor: VozDelServidorDisponible | null
}

const FORMATOS_DEL_AUDIO = ['mp3', 'opus', 'wav'] as const

function vocesParaElegir(valor: unknown): VozParaElegir[] {
  if (!Array.isArray(valor)) return []
  return valor.filter(esObjeto).flatMap((v) => {
    const id = texto(v.id)
    const nombre = texto(v.name)
    return id && nombre ? [{ id, nombre, genero: v.gender === 'male' ? ('hombre' as const) : ('mujer' as const), detalle: texto(v.description) ?? '' }] : []
  })
}

/** La voz que se va a oir: la elegida o, sin elegir, la primera de su genero. */
export function vozQueSuena(ajustes: Pick<AjustesDeVoz, 'genero' | 'vozElegida'>, voces: readonly VozParaElegir[]): VozParaElegir | null {
  return voces.find(({ id }) => id === ajustes.vozElegida) ?? voces.find(({ genero }) => genero === ajustes.genero) ?? null
}

export function vozDelServidorDisponibleDesde(valor: unknown): VozDelServidorDisponible | null {
  if (!esObjeto(valor)) return null
  const formato = FORMATOS_DEL_AUDIO.find((f) => f === valor.format) ?? null
  const generos = Array.isArray(valor.genders)
    ? [...new Set(valor.genders.flatMap((g): GeneroDeLaVoz[] => (g === 'female' ? ['mujer'] : g === 'male' ? ['hombre'] : [])))]
    : []
  return { disponible: valor.available === true, formato, generos, voces: vocesParaElegir(valor.speakers) }
}

/** Fuera de esto las voces del servidor repiten o se comen palabras (SPEC-53 del Backend). */
export const VELOCIDAD_MINIMA = 0.7
export const VELOCIDAD_MAXIMA = 1.5
export const LARGO_MAXIMO_DE_FRASE = 80
export const LARGO_MAXIMO_DEL_CONSULTORIO = 40
export const FRASE_DE_PARTIDA = 'consultorio número {number}'

/** La de partida del Backend, mientras llega la primera lectura. */
export const AJUSTES_DE_PARTIDA: AjustesDeVoz = {
  activa: true,
  piezas: ['nombre', 'consultorio'],
  formatoNombre: 'corto',
  velocidad: 1,
  volumen: 1,
  campana: false,
  genero: 'mujer',
  vozElegida: null,
  fraseDelConsultorio: FRASE_DE_PARTIDA,
  frasePorServicio: {},
  consultorioDicho: {},
}

function textos(valor: unknown): Record<string, string> {
  if (!esObjeto(valor)) return {}
  return Object.fromEntries(Object.entries(valor).filter((par): par is [string, string] => typeof par[1] === 'string'))
}

export function vistasDesdeElBackend(valor: unknown): VistasPrevias {
  if (!esObjeto(valor)) return { ejemplo: '', porServicio: {}, porConsultorio: {} }
  return { ejemplo: texto(valor.example) ?? '', porServicio: textos(valor.byService), porConsultorio: textos(valor.byOffice) }
}

/** `GET`/`PUT /settings/voice`. Sin piezas validas, las de partida. */
export function vozDesdeElBackend(respuesta: unknown): LecturaDeLaVoz {
  const r = esObjeto(respuesta) ? respuesta : {}
  const piezas = piezasDesde(r.pieces)
  const opciones = piezasDesde(r.pieceOptions)
  return {
    ajustes: {
      activa: r.enabled !== false,
      piezas: piezas.length ? piezas : [...AJUSTES_DE_PARTIDA.piezas],
      formatoNombre: r.nameFormat === 'full' ? 'completo' : 'corto',
      velocidad: numero(r.speed, VELOCIDAD_MINIMA, VELOCIDAD_MAXIMA, 1),
      volumen: numero(r.volume, 0, 1, 1),
      campana: r.bell === true,
      genero: r.gender === 'male' ? 'hombre' : 'mujer',
      vozElegida: texto(r.speaker),
      fraseDelConsultorio: typeof r.officePhrase === 'string' ? r.officePhrase : FRASE_DE_PARTIDA,
      frasePorServicio: textos(r.officePhraseByService),
      consultorioDicho: textos(r.officeSaidAs),
    },
    version: typeof r.version === 'number' ? r.version : 0,
    opciones: opciones.length ? opciones : [...PIEZAS_DE_VOZ],
    vistas: vistasDesdeElBackend(r.previews),
    vozDelServidor: vozDelServidorDisponibleDesde(r.serverVoice),
  }
}

/** Solo lo que dice algo: una frase o un consultorio en blanco no se manda. */
function sinVacios(registro: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(registro)
      .map(([id, valor]) => [id, valor.trim()] as const)
      .filter(([, valor]) => valor !== ''),
  )
}

/** El cuerpo de `preview`, `test` y (con `version`) del `PUT`. */
export function vozHaciaElBackend(ajustes: AjustesDeVoz): AjustesDeVozDelBackend {
  return {
    enabled: ajustes.activa,
    pieces: ajustes.piezas.map((pieza) => PIEZA_HACIA[pieza]),
    nameFormat: ajustes.formatoNombre === 'completo' ? 'full' : 'short',
    speed: ajustes.velocidad,
    volume: ajustes.volumen,
    bell: ajustes.campana,
    gender: ajustes.genero === 'hombre' ? 'male' : 'female',
    // Solo si hay una elegida: un Backend sin voces para elegir rechaza el campo.
    ...(ajustes.vozElegida ? { speaker: ajustes.vozElegida } : {}),
    officePhrase: ajustes.fraseDelConsultorio.trim(),
    officePhraseByService: sinVacios(ajustes.frasePorServicio),
    officeSaidAs: sinVacios(ajustes.consultorioDicho),
  }
}

/** Lo que el Backend rechazaria, dicho antes de enviar; `null` si esta bien. */
export function errorDeLaVoz(ajustes: AjustesDeVoz): string | null {
  if (ajustes.piezas.length === 0) return 'Elige al menos un dato para decir.'
  if (ajustes.fraseDelConsultorio.trim().length > LARGO_MAXIMO_DE_FRASE) return `La frase del consultorio admite hasta ${LARGO_MAXIMO_DE_FRASE} caracteres.`
  if (Object.values(ajustes.frasePorServicio).some((f) => f.trim().length > LARGO_MAXIMO_DE_FRASE))
    return `La frase de cada servicio admite hasta ${LARGO_MAXIMO_DE_FRASE} caracteres.`
  if (Object.values(ajustes.consultorioDicho).some((c) => c.trim().length > LARGO_MAXIMO_DEL_CONSULTORIO))
    return `Cada consultorio se dice con hasta ${LARGO_MAXIMO_DEL_CONSULTORIO} caracteres.`
  return null
}

// --- Lo que se dice --------------------------------------------------------------------

export interface VozDelServidor {
  id: string
  /** Puede traer el nombre del paciente: no se guarda ni se registra. */
  texto: string
  volumen: number
  campana: boolean
  genero: GeneroDeLaVoz
  velocidad: number
}

/** `voice` de `ticket.called` o de `voice.test`. Sin `id` o sin texto, nada que decir. */
export function vozDelServidorDesde(valor: unknown): VozDelServidor | null {
  if (!esObjeto(valor)) return null
  const v = valor as Partial<Record<keyof VozDelLlamadoDelBackend, unknown>>
  const id = texto(v.id)
  const dicho = texto(v.text)
  if (!id || !dicho) return null
  return {
    id,
    texto: dicho,
    volumen: numero(v.volume, 0, 1, 1),
    campana: v.bell === true,
    genero: v.gender === 'male' ? 'hombre' : 'mujer',
    velocidad: numero(v.speed, VELOCIDAD_MINIMA, VELOCIDAD_MAXIMA, 1),
  }
}

/** Lo que espera un llamado en la cola antes de descartarse por viejo. */
export const MS_VIGENCIA_DE_LA_VOZ = 20_000

/**
 * Los `voiceId` de la foto que se dan por dichos: los de llamados de hace mas
 * de 20 s (o sin hora). Uno de hace segundos puede tener su evento en camino,
 * con el texto que la foto no trae: ese no se marca, para que suene.
 */
export function vocesDeLaFotoParaDarPorDichas(casillas: { vozId?: string | null; horaLlamado?: string | null }[], ahoraMs: number): string[] {
  return casillas.flatMap((c) => {
    if (!c.vozId) return []
    const hora = c.horaLlamado ? Date.parse(c.horaLlamado) : Number.NaN
    const reciente = Number.isFinite(hora) && ahoraMs - hora < MS_VIGENCIA_DE_LA_VOZ
    return reciente ? [] : [c.vozId]
  })
}
