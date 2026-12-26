/**
 * Historial de turnos y Reportes contra el Backend (SPEC-31). TypeScript puro:
 * traduce `GET /api/history` y `GET /api/reports/tickets` (ver
 * `lib/contratos/informes.ts`) a los tipos que ya pintan las pantallas, y
 * arma las consultas. El resumen y "Por profesional" del reporte se usan TAL
 * CUAL vienen (cuentan todo el periodo aunque las filas vengan recortadas).
 */
import type { CierreSinConfirmarDelBackend, HistoryStatus, TicketStatus } from '@/lib/contratos/informes'
import { RUTA_HISTORIAL, RUTA_REPORTE_DE_TURNOS } from '@/lib/contratos/informes'
import { pisoDesdeElBackend, pisoYSala } from '@/lib/pantallas/pisos'
import type { FilaReporte } from '@/lib/reportes/filas'
import type { ResumenDeProfesional } from '@/lib/reportes/por-profesional'
import type { ResumenDeTurnos } from '@/lib/reportes/resumen'
import type { CierreSinConfirmar, EstadoEnHistorial, FilaHistorialCita, Historial, MedicoEnElDia } from '@/lib/turnos/historial'
import type { EstadoTurno, Jornada, Turno } from '@/lib/turnos/types'

type Objeto = Record<string, unknown>
const esObjeto = (v: unknown): v is Objeto => typeof v === 'object' && v !== null && !Array.isArray(v)
const texto = (v: unknown, porDefecto = ''): string => (typeof v === 'string' ? v : porDefecto)
const textoONulo = (v: unknown): string | null => (typeof v === 'string' && v ? v : null)
const numero = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const numeroONulo = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const lista = (v: unknown): Objeto[] => (Array.isArray(v) ? v.filter(esObjeto) : [])

// --- Estados ------------------------------------------------------------------------

export const ESTADO_DEL_HISTORIAL: Record<HistoryStatus, EstadoEnHistorial> = {
  NOT_ARRIVED: 'NO_LLEGO',
  UNCLOSED: 'SIN_CERRAR',
  ATTENDED: 'ATENDIDA',
  ABSENT: 'AUSENTE',
}
const ESTADO_DEL_HISTORIAL_FUERA = Object.fromEntries(Object.entries(ESTADO_DEL_HISTORIAL).map(([a, b]) => [b, a])) as Record<
  EstadoEnHistorial,
  HistoryStatus
>

export const ESTADO_DEL_TURNO: Record<TicketStatus, EstadoTurno> = {
  WAITING: 'EN_ESPERA',
  CALLED: 'LLAMADO',
  IN_SERVICE: 'EN_ATENCION',
  ATTENDED: 'ATENDIDO',
  ABSENT: 'AUSENTE',
  CANCELLED: 'CANCELADO',
}
const ESTADO_DEL_TURNO_FUERA = Object.fromEntries(Object.entries(ESTADO_DEL_TURNO).map(([a, b]) => [b, a])) as Record<
  EstadoTurno,
  TicketStatus
>

const CIERRE: Record<CierreSinConfirmarDelBackend, CierreSinConfirmar> = { NEXT: 'SIGUIENTE', END_OF_DAY: 'FIN_DE_JORNADA' }
const cierre = (v: unknown): CierreSinConfirmar | null => (v === 'NEXT' || v === 'END_OF_DAY' ? CIERRE[v] : null)

const JORNADA: Record<string, Jornada> = { MORNING: 'MANANA', AFTERNOON: 'TARDE', FULL_DAY: 'COMPLETA' }

// --- Consultas ----------------------------------------------------------------------

export interface FiltrosDelHistorialParaElBackend {
  desde: string
  hasta: string
  profesionalId?: string
  servicioId?: string
  estado?: string
}

function conParametros(ruta: string, parametros: Record<string, string | undefined>): string {
  const params = new URLSearchParams()
  for (const [clave, valor] of Object.entries(parametros)) if (valor) params.set(clave, valor)
  const query = params.toString()
  return query ? `${ruta}?${query}` : ruta
}

