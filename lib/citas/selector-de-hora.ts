/**
 * Reglas del selector de hora del alta de cita.
 *
 * Reemplaza al `<input type="time">` nativo, que en Windows muestra columnas
 * de 12 h (a. m./p. m.) y "--:-- -----" cuando esta vacio: el operador no
 * sabia si agendaba a las 7 de la mañana o de la noche. Aqui todo es 24 h y
 * solo se ofrecen minutos dentro de la jornada del doctor (inicio incluido,
 * fin excluido, igual que `jornadaParaAgendar` en el servidor).
 */

import { aHora, aMinutos } from '@/lib/turnos/tiempo'

export type JornadaDelSelector = { desde: string; hasta: string }

/**
 * Paso de la rejilla de minutos si no se pasa otro. Lo normal es que venga la
 * duracion de la consulta de Ajustes (`duracionCitaMinutos`): con consultas de
 * 12 minutos se ofrecen :00, :12, :24, :36 y :48, que son las franjas reales
 * de la parrilla. El ajuste fino al minuto lo dan los botones -1/+1.
 */
export const PASO_DE_MINUTOS = 5

const CON_SEPARADOR = /^(\d{1,2})[:.h\s](\d{1,2})$/
const SOLO_DIGITOS = /^\d{1,4}$/

function horaSiEsValida(horas: number, minutos: number): string | null {
  if (horas > 23 || minutos > 59) return null
  return aHora(horas * 60 + minutos)
}

/** "1007" -> [10, 7]; "930" -> [9, 30]; "9" -> [9, 0]. */
function partirDigitos(digitos: string): [number, number] {
  if (digitos.length <= 2) return [Number(digitos), 0]
  return [Number(digitos.slice(0, -2)), Number(digitos.slice(-2))]
}

/**
 * Lo escrito a mano llevado a "HH:MM", o `null` si no es una hora.
 *
 * Acepta las formas en que se escribe una hora con prisa en ventanilla
 * ("1007", "10:07", "10.07", "7:5"). Nunca interpreta a. m./p. m.: en el
 * hospital la hora es siempre de 24 h.
 */
export function normalizarHoraEscrita(texto: string): string | null {
  const limpio = texto.trim()
  const separada = CON_SEPARADOR.exec(limpio)
  if (separada) return horaSiEsValida(Number(separada[1]), Number(separada[2]))
  if (!SOLO_DIGITOS.test(limpio)) return null
  return horaSiEsValida(...partirDigitos(limpio))
}

/**
 * La hora, solo si ya se escribio entera ("11:40", "9.05", "1140"); `null`
 * mientras falte algo: "11:4" todavia puede ser las 11:45.
 */
export function horaCompletaEscrita(texto: string): string | null {
  return /^(\d{1,2}[:.]\d{2}|\d{4})$/.test(texto.trim()) ? normalizarHoraEscrita(texto) : null
}

/** Primer y ultimo minuto (del dia) que se pueden agendar, o `null` si la jornada no sirve. */
function limitesDeLaJornada(jornada: JornadaDelSelector): { primero: number; ultimo: number } | null {
  const primero = aMinutos(jornada.desde)
  const ultimo = aMinutos(jornada.hasta) - 1
  if (Number.isNaN(primero) || Number.isNaN(ultimo) || ultimo < primero) return null
  return { primero, ultimo }
}

function acotar(minuto: number, primero: number, ultimo: number): number {
  return Math.min(Math.max(minuto, primero), ultimo)
}

export function estaEnLaJornada(hora: string, jornada: JornadaDelSelector): boolean {
  const limites = limitesDeLaJornada(jornada)
  const minuto = aMinutos(hora)
  return !!limites && minuto >= limites.primero && minuto <= limites.ultimo
}

/** Las horas del reloj con al menos un minuto agendable: 07:00-12:00 da 7..11. */
export function horasDeLaJornada(jornada: JornadaDelSelector): number[] {
  const limites = limitesDeLaJornada(jornada)
  if (!limites) return []
  const primera = Math.floor(limites.primero / 60)
  const ultima = Math.floor(limites.ultimo / 60)
  return Array.from({ length: ultima - primera + 1 }, (_, i) => primera + i)
}

