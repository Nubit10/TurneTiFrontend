/**
 * La VOZ del llamado: que se dice en el televisor cuando el medico llama.
 *
 * POR QUE VUELVE LA VOZ (ver la historia en `anuncio.ts`). Se habia quitado
 * por dos problemas: la cola de locuciones crecia y anunciaba turnos que ya
 * habian cambiado, y en equipos sin voz en español quedaba mudo. Ahora el
 * audio lo genera el SERVIDOR con una sola voz fija (Piper, `lib/voz/`), la
 * misma en todas las salas, y el televisor descarta lo viejo (`cola-de-voz.ts`)
 * y cae a la campana si no hay voz y el sonido de aviso esta encendido.
 *
 * Esto es puro: arma el texto segun Ajustes. No sabe de audio, ni de React,
 * ni de la base.
 */
import { z } from 'zod'
import { claveDeCasilla } from './casillas'
import { esDeOdontologia, normalizar, partesDeConsultorio } from './nombre-consultorio'
import { conTildeDeNombre } from './tildes-de-nombres'
import type { CasillaPantalla } from './types'

// "programa" y "especialidad" van al final: una voz guardada antes no los trae, asi que nacen sin decirse.
export const CAMPOS_VOZ = ['nombre', 'codigo', 'consultorio', 'servicio', 'medico', 'programa', 'especialidad'] as const
export type CampoVoz = (typeof CAMPOS_VOZ)[number]

export const FORMATOS_NOMBRE = ['corto', 'completo'] as const
export type FormatoNombre = (typeof FORMATOS_NOMBRE)[number]

/** Con que voz se dice: la elige el administrador y vale para todas las salas. */
export const GENEROS_VOZ = ['mujer', 'hombre'] as const
export type GeneroVoz = (typeof GENEROS_VOZ)[number]

export function esGeneroVoz(valor: unknown): valor is GeneroVoz {
  return GENEROS_VOZ.some((genero) => genero === valor)
}

export const VELOCIDAD_MINIMA = 0.6
export const VELOCIDAD_MAXIMA = 1.6

/**
 * Las dos alas que tienen frase propia para el destino. "Consulta externa" es
 * todo consultorio que no es de odontologia (PYM, CRONICOS, etc.).
 */
export const ALAS_DEL_CONSULTORIO = ['consultaExterna', 'odontologia'] as const
export type AlaDelConsultorio = (typeof ALAS_DEL_CONSULTORIO)[number]

/** Decision del hospital: odontologia es otra ala y se nombra, ademas del numero de la puerta. */
export const FRASE_POR_DEFECTO: Record<AlaDelConsultorio, string> = {
  consultaExterna: 'consultorio número {numero}',
  odontologia: 'consultorio número {numero}, odontología',
}

export const LARGO_MAXIMO_DE_FRASE = 80

/**
 * El texto va a un TTS: un salto de linea o un caracter invisible lo corta o
 * lo hace leer basura. Idempotente a proposito: el servidor recibe la frase ya
 * saneada por el schema y el televisor la sanea de nuevo al hablar, y ambos
 * deben producir el mismo texto o falla la cache de audio.
 */
export function sanearFrase(texto: string): string {
  return texto.replace(/[\p{Cc}\p{Cf}]/gu, ' ').split(/\s+/).filter(Boolean).join(' ')
}

// Vacia se guarda vacia (no se reemplaza): asi sigue al defecto si el hospital lo cambia.
const fraseDelDestinoSchema = (ala: AlaDelConsultorio) =>
  z
    .string()
    .max(LARGO_MAXIMO_DE_FRASE, `La frase admite hasta ${LARGO_MAXIMO_DE_FRASE} caracteres.`)
    .transform(sanearFrase)
    .default(FRASE_POR_DEFECTO[ala])

export const LARGO_MAXIMO_DEL_CONSULTORIO_DICHO = 40
const MAXIMO_DE_CONSULTORIOS_DICHOS = 300

