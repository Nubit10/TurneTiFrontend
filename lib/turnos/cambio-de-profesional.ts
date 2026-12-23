/**
 * Cambiar a un paciente de profesional.
 *
 * Salud Plus a veces asigna mal al medico, o el medico no vino y otro atiende a
 * sus pacientes. Se mueve la cita a cualquier medico que ATIENDA (ver
 * `profesional-atiende.ts`), de cualquier servicio, conservando la hora: la
 * hora viene de Salud Plus y no se revisa cupo. Es distinto de reprogramar,
 * que cambia la hora y si pasa por la parrilla.
 *
 * NUNCA SE MUEVE A QUIEN YA FUE LLAMADO: el paciente ya oyo su nombre y va
 * camino de una puerta. Solo la cita sin llegada, o la del paciente que espera
 * sentado con su turno EN_ESPERA (el turno se mueve con el).
 *
 * El medico tal como lo trajo Salud Plus queda guardado
 * (`profesionalReporteId`): la carga reconoce la cita por el y no la duplica
 * ni la devuelve al medico de antes al volver a subir el archivo.
 */
import { idsDeMedicosQueAtienden, type CatalogoDeAtencion } from './profesional-atiende'
import { compararMedicosPorConsultorio, compararServicios } from './orden-consultorios'
import type { EstadoCita, EstadoTurno, Jornada, JornadaDelDia } from './types'

export interface EstadoParaMover {
  cita: EstadoCita
  /** El turno de la cita, si el paciente ya llego. */
  turno: EstadoTurno | null | undefined
  /** Quien lo llamo, para decirlo en el mensaje. */
  llamadoPor?: string | null
}

const POR_ESTADO_DE_CITA: Record<EstadoCita, (estado: EstadoParaMover) => string | null> = {
  PROGRAMADA: () => null,
  PRESENTADO: ({ turno, llamadoPor }) => (turno === 'EN_ESPERA' ? null : yaLlamado(llamadoPor)),
  ATENDIDA: () => 'El paciente ya fue atendido; no se puede mover.',
  CANCELADA: () => 'La cita está cancelada; no se puede mover.',
}

function yaLlamado(llamadoPor: string | null | undefined) {
  return llamadoPor ? `Ya fue llamado por ${llamadoPor}; no se puede mover.` : 'Ya fue llamado; no se puede mover.'
}

/** Por que no se puede mover la cita de profesional, o null si se puede. */
export function motivoQueImpideCambiarProfesional(estado: EstadoParaMover): string | null {
  return POR_ESTADO_DE_CITA[estado.cita](estado)
}

/** El medico con el que Salud Plus trajo la cita, aunque se haya movido despues. */
export function profesionalDelReporte(cita: { profesionalId: string; profesionalReporteId?: string | null }): string {
  return cita.profesionalReporteId ?? cita.profesionalId
}

/** Las validaciones de la peticion que no dependen del estado guardado. */
export function motivoQueImpideLaPeticion(peticion: { actual: string; destino: string; motivo: string }): string | null {
  if (peticion.destino === peticion.actual) return 'La cita ya es de ese profesional.'
  if (!peticion.motivo.trim()) return 'Escribe el motivo del cambio de profesional.'
  return null
}

export const CHOQUE_CON_OTRA_CITA = (medico: string) =>
  `${medico} ya tiene a este paciente a esa hora; no se puede mover allí.`

/** Un medico al que se puede pasar el paciente, con lo que el operador necesita para elegir. */
export interface MedicoDestino {
  id: string
  nombre: string
  consultorio: string | null
  /** La de ese dia segun sus citas; sin citas ese dia, la de su ficha. */
  jornada: Jornada
  /** `bookable`: en que jornadas se le puede dar una cita ese dia. */
  agendable?: ('MANANA' | 'TARDE')[]
}

export interface GrupoDeDestino {
  servicioId: string
  servicio: string
  medicos: MedicoDestino[]
}

type ProfesionalDestino = CatalogoDeAtencion['profesionales'][number] & { jornada: Jornada }

interface CatalogoDeDestino extends Omit<CatalogoDeAtencion, 'profesionales'> {
  profesionales: readonly ProfesionalDestino[]
}

/**
 * Los medicos que ATIENDEN, agrupados por servicio y en el orden de los
 * consultorios del hospital (ver `orden-consultorios.ts`), para elegir a quien
 * pasar al paciente. Los que no atienden no se ofrecen: el servidor los
 * rechazaria igual.
 */
export function medicosDestino(
  catalogo: CatalogoDeDestino,
  jornadasDelDia: readonly Pick<JornadaDelDia, 'profesionalId' | 'jornada'>[],
): GrupoDeDestino[] {
  const atienden = idsDeMedicosQueAtienden(catalogo)
  const ordenados = catalogo.profesionales.filter((p) => atienden.has(p.id)).sort(compararMedicosPorConsultorio(catalogo))
  const aDestino = aMedicoDestino(catalogo, jornadasDelDia)
  return catalogo.servicios
    .map((servicio) => ({
      servicioId: servicio.id,
      servicio: servicio.nombre,
      medicos: ordenados.filter((p) => p.servicioId === servicio.id).map(aDestino),
    }))
    .filter((grupo) => grupo.medicos.length > 0)
    .sort((a, b) => compararServicios(a.servicio, b.servicio))
}

function aMedicoDestino(
  catalogo: CatalogoDeDestino,
  jornadasDelDia: readonly Pick<JornadaDelDia, 'profesionalId' | 'jornada'>[],
): (profesional: ProfesionalDestino) => MedicoDestino {
  const jornadaDe = new Map(jornadasDelDia.map((j) => [j.profesionalId, j.jornada]))
  const consultorioDe = new Map(catalogo.modulos.map((m) => [m.id, m.nombre]))
  return (p) => ({
    id: p.id,
    nombre: p.nombre,
    consultorio: p.moduloId ? (consultorioDe.get(p.moduloId) ?? null) : null,
    jornada: jornadaDe.get(p.id) ?? p.jornada,
  })
}

/** Los motivos de un clic; "otro" pide escribirlo. */
export type MotivoRapido = 'salud_plus' | 'consultorio' | 'otro'

export const MOTIVOS_RAPIDOS: Record<Exclude<MotivoRapido, 'otro'>, string> = {
  salud_plus: 'Error en Salud Plus',
  consultorio: 'Cambio de consultorio',
}

/** El motivo que se envia, o null si todavia no hay uno valido (el de "Otro": 3 a 200 caracteres). */
export function motivoDelCambio(rapido: MotivoRapido | null, texto: string): string | null {
  if (!rapido) return null
  if (rapido !== 'otro') return MOTIVOS_RAPIDOS[rapido]
  const escrito = texto.trim()
  return escrito.length >= 3 && escrito.length <= 200 ? escrito : null
}

/** Texto comparable: sin tildes ni mayusculas. */
function comparable(texto: string) {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}

/** Los destinos que coinciden con lo buscado (medico o consultorio), sin el medico actual. */
export function filtrarDestinos(grupos: readonly GrupoDeDestino[], busqueda: string, actualId: string): GrupoDeDestino[] {
  const buscado = comparable(busqueda)
  const coincide = (medico: MedicoDestino) =>
    medico.id !== actualId && (!buscado || comparable(`${medico.nombre} ${medico.consultorio ?? ''}`).includes(buscado))
  return grupos
    .map((grupo) => ({ ...grupo, medicos: grupo.medicos.filter(coincide) }))
    .filter((grupo) => grupo.medicos.length > 0)
}
