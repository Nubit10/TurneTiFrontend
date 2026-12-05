/**
 * Cuando un medico ATIENDE.
 *
 * El administrador desactiva consultorios o servicios enteros (en el hospital
 * solo funcionan algunos consultorios de consulta externa y los de
 * odontologia). Desde ese momento sus medicos y sus citas dejan de existir para
 * la seccion Citas: no salen en la parrilla, no se les agenda y la carga diaria
 * no les escribe. Sin aviso: es decision del administrador.
 *
 * UNA SOLA REGLA PARA TODO. La usan la parrilla del dia, agendar, reprogramar y
 * la carga del reporte, en los dos repositorios. Con una copia por sitio, una se
 * quedaria atras y la cita de un consultorio cerrado se colaria por ella.
 *
 * EL CONSULTORIO ES EL DEL MEDICO, no el de la cita: en este sistema la cita no
 * lleva consultorio (ver `Profesional.moduloId`).
 *
 * Ocultar no es borrar: la regla no guarda memoria, asi que al reactivar el
 * consultorio sus citas vuelven a verse tal como estaban.
 */
import type { Modulo, Profesional, Servicio } from './types'

/** Lo unico que la regla mira de cada pieza del catalogo. */
export interface PiezaDelCatalogo {
  nombre: string
  activo: boolean
}

export interface MedicoEnSuSitio {
  profesional: PiezaDelCatalogo
  /** `null` si el servicio no existe: ante la duda, no se agenda. */
  servicio: PiezaDelCatalogo | null
  /** `null` si el medico no tiene consultorio asignado, que no lo impide. */
  consultorio: ConsultorioDelCatalogo | null
}

/**
 * Un consultorio con su servicio DUEÑO, que puede no ser el del medico (un
 * salon general tiene doctores de varios servicios). Sin servicio es una
 * ventanilla suelta y vale para cualquiera.
 */
export interface ConsultorioDelCatalogo extends PiezaDelCatalogo {
  servicio?: PiezaDelCatalogo | null
}

/**
 * Por que un consultorio esta fuera de uso (desactivado, o de un servicio
 * desactivado), o `null` si esta en uso. Es el mismo criterio que oculta su
 * casilla del televisor: desde un consultorio que no se ve no se llama.
 */
export function motivoDeConsultorioFueraDeUso(consultorio: ConsultorioDelCatalogo): string | null {
  const causa = causaDelConsultorio(consultorio)
  return causa ? `${FRASE[causa.que](causa.nombre, 'El')}; no se puede llamar desde ahi.` : null
}

function causaDelConsultorio(consultorio: ConsultorioDelCatalogo): Causa | null {
  if (!consultorio.activo) return { que: 'consultorio', nombre: consultorio.nombre }
  if (consultorio.servicio && !consultorio.servicio.activo) return { que: 'servicio_del_consultorio', nombre: consultorio.nombre }
  return null
}

/**
 * Quien lee el motivo: el que agenda en Citas, admisiones con el paciente
 * delante, o el propio medico en su consultorio. La regla es la misma; cambia
 * solo como se le dice a cada uno.
 */
export type UsoDelMedico = 'agendar' | 'admisionar' | 'atender'

interface Causa {
  que: 'profesional' | 'sin_servicio' | 'servicio' | 'consultorio' | 'servicio_del_consultorio'
  /** De la pieza desactivada; vacio cuando no hace falta nombrarla. */
  nombre: string
}

function causaPorLaQueNoAtiende({ profesional, servicio, consultorio }: MedicoEnSuSitio): Causa | null {
  if (!profesional.activo) return { que: 'profesional', nombre: '' }
  if (!servicio) return { que: 'sin_servicio', nombre: '' }
  if (!servicio.activo) return { que: 'servicio', nombre: servicio.nombre }
  return consultorio ? causaDelConsultorio(consultorio) : null
}

/** La pieza desactivada, dicha a un tercero ("El") o al propio medico ("Tu"). */
const FRASE: Record<Causa['que'], (nombre: string, articulo: 'El' | 'Tu') => string> = {
  profesional: (_nombre, articulo) => (articulo === 'Tu' ? 'Tu perfil de profesional esta inactivo' : 'El profesional esta inactivo'),
  sin_servicio: (_nombre, articulo) => `${articulo} servicio no existe`,
  servicio: (nombre, articulo) => `${articulo} servicio ${nombre} esta desactivado`,
  consultorio: (nombre, articulo) => `${articulo} consultorio ${nombre} esta desactivado`,
  servicio_del_consultorio: (nombre, articulo) => `${articulo} consultorio ${nombre} es de un servicio desactivado`,
}