/** Como se dice cada consultorio, por `moduloId`: un numero o un texto ("ruta materna"). */
const consultorioDichoSchema = z
  .record(
    z.string().max(64),
    z
      .string()
      .max(LARGO_MAXIMO_DEL_CONSULTORIO_DICHO, `El consultorio se dice con hasta ${LARGO_MAXIMO_DEL_CONSULTORIO_DICHO} caracteres.`)
      .transform(sanearFrase),
  )
  .refine((dichos) => Object.keys(dichos).length <= MAXIMO_DE_CONSULTORIOS_DICHOS, 'Hay demasiados consultorios configurados.')

/** Una lista de datos que se dicen, en orden y sin repetir: la de cada ala y la global de antes. */
const piezasSchema = z
  .array(z.enum(CAMPOS_VOZ, { error: 'Ese dato no se puede decir en la voz.' }))
  .min(1, 'Elige al menos un dato para la voz.')
  .max(CAMPOS_VOZ.length)
  .refine((campos) => new Set(campos).size === campos.length, 'Cada dato puede ir una sola vez.')

const vozGuardadaSchema = z.object({
  activa: z.boolean(),
  // La lista de antes, igual para las dos alas. Con `piezasPorAla` ya no manda:
  // se guarda como copia de consulta externa para que un despliegue revertido
  // siga diciendo algo sensato en vez de caer a la voz inicial.
  campos: piezasSchema,
  formatoNombre: z.enum(FORMATOS_NOMBRE),
  velocidad: z.number().min(VELOCIDAD_MINIMA).max(VELOCIDAD_MAXIMA),
  volumen: z.number().min(0).max(1),
  // El "tin tin" solo suena si el administrador lo enciende. El `campanaAntes`
  // de antes ya no se lee: una voz guardada con el queda con el aviso apagado.
  sonidoDeAviso: z.boolean().default(false),
  // Con valor por defecto: una voz guardada antes de existir el genero sigue valiendo entera.
  genero: z.enum(GENEROS_VOZ).default('mujer'),
  // Con valor por defecto: una voz guardada antes de las frases sigue valiendo entera.
  plantillaConsultaExterna: fraseDelDestinoSchema('consultaExterna'),
  plantillaOdontologia: fraseDelDestinoSchema('odontologia'),
  // Opcional: una voz guardada antes no la trae y cada ala lee `campos` (`piezasDelAla`).
  // El texto de la pieza "consultorio" de cada ala es su plantilla de arriba.
  piezasPorAla: z.object({ consultaExterna: piezasSchema, odontologia: piezasSchema }).optional(),
  // Opcional: una voz guardada antes no lo trae, y un despliegue revertido lo ignora (z.object descarta lo que no conoce).
  consultorioDicho: consultorioDichoSchema.optional(),
})

/**
 * Los datos que entiende la version desplegada antes de las piezas por ala.
 * Si se revierte, una `campos` con otro dato no valida y TODA la voz cae a la
 * inicial: por eso la copia de respaldo solo lleva estos.
 */
const CAMPOS_DE_LA_VERSION_ANTERIOR: readonly CampoVoz[] = ['nombre', 'codigo', 'consultorio', 'servicio', 'medico']
const CAMPOS_DE_RESPALDO: CampoVoz[] = ['nombre', 'consultorio']

/** Las piezas de consulta externa que la version anterior sabe decir, en su orden. */
function camposDeRespaldo(piezas: CampoVoz[]): CampoVoz[] {
  const entendidas = piezas.filter((pieza) => CAMPOS_DE_LA_VERSION_ANTERIOR.includes(pieza))
  return entendidas.length > 0 ? entendidas : [...CAMPOS_DE_RESPALDO]
}

/** Con piezas por ala, `campos` es solo la copia de respaldo de consulta externa (ver arriba). */
export const vozDelLlamadoSchema = vozGuardadaSchema.transform((voz) =>
  voz.piezasPorAla ? { ...voz, campos: camposDeRespaldo(voz.piezasPorAla.consultaExterna) } : voz,
)

export type VozDelLlamado = z.infer<typeof vozDelLlamadoSchema>

