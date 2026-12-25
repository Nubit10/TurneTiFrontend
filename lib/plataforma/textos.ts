/** Como se dicen los estados, las fechas y los pagos en el panel del dueño (SPEC-67). TypeScript puro. */
import type { Cliente, ConceptoDelPago, EstadoDelCliente, MiPlan, MomentoDelPago, Pago, Periodo, RolDeLaCuenta, TipoDeCliente } from '@/lib/contratos/plataforma'

export type TonoDelEstado = 'green' | 'amber' | 'red' | 'slate' | 'blue'

export const ESTADO_DEL_CLIENTE: Record<EstadoDelCliente, { nombre: string; tono: TonoDelEstado; ayuda: string }> = {
  ACTIVE: { nombre: 'Al día', tono: 'green', ayuda: 'Pagó y su plan no está por vencer.' },
  EXPIRING: { nombre: 'Por vencer', tono: 'amber', ayuda: 'Su plan vence pronto.' },
  OVERDUE: { nombre: 'Vencido', tono: 'red', ayuda: 'Se venció, pero sigue en su plazo: todo le funciona.' },
  RESTRICTED: { nombre: 'Restringido', tono: 'red', ayuda: 'Se acabó el plazo: sigue llamando pacientes, pero no crea usuarios, consultorios ni televisores.' },
  SUSPENDED: { nombre: 'Suspendido', tono: 'slate', ayuda: 'Nadie de la institución puede entrar. Sus datos se conservan.' },
  NO_PLAN: { nombre: 'Sin plan', tono: 'slate', ayuda: 'Todavía no tiene un plan asignado.' },
}

export const ESTADOS_DEL_CLIENTE = Object.keys(ESTADO_DEL_CLIENTE) as EstadoDelCliente[]

export const NOMBRE_DEL_PERIODO: Record<Periodo, string> = { MONTHLY: 'Mensual', QUARTERLY: 'Trimestral', SEMIANNUAL: 'Semestral', ANNUAL: 'Anual' }
/** "$1.164.000 cada 3 meses". */
export const CADA_CUANTO: Record<Periodo, string> = { MONTHLY: 'al mes', QUARTERLY: 'cada 3 meses', SEMIANNUAL: 'cada 6 meses', ANNUAL: 'al año' }
export const TIPO_DE_CLIENTE: Record<TipoDeCliente, string> = { PRIVATE: 'IPS privada', PUBLIC: 'Hospital público' }
export const CONCEPTO_DEL_PAGO: Record<ConceptoDelPago, string> = { SUBSCRIPTION: 'Plan', SETUP: 'Puesta en marcha', OTHER: 'Otro' }
export const ROL_DE_LA_CUENTA: Record<RolDeLaCuenta, string> = { ADMIN: 'Administrador', ADMISSIONS: 'Admisionista', PORTER: 'Portero' }
export const MOMENTO_DEL_PAGO: Record<MomentoDelPago, { nombre: string; tono: TonoDelEstado }> = {
  ADVANCE: { nombre: 'Anticipado', tono: 'green' },
  ON_TIME: { nombre: 'A tiempo', tono: 'blue' },
  LATE: { nombre: 'Atrasado', tono: 'red' },
}

