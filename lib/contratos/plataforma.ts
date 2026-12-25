/**
 * CONTRATO CON EL BACKEND: el panel del dueño de Turnetix y las sedes de una
 * institucion (SPEC-67; SPEC-56 del Backend). NO CAMBIAR EL CONTRATO SOLO AQUI.
 *
 * Solo `SUPER_ADMIN`:
 *   GET   /api/platform/overview             -> ResumenDeLaPlataforma
 *   GET   /api/platform/clients?q&status     -> { total, clients: Cliente[] }
 *   POST  /api/platform/clients              -> Cliente (con su primera sede y su dueño)
 *   GET   /api/platform/clients/:id          -> ClienteConPagos
 *   PATCH /api/platform/clients/:id          -> ClienteConPagos
 *   POST  /api/platform/clients/:id/suspend|resume
 *   POST  /api/platform/clients/:id/sites    ·  PATCH /api/platform/sites/:id
 *   POST  /api/platform/clients/:id/payments ·  POST /api/platform/payments/:id/void { reason }
 *   GET   /api/platform/payments?clientId&from&to&timing&limit&offset
 *   GET   /api/platform/plans · POST · PATCH /:id · PUT /api/platform/billing-settings
 *   GET   /api/platform/users?q&clientId&role&owners&state&limit&offset · POST · PATCH /:id
 *
 * Mas televisores que los del plan: 400 `{ code: 'above_plan_screens' }`; se
 * repite con `authorizeExtraScreens: true`.
 *
 * Administradores: `GET /api/my-plan` -> MiPlan (sin precios; SPEC-60 del Backend). Solo el dueño de la
 * institucion: `GET /api/my-sites` y `POST /api/my-sites/:id/enter`.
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
export type EstadoDelCliente = 'NO_PLAN' | 'ACTIVE' | 'EXPIRING' | 'OVERDUE' | 'RESTRICTED' | 'SUSPENDED'
export type ConceptoDelPago = 'SUBSCRIPTION' | 'SETUP' | 'OTHER'
export type MomentoDelPago = 'ADVANCE' | 'ON_TIME' | 'LATE'
export type RolDeLaCuenta = 'ADMIN' | 'ADMISSIONS' | 'PORTER'

export interface Plan {
  id: string
  name: string
  description: string
  integration: boolean
  monthlyPrice: number
  extraScreenPrice: number
  maxScreens: number
  extraSitePrice: number
  setupPrice: number
  siteSetupPrice: number
  /** 0: la publicidad va incluida. */
  adsPrice: number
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
  contractedScreens: number
  linkedScreens: number
  connectedScreens: number
  abovePlan: boolean
  monthlyPrice: number | null
  users: number
  activeUsers: number
  recentUsers: number
  createdAt: string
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
  plan: Pick<Plan, 'id' | 'name' | 'integration' | 'maxScreens' | 'minimumMonthlyPrice'> | null
  period: Periodo
  hasAds: boolean
  agreedMonthlyPrice: number | null
  startsOn: string | null
  expiresOn: string | null
  awaitingFirstPayment: boolean
  status: EstadoDelCliente
  /** Negativo: dias de atraso. */
  daysLeft: number | null
  graceEndsOn: string | null
  suspendedAt: string | null
  quote: Cotizacion | null
  sites: SedeDelCliente[]
  owners: { id: string; fullName: string; username: string; isActive: boolean; lastLoginAt: string | null }[]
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
  isOwner: boolean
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
  plan: {
    name: string
    description: string
    integration: boolean
    maxScreens: number
    hasAds: boolean
    features: string[]
    /** El plan que este trae completo («todo lo del plan Esencial»), con lo suyo. */
    base: { name: string; features: string[] } | null
  } | null
  /** El dueño, todas las suyas; otro administrador, la suya. */
  sites: { id: string; name: string; city: string | null; isCurrent: boolean; contractedScreens: number; linkedScreens: number; activeUsers: number }[]
}

export interface MiSede {
  id: string
  name: string
  city: string | null
  department: string | null
  isActive: boolean
  isCurrent: boolean
  contractedScreens: number
  linkedScreens: number
  connectedScreens: number
  activeUsers: number
  today: { waiting: number; inService: number; attended: number; absent: number; waitAvg: number | null; longestWait: number | null }
}

export interface MisSedes {
  institution: string
  sites: MiSede[]
}