/** Decision del hospital: que se diga el nombre y el consultorio. */
export const VOZ_INICIAL: VozDelLlamado = {
  activa: true,
  campos: ['nombre', 'consultorio'],
  formatoNombre: 'corto',
  velocidad: 1,
  volumen: 1,
  sonidoDeAviso: false,
  genero: 'mujer',
  plantillaConsultaExterna: FRASE_POR_DEFECTO.consultaExterna,
  plantillaOdontologia: FRASE_POR_DEFECTO.odontologia,
}

/**
 * La UNICA regla del sonido de aviso (la campana): la consultan todos los
 * caminos que pueden tocarla, en la demo y en el hospital.
 */
export function debeSonarAviso(voz: Pick<VozDelLlamado, 'sonidoDeAviso'>): boolean {
  return voz.sonidoDeAviso
}

/** Lo guardado, validado al salir de la base: roto o ausente, la de partida. */
export function normalizarVoz(guardada: unknown): VozDelLlamado {
  const leida = vozDelLlamadoSchema.safeParse(guardada)
  return leida.success ? leida.data : { ...VOZ_INICIAL, campos: [...VOZ_INICIAL.campos] }
}

/** Las piezas que dice un ala, en orden. Una voz guardada antes de las alas usa la lista global en las dos. */
export function piezasDelAla(voz: VozDelLlamado, ala: AlaDelConsultorio): CampoVoz[] {
  return voz.piezasPorAla?.[ala] ?? voz.campos
}

type PiezasPorAla = Record<AlaDelConsultorio, CampoVoz[]>

function conLasPiezas(voz: VozDelLlamado, piezasPorAla: PiezasPorAla): VozDelLlamado {
  return { ...voz, piezasPorAla, campos: camposDeRespaldo(piezasPorAla.consultaExterna) }
}

/**
 * Ayuda para pruebas y traducciones: la voz con las piezas de cada ala
 * escritas. Dice exactamente lo mismo que antes de traducirse.
 */
export function conPiezasPorAla(voz: VozDelLlamado): VozDelLlamado {
  return conLasPiezas(voz, { consultaExterna: [...piezasDelAla(voz, 'consultaExterna')], odontologia: [...piezasDelAla(voz, 'odontologia')] })
}

/** Cambia las piezas de un ala; la otra se queda como estaba. */
export function conPiezasDelAla(voz: VozDelLlamado, ala: AlaDelConsultorio, piezas: CampoVoz[]): VozDelLlamado {
  const actuales = { consultaExterna: piezasDelAla(voz, 'consultaExterna'), odontologia: piezasDelAla(voz, 'odontologia') }
  return conLasPiezas(voz, { ...actuales, [ala]: [...piezas] })
}

/** Si alguna de las dos alas tiene ese dato en su frase, este o no encendida la voz. */
export function algunaAlaDice(voz: VozDelLlamado, campo: CampoVoz): boolean {
  return ALAS_DEL_CONSULTORIO.some((ala) => piezasDelAla(voz, ala).includes(campo))
}

/** Si la voz dice ese dato: el programa y la especialidad solo viajan en el llamado si se dicen (o se muestran). */
export function vozDiceElCampo(voz: VozDelLlamado, campo: CampoVoz): boolean {
  return voz.activa && algunaAlaDice(voz, campo)
}

/** Si la voz necesita el nombre del paciente: solo entonces viaja. */
export function vozNombraAlPaciente(voz: VozDelLlamado): boolean {
  return vozDiceElCampo(voz, 'nombre')
}

const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y'])

/** Con la tilde del nombre ya puesta: el texto es para hablar, no para mostrar. */
function nombrePropio(palabra: string, indice: number): string {
  const minuscula = conTildeDeNombre(palabra.toLocaleLowerCase('es'))
  if (indice > 0 && PARTICULAS.has(minuscula)) return minuscula
  return minuscula.charAt(0).toLocaleUpperCase('es') + minuscula.slice(1)
}

/**
 * Primer nombre y primer apellido. Con tres palabras se supone un nombre y dos
 * apellidos, que es lo habitual en los reportes del hospital.
 */
