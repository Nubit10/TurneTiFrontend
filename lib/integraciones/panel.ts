/**
 * Integraciones (SPEC-37): textos y reglas del panel. TypeScript puro.
 *
 * Nombres humanos de permisos y eventos, plantillas, estado de uso y del
 * webhook, el archivo `.env` que se descarga con los secretos y el cuerpo que
 * se manda al Backend.
 */
import type { CuerpoDeIntegracion, EstadoDeEntrega, Integracion, Permiso, TipoDeEvento } from '@/lib/contratos/integraciones'

export type GrupoDePermiso = 'Agenda' | 'Catálogo' | 'Turnos' | 'Eventos'

export const PERMISOS: ReadonlyArray<{ permiso: Permiso; texto: string; grupo: GrupoDePermiso }> = [
  { permiso: 'appointments:write', texto: 'Mandar la agenda (crear, mover y cancelar citas)', grupo: 'Agenda' },
  { permiso: 'appointments:read', texto: 'Leer citas', grupo: 'Agenda' },
  { permiso: 'catalog:write', texto: 'Crear y actualizar profesionales, servicios y consultorios', grupo: 'Catálogo' },
  { permiso: 'catalog:read', texto: 'Leer profesionales, servicios y consultorios', grupo: 'Catálogo' },
  { permiso: 'arrivals:write', texto: 'Registrar la llegada del paciente', grupo: 'Turnos' },
  { permiso: 'walk-in:write', texto: 'Sacar turnos por orden de llegada', grupo: 'Turnos' },
  { permiso: 'tickets:read', texto: 'Leer los turnos del día', grupo: 'Turnos' },
  { permiso: 'events:read', texto: 'Recibir eventos (webhook, WebSocket o consulta)', grupo: 'Eventos' },
]

export const GRUPOS_DE_PERMISOS: readonly GrupoDePermiso[] = ['Agenda', 'Catálogo', 'Turnos', 'Eventos']

export const EVENTOS: ReadonlyArray<{ evento: TipoDeEvento; texto: string }> = [
  { evento: 'appointment.created', texto: 'Cita creada' },
  { evento: 'appointment.updated', texto: 'Cita movida' },
  { evento: 'appointment.cancelled', texto: 'Cita cancelada' },
  { evento: 'appointment.arrived', texto: 'Paciente llegó' },
  { evento: 'ticket.created', texto: 'Turno creado' },
  { evento: 'ticket.called', texto: 'Turno llamado' },
  { evento: 'ticket.attended', texto: 'Turno atendido' },
  { evento: 'ticket.absent', texto: 'No se presentó' },
  { evento: 'ticket.cancelled', texto: 'Turno cancelado / cerrado' },
]

const SOLO_AGENDA: Permiso[] = ['appointments:write', 'appointments:read', 'catalog:read']

export const PLANTILLAS: ReadonlyArray<{ nombre: string; permisos: Permiso[] }> = [
  { nombre: 'Solo mandar la agenda', permisos: SOLO_AGENDA },
  { nombre: 'Agenda + recibir turnos', permisos: [...SOLO_AGENDA, 'events:read', 'tickets:read'] },
  { nombre: 'Todo', permisos: PERMISOS.map((p) => p.permiso) },
]

/** El permiso en palabras; uno que el panel aun no conoce se muestra tal cual. */
export function textoDelPermiso(permiso: string): string {
  return PERMISOS.find((p) => p.permiso === permiso)?.texto ?? permiso
}

export function textoDelEvento(evento: string): string {
  if (evento === 'ping') return 'Prueba'
  if (evento === '*') return 'Todos'
  return EVENTOS.find((e) => e.evento === evento)?.texto ?? evento
}

/** Los permisos en el orden de la tabla, sin repetidos. */
export function ordenarPermisos(permisos: readonly string[]): Permiso[] {
  return PERMISOS.map((p) => p.permiso).filter((p) => permisos.includes(p))
}

export type Tono = 'green' | 'amber' | 'red' | 'slate'

const ZONA = 'America/Bogota'
const MS_HORA = 60 * 60 * 1000

