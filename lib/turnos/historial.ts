/**
 * HISTORIAL: lo que paso en dias anteriores, de solo consulta.
 *
 * Responde dos preguntas que antes estaban repartidas (Profesionales navegaba
 * dias para saber "¿que trabajo este doctor el lunes?", y las citas viejas solo
 * se veian moviendo la agenda dia por dia):
 *
 *   - Citas: cada cita del periodo con su llegada y su primer llamado.
 *   - Medicos por dia: la jornada que hizo cada doctor ese dia y como le fue.
 *
 * No guarda nada ni lee de ninguna fuente propia: se arma con lo que ya da el
 * contrato `TurnoRepository` (citas por dia, turnos del historico y la
 * configuracion), asi que funciona igual con la base, con la cuenta de
 * demostracion en memoria y con el adaptador del hospital cuando llegue. La
 * columna "Rellamados" sale de una fuente aparte que se inyecta
 * (`FuenteDeRellamados`, ver `./rellamados`); sin ella, va vacia.
 */
import { acotarRangoDelHistorico, DIAS_MAXIMOS_HISTORICO, MAXIMO_FILAS_HISTORICO } from './rango-historico'
import { esCierreAutomatico, esCierrePorFinDeJornada } from './reglas-cierre'
import { diaColombia, sumarDias } from './tiempo'
import { textosDeRellamados, type FuenteDeRellamados } from './rellamados'
import { ESTADO_SEGUN_TURNO, medicosPorDia, turnoVigentePorCita, type MedicoEnElDia } from './historial-por-medico'
import type { TurnoRepository } from './repository'
import type { Cita, Turno } from './types'

export {
  CONTADOR_DEL_ESTADO,
  medicosConEstado,
  medicosDelPeriodo,
  medicosPorDia,
  porcentajeAtendidos,
  totalesDeMedicos,
  type ConteosDelHistorial,
  type MedicoEnElDia,
  type MedicoEnElPeriodo,
  type TotalesDelHistorial,
} from './historial-por-medico'

export const DIAS_MAXIMOS_HISTORIAL = DIAS_MAXIMOS_HISTORICO

/**
 * Como termino cada cita, mirando su turno ademas de la cita.
 *
 * La cita sola no alcanza: al que llamaron y no respondio la cita le queda en
 * PRESENTADO, igual que al que sigue esperando. El turno es el que lo dice.
 */
export const ESTADOS_EN_HISTORIAL = ['NO_LLEGO', 'SIN_CERRAR', 'ATENDIDA', 'AUSENTE'] as const

export type EstadoEnHistorial = (typeof ESTADOS_EN_HISTORIAL)[number]

export interface FiltroHistorial {
  desde: string
  hasta: string
  profesionalId?: string
  servicioId?: string
  estado?: EstadoEnHistorial
}

/** Una cita del periodo. Mismos datos del paciente que muestra Citas, ni uno mas. */
export interface FilaHistorialCita {
  citaId: string
  fecha: string
  horaCita: string
  nombrePaciente: string
  documentoPaciente: string
  profesionalId: string
  servicioId: string
  /** Donde la llamaron; si no la llamaron, el consultorio del doctor. */
  moduloId: string | null
  estado: EstadoEnHistorial
  codigoTurno: string | null
  /** Cuando registro su llegada en admisiones (se genera su turno). */
  horaLlegada: string | null
  /** El PRIMER llamado: repetirlo no cambia la hora en que lo llamaron. */
  horaLlamado: string | null
  /** "Consultorio 4 · 10:30 (deshecho)": cada vez que se volvio a llamar (ver `./rellamados`). */
  rellamados: string | null
  /** El medico que la tenia antes de "mover paciente"; null si siempre fue de este. */
  movidaDe: string | null
  /**
   * Constancia de que nadie confirmo el cierre: lo cerro el sistema y el medico
   * no lo corrigio. `estado` sigue siendo ATENDIDA (asi se cuenta); esto solo
   * dice como mostrarlo. Null si lo cerro alguien.
   */
  cierreSinConfirmar: CierreSinConfirmar | null
}