export function consultaDelHistorial(f: FiltrosDelHistorialParaElBackend): string {
  const estado = f.estado && f.estado in ESTADO_DEL_HISTORIAL_FUERA ? ESTADO_DEL_HISTORIAL_FUERA[f.estado as EstadoEnHistorial] : undefined
  return conParametros(RUTA_HISTORIAL, {
    from: f.desde,
    to: f.hasta,
    professionalId: f.profesionalId,
    serviceId: f.servicioId,
    status: estado,
  })
}

export interface FiltrosDelReporteParaElBackend {
  desde: string
  hasta: string
  servicioId?: string
  moduloId?: string
  profesionalId?: string
  estado?: string
  /** El piso y la sala de espera (SPEC-74); con los dos, se cumplen los dos. */
  piso?: string
  salaId?: string
}

export function consultaDelReporte(f: FiltrosDelReporteParaElBackend): string {
  const estado = f.estado && f.estado in ESTADO_DEL_TURNO_FUERA ? ESTADO_DEL_TURNO_FUERA[f.estado as EstadoTurno] : undefined
  return conParametros(RUTA_REPORTE_DE_TURNOS, {
    from: f.desde,
    to: f.hasta,
    serviceId: f.servicioId,
    officeId: f.moduloId,
    floor: f.piso,
    roomId: f.salaId,
    professionalId: f.profesionalId,
    status: estado,
  })
}

// --- Historial ----------------------------------------------------------------------

function filaDelHistorial(fila: Objeto): FilaHistorialCita | null {
  const estado = ESTADO_DEL_HISTORIAL[fila.status as HistoryStatus]
  if (!estado || typeof fila.appointmentId !== 'string') return null
  const documento = texto(fila.patientDocument)
  return {
    citaId: fila.appointmentId,
    fecha: texto(fila.date),
    // `horaCorta` lee una hora ISO: la de la cita completa.
    horaCita: texto(fila.startsAt),
    nombrePaciente: texto(fila.patientName),
    // Sin documento (SPEC-58) tampoco se pinta el tipo suelto.
    documentoPaciente: documento ? [textoONulo(fila.documentType), documento].filter(Boolean).join(' ') : '',
    profesionalId: texto(fila.professionalId),
    servicioId: texto(fila.serviceId),
    moduloId: textoONulo(fila.officeId),
    estado,
    horaLlegada: textoONulo(fila.arrivedAt),
    horaLlamado: textoONulo(fila.firstCalledAt),
    rellamados: textoONulo(fila.recalls),
    movidaDe: textoONulo(fila.movedFrom),
    cierreSinConfirmar: cierre(fila.unconfirmedClose),
  }
}

function medicoDelDia(dia: Objeto): MedicoEnElDia | null {
  if (typeof dia.professionalId !== 'string' || typeof dia.date !== 'string') return null
  return {
    fecha: dia.date,
    profesionalId: dia.professionalId,
    jornada: typeof dia.shift === 'string' ? (JORNADA[dia.shift] ?? null) : null,
    desde: textoONulo(dia.from),
    hasta: textoONulo(dia.to),
    citados: numero(dia.scheduled),
    atendidos: numero(dia.attended),
    ausentes: numero(dia.absent),
    noLlegaron: numero(dia.notArrived),
    sinCerrar: numero(dia.unclosed),
    movidos: numero(dia.moved),
  }
}

export function historialDesdeElBackend(respuesta: unknown): Historial {
  const r = esObjeto(respuesta) ? respuesta : {}
  return {
    desde: texto(r.from),
    hasta: texto(r.to),
    citas: lista(r.appointments).map(filaDelHistorial).filter((f): f is FilaHistorialCita => f !== null),
    medicosPorDia: lista(r.doctorsByDay).map(medicoDelDia).filter((m): m is MedicoEnElDia => m !== null),
    truncado: r.truncated === true,
  }
}

// --- Reporte ------------------------------------------------------------------------

/** Un turno de hoy como lo pinta "Turnos en curso". */
export type TurnoDelDia = Pick<
  Turno,
  'id' | 'servicioId' | 'estado' | 'fechaGeneracion' | 'horaLlamado' | 'moduloId' | 'profesionalId' | 'nombrePaciente'
>

