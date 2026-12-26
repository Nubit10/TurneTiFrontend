/**
 * CONTRATO CON EL BACKEND: el panel del dueño de Turnetix y las sedes de una
 * institucion (SPEC-67; SPEC-56 del Backend). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 * Solo `SUPER_ADMIN`:
 *   GET   /api/platform/overview             -> ResumenDeLaPlataforma
 *   GET   /api/platform/clients?q&status     -> { total, clients: Cliente[] }
 *   POST  /api/platform/clients              -> Cliente (con sus sedes y sus administradores)
 *   GET   /api/platform/clients/:id          -> ClienteConPagos
 *   PATCH /api/platform/clients/:id          -> ClienteConPagos
 *   POST  /api/platform/clients/:id/suspend|resume
 *   POST  /api/platform/clients/:id/sites    ·  PATCH /api/platform/sites/:id
 *   POST  /api/platform/clients/:id/payments ·  POST /api/platform/payments/:id/void { reason }
 *   GET   /api/platform/payments?clientId&from&to&timing&limit&offset
 *   GET   /api/platform/plans · POST · PATCH /:id · PUT /api/platform/billing-settings
 *   GET   /api/platform/users?q&clientId&role&severalSites&state&limit&offset · POST · PATCH /:id
 *
 * Periodo gratuito (SPEC-64 del Backend): `trialEndsOn` al crear y en el PATCH, solo antes del primer pago;
 * `null` lo quita. El vencimiento queda en esa fecha y el primer pago cuenta desde ahi.
 *
 * Sedes y administradores (SPEC-65 del Backend): cada sede ya trae los suyos y solo se cobran los
 * adicionales (`extraScreens`). Al crear van `owner` (el dueño: tiene su cuenta y no administra sedes), `sites[]` y
 * `admins[]` (`allSites` o `sites: [posiciones]`), cada uno con su usuario y su contraseña. Un 400 trae `field`
 * (`owner.username`, `admins.1.username`) y, si una sede queda sin quien la administre,
 * `code: 'site_without_admin'`.
 *
 * Administradores y dueño: `GET /api/my-plan` -> MiPlan (sin precios; SPEC-60 del Backend). Quien administra varias sedes:
 * `GET /api/my-sites` y `POST /api/my-sites/:id/enter`.
 */
const BASE = '/api/platform'
export const RUTA_RESUMEN = `${BASE}/overview`
export const RUTA_CLIENTES = `${BASE}/clients`
export const rutaDelCliente = (id: string) => `${BASE}/clients/${id}`
export const rutaSuspender = (id: string) => `${BASE}/clients/${id}/suspend`
export const rutaReactivar = (id: string) => `${BASE}/clients/${id}/resume`
export const rutaDeSedesDelCliente = (id: string) => `${BASE}/clients/${id}/sites`
export const rutaDeLaSede = (id: string) => `${BASE}/sites/${id}`
export const rutaDePagosDelCliente = (id: string) => `${BASE}/clients/${id}/payments`
export const RUTA_PAGOS = `${BASE}/payments`
export const rutaAnularPago = (id: string) => `${BASE}/payments/${id}/void`
export const RUTA_PLANES = `${BASE}/plans`
export const rutaDelPlan = (id: string) => `${BASE}/plans/${id}`
export const RUTA_COBRO = `${BASE}/billing-settings`
export const RUTA_USUARIOS_DE_LA_PLATAFORMA = `${BASE}/users`
export const rutaDelUsuarioDeLaPlataforma = (id: string) => `${BASE}/users/${id}`
export const RUTA_MI_PLAN = '/api/my-plan'
export const RUTA_MIS_SEDES = '/api/my-sites'
export const rutaEntrarALaSede = (id: string) => `/api/my-sites/${id}/enter`

export type Periodo = 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUAL' | 'ANNUAL'
export type TipoDeCliente = 'PRIVATE' | 'PUBLIC'
export type EstadoDelCliente = 'NO_PLAN' | 'TRIAL' | 'ACTIVE' | 'EXPIRING' | 'OVERDUE' | 'RESTRICTED' | 'SUSPENDED'
export type ConceptoDelPago = 'SUBSCRIPTION' | 'OTHER'
export type MomentoDelPago = 'ADVANCE' | 'ON_TIME' | 'LATE'
export type RolDeLaCuenta = 'OWNER' | 'ADMIN' | 'ADMISSIONS' | 'PORTER'

export interface Plan {
  id: string
  name: string
  description: string
  integration: boolean
  monthlyPrice: number
  extraScreenPrice: number
  /** Los que trae el plan en la sede principal, sin sumar nada. */
  includedScreens: number
  /** Lo que vale cada sede adicional, con sus propios televisores incluidos. */
  extraSitePrice: number
  siteIncludedScreens: number
  minimumMonthlyPrice: number
  features: string[]
  isActive: boolean
  clients: number
}

export interface Cobro {
  quarterlyDiscount: number
  semiannualDiscount: number
  annualDiscount: number
  privateGraceDays: number
  publicGraceDays: number
}

export interface PlanesYCobro {
  plans: Plan[]
  settings: Cobro
}

export interface Cotizacion {
  /** Lo que da la lista de precios, al mes. */
  listMonthly: number
  /** Lo que paga al mes: el acordado, o el de lista. */
  monthly: number
  months: number
  discountPercent: number
  discount: number
  total: number
}

