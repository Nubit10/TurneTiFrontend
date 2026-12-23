/**
 * El horario COMPLETO de hoy para "Nueva cita" (SPEC-54): las dos jornadas,
 * con todos los médicos a los que hoy se les puede dar una cita.
 *
 * POR QUÉ NO SIRVE LA AGENDA QUE SE ESTÁ MIRANDO. Trae una sola jornada, solo
 * a los médicos que ya tienen citas en ella, y con el filtro que esté puesto.
 * De ahí salía una lista vacía en un negocio nuevo, y al médico recién creado
 * no había forma de darle su primera cita. De la agenda solo se toman las
 * horas de cada jornada, que no dependen del filtro.
 */
import type { AgendaDelDia, JornadaDeLaAgenda } from '@/lib/citas/agenda-por-tarjetas'
import type { GrupoDeDestino, MedicoDestino } from '@/lib/turnos/cambio-de-profesional'
import type { BloqueHorario, CitaEnHorario, ColumnaHorario, HorarioDia } from '@/lib/turnos/types'

type JornadaDeUnBloque = BloqueHorario['jornada']

/** El Backend dice en cuáles (`bookable`); sin el dato, las de su jornada de ese día. */
function agendableEn(medico: MedicoDestino, jornada: JornadaDeUnBloque): boolean {
  if (medico.agendable) return medico.agendable.includes(jornada)
  return medico.jornada === 'COMPLETA' || medico.jornada === jornada
}

function bloqueDe(jornada: JornadaDeLaAgenda, grupos: readonly GrupoDeDestino[], deLaJornada: readonly CitaEnHorario[]): BloqueHorario {
  const cuantas = (id: string) => deLaJornada.filter((cita) => cita.profesionalId === id).length
  const columnas: ColumnaHorario[] = grupos.flatMap((grupo) =>
    grupo.medicos
      .filter((medico) => agendableEn(medico, jornada.jornada))
      .map((medico) => ({
        profesionalId: medico.id,
        profesionalNombre: medico.nombre,
        servicioNombre: grupo.servicio,
        moduloNombre: medico.consultorio,
        citas: cuantas(medico.id),
      })),
  )
  const citas: BloqueHorario['citas'] = {}
  for (const cita of deLaJornada) (citas[`${cita.profesionalId}|${cita.hora}`] ??= []).push(cita)
  const agendables = new Set(jornada.franjas)
  const horas = [...new Set([...jornada.franjas, ...deLaJornada.map((cita) => cita.hora)])].sort()
  return {
    jornada: jornada.jornada,
    etiqueta: jornada.etiqueta,
    desde: jornada.desde,
    hasta: jornada.hasta,
    filas: horas.map((hora) => ({ hora, agendable: agendables.has(hora) })),
    columnas,
    citas,
  }
}

export function horarioParaAgendar(
  agenda: Pick<AgendaDelDia, 'fecha' | 'jornadas'>,
  grupos: readonly GrupoDeDestino[],
  citas: readonly CitaEnHorario[],
): HorarioDia {
  const [primera, ...otras] = agenda.jornadas
  // Cada cita en su jornada; las de fuera de rango (6:50, almuerzo), en la anterior más cercana.
  const jornadaDe = (cita: CitaEnHorario) => [...otras].reverse().find((j) => cita.hora >= j.desde) ?? primera
  return {
    fecha: agenda.fecha,
    duracionCitaMinutos: 0,
    bloques: agenda.jornadas.map((jornada) => bloqueDe(jornada, grupos, citas.filter((cita) => jornadaDe(cita) === jornada))),
    fueraDeHorario: [],
  }
}
