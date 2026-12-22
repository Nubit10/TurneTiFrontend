'use client'

/**
 * Integraciones con el Backend simulado en el navegador (solo desarrollo).
 * `?conector=ninguno|fallo|detenido|saludplus` elige el estado de partida.
 * Salud Plus (SPEC-46): un Client ID con «inventado» o el secreto «malo» no
 * entra; guardar sin secreto al pasarse de sistema da el 400.
 */
import IntegracionesClient from '@/app/admin/integraciones/IntegracionesClient'
import type { Conector, CuerpoDelConector, MedicoSinEnlazar } from '@/lib/contratos/conector-de-agenda'

const CONEXION = {
  id: 'int_1',
  name: 'Salud Plus',
  isActive: true,
  scopes: ['appointments:write', 'appointments:read', 'catalog:read'],
  keyPrefix: 'dtk_live_Ab12',
  events: ['*'],
  webhook: { url: null, failures: 0, disabled: false },
  websocketConnections: 0,
  lastUsedAt: '2026-12-13T14:50:00Z',
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
}

const DIA = {
  date: '2026-12-13',
  received: 48,
  created: 6,
  updated: 3,
  unchanged: 37,
  failed: 0,
  cancelled: 1,
  ignored: 1,
  otherDay: 0,
  mappingErrors: 1,
  errors: [{ externalId: 'C-9921', field: 'mapping.fields.professionalKey', message: 'El médico 1098 no existe en DigiTurno.' }],
}

const SIN_ENLAZAR: MedicoSinEnlazar[] = [
  { externalUserId: '103', name: 'CARLOS ANDRÉS MÉNDEZ', appointments: 9 },
  { externalUserId: '210', name: 'LUZ MARINA OSPINA', appointments: 5 },
]

const MEDICOS = [
  { id: 'pro_1', name: 'Carlos Méndez', serviceId: 'srv_1', isActive: true },
  { id: 'pro_2', name: 'Luz Marina Ospina Ríos', serviceId: 'srv_1', isActive: true },
  { id: 'pro_3', name: 'Ana Ruiz', serviceId: 'srv_2', isActive: true },
  { id: 'pro_4', name: 'Jorge Díaz', serviceId: 'srv_2', isActive: false },
]

function deSaludPlus(antes: Conector): Conector {
  return {
    ...antes,
    adapter: 'saludplus',
    auth: null,
    request: null,
    mapping: null,
    saludplus: { environment: 'pruebas', clientId: 'digiturno-chinu', idInstitucion: null },
    secretsSet: { password: false, token: false, headerValue: false, clientSecret: true },
    professionalLinks: { 377: 'pro_3' },
    state: { ...antes.state, lastSummary: { days: [{ ...DIA, errors: [{ externalId: '88213', field: 'paciente', message: 'Salud Plus no trae el documento o el nombre del paciente de esta cita.' }], unlinked: SIN_ENLAZAR, pendingPatient: 120 }] } },
  }
}

function conectorDeMuestra(estado: string | null): Conector | null {
  if (estado === 'ninguno') return null
  const base: Conector = {
    id: 'con_1',
    integrationId: 'int_1',
    integrationName: 'Salud Plus',
    isActive: true,
    auth: { type: 'login', username: 'digiturno', loginUrl: 'https://his.ejemplo.com/api/login', loginBody: '{"usuario":"{{username}}","clave":"{{password}}"}', tokenPath: '$.data.token', tokenTtlMinutes: 30 },
    request: {
      method: 'GET',
      url: 'https://his.ejemplo.com/citas?fecha={{dateFormatted}}&pagina={{page}}&sede={{sede}}',
      headers: { Accept: 'application/json' },
      variables: { sede: 'principal' },
      pagination: { type: 'page', startAt: 1, maxPages: 20 },
    },
    mapping: {
      listPath: '$.data.citas',
      dateFormat: 'DD/MM/YYYY',
      fields: { externalId: '$.id', patientDocument: '$.paciente.documento', patientName: '$.paciente.nombre', professionalKey: '$.medico.documento', date: '$.fecha', time: '$.hora', status: '$.estado' },
      statusMap: { ANULADA: 'CANCELLED', REPROGRAMADA: 'IGNORE' },
    },
    schedule: { everyMinutes: 10, from: '06:00', to: '20:00', days: 'today' },
    secretsSet: { password: true, token: false, headerValue: false, clientSecret: false },
    state: {
      running: false,
      lastRunAt: new Date(Date.now() - 3 * 60_000).toISOString(),
      lastSuccessAt: new Date(Date.now() - 3 * 60_000).toISOString(),
      lastStatus: 'ok',
      lastError: null,
      lastSummary: { days: [DIA] },
      consecutiveFailures: 0,
    },
    updatedAt: '2026-12-13T12:00:00Z',
  }
  if (estado === 'fallo') base.state = { ...base.state, lastStatus: 'failed', lastError: 'El sistema respondió 401: usuario o contraseña no válidos.', consecutiveFailures: 3 }
  if (estado === 'detenido') base.state = { ...base.state, lastStatus: 'stopped', lastError: 'Llegaron 4 citas y hoy hay 48.' }
  if (estado === 'saludplus') return deSaludPlus(base)
  return base
}