function nombreCorto(palabras: string[]): string[] {
  if (palabras.length <= 2) return palabras
  const primerApellido = palabras.length === 3 ? palabras[1] : palabras[2]
  return [palabras[0], primerApellido]
}

export function nombreParaLaVoz(nombre: string, formato: FormatoNombre): string {
  const palabras = nombre.trim().split(/\s+/).filter(Boolean)
  const elegidas = formato === 'corto' ? nombreCorto(palabras) : palabras
  return elegidas.map(nombrePropio).join(' ')
}

/** "C-007" -> "C 7": la letra y el numero sin ceros, que el TTS lee bien. */
function codigoHablado(codigo: string): string {
  return codigo
    .split(/[^A-Za-z0-9]+|(?<=[A-Za-z])(?=\d)|(?<=\d)(?=[A-Za-z])/)
    .filter(Boolean)
    .map((parte) => (/^\d+$/.test(parte) ? String(Number(parte)) : parte.toUpperCase()))
    .join(' ')
}

function frase(texto: string): string {
  return texto
    .split(/\s+/)
    .filter(Boolean)
    .map(nombrePropio)
    .join(' ')
}

/**
 * Odontologia es otra ala y tiene su propia frase en Ajustes. Vive en un solo
 * lugar para que la pieza del consultorio y la del servicio no discrepen sobre
 * que es odontologia. Una ventanilla nunca lo es, aunque su servicio lo sea.
 */
function esConsultorioDeOdontologia(casilla: CasillaPantalla): boolean {
  if (casilla.esVentanilla) return false
  const { lugar } = lugarDeLaCasilla(casilla)
  return esDeOdontologia(lugar) || esDeOdontologia(casilla.servicioNombre)
}

function alaDeLaCasilla(casilla: CasillaPantalla): AlaDelConsultorio {
  return esConsultorioDeOdontologia(casilla) ? 'odontologia' : 'consultaExterna'
}

function lugarDeLaCasilla(casilla: CasillaPantalla): ReturnType<typeof partesDeConsultorio> {
  return partesDeConsultorio(casilla.moduloNombre, casilla.servicioNombre, casilla.moduloNumero)
}

export const CAMPO_DE_LA_FRASE = {
  consultaExterna: 'plantillaConsultaExterna',
  odontologia: 'plantillaOdontologia',
} as const satisfies Record<AlaDelConsultorio, keyof VozDelLlamado>

/** La frase del ala; vacia (o solo espacios) vale la de por defecto. */
export function fraseDelAla(voz: VozDelLlamado, ala: AlaDelConsultorio): string {
  return sanearFrase(voz[CAMPO_DE_LA_FRASE[ala]]) || FRASE_POR_DEFECTO[ala]
}

const MARCA_NUMERO = /\{\s*n[uú]mero\s*\}/giu
// Sin numero se va tambien la palabra "número" de delante y la coma de detras:
// "consultorio número {numero}, odontología" queda "consultorio odontología".
const MARCA_NUMERO_CON_SU_PALABRA = /(?:\bn[uú]mero\s+)?\{\s*n[uú]mero\s*\}\s*,?/giu

/** Espacios y signos sueltos que dejaria la frase editada: el TTS los leeria como pausas raras. */
function sinRestos(texto: string): string {
  return texto
    .replace(/\s+/g, ' ')
    .replace(/\s+([,;:.])/g, '$1')
    .replace(/([,;:])(?:\s*[,;:])+/g, '$1')
    .replace(/^[\s,;:.]+|[\s,;:.]+$/g, '')
}

function conNumero(plantilla: string, numero: string | null): string {
  const puesta = numero === null ? plantilla.replace(MARCA_NUMERO_CON_SU_PALABRA, ' ') : plantilla.replace(MARCA_NUMERO, numero)
  return sinRestos(puesta)
}

/** Lo que el administrador escribio para ese consultorio; vacio o ausente, nada. */
function dichoDelConsultorio(voz: VozDelLlamado, moduloId: string): string | null {
  return sanearFrase(voz.consultorioDicho?.[moduloId] ?? '') || null
}

