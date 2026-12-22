/**
 * Entregar turno y Ventanilla contra el Backend (SPEC-32). TypeScript puro:
 * traduce las respuestas, decide que eventos del canal interesan y lee la
 * ventanilla guardada en el equipo.
 */
import type { EventoTurno } from '@/lib/contratos/eventos-en-vivo'
import type { CuerpoDeEntrega } from '@/lib/contratos/ventanilla'
import { comprobanteDesdeBackend, type ComprobanteDeLlegada } from '@/lib/citas/llegada'

type Objeto = Record<string, unknown>

const esObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)

function texto(objeto: Objeto, clave: string): string | null {
  const valor = objeto[clave]
  if (typeof valor === 'string' && valor.trim()) return valor
  if (typeof valor === 'number' && Number.isFinite(valor)) return String(valor)
  return null
}

function numero(objeto: Objeto, clave: string): number | null {
  const valor = objeto[clave]
  if (typeof valor === 'number' && Number.isFinite(valor)) return valor
  if (typeof valor === 'string' && valor.trim() && Number.isFinite(Number(valor))) return Number(valor)
  return null
}

function lista(cuerpo: unknown, llaves: readonly string[] = ['items', 'data']): unknown[] {
  if (Array.isArray(cuerpo)) return cuerpo
  if (!esObjeto(cuerpo)) return []
  for (const llave of llaves) if (Array.isArray(cuerpo[llave])) return cuerpo[llave] as unknown[]
  return []
}

// ---------------------------------------------------------------------------
// Entregar turno
// ---------------------------------------------------------------------------

export interface ServicioDeEntrega {
  id: string
  nombre: string
  esperando: number
}

function servicioDeEntrega(dto: unknown): ServicioDeEntrega | null {
  if (!esObjeto(dto)) return null
  const id = texto(dto, 'id')
  const nombre = texto(dto, 'name')
  if (!id || !nombre) return null
  return { id, nombre, esperando: Math.max(0, numero(dto, 'waiting') ?? 0) }
}

/** `GET /walk-in-tickets/services`. */
export function serviciosDeEntregaDesdeBackend(cuerpo: unknown): ServicioDeEntrega[] {
  return lista(cuerpo, ['services', 'items', 'data'])
    .map(servicioDeEntrega)
    .filter((s): s is ServicioDeEntrega => s !== null)
}

/** Nombre y apellido van siempre; se avisa antes con `problemaDelNombre` (las reglas de Admisiones). */
export function cuerpoDeEntrega(servicioId: string, nombre: string, apellido: string, confirmarRepetido = false): CuerpoDeEntrega {
  return {
    serviceId: servicioId,
    firstName: nombre.trim(),
    lastName: apellido.trim(),
    ...(confirmarRepetido ? { confirmDuplicate: true as const } : {}),
  }
}

/** El 409 `already_waiting`: la persona ya esta en esa fila y se pregunta antes de repetir. */
export function yaEstaEnLaFila(status: number, cuerpo: unknown): boolean {
  return status === 409 && esObjeto(cuerpo) && cuerpo.code === 'already_waiting'
}

export interface TurnoEntregado {
  turnoId: string | null
  comprobante: ComprobanteDeLlegada
}

/** La respuesta 201 de `POST /walk-in-tickets`. */
export function turnoEntregadoDesdeBackend(cuerpo: unknown): TurnoEntregado | null {
  if (!esObjeto(cuerpo)) return null
  const ticket = esObjeto(cuerpo.ticket) ? cuerpo.ticket : null
  const comprobante = comprobanteDesdeBackend(cuerpo.receipt ?? ticket)
  if (!comprobante) return null
  return { turnoId: (ticket ? texto(ticket, 'id') : null) ?? comprobante.turnoId, comprobante }
}

// ---------------------------------------------------------------------------
// Ventanilla
// ---------------------------------------------------------------------------

export interface VentanillaDisponible {
  id: string
  nombre: string
  numero: number | null
  generica: boolean
}

export interface OpcionDeVentanilla extends ServicioDeEntrega {
  ventanillas: VentanillaDisponible[]
}