/** De donde vino un cierre automatico que nadie corrigio. */
export type CierreSinConfirmar = 'SIGUIENTE' | 'FIN_DE_JORNADA'

export interface Historial {
  desde: string
  hasta: string
  citas: FilaHistorialCita[]
  medicosPorDia: MedicoEnElDia[]
  /** Habia mas citas de las que caben en una respuesta (ver `MAXIMO_FILAS_HISTORICO`). */
  truncado: boolean
}

/** Solo la porcion del contrato que el historial consume (ISP). */
export type FuenteDelHistorial = Pick<TurnoRepository, 'listarCitas' | 'historico' | 'configuracion' | 'listarProfesionales'>

// --- El periodo ---

/**
 * El periodo que de verdad se consulta. Sin fechas, ayer. HOY si se puede
 * pedir (la pantalla tiene "Hoy" y se recarga sola): sin eso, quien miraba la
 * jornada en curso veia numeros viejos. El tope de dias es el del historico.
 */
export function acotarPeriodoDelHistorial(pedido: { desde?: string; hasta?: string }, hoy: string): { desde: string; hasta: string } {
  const ayer = sumarDias(hoy, -1)
  const rango = acotarRangoDelHistorico({ fechaDesde: pedido.desde ?? ayer, fechaHasta: pedido.hasta ?? ayer }, hoy)
  const desde = rango.fechaDesde ?? rango.fecha ?? ayer
  return { desde, hasta: rango.fechaHasta ?? desde }
}

// --- Las filas de citas ---

function estadoEnHistorial(cita: Cita, turno: Turno | undefined): EstadoEnHistorial {
  const segunTurno = turno ? ESTADO_SEGUN_TURNO[turno.estado] : undefined
  if (segunTurno) return segunTurno
  if (cita.estado === 'ATENDIDA') return 'ATENDIDA'
  return turno || cita.estado === 'PRESENTADO' ? 'SIN_CERRAR' : 'NO_LLEGO'
}

function filaDeCita(cita: Cita, turno: Turno | undefined, moduloDelDoctor: string | null): FilaHistorialCita {
  return {
    citaId: cita.id,
    fecha: diaColombia(cita.horaCita),
    horaCita: cita.horaCita,
    nombrePaciente: cita.nombrePaciente,
    documentoPaciente: cita.documentoPaciente,
    profesionalId: cita.profesionalId,
    servicioId: cita.servicioId,
    moduloId: turno?.moduloId ?? moduloDelDoctor,
    estado: estadoEnHistorial(cita, turno),
    codigoTurno: turno?.codigo ?? null,
    horaLlegada: turno?.fechaGeneracion ?? null,
    horaLlamado: turno?.horaPrimerLlamado ?? null,
    rellamados: null,
    movidaDe: cita.profesionalAnteriorId ?? null,
    cierreSinConfirmar: cierreSinConfirmar(turno),
  }
}

function cierreSinConfirmar(turno: Turno | undefined): CierreSinConfirmar | null {
  if (!turno || !esCierreAutomatico(turno)) return null
  return esCierrePorFinDeJornada(turno) ? 'FIN_DE_JORNADA' : 'SIGUIENTE'
}

/** Cada cita con lo que paso con ella, de la mas reciente a la mas antigua. */
export function filasDelHistorial(
  citas: Cita[],
  turnos: Turno[],
  moduloDelDoctor: (profesionalId: string) => string | null = () => null,
): FilaHistorialCita[] {
  const turnoDeCita = turnoVigentePorCita(turnos)
  return citas
    .map((c) => filaDeCita(c, turnoDeCita.get(c.id), moduloDelDoctor(c.profesionalId)))
    .sort((a, b) => compararTexto(b.horaCita, a.horaCita))
}