/**
 * Solo digitos: es el numero de la frase del ala ("7" -> "consultorio número 7").
 * Con letras: se dice TAL CUAL lo escrito, sin la frase del ala, para que sea
 * facil de entender: "consultorio ruta materna" suena "consultorio ruta materna".
 */
function conDicho(plantilla: string, dicho: string): string {
  if (/^\d+$/.test(dicho)) return conNumero(plantilla, dicho)
  return sinRestos(dicho)
}

/**
 * La ventanilla y el consultorio de consulta externa sin numero se dicen como
 * siempre. Odontologia sin numero usa su frase sin el numero, porque la frase
 * es la que lleva al paciente hacia el ala; si no queda nada, se dice el lugar.
 * Lo que el administrador escribio para el consultorio manda sobre su numero.
 */
function destinoHablado(casilla: CasillaPantalla, voz: VozDelLlamado): string {
  const { numero, lugar } = lugarDeLaCasilla(casilla)
  if (casilla.esVentanilla) return numero === null ? frase(lugar) : `ventanilla número ${numero}`
  const ala = alaDeLaCasilla(casilla)
  const dicho = dichoDelConsultorio(voz, casilla.moduloId)
  if (dicho) return conDicho(fraseDelAla(voz, ala), dicho) || frase(lugar)
  if (numero === null && ala === 'consultaExterna') return frase(lugar)
  return conNumero(fraseDelAla(voz, ala), numero) || frase(lugar)
}

/** Lo que se dice como destino de esa casilla: la vista previa de cada consultorio en Ajustes. */
export function consultorioHablado(voz: VozDelLlamado, casilla: CasillaPantalla): string {
  return destinoHablado(casilla, voz)
}

/**
 * Si el destino ya nombra el servicio ("..., odontología"), decirlo otra vez
 * lo repetiria. Depende de la frase que eligio el administrador: si la quita,
 * el servicio vuelve a decirse. Odontologia cuenta por su ala, no por el
 * nombre exacto del servicio ("ODONTOLOGIA PYM").
 */
function destinoYaNombraElServicio(casilla: CasillaPantalla, voz: VozDelLlamado): boolean {
  if (!piezasDelAla(voz, alaDeLaCasilla(casilla)).includes('consultorio')) return false
  const destino = normalizar(destinoHablado(casilla, voz))
  const yaDiceOdontologia = esConsultorioDeOdontologia(casilla) && esDeOdontologia(destino)
  return yaDiceOdontologia || diceLasPalabras(destino, normalizar(casilla.servicioNombre))
}

const palabrasDe = (texto: string) => texto.split(/[^\p{L}\p{N}]+/u).filter(Boolean)

/** Palabras completas y seguidas: "PYM" no esta dentro de "PYMES". */
function diceLasPalabras(texto: string, buscado: string): boolean {
  const buscadas = palabrasDe(buscado).join(' ')
  return buscadas !== '' && ` ${palabrasDe(texto).join(' ')} `.includes(` ${buscadas} `)
}

function servicioHablado(casilla: CasillaPantalla, voz: VozDelLlamado): string | null {
  if (!casilla.servicioNombre.trim()) return null
  return destinoYaNombraElServicio(casilla, voz) ? null : frase(casilla.servicioNombre)
}

type Pieza = (casilla: CasillaPantalla, voz: VozDelLlamado) => string | null

/** Una pieza por campo: agregar un campo es una linea aqui (OCP). */
const PIEZAS: Record<CampoVoz, Pieza> = {
  nombre: (c, voz) => (c.nombrePaciente?.trim() ? nombreParaLaVoz(c.nombrePaciente, voz.formatoNombre) : null),
  codigo: (c) => (c.codigo ? `turno ${codigoHablado(c.codigo)}` : null),
  consultorio: destinoHablado,
  servicio: servicioHablado,
  medico: (c) => (c.profesionalNombre?.trim() ? `con ${frase(c.profesionalNombre)}` : null),
  programa: (c) => (c.programa?.trim() ? frase(c.programa) : null),
  especialidad: (c) => (c.especialidad?.trim() ? frase(c.especialidad) : null),
}