function ventanillaDisponible(dto: unknown): VentanillaDisponible | null {
  if (!esObjeto(dto)) return null
  const id = texto(dto, 'id')
  const nombre = texto(dto, 'name')
  if (!id || !nombre) return null
  return { id, nombre, numero: numero(dto, 'number'), generica: dto.generic === true }
}

/** `GET /counter/options`. */
export function opcionesDeVentanillaDesdeBackend(cuerpo: unknown): OpcionDeVentanilla[] {
  const opciones: OpcionDeVentanilla[] = []
  for (const dto of lista(cuerpo, ['services', 'items', 'data'])) {
    const servicio = servicioDeEntrega(dto)
    if (!servicio || !esObjeto(dto)) continue
    const ventanillas = lista(dto.offices)
      .map(ventanillaDisponible)
      .filter((v): v is VentanillaDisponible => v !== null)
    opciones.push({ ...servicio, ventanillas })
  }
  return opciones
}

/** Un turno viejo, de antes de pedir el nombre. Nunca se muestra su codigo. */
export const SIN_NOMBRE = 'Sin nombre'

export interface TurnoEnLaFila {
  id: string
  nombre: string
  llegada: string | null
  minutosEsperando: number
}

export interface TurnoAbierto {
  id: string
  nombre: string
  vecesLlamado: number
  llamadoEn: string | null
  minutosEsperando: number
}

export interface EscritorioDeVentanilla {
  servicio: { id: string; nombre: string }
  ventanilla: { id: string; nombre: string; numero: number | null }
  fila: TurnoEnLaFila[]
  abierto: TurnoAbierto | null
}

/** El turno abierto (`open`, `ticket`, `openTicket`); `null` si no viene o esta mal. */
export function turnoAbiertoDesdeBackend(dto: unknown): TurnoAbierto | null {
  if (!esObjeto(dto)) return null
  const id = texto(dto, 'id')
  if (!id) return null
  return {
    id,
    nombre: texto(dto, 'patientName') ?? SIN_NOMBRE,
    vecesLlamado: Math.max(0, numero(dto, 'timesCalled') ?? 0),
    llamadoEn: texto(dto, 'calledAt'),
    minutosEsperando: Math.max(0, numero(dto, 'waitingMinutes') ?? 0),
  }
}

function turnoEnLaFila(dto: unknown): TurnoEnLaFila | null {
  if (!esObjeto(dto)) return null
  const id = texto(dto, 'id')
  if (!id) return null
  return { id, nombre: texto(dto, 'patientName') ?? SIN_NOMBRE, llegada: texto(dto, 'arrivedAt'), minutosEsperando: Math.max(0, numero(dto, 'waitingMinutes') ?? 0) }
}

/** `GET /counter?serviceId&officeId`. */
export function escritorioDesdeBackend(cuerpo: unknown): EscritorioDeVentanilla | null {
  if (!esObjeto(cuerpo) || !esObjeto(cuerpo.service) || !esObjeto(cuerpo.office)) return null
  const servicioId = texto(cuerpo.service, 'id')
  const ventanillaId = texto(cuerpo.office, 'id')
  if (!servicioId || !ventanillaId) return null
  return {
    servicio: { id: servicioId, nombre: texto(cuerpo.service, 'name') ?? '' },
    ventanilla: { id: ventanillaId, nombre: texto(cuerpo.office, 'name') ?? '', numero: numero(cuerpo.office, 'number') },
    fila: lista(cuerpo.waiting)
      .map(turnoEnLaFila)
      .filter((t): t is TurnoEnLaFila => t !== null),
    abierto: turnoAbiertoDesdeBackend(cuerpo.open),
  }
}

/** Lo que importa de `{ ticket, closed }` y `{ ticket, alreadyApplied }`. */
export interface ResultadoDeVentanilla {
  turno: TurnoAbierto | null
  cerrado: TurnoAbierto | null
  yaHecho: boolean
}

export function resultadoDesdeBackend(cuerpo: unknown): ResultadoDeVentanilla {
  if (!esObjeto(cuerpo)) return { turno: null, cerrado: null, yaHecho: false }
  return { turno: turnoAbiertoDesdeBackend(cuerpo.ticket), cerrado: turnoAbiertoDesdeBackend(cuerpo.closed), yaHecho: cuerpo.alreadyApplied === true }
}