/** "hace un momento", "hace 3 min", "hace 2 h". */
export function haceCuanto(iso: string, ahora = Date.now()): string {
  const minutos = Math.floor((ahora - Date.parse(iso)) / 60000)
  if (!Number.isFinite(minutos) || minutos < 1) return 'hace un momento'
  if (minutos < 60) return `hace ${minutos} min`
  const horas = Math.floor(minutos / 60)
  if (horas < 24) return `hace ${horas} h`
  const dias = Math.floor(horas / 24)
  return dias === 1 ? 'hace 1 día' : `hace ${dias} días`
}

/** "9 dic, 4:10 p. m." en la hora de Colombia. */
export function fechaCorta(iso: string): string {
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return '—'
  const dia = new Intl.DateTimeFormat('es-CO', { timeZone: ZONA, day: 'numeric', month: 'short' }).format(fecha).replace('.', '').replace(' de ', ' ')
  const hora = new Intl.DateTimeFormat('es-CO', { timeZone: ZONA, hour: 'numeric', minute: '2-digit', hour12: true })
    .format(fecha)
    .replace(/\s/g, ' ')
  return `${dia}, ${hora}`
}

/** "En uso — hace 3 min" (verde, menos de 1 h), "Sin uso todavía" o "Último uso: …". */
export function estadoDeUso(integracion: Pick<Integracion, 'lastUsedAt'>, ahora = Date.now()): { tono: Tono; texto: string } {
  const { lastUsedAt } = integracion
  if (!lastUsedAt) return { tono: 'slate', texto: 'Sin uso todavía' }
  if (ahora - Date.parse(lastUsedAt) < MS_HORA) return { tono: 'green', texto: `En uso — ${haceCuanto(lastUsedAt, ahora)}` }
  return { tono: 'slate', texto: `Último uso: ${fechaCorta(lastUsedAt)}` }
}

/** El estado del webhook saliente; `null` = sin webhook. */
export function estadoDelWebhook(integracion: Pick<Integracion, 'webhook'>): { tono: Tono; texto: string } | null {
  const { url, disabled, failures } = integracion.webhook
  if (!url) return null
  if (disabled) return { tono: 'red', texto: 'Apagado tras 50 fallos seguidos' }
  if (failures > 0) return { tono: 'amber', texto: failures === 1 ? '1 fallo seguido' : `${failures} fallos seguidos` }
  return { tono: 'green', texto: 'Funcionando' }
}

