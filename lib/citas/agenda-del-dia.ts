/**
 * Lo que la agenda del dia muestra de cada jornada.
 *
 * SOLO LOS MEDICOS CON CITAS, SALVO QUE SE LES BUSQUE. Decision del hospital:
 * el medico que no trae citas en el reporte ese dia no llena la agenda de
 * tarjetas vacias. Pero si el operador escribe su nombre o su consultorio en
 * el buscador, aparece (con "Sin citas hoy") para poder agendarle a mano. El
 * servidor manda una columna por cada doctor activo que atiende la jornada, y
 * aqui se queda la porcion que de verdad se pinta.
 */

import type { BloqueHorario, CitaEnHorario, ColumnaHorario, EstadoCita, EstadoTurno } from '@/lib/turnos/types'

/** Cuantas citas hay, cuantos medicos las atienden y cuantas ya se atendieron. */
export interface ResumenDeCitas {
  citas: number
  medicos: number
  atendidas: number
}

/**
 * Como va un doctor en su jornada.
 *
 * `total` deja fuera las canceladas: esa cita ya no existe para el doctor, y
 * contarla haria que nunca llegara al 100 %.
 */
export interface AvanceDeAtencion {
  total: number
  atendidas: number
  /** Llegaron (PRESENTADO) y su turno sigue abierto: en sala, llamados o en consulta. */
  enSala: number
  /** Siguen PROGRAMADA: todavia no se registro su llegada. */
  sinLlegar: number
  /** Llegaron, pero su turno se cerro AUSENTE o CANCELADO: no respondieron al llamado. */
  noSeAtendieron: number
}

type ContadorDeAvance = Exclude<keyof AvanceDeAtencion, 'total'>

type CitaDelAvance = Pick<CitaEnHorario, 'estado' | 'estadoTurno'>

// Tablas y no `switch`: un estado nuevo de cita o de turno se agrega aqui y en
// ningun otro sitio. `null` = no cuenta para el avance.
const CONTADOR_POR_ESTADO: Record<Exclude<EstadoCita, 'PRESENTADO'>, ContadorDeAvance | null> = {
  PROGRAMADA: 'sinLlegar',
  ATENDIDA: 'atendidas',
  CANCELADA: null,
}

// La cita se queda en PRESENTADO aunque su turno ya se haya cerrado, asi que
// para ella manda el turno vigente. ATENDIDO con la cita en PRESENTADO no
// deberia verse (el cierre marca la cita en la misma transaccion); si se ve,
// el paciente se atendio y se cuenta asi.
const CONTADOR_DEL_PRESENTADO: Record<EstadoTurno, ContadorDeAvance> = {
  EN_ESPERA: 'enSala',
  LLAMADO: 'enSala',
  EN_ATENCION: 'enSala',
  ATENDIDO: 'atendidas',
  AUSENTE: 'noSeAtendieron',
  CANCELADO: 'noSeAtendieron',
}

const AVANCE_VACIO: AvanceDeAtencion = { total: 0, atendidas: 0, enSala: 0, sinLlegar: 0, noSeAtendieron: 0 }

/** Sin estado de turno (un horario de antes de que lo trajera) cuenta como en sala, igual que antes. */
function contadorDe(cita: CitaDelAvance): ContadorDeAvance | null {
  if (cita.estado !== 'PRESENTADO') return CONTADOR_POR_ESTADO[cita.estado]
  return cita.estadoTurno ? CONTADOR_DEL_PRESENTADO[cita.estadoTurno] : 'enSala'
}

function sumarCita(avance: AvanceDeAtencion, cita: CitaDelAvance): AvanceDeAtencion {
  const contador = contadorDe(cita)
  if (!contador) return avance
  return { ...avance, total: avance.total + 1, [contador]: avance[contador] + 1 }
}

/** El avance de atencion de las citas de un doctor. */
export function avanceDeColumna(citas: readonly CitaDelAvance[]): AvanceDeAtencion {
  return citas.reduce(sumarCita, AVANCE_VACIO)
}