/** Orden de textos ASCII (fechas ISO, ids) sin `localeCompare`: miles de veces mas barato y con el mismo resultado aqui. */
function compararTexto(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

// --- La consulta completa ---

/**
 * Tope de registros (citas, y aparte turnos) que se leen de un periodo. Cubre
 * un trimestre de dias llenos (~300 citas al dia) con margen; si se alcanza, la
 * respuesta sale con `truncado` en vez de callarse lo que falto.
 */
export const TOPE_REGISTROS_HISTORIAL = 40_000

async function moduloDeCadaDoctor(fuente: FuenteDelHistorial): Promise<(profesionalId: string) => string | null> {
  const profesionales = await fuente.listarProfesionales(undefined, true)
  const modulo = new Map(profesionales.map((p) => [p.id, p.moduloId ?? null]))
  return (profesionalId) => modulo.get(profesionalId) ?? null
}

/**
 * Lo que se lee de la base, UNA CONSULTA A LA VEZ y una sola por periodo (no
 * dia por dia): el freno de consultas pesadas cuenta una conexion por consulta,
 * y repartirla en paralelo dejaba sin pool al llamado y al inicio de sesion.
 * Se pide una fila de mas para saber si quedo algo fuera.
 */
async function leerDelPeriodo(fuente: FuenteDelHistorial, filtro: FiltroHistorial) {
  const periodo = { fechaDesde: filtro.desde, fechaHasta: filtro.hasta, profesionalId: filtro.profesionalId, servicioId: filtro.servicioId }
  const citas = await fuente.listarCitas({ ...periodo, limite: TOPE_REGISTROS_HISTORIAL + 1 })
  const turnos = await fuente.historico({ ...periodo, limite: TOPE_REGISTROS_HISTORIAL + 1 })
  const configuracion = await fuente.configuracion()
  const moduloDelDoctor = await moduloDeCadaDoctor(fuente)
  const incompleto = citas.length > TOPE_REGISTROS_HISTORIAL || turnos.length > TOPE_REGISTROS_HISTORIAL
  return { citas: citas.slice(0, TOPE_REGISTROS_HISTORIAL), turnos, configuracion, moduloDelDoctor, incompleto }
}

/** Pone el texto de rellamados a cada cita cuyo turno lo tiene. */
function conRellamados(filas: FilaHistorialCita[], turnos: Turno[], textos: Map<string, string>): FilaHistorialCita[] {
  if (textos.size === 0) return filas
  const turnoDeCita = turnoVigentePorCita(turnos)
  return filas.map((fila) => ({ ...fila, rellamados: textos.get(turnoDeCita.get(fila.citaId)?.id ?? '') ?? null }))
}

const SIN_RELLAMADOS: FuenteDeRellamados = { marcasDeRellamado: async () => [] }

/**
 * El historial de un periodo YA ACOTADO (ver `acotarPeriodoDelHistorial`).
 *
 * El filtro de estado es solo de la tabla de citas: el resumen por medico se
 * cuenta sobre el dia completo, si no "citados" diria menos de los que hubo,
 * y cuenta tambien los turnos sin cita suya (ver `./historial-por-medico`).
 * Los rellamados se leen en UNA consulta por periodo, despues de las demas.
 */
export async function consultarHistorial(
  fuente: FuenteDelHistorial,
  filtro: FiltroHistorial,
  rellamados: FuenteDeRellamados = SIN_RELLAMADOS,
): Promise<Historial> {
  const leido = await leerDelPeriodo(fuente, filtro)
  const textos = textosDeRellamados(await rellamados.marcasDeRellamado({ desde: filtro.desde, hasta: filtro.hasta }))
  const filas = conRellamados(filasDelHistorial(leido.citas, leido.turnos, leido.moduloDelDoctor), leido.turnos, textos)
  const delEstado = filas.filter((f) => !filtro.estado || f.estado === filtro.estado)
  return {
    desde: filtro.desde,
    hasta: filtro.hasta,
    citas: delEstado.slice(0, MAXIMO_FILAS_HISTORICO),
    medicosPorDia: medicosPorDia(filas, leido.configuracion, leido.turnos),
    truncado: leido.incompleto || delEstado.length > MAXIMO_FILAS_HISTORICO,
  }
}