/** Los minutos de esa hora, cada `paso` minutos desde :00, que caen dentro de la jornada. */
export function minutosDeLaHora(hora: number, jornada: JornadaDelSelector, paso: number = PASO_DE_MINUTOS): string[] {
  // Un paso roto (0, negativo, NaN) no debe colgar la pantalla: se cae al de partida.
  const cada = Number.isInteger(paso) && paso > 0 ? Math.min(paso, 60) : PASO_DE_MINUTOS
  const enPunto = hora * 60
  const minutos: string[] = []
  for (let minuto = 0; minuto < 60; minuto += cada) minutos.push(aHora(enPunto + minuto))
  return minutos.filter((minuto) => estaEnLaJornada(minuto, jornada))
}

/**
 * La hora movida `cambio` minutos, sin salirse de la jornada.
 *
 * Sin hora elegida arranca en el inicio: el primer toque de +1 ya deja una
 * hora valida en vez de no hacer nada.
 */
export function moverMinutos(hora: string, cambio: number, jornada: JornadaDelSelector): string {
  const limites = limitesDeLaJornada(jornada)
  if (!limites) return hora
  const actual = aMinutos(hora)
  if (Number.isNaN(actual)) return aHora(limites.primero)
  return aHora(acotar(actual + cambio, limites.primero, limites.ultimo))
}

/**
 * Al tocar otra hora se conservan los minutos ya elegidos (10:07 -> 09:07):
 * quien corrige la hora casi nunca quiere perder el minuto. Si no caben en la
 * jornada, se toma el minuto mas cercano de esa hora que si cabe.
 */
export function elegirHoraDelDia(hora: number, actual: string, jornada: JornadaDelSelector): string {
  const limites = limitesDeLaJornada(jornada)
  const minutos = aMinutos(actual)
  const candidato = hora * 60 + (Number.isNaN(minutos) ? 0 : minutos % 60)
  if (!limites) return aHora(candidato)
  const primero = Math.max(hora * 60, limites.primero)
  const ultimo = Math.min(hora * 60 + 59, limites.ultimo)
  return aHora(acotar(candidato, primero, ultimo))
}

export function estaOcupada(hora: string, ocupadas: ReadonlySet<string>): boolean {
  return ocupadas.has(hora)
}

/** La hora del reloj de "HH:MM" ("10:07" -> 10), o `null` si no es una hora. */
export function horaDelValor(valor: string): number | null {
  const minuto = aMinutos(valor)
  return Number.isNaN(minuto) ? null : Math.floor(minuto / 60)
}

/**
 * Como recortar las horas de hoy: `desde` es la hora actual y `paso` la
 * rejilla de minutos (la duracion de la consulta). Sin `desde`, no se recorta.
 */
export type RecorteDeHoras = { desde?: string; paso?: number }

/**
 * Las horas de la jornada que aun conservan algun minuto de la rejilla a la
 * hora `desde`. Con franjas de 12 minutos, a las 10:50 la hora de las 10 ya no
 * ofrece ninguno (su ultimo es 10:48) y su boton pondria 10:00, ya pasada: se
 * quita. Sin `desde`, todas. Solo recorta los botones: escribir a mano una
 * hora ya pasada sigue valiendo (paciente que llega tarde; el servidor lo acepta).
 */
export function horasQueQuedan(jornada: JornadaDelSelector, { desde, paso }: RecorteDeHoras = {}): number[] {
  const horas = horasDeLaJornada(jornada)
  if (!desde) return horas
  return horas.filter((hora) => minutosQueQuedan(minutosDeLaHora(hora, jornada, paso), desde).length > 0)
}

/** Los minutos que aun no han pasado a la hora `desde`; el actual todavia vale. Sin `desde`, todos. */
export function minutosQueQuedan(minutos: readonly string[], desde?: string): string[] {
  return desde ? minutos.filter((minuto) => minuto >= desde) : [...minutos]
}

/**
 * La hora del reloj cuyos minutos se muestran: la del valor, o la primera de
 * la jornada si no hay valor o si lo escrito cae fuera (asi la rejilla nunca
 * queda vacia; el aviso de fuera de jornada lo da el formulario). Con `desde`
 * se elige entre las horas que quedan (`horasQueQuedan`).
 */
export function horaResaltada(valor: string, jornada: JornadaDelSelector, recorte: RecorteDeHoras = {}): number | null {
  const horas = horasQueQuedan(jornada, recorte)
  const delValor = horaDelValor(valor)
  if (delValor !== null && horas.includes(delValor)) return delValor
  return horas[0] ?? null
}