const CIERRE: Record<UsoDelMedico, string> = {
  agendar: '.',
  admisionar: '; esta cita no se puede admisionar.',
  atender: '. Habla con el administrador.',
}

/** Por que el medico no atiende, en palabras para quien lo lee; `null` si atiende. */
export function motivoPorElQueNoAtiende(medico: MedicoEnSuSitio, uso: UsoDelMedico = 'agendar'): string | null {
  const causa = causaPorLaQueNoAtiende(medico)
  if (!causa) return null
  return `${FRASE[causa.que](causa.nombre, uso === 'atender' ? 'Tu' : 'El')}${CIERRE[uso]}`
}

export function medicoAtiende(medico: MedicoEnSuSitio): boolean {
  return motivoPorElQueNoAtiende(medico) === null
}

/**
 * Un consultorio (o ventanilla) esta en uso si esta activo y su servicio, si
 * tiene, tambien. Es lo que decide si puede tener casilla en el televisor: el
 * de un servicio desactivado queda fuera de uso aunque el modulo siga activo.
 */
export function consultorioEnUso(
  modulo: { activo: boolean; servicioId?: string | null },
  serviciosActivos: ReadonlySet<string>,
): boolean {
  return modulo.activo && (!modulo.servicioId || serviciosActivos.has(modulo.servicioId))
}

/** El catalogo en lo que la regla necesita (ISP: sirve la fila de Prisma o el tipo del dominio). */
export interface CatalogoDeAtencion {
  profesionales: readonly (Pick<Profesional, 'id' | 'activo' | 'servicioId'> & PiezaDelCatalogo & { moduloId?: string | null })[]
  servicios: readonly (Pick<Servicio, 'id'> & PiezaDelCatalogo)[]
  modulos: readonly (Pick<Modulo, 'id'> & PiezaDelCatalogo & { servicioId?: string | null })[]
}

/** Los ids de los medicos del catalogo que atienden. */
export function idsDeMedicosQueAtienden(catalogo: CatalogoDeAtencion): Set<string> {
  const enSuSitio = ubicadorDeMedicos(catalogo)
  const atienden = catalogo.profesionales.filter((profesional) => medicoAtiende(enSuSitio(profesional)))
  return new Set(atienden.map((profesional) => profesional.id))
}

/**
 * Por que no atiende el medico `profesionalId`, segun el catalogo; `null` si
 * atiende. Un id que no esta en el catalogo no atiende: ante la duda, no.
 */
export function motivoSegunElCatalogo(
  catalogo: CatalogoDeAtencion,
  profesionalId: string,
  uso: UsoDelMedico,
): string | null {
  const profesional = catalogo.profesionales.find((candidato) => candidato.id === profesionalId)
  if (!profesional) return motivoPorElQueNoAtiende({ profesional: { nombre: '', activo: false }, servicio: null, consultorio: null }, uso)
  return motivoPorElQueNoAtiende(ubicadorDeMedicos(catalogo)(profesional), uso)
}

type ProfesionalDelCatalogo = CatalogoDeAtencion['profesionales'][number]

/** Junta a cada medico con su servicio y su consultorio del catalogo. */
function ubicadorDeMedicos(catalogo: CatalogoDeAtencion): (profesional: ProfesionalDelCatalogo) => MedicoEnSuSitio {
  const servicioPorId = new Map(catalogo.servicios.map((servicio) => [servicio.id, servicio]))
  const consultorioPorId = new Map(
    catalogo.modulos.map((modulo) => [
      modulo.id,
      { ...modulo, servicio: modulo.servicioId ? (servicioPorId.get(modulo.servicioId) ?? null) : null },
    ]),
  )
  return (profesional) => ({
    profesional,
    servicio: servicioPorId.get(profesional.servicioId) ?? null,
    consultorio: profesional.moduloId ? (consultorioPorId.get(profesional.moduloId) ?? null) : null,
  })
}