const dias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`
export const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

const FECHA = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

const FECHA_EN_COLOMBIA = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Bogota' })

/** "2027-01-15" -> "15 ene 2027". Un momento con hora se dice con el dia de Colombia, no el de Greenwich. */
export function fechaCorta(dia: string | null | undefined): string {
  if (!dia) return ''
  const conHora = dia.length > 10
  const fecha = new Date(conHora ? dia : `${dia}T00:00:00Z`)
  return Number.isNaN(fecha.getTime()) ? '' : (conHora ? FECHA_EN_COLOMBIA : FECHA).format(fecha).replace(/ de /g, ' ').replace('.', '')
}

/** "Vence en 5 días", "Venció hace 10 días"… */
export function cuandoVence(diasQueFaltan: number | null): string {
  if (diasQueFaltan === null) return ''
  if (diasQueFaltan === 0) return 'Vence hoy'
  if (diasQueFaltan === 1) return 'Vence mañana'
  if (diasQueFaltan > 0) return `Vence en ${dias(diasQueFaltan)}`
  return diasQueFaltan === -1 ? 'Venció ayer' : `Venció hace ${dias(-diasQueFaltan)}`
}

/** Lo que le pasa a esa cuenta, en una linea, para el dueño de Turnetix. */
export function situacionDelCliente(c: Pick<Cliente, 'status' | 'daysLeft' | 'graceEndsOn' | 'awaitingFirstPayment'>): string {
  if (c.status === 'NO_PLAN') return 'Asígnale un plan para llevar su vencimiento.'
  if (c.status === 'SUSPENDED') return 'Nadie de la institución puede entrar.'
  if (c.awaitingFirstPayment) return 'Falta registrar su primer pago.'
  const vence = cuandoVence(c.daysLeft)
  if (c.status === 'OVERDUE') return `${vence}. Todo le funciona hasta el ${fechaCorta(c.graceEndsOn)}.`
  if (c.status === 'RESTRICTED') return `${vence}. No puede crear usuarios, consultorios ni televisores.`
  return `${vence}.`
}

/** "10 días antes", "3 días después". */
export function detalleDelMomento(p: Pick<Pago, 'timing' | 'days'>): string {
  if (p.timing === 'ADVANCE') return `${dias(p.days)} antes`
  return p.timing === 'LATE' ? `${dias(p.days)} después` : ''
}

export function lugar(sede: { city: string | null; department?: string | null }): string {
  return [sede.city, sede.department].filter(Boolean).join(', ')
}

/** «IPS Salud del Sinú · Sede Cereté», o solo la institucion si la sede se llama igual. */
export const institucionYSede = (institucion: string | null | undefined, sede: string): string =>
  !institucion || institucion === sede ? sede : `${institucion} · ${sede}`

/** "Hoy", "Ayer", "Hace 12 días" o "Sin registro". */
export function ultimoIngreso(iso: string | null, ahora = new Date()): string {
  if (!iso) return 'Sin registro'
  const dia = (f: Date) => Math.floor((f.getTime() - 5 * 3_600_000) / 86_400_000)
  const hace = dia(ahora) - dia(new Date(iso))
  if (hace <= 0) return 'Hoy'
  return hace === 1 ? 'Ayer' : `Hace ${dias(hace)}`
}

type VigenciaDelPlan = Pick<MiPlan, 'status' | 'daysLeft' | 'expiresOn' | 'graceEndsOn'> & { awaitingFirstPayment?: boolean }

/** Hasta cuando esta al dia, para «Mi plan» (SPEC-72). */
export function vigenciaDeMiPlan(plan: VigenciaDelPlan): { estado: string; tono: TonoDelEstado; titulo: string; detalle: string } {
  const { nombre, tono } = ESTADO_DEL_CLIENTE[plan.status]
  if (plan.awaitingFirstPayment)
    return { estado: 'Activo', tono: plan.status === 'RESTRICTED' ? 'red' : 'green', titulo: 'Falta registrar tu primer pago', detalle: plan.graceEndsOn ? `Tienes hasta el ${fechaCorta(plan.graceEndsOn)}.` : '' }
  const vencio = plan.status === 'OVERDUE' || plan.status === 'RESTRICTED'
  const detalle = plan.status === 'OVERDUE' ? `Todo funciona hasta el ${fechaCorta(plan.graceEndsOn)}.` : `${cuandoVence(plan.daysLeft)}.`
  return { estado: nombre, tono, titulo: `${vencio ? 'Estuvo pagado' : 'Pagado'} hasta el ${fechaCorta(plan.expiresOn)}`, detalle }
}

/** El aviso fijo del administrador de la institucion; `null` si no hay nada que decirle. */
export function avisoDeMiPlan(plan: VigenciaDelPlan): { titulo: string; descripcion: string } | null {
  const fecha = fechaCorta(plan.expiresOn)
  // Recien creado no ha vencido nada: lo que falta es su primer pago.
  if (plan.awaitingFirstPayment) {
    if (plan.status === 'OVERDUE')
      return { titulo: 'Falta registrar tu primer pago', descripcion: `Todo funciona hasta el ${fechaCorta(plan.graceEndsOn)}. Si ya pagaste, escríbenos por Soporte técnico.` }
    if (plan.status === 'RESTRICTED')
      return {
        titulo: 'Falta registrar tu primer pago',
        descripcion: 'Puedes seguir llamando pacientes, pero no crear usuarios, consultorios ni televisores. Si ya pagaste, escríbenos por Soporte técnico.',
      }
    return null
  }
  if (plan.status === 'EXPIRING')
    return { titulo: `Tu plan ${cuandoVence(plan.daysLeft).toLowerCase()}`, descripcion: `Está pagado hasta el ${fecha}. Escríbenos por Soporte técnico para renovarlo.` }
  if (plan.status === 'OVERDUE')
    return { titulo: `Tu plan venció el ${fecha}`, descripcion: `Todo sigue funcionando hasta el ${fechaCorta(plan.graceEndsOn)}. Escríbenos por Soporte técnico para renovarlo.` }
  if (plan.status === 'RESTRICTED')
    return {
      titulo: `Tu plan venció el ${fecha}`,
      descripcion: 'Puedes seguir llamando pacientes, pero no crear usuarios, consultorios ni televisores hasta renovarlo.',
    }
  return null
}

/** Los departamentos de Colombia, para no escribirlos de dos maneras. */
export const DEPARTAMENTOS: readonly string[] = [
  'Amazonas', 'Antioquia', 'Arauca', 'Atlántico', 'Bogotá, D. C.', 'Bolívar', 'Boyacá', 'Caldas', 'Caquetá', 'Casanare', 'Cauca', 'Cesar',
  'Chocó', 'Córdoba', 'Cundinamarca', 'Guainía', 'Guaviare', 'Huila', 'La Guajira', 'Magdalena', 'Meta', 'Nariño', 'Norte de Santander',
  'Putumayo', 'Quindío', 'Risaralda', 'San Andrés y Providencia', 'Santander', 'Sucre', 'Tolima', 'Valle del Cauca', 'Vaupés', 'Vichada',
]

/** Un usuario propuesto con el nombre: "Marta Ruiz" -> "marta.ruiz". */
export function usuarioSugerido(nombre: string): string {
  const partes = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z\s]/g, '')
    .split(/\s+/)
    .filter(Boolean)
  return partes.length ? [partes[0], partes.length > 2 ? partes[partes.length - 2] : partes[1]].filter(Boolean).join('.').slice(0, 40) : ''
}
