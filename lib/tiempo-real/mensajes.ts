/**
 * Que significa cada mensaje del canal del Backend (SPEC-21). TypeScript puro.
 *
 * Los eventos de datos se TRADUCEN al `EventoTurno` interno (el del monolito,
 * en español): asi las pantallas y sus filtros (`afectaALaFila`,
 * `cambiaLosCatalogos`) siguen igual al cambiar de transporte.
 */
import type { EventoTurno } from '@/lib/contratos/eventos-en-vivo'
import { casillaDesdeSlot } from '@/lib/cartelera/backend'
import { vozDelServidorDesde } from '@/lib/voz/backend'
import { logoDelAviso, nombreDelNegocioDesde } from '@/lib/marca/backend'
import type { AvisoDeSoporte, CambioDeSoporte, SenalDeSoporte } from '@/lib/soporte/aviso'

export type MensajeDelCanal =
  | { tipo: 'listo'; alDia: boolean }
  | { tipo: 'latido' }
  | { tipo: 'sesion-cerrada' }
  /** Un ticket de soporte (SPEC-66): no es de turnos, va por su propio aviso. */
  | { tipo: 'soporte'; aviso: AvisoDeSoporte }
  /** Alguien escribe en el soporte, o abrio o cerro Turnetix (SPEC-71). */
  | { tipo: 'soporte-ahora'; senal: SenalDeSoporte }
  | { tipo: 'evento'; evento: EventoTurno }

type Objeto = Record<string, unknown>

const esObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)
const esTexto = (valor: unknown): valor is string => typeof valor === 'string'
const esTextoONulo = (valor: unknown): valor is string | null => valor === null || typeof valor === 'string'

function eventoDesdeBackend(m: Objeto): EventoTurno | null {
  switch (m.type) {
    case 'ticket.called': {
      const casilla = casillaDesdeSlot(m.slot, true)
      if (!casilla) return null
      const voz = vozDelServidorDesde(m.voice)
      if (!voz) return { tipo: 'turno.llamado', casilla, repetido: m.repeated === true }
      return { tipo: 'turno.llamado', casilla: { ...casilla, vozId: voz.id }, repetido: m.repeated === true, voz }
    }
    case 'voice.test': {
      const voz = vozDelServidorDesde(m.voice)
      return voz ? { tipo: 'voz.prueba', id: voz.id, volumen: voz.volumen, campanaAntes: voz.campana, genero: voz.genero, voz } : null
    }
    case 'office.freed':
      return esTexto(m.officeId) ? { tipo: 'modulo.liberado', moduloId: m.officeId, puesto: esTexto(m.seat) ? m.seat : undefined } : null
    case 'queue.changed':
      return esTexto(m.serviceId) && (m.professionalId === undefined || esTextoONulo(m.professionalId))
        ? { tipo: 'fila.cambiada', servicioId: m.serviceId, profesionalId: m.professionalId ?? null }
        : null
    case 'board.changed':
      return { tipo: 'cartelera.cambiada' }
    case 'settings.changed':
      return { tipo: 'configuracion.cambiada' }
    case 'day.changed':
      return { tipo: 'dia.cambiado' }
    case 'screen.changed':
      return { tipo: 'televisor.cambiado', televisorIds: Array.isArray(m.screenIds) ? m.screenIds.filter(esTexto) : [] }
    case 'admissions.changed':
      return { tipo: 'admisiones.cambiadas', salaIds: Array.isArray(m.roomIds) ? m.roomIds.filter(esTexto) : [], cambio: esTexto(m.change) ? m.change : esTexto(m.kind) ? m.kind : null }
    case 'connector.changed':
      return m.status === 'ok' || m.status === 'failed' || m.status === 'stopped'
        ? {
            tipo: 'conector.cambiado',
            status: m.status,
            failures: typeof m.failures === 'number' ? m.failures : 0,
            message: esTexto(m.message) ? m.message : null,
          }
        : null
    case 'brand.changed':
      return { tipo: 'marca.cambiada', logo: logoDelAviso(m.logo), nombre: nombreDelNegocioDesde(m.name) }
    default:
      return null
  }
}

const CAMBIOS_DE_SOPORTE: readonly string[] = ['created', 'asked', 'answered', 'priority', 'closed'] satisfies CambioDeSoporte[]

function avisoDeSoporteDesde(m: Objeto): AvisoDeSoporte {
  return {
    ticketId: esTexto(m.ticketId) ? m.ticketId : null,
    cambio: esTexto(m.change) && CAMBIOS_DE_SOPORTE.includes(m.change) ? (m.change as CambioDeSoporte) : null,
  }
}

function senalDeSoporteDesde(m: Objeto): SenalDeSoporte | null {
  if (m.type === 'support.typing') return esTexto(m.ticketId) ? { tipo: 'escribiendo', ticketId: m.ticketId } : null
  return m.type === 'support.presence' && esTexto(m.person) && typeof m.online === 'boolean' ? { tipo: 'presencia', persona: m.person, enLinea: m.online } : null
}

/** Lee el `data:` de un mensaje. Lo desconocido o mal formado da `null` y se ignora. */
export function interpretarMensajeDelCanal(datos: string): MensajeDelCanal | null {
  let leido: unknown
  try {
    leido = JSON.parse(datos)
  } catch {
    return null
  }
  if (!esObjeto(leido)) return null
  if (leido.type === 'channel.ready') return typeof leido.upToDate === 'boolean' ? { tipo: 'listo', alDia: leido.upToDate } : null
  if (leido.type === 'heartbeat') return { tipo: 'latido' }
  // `screen.unlinked` (canal del televisor, SPEC-23): lo desvincularon. Tampoco se reconecta.
  if (leido.type === 'session.closed' || leido.type === 'screen.unlinked') return { tipo: 'sesion-cerrada' }
  if (leido.type === 'support.changed') return { tipo: 'soporte', aviso: avisoDeSoporteDesde(leido) }
  const senal = senalDeSoporteDesde(leido)
  if (senal) return { tipo: 'soporte-ahora', senal }
  const evento = eventoDesdeBackend(leido)
  return evento ? { tipo: 'evento', evento } : null
}

/**
 * Si el consultorio del medico tiene que releer `GET /doctor/desk`: un
 * llamado o un consultorio libre de SU consultorio, un cambio en SU fila, el
 * catalogo o el dia. Lo demas (otros consultorios, la cartelera) no.
 *
 * Sin consultorio o sin medico conocidos aun (la pantalla no ha cargado) se
 * relee: es mejor una lectura de mas que una fila vieja.
 */
export function interesaAlMedico(evento: EventoTurno, medico: { consultorioId: string | null; profesionalId: string | null }): boolean {
  switch (evento.tipo) {
    case 'turno.llamado':
      return !medico.consultorioId || evento.casilla.moduloId === medico.consultorioId
    case 'modulo.liberado':
      return !medico.consultorioId || evento.moduloId === medico.consultorioId
    case 'fila.cambiada':
      return !medico.profesionalId || evento.profesionalId === medico.profesionalId
    case 'configuracion.cambiada':
    case 'dia.cambiado':
      return true
    default:
      return false
  }
}

/** Espera antes de reabrir tras un 503: la del `Retry-After`, o 15 s. */
export const MS_ESPERA_CANAL_LLENO = 15_000

export function esperaTrasCanalLleno(retryAfter: string | null): number {
  if (retryAfter && /^\d+$/.test(retryAfter.trim())) return Number(retryAfter.trim()) * 1000
  return MS_ESPERA_CANAL_LLENO
}
