/**
 * Cuando se cierra solo un turno que el medico dejo abierto al irse.
 *
 * Pedido del hospital (nov. 2026): los turnos de la mañana que quedaban en
 * LLAMADO o EN_ATENCION (el doctor no pulso "Atendido" ni "No se presento")
 * seguian en el televisor toda la tarde. Al terminar la jornada del medico,
 * mas una gracia, se cierran como "Sin confirmar", igual que el cierre de
 * "Siguiente": el medico o el administrador lo corrigen despues.
 *
 * NUNCA ANTES DE TIEMPO, Y NUNCA DESPUES DEL TOPE (`TOPE_DE_CIERRE`). La base es el fin de SU jornada, pero si tiene citas
 * mas tarde (llegadas tarde, citas hasta las 4:36) manda la ultima cita mas su
 * franja: cerrar una consulta que sigue en curso seria peor que dejarla en el
 * televisor. Y un llamado reciente siempre tiene su gracia completa.
 *
 * PURO: sin reloj ni base. El barrido (`barrido-fin-de-jornada.ts`) le pasa
 * los datos y la hora.
 */
import { z } from 'zod'
import { aMinutos, instanteDeFranja } from './tiempo'
import type { ConfiguracionSistema, Jornada, Turno } from './types'

export const MINUTOS_DE_GRACIA_FIN_DE_JORNADA = 30

/**
 * Lo mas tarde que se cierra, en hora de Colombia, decida lo que decida el
 * calculo (decision del hospital, nov. 2026). Los medicos de la mañana atienden
 * como maximo hasta las 12:10 (la ultima cita): a las 12:35 su consultorio ya
 * es de la tarde y el TV no puede seguir mostrando lo de la mañana. La tarde,
 * el dia completo y las ventanillas cierran a mas tardar a las 19:00, con el
 * hospital ya sin consulta. Topan tambien la gracia del llamado tardio.
 */
export const TOPE_DE_CIERRE: Readonly<Record<Jornada, string>> = {
  MANANA: '12:35',
  TARDE: '19:00',
  COMPLETA: '19:00',
}

/**
 * Lo que el administrador ajusta (Ajustes). Las constantes de arriba son solo
 * los valores de partida. `minutosDeEspera` es la gracia tras el fin de la
 * jornada o la ultima cita, y tambien tras el ultimo llamado.
 */
export interface ReglasDeCierre {
  topeManana: string
  topeTarde: string
  minutosDeEspera: number
}

export const MINUTOS_DE_ESPERA_MAXIMOS = 120

export const REGLAS_DE_CIERRE_INICIALES: Readonly<ReglasDeCierre> = {
  topeManana: TOPE_DE_CIERRE.MANANA,
  topeTarde: TOPE_DE_CIERRE.TARDE,
  minutosDeEspera: MINUTOS_DE_GRACIA_FIN_DE_JORNADA,
}

/**
 * "HH:MM" estricto, con dos digitos y sin espacios. `aMinutos` es mas
 * permisivo (acepta " 12:40" o "9:00"), pero `instanteDeFranja` arma la fecha
 * con el texto tal cual y con esos valores lanza RangeError: el barrido dejaria
 * de cerrar turnos. Lo guardado y lo leido pasan por aqui.
 */
export const FORMATO_HORA_ESTRICTO = /^([01][0-9]|2[0-3]):[0-5][0-9]$/

const hora = z.string().regex(FORMATO_HORA_ESTRICTO)

/** Campo por campo: lo que falta o esta roto toma el valor de partida. */
export function leerReglasDeCierre(guardadas: unknown): ReglasDeCierre {
  const leidas = z.object({ topeManana: z.unknown(), topeTarde: z.unknown(), minutosDeEspera: z.unknown() }).partial().safeParse(guardadas)
  const campos = leidas.success ? leidas.data : {}
  return {
    topeManana: valorOPartida(hora, campos.topeManana, REGLAS_DE_CIERRE_INICIALES.topeManana),
    topeTarde: valorOPartida(hora, campos.topeTarde, REGLAS_DE_CIERRE_INICIALES.topeTarde),
    minutosDeEspera: valorOPartida(z.number().int().min(0).max(MINUTOS_DE_ESPERA_MAXIMOS), campos.minutosDeEspera, REGLAS_DE_CIERRE_INICIALES.minutosDeEspera),
  }
}

function valorOPartida<T>(esquema: z.ZodType<T>, valor: unknown, partida: T): T {
  const leido = esquema.safeParse(valor)
  return leido.success ? leido.data : partida
}

const MS_POR_MINUTO = 60_000

export type HorarioDeCierre = Pick<ConfiguracionSistema, 'jornadaMananaFin' | 'jornadaTardeFin' | 'duracionCitaMinutos'> & {
  /** Sin ellas (configuracion vieja), las de partida. */
  reglasDeCierre?: ReglasDeCierre
}