/** Los turnos de `GET /api/tickets/today`, para "Turnos en curso" (SPEC-51). */
export function turnosDelDiaDesdeElBackend(respuesta: unknown): TurnoDelDia[] {
  return lista(respuesta).flatMap((fila) => {
    const estado = ESTADO_DEL_TURNO[fila.status as TicketStatus]
    if (!estado || typeof fila.ticketId !== 'string') return []
    return [{
      id: fila.ticketId,
      servicioId: texto(fila.serviceId),
      estado,
      fechaGeneracion: texto(fila.arrivedAt),
      horaLlamado: textoONulo(fila.firstCalledAt),
      moduloId: textoONulo(fila.officeId),
      profesionalId: textoONulo(fila.professionalId) ?? undefined,
      nombrePaciente: texto(fila.patient),
    }]
  })
}

function filaDelReporte(fila: Objeto): FilaReporte | null {
  const estado = ESTADO_DEL_TURNO[fila.status as TicketStatus]
  if (!estado || typeof fila.ticketId !== 'string') return null
  return {
    id: fila.ticketId,
    estado,
    sinConfirmar: cierre(fila.unconfirmedClose),
    fecha: texto(fila.date),
    paciente: texto(fila.patient, 'Sin nombre') || 'Sin nombre',
    documento: texto(fila.document, '—') || '—',
    medico: texto(fila.professional, '—') || '—',
    servicio: texto(fila.service, '—') || '—',
    consultorio: texto(fila.office, 'Sin llamar') || 'Sin llamar',
    sala: pisoYSala(pisoDesdeElBackend(fila.floor), fila.roomId ? textoONulo(fila.room) : null),
    procedimiento: texto(fila.procedure, '—') || '—',
    rellamados: texto(fila.recalls, '—') || '—',
    horaCita: null,
    llegada: textoONulo(fila.arrivedAt),
    llamado: textoONulo(fila.firstCalledAt),
    atencion: textoONulo(fila.servedAt),
  }
}

const ESTADOS_EN_CERO: Record<EstadoTurno, number> = { EN_ESPERA: 0, LLAMADO: 0, EN_ATENCION: 0, ATENDIDO: 0, AUSENTE: 0, CANCELADO: 0 }

function resumenDelReporte(valor: unknown): ResumenDeTurnos {
  const s = esObjeto(valor) ? valor : {}
  const porEstado = { ...ESTADOS_EN_CERO }
  if (esObjeto(s.byStatus)) {
    for (const [estado, cuantos] of Object.entries(s.byStatus)) {
      const interno = ESTADO_DEL_TURNO[estado as TicketStatus]
      if (interno) porEstado[interno] = numero(cuantos)
    }
  }
  return {
    total: numero(s.total),
    atendidos: numero(s.attended),
    ausentes: numero(s.absent),
    esperaPromedioMin: numeroONulo(s.averageWaitMin),
    porEstado,
  }
}

function porProfesional(fila: Objeto): ResumenDeProfesional {
  return {
    profesionalId: textoONulo(fila.professionalId),
    nombre: texto(fila.name, 'Sin profesional') || 'Sin profesional',
    servicio: texto(fila.service, '—') || '—',
    total: numero(fila.total),
    atendidos: numero(fila.attended),
    ausentes: numero(fila.absent),
    cancelados: numero(fila.cancelled),
    pendientes: numero(fila.pending),
    porcentajeAtendidos: numero(fila.attendedPercent),
    esperaPromedioMin: numeroONulo(fila.averageWaitMin),
  }
}

export interface ReporteDeTurnos {
  desde: string
  hasta: string
  filas: FilaReporte[]
  resumen: ResumenDeTurnos
  porProfesional: ResumenDeProfesional[]
  truncado: boolean
}

export function reporteDesdeElBackend(respuesta: unknown): ReporteDeTurnos {
  const r = esObjeto(respuesta) ? respuesta : {}
  return {
    desde: texto(r.from),
    hasta: texto(r.to),
    filas: lista(r.rows).map(filaDelReporte).filter((f): f is FilaReporte => f !== null),
    resumen: resumenDelReporte(r.summary),
    porProfesional: lista(r.byProfessional).map(porProfesional),
    truncado: r.truncated === true,
  }
}

/** Atendidos de los citados, redondeado; sin citados, `null` ("—", no 0 %). */
export function porcentajeDeAtendidos(atendidos: number, citados: number): number | null {
  return citados > 0 ? Math.round((atendidos / citados) * 100) : null
}
