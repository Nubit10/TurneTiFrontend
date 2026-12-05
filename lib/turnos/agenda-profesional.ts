/**
 * La agenda del dia de un doctor, armada igual en las dos implementaciones del
 * repositorio.
 *
 * Se ordenaba por hora de cita, y la fila real (la de "Siguiente") va por
 * `ordenAtencion`: el doctor veia a un paciente arriba y el sistema llamaba a
 * otro. Ahora el orden es el de lo que el doctor puede hacer:
 *
 *   1. En atencion.
 *   2. En espera, en el orden real de atencion, con su puesto (1 = el proximo).
 *   3. Pendientes de confirmar (ausentes y cerrados al pasar al siguiente).
 *   4. Atendidos.
 *   5. Los que aun no llegan.
 *
 * Puro: recibe cada cita con su turno (si ya lo genero) y no sabe de donde
 * salieron.
 */
import { ordenAtencion } from './estadisticas'
import { esCierrePorFinDeJornada } from './reglas-cierre'
import { llegoTarde } from './reglas-fila'
import { jornadaTerminadaPara, sePuedeVolverALlamar, type JornadaDelIntento } from './reglas-recuperacion'
import type { Cita, EstadoAgendaItem, EstadoTurno, ItemAgendaProfesional, Turno } from './types'

export type GrupoDeAgenda = 'EN_ATENCION' | 'EN_ESPERA' | 'SIN_RESPUESTA' | 'ATENDIDO' | 'NO_HA_LLEGADO'

/** El orden de los grupos en la lista. */
export const ORDEN_DE_GRUPOS: readonly GrupoDeAgenda[] = ['EN_ATENCION', 'EN_ESPERA', 'SIN_RESPUESTA', 'ATENDIDO', 'NO_HA_LLEGADO']

/**
 * Como ve el doctor cada estado del turno. Un turno cancelado no tiene flujo
 * hoy; si lo tuviera, es mas honesto mostrarlo como ausente que como
 * "programada".
 */
const ESTADO_EN_AGENDA: Record<EstadoTurno, EstadoAgendaItem> = {
  EN_ESPERA: 'EN_ESPERA',
  LLAMADO: 'LLAMADO',
  EN_ATENCION: 'EN_ATENCION',
  ATENDIDO: 'ATENDIDA',
  AUSENTE: 'AUSENTE',
  CANCELADO: 'AUSENTE',
}

const GRUPO_POR_ESTADO: Record<EstadoAgendaItem, GrupoDeAgenda> = {
  LLAMADO: 'EN_ATENCION',
  EN_ATENCION: 'EN_ATENCION',
  EN_ESPERA: 'EN_ESPERA',
  AUSENTE: 'SIN_RESPUESTA',
  ATENDIDA: 'ATENDIDO',
  PROGRAMADA: 'NO_HA_LLEGADO',
}

/** En que grupo va un paciente. El cerrado al pasar al siguiente no fue atendido: no respondio. */
export function grupoDeAgenda(item: Pick<ItemAgendaProfesional, 'estado' | 'cierreAutomatico'>): GrupoDeAgenda {
  if (item.estado === 'ATENDIDA' && item.cierreAutomatico) return 'SIN_RESPUESTA'
  return GRUPO_POR_ESTADO[item.estado]
}

export interface CitaDeLaAgenda {
  cita: Pick<Cita, 'id' | 'documentoPaciente' | 'nombrePaciente' | 'horaCita'>
  turno: Turno | null
}

/**
 * La agenda ya ordenada. `jornada` acota "Volver a llamar" a los pacientes del
 * dia y a la jornada del medico (ver `reglas-recuperacion.ts`).
 */
export function armarAgenda(filas: readonly CitaDeLaAgenda[], jornada: JornadaDelIntento): ItemAgendaProfesional[] {
  const puestos = puestosEnLaFila(filas)
  return filas.map((fila) => itemDeAgenda(fila, puestos, jornada)).sort(ordenDeAgenda)
}

function puestosEnLaFila(filas: readonly CitaDeLaAgenda[]): Map<string, number> {
  const enEspera = filas.flatMap(({ turno }) => (turno?.estado === 'EN_ESPERA' ? [turno] : []))
  return new Map(enEspera.sort(ordenAtencion).map((turno, indice) => [turno.id, indice + 1]))
}

function itemDeAgenda({ cita, turno }: CitaDeLaAgenda, puestos: Map<string, number>, jornada: JornadaDelIntento): ItemAgendaProfesional {
  return {
    citaId: cita.id,
    documentoPaciente: cita.documentoPaciente,
    nombrePaciente: cita.nombrePaciente,
    horaCita: cita.horaCita,
    ...datosDelTurno(turno, cita.horaCita),
    puestoEnFila: (turno && puestos.get(turno.id)) ?? null,
    recuperable: Boolean(turno && sePuedeVolverALlamar(turno, jornada)),
    jornadaTerminoA: turno ? jornadaTerminadaPara(turno, jornada) : null,
  }
}

function datosDelTurno(turno: Turno | null, horaCita: string) {
  return {
    turnoId: turno?.id ?? null,
    estado: turno ? ESTADO_EN_AGENDA[turno.estado] : 'PROGRAMADA',
    codigo: turno?.codigo ?? null,
    vecesLlamado: turno?.vecesLlamado ?? 0,
    cierreAutomatico: turno?.cierreAutomatico ?? false,
    cierrePorFinDeJornada: turno ? esCierrePorFinDeJornada(turno) : false,
    horaLlegada: turno?.fechaGeneracion ?? null,
    prioridad: turno?.prioridad ?? null,
    horaPrimerLlamado: turno?.horaPrimerLlamado ?? null,
    horaUltimoLlamado: turno?.horaLlamado ?? null,
    horaAtencion: turno?.horaAtencion ?? null,
    llegoTarde: turno ? llegoTarde(horaCita, turno.fechaGeneracion) : false,
  } satisfies Partial<ItemAgendaProfesional>
}

function ordenDeAgenda(a: ItemAgendaProfesional, b: ItemAgendaProfesional): number {
  return (
    ORDEN_DE_GRUPOS.indexOf(grupoDeAgenda(a)) - ORDEN_DE_GRUPOS.indexOf(grupoDeAgenda(b)) ||
    (a.puestoEnFila ?? 0) - (b.puestoEnFila ?? 0) ||
    Date.parse(a.horaCita) - Date.parse(b.horaCita)
  )
}