const responder = (cuerpo: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } })

let instalado = false

function instalar(estado: string | null) {
  if (instalado || typeof window === 'undefined') return
  instalado = true
  let conector = conectorDeMuestra(estado)
  // SPEC-44: `?inicio=ninguno` arranca sin inicio de sesión configurado.
  let proveedor: Record<string, unknown> | null = new URLSearchParams(window.location.search).get('inicio') === 'ninguno' ? null : {
    id: 'idp_1',
    kind: 'HTTP_LOGIN',
    displayName: 'Salud Plus',
    isActive: true,
    config: {
      url: 'https://his.saludplus.co/api/login',
      method: 'POST',
      format: 'json',
      body: '{ "usuario": "{{username}}", "clave": "{{password}}" }',
      headers: { Accept: 'application/json' },
      success: { status: [200], path: '$.ok', equals: true },
      namePath: '$.data.nombreCompleto',
      active: { path: '$.data.estado', equals: ['ACTIVO', 'A'] },
      timeoutMs: 8000,
    },
    secretHeaders: ['X-Api-Key'],
    updatedAt: '2026-12-13T10:00:00Z',
  }
  const original = window.fetch.bind(window)
  window.fetch = async (entrada, init) => {
    const url = typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url
    const ruta = new URL(url, window.location.href).pathname
    const metodo = (init?.method ?? 'GET').toUpperCase()
    await new Promise((r) => setTimeout(r, 400))
    // Sin canal en vivo: un 503 hace que espere y relea por reloj.
    if (ruta === '/api/realtime/stream') return new Response('{}', { status: 503, headers: { 'Retry-After': '3600' } })
    if (ruta === '/api/blocked-devices') return responder({ items: [] })
    if (ruta === '/api/brand') return responder({ logo: null, configured: false })
    if (ruta === '/api/integrations' && metodo === 'GET') return responder({ integrations: [CONEXION] })
    if (ruta === '/api/identity-provider') {
      if (metodo === 'GET') return responder({ provider: proveedor })
      const cuerpo = JSON.parse(String(init?.body)) as { displayName: string; isActive?: boolean; config: Record<string, unknown>; secrets?: { headers: Record<string, string> } }
      if (String(cuerpo.config.url).includes('falla400')) return responder({ statusCode: 400, field: 'config.success.path', message: 'La ruta no existe en la respuesta de prueba.' }, 400)
      const antes = new Set((proveedor?.secretHeaders as string[] | undefined) ?? [])
      for (const [nombre, valor] of Object.entries(cuerpo.secrets?.headers ?? {})) {
        if (valor) antes.add(nombre)
        else antes.delete(nombre)
      }
      proveedor = { id: 'idp_1', kind: 'HTTP_LOGIN', displayName: cuerpo.displayName, isActive: cuerpo.isActive !== false, config: { method: 'POST', ...cuerpo.config }, secretHeaders: [...antes], updatedAt: new Date().toISOString() }
      return responder({ provider: proveedor })
    }
    if (ruta === '/api/identity-provider/test') {
      const { username, password } = JSON.parse(String(init?.body)) as { username: string; password: string }
      if (username === 'caido') return responder({ ok: false, statusCode: null, ms: 8003, reason: 'No respondió en 8 s.', unavailable: true })
      if (password !== 'buena') return responder({ ok: false, statusCode: 401, ms: 142, reason: 'Respondió 401: usuario o contraseña incorrectos allá.', unavailable: false })
      return responder({ ok: true, statusCode: 200, ms: 186, name: 'Ana Pérez Gómez', active: true, unavailable: false })
    }
    if (ruta === '/api/integration-connector') {
      if (metodo === 'GET') return responder({ connector: conector })
      if (metodo === 'DELETE') {
        conector = null
        return responder(null, 204)
      }
      const cuerpo = JSON.parse(String(init?.body)) as CuerpoDelConector
      if (cuerpo.adapter !== 'saludplus' && cuerpo.request.url.includes('falla400')) return responder({ statusCode: 400, field: 'request.url', message: 'La dirección no responde con JSON.' }, 400)
      const { secrets, ...resto } = cuerpo
      const antes = conector ?? conectorDeMuestra(null)!
      const mismoSistema = conector !== null && (antes.adapter ?? 'generic') === (cuerpo.adapter ?? 'generic')
      if (cuerpo.adapter === 'saludplus' && !secrets?.clientSecret && !(mismoSistema && antes.secretsSet.clientSecret)) {
        return responder({ statusCode: 400, field: 'secrets.clientSecret', message: 'Falta el secreto del cliente de Salud Plus.' }, 400)
      }
      const secretosAntes = mismoSistema ? antes.secretsSet : { password: false, token: false, headerValue: false, clientSecret: false }
      conector = {
        ...antes,
        ...(cuerpo.adapter === 'saludplus'
          ? { ...resto, auth: null, request: null, mapping: null, saludplus: { ...cuerpo.saludplus, idInstitucion: cuerpo.saludplus.idInstitucion ?? null } }
          : { ...resto, adapter: 'generic' as const, saludplus: null }),
        professionalLinks: mismoSistema ? antes.professionalLinks : {},
        secretsSet: { ...secretosAntes, ...Object.fromEntries(Object.keys(secrets ?? {}).map((k) => [k, true])) },
        state: conector ? antes.state : { running: false, lastRunAt: null, lastSuccessAt: null, lastStatus: null, lastError: null, lastSummary: null, consecutiveFailures: 0 },
      }
      return responder({ connector: conector })
    }
    if (ruta === '/api/integration-connector/test') {
      const cuerpo = JSON.parse(String(init?.body)) as CuerpoDelConector
      if (cuerpo.adapter === 'saludplus') {
        if (cuerpo.saludplus.clientId.includes('inventado') || cuerpo.secrets?.clientSecret === 'malo') {
          return responder({ ok: false, date: '2026-12-13', error: 'Salud Plus no aceptó el clientId o el secreto.' })
        }
        return responder({
          ok: true,
          date: '2026-12-13',
          received: 64,
          valid: 49,
          ignored: 0,
          otherDay: 0,
          errors: [{ index: 12, externalId: '88213', field: 'paciente', message: 'Salud Plus no trae el documento o el nombre del paciente de esta cita.' }],
          preview: [
            { externalId: '88201', patient: { document: '10******21', name: 'María P.', documentType: 'CC' }, professionalKey: '377', date: '2026-12-13', time: '07:00' },
            { externalId: '88202', patient: { document: '10******88', name: 'Juan R.', documentType: 'CC' }, professionalKey: '377', date: '2026-12-13', time: '07:20' },
          ],
          unlinked: SIN_ENLAZAR.filter((m) => !conector?.professionalLinks?.[m.externalUserId]),
          pendingPatient: 59,
        })
      }
      if (cuerpo.request.url.includes('inventada')) return responder({ ok: false, date: '2026-12-13', error: 'No se pudo conectar con his.inventada.com (ENOTFOUND).' })
      return responder({
        ok: true,
        date: '2026-12-13',
        received: 48,
        valid: 46,
        ignored: 1,
        otherDay: 0,
        errors: [{ index: 17, externalId: 'C-9921', field: 'mapping.fields.time', message: 'La hora «8.30» no se entiende.' }],
        preview: [
          { externalId: 'C-9901', patient: { document: '10******21', name: 'María P.', documentType: 'CC' }, professionalKey: '1098', serviceKey: 'MED', date: '2026-12-13', time: '07:00' },
          { externalId: 'C-9902', patient: { document: '10******88', name: 'Juan R.', documentType: 'CC' }, professionalKey: '1098', serviceKey: 'MED', date: '2026-12-13', time: '07:20' },
          { externalId: 'C-9903', patient: { document: '11******05', name: 'Ana G.', documentType: 'TI' }, professionalKey: '2231', date: '2026-12-13', time: '07:40', status: 'CANCELLED' },
        ],
      })
    }
    if (ruta === '/api/integration-connector/professional-links' && metodo === 'PUT') {
      if (conector?.adapter !== 'saludplus') return responder({ statusCode: 400, message: 'Enlazar médicos solo aplica al conector de Salud Plus.' }, 400)
      const { externalUserId, professionalId } = JSON.parse(String(init?.body)) as { externalUserId: string; professionalId: string | null }
      if (professionalId && !MEDICOS.some((m) => m.id === professionalId)) return responder({ statusCode: 404, message: 'Ese médico no existe en este negocio.' }, 404)
      const enlaces = { ...conector.professionalLinks }
      if (professionalId) enlaces[externalUserId] = professionalId
      else delete enlaces[externalUserId]
      conector = { ...conector, professionalLinks: enlaces }
      return responder({ connector: conector })
    }
    if (ruta === '/api/professionals' && metodo === 'GET') return responder(MEDICOS)
    if (ruta === '/api/integration-connector/sync' && conector) {
      conector = { ...conector, state: { ...conector.state, running: true } }
      const actual = conector
      setTimeout(() => {
        if (conector === actual) conector = { ...actual, state: { ...actual.state, running: false, lastRunAt: new Date().toISOString(), lastSuccessAt: new Date().toISOString(), lastStatus: 'ok', lastError: null, consecutiveFailures: 0 } }
      }, 5000)
      return responder({ connector: conector })
    }
    return original(entrada, init)
  }
}

// Se instala al cargar el módulo, antes de cualquier efecto del marco y de la página.
if (typeof window !== 'undefined') instalar(new URLSearchParams(window.location.search).get('conector'))

/** Va fuera del `Suspense`: así se carga con el marco y su simulador ya está puesto. */
export function SimuladorDelBackend() {
  return null
}

export default function MuestraIntegraciones() {
  return <IntegracionesClient />
}