/** De que color va el punto de cada dato del avance en la tarjeta. */
export type TonoDelAvance = 'EN_SALA' | 'NO_RESPONDIO' | 'SIN_LLEGAR'

/** Un dato suelto debajo de la barra: "3 en sala", "1 no respondio". */
export interface DatoDelAvance {
  tono: TonoDelAvance
  texto: string
}

/** En que momento del dia se mira el avance. */
export interface MomentoDelAvance {
  /** Dia pasado o jornada de hoy ya cerrada: "no llegaron" ya es un hecho. */
  jornadaTerminada: boolean
  /** Dia pasado: quien sigue con el turno abierto ya no esta en sala. */
  diaPasado: boolean
}

const enPlural = (cantidad: number, singular: string, plural: string) => `${cantidad} ${cantidad === 1 ? singular : plural}`

function datoDeEnSala(avance: AvanceDeAtencion, momento: MomentoDelAvance): DatoDelAvance | null {
  if (avance.enSala === 0) return null
  return { tono: 'EN_SALA', texto: `${avance.enSala} ${momento.diaPasado ? 'sin cerrar' : 'en sala'}` }
}

function datoDeNoRespondieron(avance: AvanceDeAtencion): DatoDelAvance | null {
  if (avance.noSeAtendieron === 0) return null
  return { tono: 'NO_RESPONDIO', texto: enPlural(avance.noSeAtendieron, 'no respondio', 'no respondieron') }
}

function datoDeNoLlegaron(avance: AvanceDeAtencion, momento: MomentoDelAvance): DatoDelAvance | null {
  if (!momento.jornadaTerminada || avance.sinLlegar === 0) return null
  return { tono: 'SIN_LLEGAR', texto: enPlural(avance.sinLlegar, 'no llego', 'no llegaron') }
}

/**
 * Lo que se dice debajo de la barra del doctor, en orden.
 *
 * "No llegaron" solo con la jornada terminada: antes es un paciente que
 * todavia puede llegar. En un dia pasado nadie sigue en sala: el turno que
 * quedo abierto es uno que no se cerro, y se dice asi.
 */
export function datosDelAvance(avance: AvanceDeAtencion, momento: MomentoDelAvance): DatoDelAvance[] {
  const datos = [datoDeEnSala(avance, momento), datoDeNoRespondieron(avance), datoDeNoLlegaron(avance, momento)]
  return datos.filter((dato): dato is DatoDelAvance => dato !== null)
}

/**
 * Todas las citas de un doctor en la jornada, incluidas las que comparten hora.
 *
 * Se compara con el `profesionalId` de la cita y no con el prefijo de la
 * clave: "ana|07:00" no debe llevarse las de "anabel".
 */
export function citasDeLaColumna(bloque: Pick<BloqueHorario, 'citas'>, profesionalId: string): CitaEnHorario[] {
  return Object.values(bloque.citas)
    .flat()
    .filter((cita) => cita.profesionalId === profesionalId)
}

/**
 * Si la jornada ya termino: el dia ya paso, o es hoy y la hora de corte ya
 * llego al cierre. Solo entonces "no llegaron" es un hecho y no una espera.
 */
export function jornadaTerminada(momento: { esPasado: boolean; horaDeCorte: string | null; hasta: string }): boolean {
  if (momento.esPasado) return true
  return momento.horaDeCorte !== null && momento.horaDeCorte >= momento.hasta
}

function atendidasDelBloque(bloque: BloqueHorario): number {
  return bloque.columnas
    .filter(tieneCitas)
    .reduce((total, columna) => total + avanceDeColumna(citasDeLaColumna(bloque, columna.profesionalId)).atendidas, 0)
}

function tieneCitas(columna: ColumnaHorario) {
  return columna.citas > 0
}

/** Lo que se escribio en el buscador de Citas y el servicio elegido. */
export interface FiltroDeAgenda {
  texto: string
  servicio: string
}