/** "saludplus.ejemplo.com/…/webhook": el servidor y el final de la ruta. */
export function urlAcortada(url: string, maximo = 48): string {
  let sinProtocolo = url.replace(/^https?:\/\//, '')
  if (sinProtocolo.length <= maximo) return sinProtocolo
  const barra = sinProtocolo.indexOf('/')
  if (barra > 0) {
    const servidor = sinProtocolo.slice(0, barra)
    const final = sinProtocolo.slice(sinProtocolo.lastIndexOf('/'))
    sinProtocolo = `${servidor}/…${final}`
    if (sinProtocolo.length <= maximo) return sinProtocolo
  }
  return `${sinProtocolo.slice(0, maximo - 1)}…`
}

export const TONO_DE_ENTREGA: Record<EstadoDeEntrega, Tono> = { PENDING: 'amber', DELIVERED: 'green', FAILED: 'red' }
export const TEXTO_DE_ENTREGA: Record<EstadoDeEntrega, string> = { PENDING: 'Pendiente', DELIVERED: 'Entregada', FAILED: 'Fallida' }

/** "próximo intento en 4 min" (o "en un momento" si ya toca). */
export function proximoIntento(iso: string | null, ahora = Date.now()): string | null {
  if (!iso) return null
  const minutos = Math.ceil((Date.parse(iso) - ahora) / 60000)
  if (!Number.isFinite(minutos)) return null
  if (minutos <= 1) return 'próximo intento en un momento'
  if (minutos < 60) return `próximo intento en ${minutos} min`
  const horas = Math.round(minutos / 60)
  return `próximo intento en ${horas} h`
}

/** 60 -> "1 min", 7200 -> "2 h", 45 -> "45 s". */
export function textoDeSegundos(segundos: number): string {
  if (segundos < 60) return `${segundos} s`
  if (segundos < 3600) return `${Math.round(segundos / 60)} min`
  if (segundos < 86400) return `${Math.round(segundos / 3600)} h`
  const dias = Math.round(segundos / 86400)
  return dias === 1 ? '1 día' : `${dias} días`
}

/** Lo que se edita en la ventana de crear o editar. */
export type FormularioDeConexion = {
  nombre: string
  permisos: Permiso[]
  conWebhook: boolean
  url: string
  /** `null` = todos. */
  eventos: TipoDeEvento[] | null
}

export function formularioVacio(): FormularioDeConexion {
  return { nombre: '', permisos: [], conWebhook: false, url: '', eventos: null }
}

export function formularioDe(integracion: Integracion): FormularioDeConexion {
  const todos = integracion.events.includes('*')
  return {
    nombre: integracion.name,
    permisos: ordenarPermisos(integracion.scopes),
    conWebhook: Boolean(integracion.webhook.url),
    url: integracion.webhook.url ?? '',
    eventos: todos ? null : (integracion.events.filter((e) => e !== '*') as TipoDeEvento[]),
  }
}

/** Lo que falta para poder guardar (el resto lo valida el Backend). */
export function problemaDelFormulario(formulario: FormularioDeConexion): string | null {
  const nombre = formulario.nombre.trim()
  if (!nombre) return 'Escribe un nombre para la conexión.'
  if (nombre.length > 60) return 'El nombre tiene más de 60 caracteres.'
  if (formulario.permisos.length === 0) return 'Elige al menos un permiso.'
  const usaWebhook = formulario.conWebhook && formulario.permisos.includes('events:read')
  if (usaWebhook) {
    if (!/^https:\/\/\S+$/i.test(formulario.url.trim())) return 'La URL del webhook tiene que empezar con https://'
    if (formulario.eventos && formulario.eventos.length === 0) return 'Elige al menos un evento, o "Todos".'
  }
  return null
}

/**
 * El cuerpo para el Backend. Sin el permiso "Recibir eventos" no hay webhook.
 * Al editar solo va lo que cambio; volver a mandar la misma URL reactiva un
 * webhook apagado, asi que la URL va si cambio o si `reactivar`.
 */
export function cuerpoDelFormulario(formulario: FormularioDeConexion, antes?: Integracion): CuerpoDeIntegracion {
  const usaWebhook = formulario.conWebhook && formulario.permisos.includes('events:read')
  const webhookUrl = usaWebhook ? formulario.url.trim() : null
  const events: Array<'*' | TipoDeEvento> = usaWebhook && formulario.eventos ? formulario.eventos : ['*']
  const cuerpo: CuerpoDeIntegracion = {
    name: formulario.nombre.trim(),
    scopes: ordenarPermisos(formulario.permisos),
    webhookUrl,
    events,
  }
  if (!antes) return cuerpo
  const cambios: CuerpoDeIntegracion = {}
  if (cuerpo.name !== antes.name) cambios.name = cuerpo.name
  if (!mismos(cuerpo.scopes ?? [], antes.scopes)) cambios.scopes = cuerpo.scopes
  if (webhookUrl !== antes.webhook.url) cambios.webhookUrl = webhookUrl
  if (!mismos(events, antes.events)) cambios.events = events
  return cambios
}

function mismos(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((x) => b.includes(x))
}

/** Los secretos que se acaban de recibir (solo en memoria, en la ventana de secretos). */
export type SecretosRecibidos = {
  integracionId: string
  nombre: string
  apiKey?: string
  inboundSecret?: string
  webhookSecret?: string | null
}

/** El `.env` que baja la ventana de secretos (se arma en el navegador). */
export function archivoEnv(secretos: SecretosRecibidos, urlBase: string): string {
  return [
    `DIGITURNO_API_URL=${urlBase}`,
    `DIGITURNO_INTEGRATION_ID=${secretos.integracionId}`,
    `DIGITURNO_API_KEY=${secretos.apiKey ?? ''}`,
    `DIGITURNO_INBOUND_SECRET=${secretos.inboundSecret ?? ''}`,
    `DIGITURNO_WEBHOOK_SECRET=${secretos.webhookSecret ?? ''}`,
    '',
  ].join('\n')
}

/** "digiturno-salud-plus.env". */
export function nombreDelArchivoEnv(nombre: string): string {
  const limpio = nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `digiturno-${limpio || 'conexion'}.env`
}
