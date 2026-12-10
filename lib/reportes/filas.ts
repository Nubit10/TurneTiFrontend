/**
 * Una fila del reporte de turnos, ya con los nombres resueltos. La usan la
 * tabla de la pantalla y el PDF: las dos dicen exactamente lo mismo.
 *
 * Desde SPEC-31 las arma el Backend (`GET /api/reports/tickets`, ver
 * `lib/informes/backend.ts`); `filaDeReporte` queda para un `Turno` suelto.
 *
 * El reporte es sobre PACIENTES: a quien se atendio, con que medico y a que
 * hora. El codigo del turno va al final, como referencia: por si solo no le
 * dice nada a quien lee el reporte.
 */
import type { CierreSinConfirmar } from '@/lib/turnos/historial'
import { diaColombia } from '@/lib/turnos/tiempo'
import type { EstadoTurno, Turno } from '@/lib/turnos/types'

export interface FilaReporte {
  id: string
  codigo: string
  estado: EstadoTurno
  /** Lo cerro el sistema y nadie lo confirmo. */
  sinConfirmar: CierreSinConfirmar | null
  /** AAAA-MM-DD en Colombia: el dia del turno (un reporte puede abarcar varios). */
  fecha: string
  paciente: string
  /** "CC 1234567", o "—" si el turno no vino de una cita. */
  documento: string
  medico: string
  servicio: string
  consultorio: string
  procedimiento: string
  /** "CONS 04 · 10:30, CONS 02 · 11:00", o "—" si no se volvio a llamar. */
  rellamados: string
  /** ISO, o null. */
  horaCita: string | null
  llegada: string | null
  /** El PRIMER llamado. */
  llamado: string | null
  atencion: string | null
}

export type Catalogo = ReadonlyArray<{ id: string; nombre: string }>

/** El nombre de un id del catalogo, o "—": lo comparten la tabla, el resumen por profesional y el PDF. */
export const nombreEnCatalogo = (lista: Catalogo, id?: string | null) =>
  id ? (lista.find((x) => x.id === id)?.nombre ?? '—') : '—'

export const TEXTO_DEL_ESTADO: Record<EstadoTurno, string> = {
  EN_ESPERA: 'En espera',
  LLAMADO: 'Llamado',
  EN_ATENCION: 'En atención',
  ATENDIDO: 'Atendido',
  AUSENTE: 'Ausente',
  CANCELADO: 'Cancelado',
}

/** El estado en palabras: un atendido que nadie confirmo lo dice. */
export function estadoDeLaFila(fila: Pick<FilaReporte, 'estado' | 'sinConfirmar'>): string {
  if (fila.estado === 'ATENDIDO' && fila.sinConfirmar === 'SIGUIENTE') return 'Atendido · sin confirmar'
  if (fila.estado === 'ATENDIDO' && fila.sinConfirmar === 'FIN_DE_JORNADA') return 'Atendido · sin confirmar (fin de jornada)'
  return TEXTO_DEL_ESTADO[fila.estado]
}

export function filaDeReporte(
  turno: Turno,
  catalogos: { servicios: Catalogo; modulos: Catalogo; profesionales: Catalogo },
  rellamados?: string,
): FilaReporte {
  const documento = turno.documentoPaciente
    ? [turno.tipoDocumento, turno.documentoPaciente].filter(Boolean).join(' ')
    : '—'
  return {
    id: turno.id,
    codigo: turno.codigo,
    estado: turno.estado,
    sinConfirmar: null,
    fecha: diaColombia(turno.fechaGeneracion),
    paciente: turno.nombrePaciente?.trim() || 'Sin nombre (turno de ventanilla)',
    documento,
    medico: nombreEnCatalogo(catalogos.profesionales, turno.profesionalId),
    servicio: nombreEnCatalogo(catalogos.servicios, turno.servicioId),
    // El consultorio se asigna al LLAMAR: sin el, el turno nunca se llamo.
    consultorio: turno.moduloId ? nombreEnCatalogo(catalogos.modulos, turno.moduloId) : 'Sin llamar',
    procedimiento: turno.procedimiento?.trim() || '—',
    rellamados: rellamados || '—',
    horaCita: turno.horaCita ?? null,
    llegada: turno.fechaGeneracion,
    llamado: turno.horaPrimerLlamado ?? turno.horaLlamado ?? null,
    atencion: turno.horaAtencion ?? null,
  }
}