/**
 * Lo que se dice en lugar de un dato que la casilla no trae. Sin nombre (no
 * viajo, o es una ventanilla sin paciente identificado), el turno: sin nombre
 * ni turno nadie en la sala sabria a quien llaman. Sin programa unico (el
 * medico tiene varios o ninguno), el servicio, como antes de los programas;
 * lo mismo sin especialidad unica.
 */
function campoQueSeDice(campo: CampoVoz, casilla: CasillaPantalla): CampoVoz {
  if (campo === 'nombre' && !casilla.nombrePaciente?.trim()) return 'codigo'
  if (campo === 'programa' && !casilla.programa?.trim()) return 'servicio'
  if (campo === 'especialidad' && !casilla.especialidad?.trim()) return 'servicio'
  return campo
}

function conMayuscula(texto: string): string {
  return texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1)
}

/**
 * El texto que se dice: las piezas del ala de la casilla (una ventanilla usa
 * las de consulta externa), con cada dato que falta cambiado por el suyo
 * (`campoQueSeDice`).
 */
export function textoDelLlamado(voz: VozDelLlamado, casilla: CasillaPantalla): string {
  const campos = piezasDelAla(voz, alaDeLaCasilla(casilla)).map((campo) => campoQueSeDice(campo, casilla))
  const piezas = [...new Set(campos)].map((campo) => PIEZAS[campo](casilla, voz)).filter((pieza): pieza is string => !!pieza)
  return `${conMayuscula(piezas.join(', '))}.`
}

/** Casilla de ejemplo para la vista previa y "Probar en los TV": datos inventados, nunca de un paciente. */
export const CASILLA_DE_EJEMPLO: CasillaPantalla = {
  moduloId: 'ejemplo',
  moduloNombre: 'CONS 03 - CONSULTA EXTERNA',
  moduloNumero: 3,
  servicioId: 'ejemplo',
  servicioNombre: 'CONSULTA EXTERNA',
  codigo: 'C-012',
  nombrePaciente: 'MARIA FERNANDA LOPEZ DIAZ',
  profesionalNombre: 'CARLOS RAMIREZ',
  // Solo se oyen si el administrador elige decir el programa o la especialidad.
  programa: 'PYM',
  especialidad: 'MEDICINA INTERNA',
  vecesLlamado: 1,
}

/** El mismo ejemplo en un consultorio de odontologia, para la vista previa de su frase. */
export const CASILLA_DE_EJEMPLO_ODONTOLOGIA: CasillaPantalla = {
  ...CASILLA_DE_EJEMPLO,
  moduloNombre: 'CONS 02 - ODONTOLOGIA',
  moduloNumero: 2,
  servicioNombre: 'ODONTOLOGIA',
  codigo: 'O-004',
}

/** FNV-1a de 32 bits: corre igual en el servidor y en el televisor. */
function fnv1a(texto: string, semilla: number): string {
  let hash = semilla >>> 0
  for (let i = 0; i < texto.length; i++) {
    hash ^= texto.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

/**
 * La identidad de UN llamado: el puesto, el turno y cuantas veces se llamo.
 * Repetir sube `vecesLlamado`, asi que suena de nuevo; recargar o reconectar
 * trae la misma identidad y no se vuelve a leer.
 *
 * Va resumida en un hash porque viaja en la URL del audio: no lleva el nombre
 * ni el codigo legibles.
 */
export function identidadDelLlamado(casilla: Pick<CasillaPantalla, 'moduloId' | 'puesto' | 'codigo' | 'vecesLlamado' | 'horaLlamado'>): string {
  const base = [claveDeCasilla(casilla), casilla.codigo ?? '', casilla.vecesLlamado ?? 0, casilla.horaLlamado ?? ''].join('|')
  return `l${fnv1a(base, 0x811c9dc5)}${fnv1a(base, 0x01234567)}`
}
