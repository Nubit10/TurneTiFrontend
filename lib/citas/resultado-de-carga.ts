/**
 * Lo que se le dice al operador al terminar de cargar la agenda.
 *
 * EL HOSPITAL PIDIO EXITO O ERRORES CLAROS, NADA MAS. El resumen anterior
 * enseñaba cuatro cifras (nuevas, actualizadas, sin cambios, filas leidas) y
 * avisos de catalogo dado de alta, jornadas corregidas y citas no incluidas.
 * El operador no sabia que hacer con nada de eso y se quedaba dudando de si la
 * carga habia salido bien. Esos datos se siguen calculando y quedan en el
 * registro de actividad; aqui solo se arma la frase que importa.
 *
 * Puro: sin React ni red, para poder fijar cada frase con una prueba.
 */
import { fechaLarga } from '@/lib/api/dia-elegido'

/** Lo que este modulo lee del resumen del servidor (ISP). */
export interface ResumenParaElOperador {
  fechas: readonly string[]
  creadas: number
  actualizadas: number
  omitidas: number
  /** Puede faltar si el servidor es de antes de que existiera el campo. */
  profesionales?: number
  errores: readonly RechazoDeFila[]
  /**
   * Citas que se guardaron pero no se ven porque su medico, consultorio o
   * servicio esta desactivado. Puede faltar si el servidor es de antes del campo.
   */
  noAtienden?: CitasDeQuienNoAtiende
  /** Medicos con consultorio fijo a los que el archivo traia en otro. */
  consultorioRespetado?: readonly { medico: string; traido: string; fijo: string }[]
  /** Medicos que el archivo movia a un consultorio fuera de uso con pacientes en sala. */
  medicosNoMovidos?: readonly string[]
  /** Medicos creados a mano que el reporte trajo con el mismo nombre: se unieron. */
  profesionalesUnidos?: readonly { reporte: string; manual: string }[]
  /** Medicos del reporte con nombre parecido a uno creado a mano: no se unieron. */
  profesionalesParecidos?: readonly { reporte: string; manual: string; manualDesactivado?: boolean }[]
}

export interface CitasDeQuienNoAtiende {
  citas: number
  medicos: readonly string[]
}

export interface RechazoDeFila {
  fila: number
  paciente?: string
  motivo: string
}

export type TonoDeCarga = 'exito' | 'con-problemas' | 'nada'

export interface ResultadoDeCarga {
  tono: TonoDeCarga
  titulo: string
  mensaje: string
  /**
   * Aparte del mensaje y sin tono de error: cerrar un consultorio es decision
   * del administrador, pero el operador tiene que saber que esas citas se
   * guardaron, por que no aparecen y de que medicos son. El nombre del campo se
   * conserva por compatibilidad con la pantalla.
   */
  omitidasPorInactivos: string | null
  /**
   * Medicos que se dejaron en su consultorio aunque el archivo trajera otro,
   * y medicos creados a mano que el reporte trajo (unidos o solo parecidos).
   * Informacion neutra: es lo que el administrador pidio (consultorio fijo) o
   * lo que protege a pacientes ya sentados en la sala.
   */
  avisosDeConsultorio: string[]
}

export function resultadoDeCarga(resumen: ResumenParaElOperador, hoy: string): ResultadoDeCarga {
  const tono = tonoDeCarga(resumen)
  return {
    tono,
    titulo: TITULOS[tono](resumen.errores.length),
    mensaje: mensajeDeCarga(resumen, hoy),
    omitidasPorInactivos: fraseDeNoAtienden(resumen.noAtienden),
    avisosDeConsultorio: avisosDeConsultorio(resumen),
  }
}

function avisosDeConsultorio(resumen: ResumenParaElOperador): string[] {
  const respetados = (resumen.consultorioRespetado ?? []).map(
    ({ medico, traido, fijo }) => `Salud Plus trajo a ${medico} en ${traido}; se dejo en ${fijo} (consultorio fijo).`,
  )
  const noMovidos = (resumen.medicosNoMovidos ?? []).map(
    (medico) => `${medico} se dejo en su consultorio: Salud Plus lo traia en uno fuera de uso y tiene pacientes en la sala.`,
  )
  const unidos = (resumen.profesionalesUnidos ?? []).map(
    ({ manual }) => `${manual}, creado a mano, llego en Salud Plus: se unio y aparece una sola vez.`,
  )
  const parecidos = (resumen.profesionalesParecidos ?? []).map(avisoDeParecido)
  return [...respetados, ...noMovidos, ...unidos, ...parecidos]
}

function avisoDeParecido({ reporte, manual, manualDesactivado }: { reporte: string; manual: string; manualDesactivado?: boolean }) {
  if (manualDesactivado) {
    return `Salud Plus trajo a ${reporte}; ${manual} (creado a mano) se llama igual pero esta desactivado, asi que no se unieron: revisalo en Profesionales.`
  }
  return `Salud Plus trajo a ${reporte}, parecido a ${manual} (creado a mano). No se unieron: revisalo en Profesionales.`
}