export interface JornadaDelMedico {
  /** La que dicen sus citas de ese dia; `null` si ese dia no tiene. */
  jornadaDelDia?: Jornada | null
  /** La de su ficha, para el dia sin citas. */
  jornadaHabitual?: Jornada | null
  /** "HH:MM" de su ultima cita de ese dia. */
  ultimaCita?: string | null
}

/** Instantes ISO: desde cuando se puede cerrar y el tope que nada pasa. */
export interface CierreDelMedico {
  hora: string
  tope: string
  minutosDeEspera: number
}

const FIN_DE_LA_JORNADA: Record<Jornada, (horario: HorarioDeCierre) => string> = {
  MANANA: (horario) => horario.jornadaMananaFin,
  TARDE: (horario) => horario.jornadaTardeFin,
  COMPLETA: (horario) => horario.jornadaTardeFin,
}

/** La hora de cierre de ese medico ese dia y su tope. */
export function cierreDelMedico(dia: string, medico: JornadaDelMedico, horario: HorarioDeCierre): CierreDelMedico {
  const reglas = horario.reglasDeCierre ?? REGLAS_DE_CIERRE_INICIALES
  const jornada = jornadaQueCuenta(medico)
  const base = Math.max(minutosDelFinDeJornada(jornada, horario), minutosDelFinDeLaUltimaCita(medico, horario))
  const tope = instanteDeFranja(dia, jornada === 'MANANA' ? reglas.topeManana : reglas.topeTarde)
  const calculada = sumarMinutos(instanteDeFranja(dia, '00:00'), base + reglas.minutosDeEspera)
  return { hora: elMasTemprano(calculada, tope), tope, minutosDeEspera: reglas.minutosDeEspera }
}

/**
 * Lo mas temprano que ese dia se podria cerrar CUALQUIER turno: las citas y los
 * llamados solo retrasan el cierre, asi que antes de esto no hay nada que mirar.
 */
export function horaMasTempranaDeCierre(dia: string, horario: HorarioDeCierre): string {
  const manana = cierreDelMedico(dia, { jornadaDelDia: 'MANANA' }, horario).hora
  const tarde = cierreDelMedico(dia, { jornadaDelDia: 'TARDE' }, horario).hora
  return elMasTemprano(manana, tarde)
}

/** Instante ISO desde el que se pueden cerrar los turnos abiertos de ese medico ese dia. */
export function horaDeCierreDelMedico(dia: string, medico: JornadaDelMedico, horario: HorarioDeCierre): string {
  return cierreDelMedico(dia, medico, horario).hora
}

/** Si ya se puede cerrar: paso su hora de cierre y la gracia desde su ultimo llamado, sin pasar del tope. */
export function venceElTurno(turno: Pick<Turno, 'horaLlamado'>, cierre: CierreDelMedico, ahora: string): boolean {
  return Date.parse(ahora) >= Math.min(limiteDelTurno(turno, cierre), Date.parse(cierre.tope))
}

function limiteDelTurno(turno: Pick<Turno, 'horaLlamado'>, cierre: CierreDelMedico): number {
  if (!turno.horaLlamado) return Date.parse(cierre.hora)
  const graciaDelLlamado = Date.parse(turno.horaLlamado) + cierre.minutosDeEspera * MS_POR_MINUTO
  return Math.max(Date.parse(cierre.hora), graciaDelLlamado)
}

/**
 * La jornada de ese medico ese dia: la de SUS CITAS de ese dia; sin citas, la
 * de su ficha; sin ninguna (ventanilla), la de la tarde. La habitual la
 * recalcula la carga del reporte con lo que mas se repite, asi que quien
 * alterna mañanas y tardes la tiene desfasada: por eso solo es el respaldo.
 * La usan tambien "Volver a llamar" y el rotulo del televisor: una sola regla.
 */
export function jornadaQueCuenta(medico: JornadaDelMedico): Jornada {
  return medico.jornadaDelDia ?? medico.jornadaHabitual ?? 'TARDE'
}

function minutosDelFinDeJornada(jornada: Jornada, horario: HorarioDeCierre): number {
  const minutos = aMinutos(FIN_DE_LA_JORNADA[jornada](horario))
  return Number.isFinite(minutos) ? minutos : aMinutos(horario.jornadaTardeFin)
}

function minutosDelFinDeLaUltimaCita(medico: JornadaDelMedico, horario: HorarioDeCierre): number {
  if (!medico.ultimaCita) return 0
  const minutos = aMinutos(medico.ultimaCita)
  return Number.isFinite(minutos) ? minutos + horario.duracionCitaMinutos : 0
}

function elMasTemprano(a: string, b: string): string {
  return Date.parse(a) <= Date.parse(b) ? a : b
}

function sumarMinutos(iso: string, minutos: number): string {
  return new Date(Date.parse(iso) + minutos * MS_POR_MINUTO).toISOString()
}
