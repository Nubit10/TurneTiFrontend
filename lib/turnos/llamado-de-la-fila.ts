/**
 * Llamar fuera del orden de la fila, o antes de la hora de la cita.
 *
 * EL QUE LLEGA TEMPRANO QUEDA CONGELADO EN EL PUESTO DE SU CITA (`claveFila`
 * es la hora de la cita): nunca pasa delante de citas anteriores, aunque esas
 * no hayan llegado. Pero el medico decide: puede llamar a un paciente concreto
 * tocando su fila (un adulto mayor, un niño enfermo), y puede llamar a alguien
 * cuya cita todavia no llega. Lo segundo se confirma antes, con cuantas citas
 * anteriores siguen sin llegar. Nunca se bloquea.
 *
 * El que llego TARDE perdio su cita y espera detras de todos los puntuales
 * (`ordenAtencion`). Llamarlo mientras hay puntuales esperando (no
 * prioritarios) tambien se confirma antes, con cuantos son (nov. 2026): asi un
 * toque accidental no salta la fila. Sin puntuales esperando se llama directo.
 * Queda auditado como fuera de orden (`saltados`, `llegoTarde`).
 *
 * Las dos preguntas van en un solo dialogo y una sola confirmacion
 * (`confirmadoAntesDeHora`) vale para las dos.
 *
 * Puro: lo usan los dos repositorios, la ruta (para auditar) y la pantalla.
 */
import { perdioSuCita } from './estadisticas'
import { ConflictoDeTurno } from './errores'
import type { EstadoCita, Turno } from './types'

/** La cita todavia no llega. Sin hora de cita (ventanilla) no hay hora que esperar. */
export function aunNoEsSuHora(horaCita: string | null | undefined, ahora: string): boolean {
  if (!horaCita) return false
  return new Date(horaCita).getTime() > new Date(ahora).getTime()
}

/** Las citas de antes de `horaCita` cuyo paciente todavia no ha llegado. */
export function citasAnterioresSinLlegar(
  citas: readonly { horaCita: string; estado: EstadoCita }[],
  horaCita: string,
): number {
  const limite = new Date(horaCita).getTime()
  return citas.filter((cita) => cita.estado === 'PROGRAMADA' && new Date(cita.horaCita).getTime() < limite).length
}

/** A cuantos pacientes de la fila (en orden) se salta quien llama a `turnoId`. */
export function saltados(fila: readonly { id: string }[], turnoId: string): number {
  return Math.max(0, fila.findIndex((turno) => turno.id === turnoId))
}

/** Lo que la pantalla necesita para preguntar "¿Seguro que quieres llamar a ...?". */
export interface ConfirmacionAntesDeHora {
  turnoId: string
  codigo: string
  nombrePaciente: string | null
  horaCita: string
  /** Su cita todavia no llega. */
  antesDeHora: boolean
  /** Citas de antes de la suya que todavia no han llegado. */
  citasAntes: number
  /** Llego despues de su cita (`perdioSuCita`). */
  llegoTarde: boolean
  /** Si llego tarde: los que llegaron a tiempo (no prioritarios) que siguen esperando. */
  aTiempoDelante: number
}

type TurnoDeLaFila = Pick<Turno, 'id' | 'prioridad' | 'claveFila' | 'horaCita'>

/** Los puntuales no prioritarios que esperan, sin contar al propio turno. */
export function puntualesEsperando(fila: readonly TurnoDeLaFila[], turnoId: string): number {
  return fila.filter((otro) => otro.id !== turnoId && otro.prioridad !== 'PRIORITARIO' && !perdioSuCita(otro)).length
}

/**
 * La pregunta que hay que hacer antes de llamar a `turno`, o null si se llama
 * directo (ya es su hora, no tiene cita, o el medico ya confirmo).
 */
export function confirmacionNecesaria(llamado: {
  turno: TurnoDeLaFila & { codigo: string; nombrePaciente?: string | null }
  /** La fila en espera del medico (con o sin el propio turno). */
  fila: readonly TurnoDeLaFila[]
  citasDelMedico: readonly { horaCita: string; estado: EstadoCita }[]
  ahora: string
  confirmado: boolean
}): ConfirmacionAntesDeHora | null {
  const { turno } = llamado
  if (llamado.confirmado || !turno.horaCita) return null
  const antesDeHora = aunNoEsSuHora(turno.horaCita, llamado.ahora)
  const llegoTarde = perdioSuCita(turno)
  const aTiempoDelante = llegoTarde ? puntualesEsperando(llamado.fila, turno.id) : 0
  if (!antesDeHora && aTiempoDelante === 0) return null
  return {
    turnoId: turno.id,
    codigo: turno.codigo,
    nombrePaciente: turno.nombrePaciente ?? null,
    horaCita: turno.horaCita,
    antesDeHora,
    citasAntes: antesDeHora ? citasAnterioresSinLlegar(llamado.citasDelMedico, turno.horaCita) : 0,
    llegoTarde,
    aTiempoDelante,
  }
}

type PeticionConfirmada = { confirmadoAntesDeHora?: boolean; confirmadoParaTurnoId?: string }

/**
 * Una pantalla abierta antes de la actualizacion que agrego
 * `confirmadoParaTurnoId` confirma sin decir para quien: esa confirmacion
 * podria valer para otro paciente que el medico no vio. Decision del hospital
 * (nov. 2026): sin plazo de gracia, se pide recargar de inmediato.
 */
function esConfirmacionVieja(peticion: PeticionConfirmada) {
  return peticion.confirmadoAntesDeHora === true && !peticion.confirmadoParaTurnoId
}

/** Si el medico confirmo llamar antes de su hora a ESTE paciente. */
export function confirmoPara(peticion: PeticionConfirmada, turnoId: string): boolean {
  return peticion.confirmadoAntesDeHora === true && peticion.confirmadoParaTurnoId === turnoId
}

/**
 * Se llama SOLO cuando hace falta la confirmacion: una pantalla vieja que
 * confirmo sin id no recibe la pregunta de nuevo (no sabria contestarla bien),
 * sino un 409 que pide recargar.
 */
export function exigirPantallaAlDia(peticion: PeticionConfirmada) {
  if (esConfirmacionVieja(peticion)) {
    throw new ConflictoDeTurno('Tu pantalla es de una version anterior del sistema. Recarga la pagina y vuelve a llamar.')
  }
}

/** Por que el paciente tocado no se puede llamar: de otro medico, o ya no espera. */
export function motivoDeNoEstarEnLaFila(
  turno: { profesionalId?: string | null } | null | undefined,
  profesionalId: string | undefined,
): string {
  if (turno && turno.profesionalId !== profesionalId) return 'Ese paciente no esta en tu agenda.'
  return 'Ese paciente ya no esta en espera. Actualiza tu pantalla.'
}

/** La pregunta al medico por un paciente que llego tarde, con cuantos puntuales esperan. */
export function avisoDeLlegadaTarde(aTiempoDelante: number): string {
  const esperan = aTiempoDelante === 1 ? 'hay 1 paciente que llegó a tiempo esperando' : `hay ${aTiempoDelante} pacientes que llegaron a tiempo esperando`
  return `Este paciente llegó tarde y ${esperan}. ¿Llamarlo de todas formas?`
}