/** Se guardaron, pero quedan ocultas hasta que el administrador active lo desactivado. */
function fraseDeNoAtienden(noAtienden: CitasDeQuienNoAtiende | undefined) {
  if (!noAtienden || noAtienden.citas === 0) return null
  const una = noAtienden.citas === 1
  const cuantas = una ? '1 cita se guardo pero no se ve' : `${noAtienden.citas} citas se guardaron pero no se ven`
  const cuando = una ? 'Aparecera' : 'Apareceran'
  return `${cuantas} porque su medico, consultorio o servicio esta desactivado: ${listaEscrita(noAtienden.medicos)}. ${cuando} cuando el administrador lo active.`
}

function citasOcultas(noAtienden: CitasDeQuienNoAtiende | undefined) {
  return noAtienden?.citas ?? 0
}

/** "JUAN PEREZ (fila 45): Falta la hora de la cita." */
export function lineaDeRechazo(rechazo: RechazoDeFila): string {
  const donde = rechazo.paciente ? `${rechazo.paciente} (fila ${rechazo.fila})` : `Fila ${rechazo.fila}`
  return `${donde}: ${rechazo.motivo}`
}

const TITULOS: Record<TonoDeCarga, (problemas: number) => string> = {
  exito: () => 'Agenda cargada',
  'con-problemas': (problemas) => `Agenda cargada con ${problemas} ${plural(problemas, 'problema')}`,
  nada: () => 'No se cargo ninguna cita',
}

function tonoDeCarga(resumen: ResumenParaElOperador): TonoDeCarga {
  if (citasGuardadas(resumen) === 0) return 'nada'
  return resumen.errores.length > 0 ? 'con-problemas' : 'exito'
}

/** Las citas del archivo que quedaron guardadas, se vean o no. */
function citasGuardadas(resumen: ResumenParaElOperador) {
  return citasEnAgenda(resumen) + citasOcultas(resumen.noAtienden)
}

/** Las citas del archivo que quedaron a la vista en la agenda, nuevas o ya estaban. */
function citasEnAgenda(resumen: ResumenParaElOperador) {
  return resumen.creadas + resumen.actualizadas + resumen.omitidas
}

function mensajeDeCarga(resumen: ResumenParaElOperador, hoy: string) {
  if (citasGuardadas(resumen) === 0) return mensajeSinCitas(resumen)
  // Todas ocultas: la agenda se cargo; el aviso aparte dice por que no se ven.
  if (citasEnAgenda(resumen) === 0) return `${queAgendaSeCargo(resumen.fechas, hoy)}.${avisoDeFuturo(resumen.fechas, hoy)}`
  return `${queAgendaSeCargo(resumen.fechas, hoy)}: ${cuantos(resumen)}.${avisoDeFuturo(resumen.fechas, hoy)}`
}

/** Si no hubo rechazos (todo era de consultorios cerrados), no hay "problemas de abajo" que revisar. */
function mensajeSinCitas(resumen: ResumenParaElOperador) {
  const nada = 'Ninguna cita del archivo entro a la agenda.'
  return resumen.errores.length > 0 ? `${nada} Revisa los problemas de abajo.` : nada
}

function queAgendaSeCargo(fechas: readonly string[], hoy: string) {
  if (fechas.length === 1) return `Agenda del ${diaEscrito(fechas[0], hoy)} cargada`
  const rango = `del ${diaEscrito(fechas[0], hoy)} al ${diaEscrito(fechas[fechas.length - 1], hoy)}`
  return `Agenda de ${fechas.length} dias cargada (${rango})`
}

function cuantos(resumen: ResumenParaElOperador) {
  const pacientes = `${citasEnAgenda(resumen)} ${plural(citasEnAgenda(resumen), 'paciente')}`
  if (!resumen.profesionales) return pacientes
  return `${pacientes} con ${resumen.profesionales} ${plural(resumen.profesionales, 'medico')}`
}

function avisoDeFuturo(fechas: readonly string[], hoy: string) {
  if (!fechas.some((fecha) => fecha > hoy)) return ''
  return fechas.length === 1 ? ' Se vera ese dia en la agenda.' : ' Cada dia se vera en su fecha en la agenda.'
}

/** "lunes 27 de octubre", o "viernes 30 de octubre y sábado 31 de octubre". */
export function diasEscritos(fechas: readonly string[], hoy: string) {
  return listaEscrita(fechas.map((fecha) => diaEscrito(fecha, hoy)))
}

/** "a", "a y b", "a, b y c". */
function listaEscrita(elementos: readonly string[]) {
  if (elementos.length <= 1) return elementos.join('')
  return `${elementos.slice(0, -1).join(', ')} y ${elementos[elementos.length - 1]}`
}

/** "lunes 2 de noviembre"; con el año solo si no es el actual. */
function diaEscrito(fecha: string, hoy: string) {
  const completa = fechaLarga(fecha).replace(',', '')
  return fecha.slice(0, 4) === hoy.slice(0, 4) ? completa.replace(/ de \d{4}$/, '') : completa
}

function plural(cantidad: number, palabra: string) {
  return cantidad === 1 ? palabra : `${palabra}s`
}