/**
 * Como leer el error de una accion de la ventanilla.
 *
 * - `fila-vacia`: 404 al llamar. Aviso suave.
 * - `pantalla-vieja`: 409 `stale_screen`; `abierto` es el turno que el
 *   servidor tiene abierto (o `null`).
 * - `ventanilla-ocupada`: otro 409 al llamar; se ofrece cambiar de ventanilla.
 * - `otro`: se muestra el mensaje y se relee.
 */
export type ErrorDeVentanilla =
  | { tipo: 'fila-vacia' }
  | { tipo: 'pantalla-vieja'; abierto: TurnoAbierto | null }
  | { tipo: 'ventanilla-ocupada' }
  | { tipo: 'otro' }

export function clasificarErrorDeVentanilla(status: number, cuerpo: unknown, alLlamar: boolean): ErrorDeVentanilla {
  if (status === 409 && esObjeto(cuerpo) && cuerpo.code === 'stale_screen') {
    return { tipo: 'pantalla-vieja', abierto: turnoAbiertoDesdeBackend(cuerpo.openTicket) }
  }
  if (alLlamar && status === 404) return { tipo: 'fila-vacia' }
  if (alLlamar && status === 409) return { tipo: 'ventanilla-ocupada' }
  return { tipo: 'otro' }
}

/**
 * Si la ventanilla tiene que releer `GET /counter`: un cambio en la fila de
 * SU servicio sin medico, cualquier llamado, un consultorio libre o el dia.
 */
export function interesaALaVentanilla(evento: EventoTurno, servicioId: string | null): boolean {
  switch (evento.tipo) {
    case 'fila.cambiada':
      return evento.profesionalId === null && (!servicioId || evento.servicioId === servicioId)
    case 'turno.llamado':
    case 'modulo.liberado':
    case 'dia.cambiado':
    case 'datos.reiniciados':
      return true
    default:
      return false
  }
}

// ---------------------------------------------------------------------------
// La ventanilla elegida, guardada en el equipo
// ---------------------------------------------------------------------------

export const LLAVE_VENTANILLA_DEL_EQUIPO = 'turnos-ventanilla-del-equipo'

export interface VentanillaElegida {
  servicioId: string
  ventanillaId: string
}

export function leerVentanillaGuardada(guardado: string | null): VentanillaElegida | null {
  if (!guardado) return null
  try {
    const leido: unknown = JSON.parse(guardado)
    if (!esObjeto(leido)) return null
    const servicioId = texto(leido, 'servicioId')
    const ventanillaId = texto(leido, 'ventanillaId')
    return servicioId && ventanillaId ? { servicioId, ventanillaId } : null
  } catch {
    return null
  }
}

/** La guardada, solo si su servicio y su ventanilla siguen entre las opciones. */
export function eleccionVigente(guardada: VentanillaElegida | null, opciones: readonly OpcionDeVentanilla[]): VentanillaElegida | null {
  if (!guardada) return null
  const servicio = opciones.find((o) => o.id === guardada.servicioId)
  return servicio?.ventanillas.some((v) => v.id === guardada.ventanillaId) ? guardada : null
}

/** "Ventanilla 1" o el nombre; con numero y nombre distinto, "Ventanilla 1 · Caja rapida". */
export function rotuloDeVentanilla(v: { nombre: string; numero: number | null }): string {
  if (v.numero === null) return v.nombre
  const corto = `Ventanilla ${v.numero}`
  return v.nombre && v.nombre.toLowerCase() !== corto.toLowerCase() ? `${corto} · ${v.nombre}` : corto
}

/** "3 en espera", "1 en espera", "Nadie en espera". */
export function enEspera(n: number): string {
  return n <= 0 ? 'Nadie en espera' : `${n} en espera`
}

/** "7 min", "1 h 05 min". */
export function minutosLegibles(min: number): string {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  return `${h} h ${String(min % 60).padStart(2, '0')} min`
}