export interface SedeDelCliente {
  id: string
  name: string
  code: string
  city: string | null
  department: string | null
  isActive: boolean
  isMain: boolean
  /** Los que ya trae esta sede; `null` sin plan. */
  includedScreens: number | null
  extraScreens: number
  /** Incluidos mas adicionales; `null` sin plan: no hay tope. */
  totalScreens: number | null
  linkedScreens: number
  connectedScreens: number
  monthlyPrice: number | null
  users: number
  activeUsers: number
  recentUsers: number
  createdAt: string
}

/** El dueño: entra a ver su plan y no administra ninguna sede. */
export interface DuenoDelCliente {
  id: string
  fullName: string
  username: string
  isActive: boolean
  lastLoginAt: string | null
}

export interface AdministradorDelCliente extends DuenoDelCliente {
  /** Todas, tambien las que se abran despues. */
  allSites: boolean
  siteIds: string[]
}

export interface Cliente {
  id: string
  name: string
  taxId: string | null
  kind: TipoDeCliente
  contactName: string | null
  contactPhone: string | null
  contactEmail: string | null
  contractNumber: string | null
  notes: string | null
  plan: Pick<Plan, 'id' | 'name' | 'integration' | 'includedScreens' | 'siteIncludedScreens' | 'minimumMonthlyPrice'> | null
  period: Periodo
  agreedMonthlyPrice: number | null
  startsOn: string | null
  expiresOn: string | null
  awaitingFirstPayment: boolean
  /** Hasta cuando fue o es gratis; `null` si no se le dio. */
  trialEndsOn: string | null
  /** Esta en su periodo gratuito, o se le acabo y todavia no paga. */
  isTrial: boolean
  status: EstadoDelCliente
  /** Negativo: dias de atraso. */
  daysLeft: number | null
  graceEndsOn: string | null
  suspendedAt: string | null
  quote: Cotizacion | null
  sites: SedeDelCliente[]
  owners: DuenoDelCliente[]
  admins: AdministradorDelCliente[]
  users: { total: number; active: number; recent: number }
  createdAt: string
}

export interface Pago {
  id: string
  concept: ConceptoDelPago
  amount: number
  months: number
  paidOn: string
  coversFrom: string | null
  coversTo: string | null
  timing: MomentoDelPago | null
  days: number
  method: string | null
  reference: string | null
  note: string | null
  recordedBy: string | null
  voidedAt: string | null
  voidReason: string | null
  createdAt: string
}

export interface ClienteConPagos extends Cliente {
  payments: Pago[]
}

export interface ListaDePagos {
  total: number
  summary: { amount: number; payments: number; advance: number; onTime: number; late: number }
  payments: (Pago & { client: { id: string; name: string } })[]
}

export interface PendienteDelResumen {
  id: string
  name: string
  status: EstadoDelCliente
  daysLeft: number | null
  expiresOn: string | null
  graceEndsOn: string | null
  awaitingFirstPayment: boolean
  isTrial: boolean
  planName: string | null
  amount: number | null
}

export interface ResumenDeLaPlataforma {
  today: string
  clients: { total: number; sites: number; byStatus: Record<EstadoDelCliente, number>; byPlan: { name: string; clients: number }[] }
  attention: PendienteDelResumen[]
  income: { monthly: number; receivedThisMonth: number; advance: number; onTime: number; late: number; overdue: number; overdueClients: number }
  users: { total: number; active: number; recent: number }
  screens: { contracted: number; linked: number; connected: number }
  support: { open: number; priority: number; unread: number }
}

export type EstadoDeLaCuenta = 'in' | 'out' | 'off'

export interface CuentaDeLaPlataforma {
  id: string
  fullName: string
  username: string
  role: RolDeLaCuenta
  isActive: boolean
  /** Administra todas las sedes del cliente, tambien las que se abran despues. */
  allSites: boolean
  /** Todas las que alcanza, con la suya. */
  sites: { id: string; name: string }[]
  lastLoginAt: string | null
  createdAt: string
  site: { id: string; name: string; city: string | null; isActive: boolean }
  client: { id: string; name: string } | null
}

export interface ListaDeCuentas {
  total: number
  counts: { total: number; active: number; recent: number }
  users: CuentaDeLaPlataforma[]
}

export interface MiPlan {
  institution: string
  status: EstadoDelCliente
  daysLeft: number | null
  startsOn: string | null
  expiresOn: string | null
  graceEndsOn: string | null
  awaitingFirstPayment: boolean
  /** Lo que tiene es su periodo gratuito; termina en `expiresOn`. */
  isTrial: boolean
  plan: {
    name: string
    description: string
    integration: boolean
    /** En la sede principal, y en cada sede adicional. */
    includedScreens: number
    siteIncludedScreens: number
    features: string[]
    /** El plan que este trae completo («todo lo del plan Esencial»), con lo suyo. */
    base: { name: string; features: string[] } | null
  } | null
  /** Las que administra y estan encendidas. */
  sites: { id: string; name: string; city: string | null; isCurrent: boolean; totalScreens: number | null; linkedScreens: number; activeUsers: number }[]
}

export interface MiSede {
  id: string
  name: string
  city: string | null
  department: string | null
  isActive: boolean
  isCurrent: boolean
  totalScreens: number | null
  linkedScreens: number
  connectedScreens: number
  activeUsers: number
  today: { waiting: number; inService: number; attended: number; absent: number; waitAvg: number | null; longestWait: number | null }
}

export interface MisSedes {
  institution: string
  sites: MiSede[]
}