/** Las jornadas con solo las columnas de los medicos que tienen citas en ella. */
export function jornadasSoloConCitas(bloques: BloqueHorario[]): BloqueHorario[] {
  return bloques.map((bloque) => ({ ...bloque, columnas: bloque.columnas.filter(tieneCitas) }))
}

/**
 * Citas agendadas y medicos que atienden en las jornadas dadas.
 *
 * El medico de dia completo tiene columna en las dos jornadas y se cuenta una
 * sola vez: es un medico, no dos.
 */
export function resumenDeCitas(bloques: BloqueHorario[]): ResumenDeCitas {
  const columnas = bloques.flatMap((bloque) => bloque.columnas.filter(tieneCitas))
  return {
    citas: columnas.reduce((total, columna) => total + columna.citas, 0),
    medicos: new Set(columnas.map((columna) => columna.profesionalId)).size,
    atendidas: bloques.reduce((total, bloque) => total + atendidasDelBloque(bloque), 0),
  }
}

/** El medico de la parrilla con su consultorio, para decir "Ahora: ..." o "Antes con ...". */
export function medicoDelHorario(
  bloques: readonly Pick<BloqueHorario, 'columnas'>[],
  profesionalId: string | null | undefined,
): { medico: string; consultorio: string | null } | null {
  const columna = bloques.flatMap((bloque) => bloque.columnas).find((c) => c.profesionalId === profesionalId)
  return columna ? { medico: columna.profesionalNombre, consultorio: columna.moduloNombre } : null
}

// Se busca tambien por consultorio: el operador muchas veces sabe "es el de
// odontologia" antes que el apellido del doctor.
function coincideConElTexto(columna: ColumnaHorario, texto: string) {
  return `${columna.profesionalNombre} ${columna.moduloNombre ?? ''}`.toLowerCase().includes(texto)
}

/**
 * Los servicios por los que se encuentra a un medico: el de su ficha y el del
 * consultorio donde atiende ese dia, que pueden no ser el mismo.
 */
function serviciosDeLaColumna(columna: ColumnaHorario): string[] {
  return columna.servicioDelConsultorio ? [columna.servicioNombre, columna.servicioDelConsultorio] : [columna.servicioNombre]
}

/** Los servicios que ofrece el selector: los de las columnas dadas, sin repetir. */
export function serviciosDelFiltro(bloques: readonly Pick<BloqueHorario, 'columnas'>[]): string[] {
  return [...new Set(bloques.flatMap((bloque) => bloque.columnas.flatMap(serviciosDeLaColumna)))]
}

/**
 * Si la columna se pinta con ese filtro. Solo el TEXTO trae a los sin citas:
 * el servicio a secas es "muestrame lo de odontologia de hoy", no "dame el
 * catalogo de odontologia".
 */
function pasaElFiltro(columna: ColumnaHorario, filtro: FiltroDeAgenda) {
  const texto = filtro.texto.trim().toLowerCase()
  if (filtro.servicio && !serviciosDeLaColumna(columna).includes(filtro.servicio)) return false
  if (!texto) return tieneCitas(columna)
  return coincideConElTexto(columna, texto)
}

/**
 * Las jornadas con las columnas que se pintan para ese filtro.
 *
 * Se filtran COLUMNAS, nunca filas ni citas: las celdas se buscan por
 * `profesionalId|hora`, asi que esconder un doctor no descoloca a los demas.
 */
export function jornadasVisibles(bloques: BloqueHorario[], filtro: FiltroDeAgenda): BloqueHorario[] {
  return bloques.map((bloque) => ({ ...bloque, columnas: bloque.columnas.filter((c) => pasaElFiltro(c, filtro)) }))
}

/**
 * En que jornadas hay alguien que coincide con el filtro: si la pestana que se
 * mira queda vacia, la otra puede tener al buscado y se le avisa al operador.
 */
export function jornadasDondeCoincide(bloques: BloqueHorario[], filtro: FiltroDeAgenda): BloqueHorario['jornada'][] {
  return jornadasVisibles(bloques, filtro)
    .filter((bloque) => bloque.columnas.length > 0)
    .map((bloque) => bloque.jornada)
}
