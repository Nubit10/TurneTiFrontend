/**
 * Admisiones sin cita (SPEC-39, SPEC-36 del Backend): traduccion de lo que
 * responde el Backend y las reglas pequeñas de las pantallas. TypeScript puro
 * (sin red ni React); pruebas en `tests/admisiones.test.mjs`.
 */
import type { EventoTurno } from '@/lib/contratos/eventos-en-vivo'

type Objeto = Record<string, unknown>

const esObjeto = (v: unknown): v is Objeto => typeof v === 'object' && v !== null && !Array.isArray(v)
const texto = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null)
const entero = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.trunc(v) : null)

// ---------------------------------------------------------------------------
// La persona registrada
// ---------------------------------------------------------------------------

export type EstadoDeAdmision = 'esperando' | 'llamada' | 'en-atencion' | 'atendida' | 'no-vino' | 'anulada'

const ESTADOS: Readonly<Record<string, EstadoDeAdmision>> = {
  WAITING: 'esperando',
  CALLED: 'llamada',
  IN_SERVICE: 'en-atencion',
  ATTENDED: 'atendida',
  ABSENT: 'no-vino',
  CANCELLED: 'anulada',
}

export interface LugarDeAdmision {
  id: string
  nombre: string
  piso: string | null
}

export interface PuestoDeAdmision {
  id: string
  nombre: string
  numero: number
}

export interface PersonaEnAdmision {
  id: string
  codigo: string
  nombre: string
  apellido: string
  nombreCompleto: string
  estado: EstadoDeAdmision
  sala: LugarDeAdmision | null
  puesto: PuestoDeAdmision | null
  llegoEn: string
  minutosEsperando: number
  /** 1 = la siguiente; null si ya no espera. */
  posicion: number | null
  vecesLlamada: number
  llamadaEn: string | null
  registradaPor: { id: string; nombre: string; rol: string } | null
}

function lugarDesdeBackend(v: unknown): LugarDeAdmision | null {
  if (!esObjeto(v)) return null
  const id = texto(v.id)
  const nombre = texto(v.name)
  return id && nombre ? { id, nombre, piso: texto(v.floor)?.trim() ?? null } : null
}

function puestoDesdeBackend(v: unknown): PuestoDeAdmision | null {
  if (!esObjeto(v)) return null
  const id = texto(v.id)
  const numero = entero(v.number)
  if (!id || numero === null) return null
  return { id, numero, nombre: texto(v.name) ?? `Puesto ${numero}` }
}

/** Un `AdmissionTicket`; sin id, codigo o estado conocido se descarta. */
export function personaDesdeBackend(v: unknown): PersonaEnAdmision | null {
  if (!esObjeto(v)) return null
  const id = texto(v.id)
  const estado = typeof v.status === 'string' ? ESTADOS[v.status] : undefined
  if (!id || !estado) return null
  const nombre = texto(v.firstName) ?? ''
  const apellido = texto(v.lastName) ?? ''
  const registro = esObjeto(v.registeredBy) ? v.registeredBy : null
  return {
    id,
    codigo: texto(v.code) ?? '',
    nombre,
    apellido,
    nombreCompleto: texto(v.name) ?? `${nombre} ${apellido}`.trim(),
    estado,
    sala: lugarDesdeBackend(v.room),
    puesto: puestoDesdeBackend(v.desk),
    llegoEn: texto(v.arrivedAt) ?? '',
    minutosEsperando: Math.max(0, entero(v.waitingMinutes) ?? 0),
    posicion: entero(v.position),
    vecesLlamada: Math.max(0, entero(v.timesCalled) ?? 0),
    llamadaEn: texto(v.calledAt),
    registradaPor:
      registro && texto(registro.id) && texto(registro.name)
        ? { id: registro.id as string, nombre: registro.name as string, rol: texto(registro.role) ?? '' }
        : null,
  }
}

function lista<T>(v: unknown, leer: (x: unknown) => T | null): T[] {
  const arreglo = Array.isArray(v) ? v : esObjeto(v) && Array.isArray(v.items) ? v.items : []
  return arreglo.map(leer).filter((x): x is T => x !== null)
}

/** `GET /admissions/tickets/mine`: un arreglo, o `{ items }` si el Backend lo envuelve. */
export function personasDesdeBackend(v: unknown): PersonaEnAdmision[] {
  return lista(v, personaDesdeBackend)
}

export const puedeCambiarse = (p: PersonaEnAdmision) => p.estado === 'esperando'

/** El estado en palabras, para "Mis registros de hoy". */
export function estadoEnPalabras(p: PersonaEnAdmision): string {
  switch (p.estado) {
    case 'esperando':
      return p.posicion ? `Esperando · ${p.posicion}.º` : 'Esperando'
    case 'llamada':
    case 'en-atencion':
      return p.puesto ? `Llamado al ${p.puesto.nombre}` : 'Llamado'
    case 'atendida':
      return 'Atendido'
    case 'no-vino':
      return 'No se presentó'
    case 'anulada':
      return 'Anulado'
  }
}

export function lugarEnPalabras(sala: LugarDeAdmision | null): string {
  if (!sala) return 'Sin sala'
  return sala.piso ? `${sala.nombre} (${sala.piso})` : sala.nombre
}

/** "Juan Pérez → Laboratorio (Piso 2). Hay 3 antes." */
export function avisoDeRegistro(p: PersonaEnAdmision, antes: number): string {
  const cola = antes <= 0 ? 'Es la siguiente.' : antes === 1 ? 'Hay 1 antes.' : `Hay ${antes} antes.`
  return `${p.nombreCompleto} → ${lugarEnPalabras(p.sala)}. ${cola}`
}

/** "9:12 a. m." en la hora de Colombia. */
export function horaCorta(iso: string): string {
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return ''
  return new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }).format(fecha)
}

/** La pregunta del 409 `already_waiting`. */
export function preguntaDeRepetido(p: PersonaEnAdmision): string {
  const donde = p.sala ? ` en ${p.sala.nombre}` : ''
  const hora = horaCorta(p.llegoEn)
  const desde = hora ? ` desde las ${hora}` : ''
  const como = p.estado === 'esperando' ? 'ya está esperando' : 'ya está siendo atendido'
  // "9:12 a. m." ya termina en punto: no se pone otro.
  const fin = desde.endsWith('.') ? '' : '.'
  return `${p.nombreCompleto} ${como}${donde}${desde}${fin} ¿Registrarlo otra vez?`
}

// ---------------------------------------------------------------------------
// Nombre y apellido: las mismas reglas que el Backend, para avisar antes
// ---------------------------------------------------------------------------

const SOLO_LETRAS = /^[\p{L}' -]+$/u

export type CampoDelNombre = 'nombre' | 'apellido'

/** El mensaje junto al campo, o `null` si esta bien. La API manda: esto solo avisa antes. */
export function problemaDelNombre(valor: string, campo: CampoDelNombre): string | null {
  const limpio = valor.trim().replace(/\s+/g, ' ')
  const el = campo === 'nombre' ? 'El nombre' : 'El apellido'
  if (!limpio) return campo === 'nombre' ? 'Escribe el nombre.' : 'Escribe el apellido.'
  if (!SOLO_LETRAS.test(limpio)) return `${el} solo puede tener letras.`
  const letras = limpio.replace(/[^\p{L}]/gu, '').length
  if (letras < 2) return `${el} tiene que tener al menos 2 letras.`
  if (limpio.length > 40) return `${el} puede tener hasta 40 letras.`
  return null
}

/** Como lo guarda la API: espacios de mas fuera y mayuscula inicial (`juan  pérez` -> `Juan Pérez`). */
export function conMayusculaInicial(valor: string): string {
  return valor
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('es-CO')
    .replace(/(^|[\s'-])(\p{L})/gu, (_, antes: string, letra: string) => antes + letra.toLocaleUpperCase('es-CO'))
}

// ---------------------------------------------------------------------------
// Salas para registrar
// ---------------------------------------------------------------------------

export interface SalaParaRegistrar extends LugarDeAdmision {
  esperando: number
  puestosActivos: number
  /** La sala de la cuenta. */
  mia: boolean
}

export function salasParaRegistrarDesdeBackend(v: unknown): SalaParaRegistrar[] {
  return lista(v, (x) => {
    const lugar = lugarDesdeBackend(x)
    if (!lugar || !esObjeto(x)) return null
    return { ...lugar, esperando: Math.max(0, entero(x.waiting) ?? 0), puestosActivos: Math.max(0, entero(x.desksActive) ?? 0), mia: x.mine === true }
  })
}

export const LLAVE_ULTIMA_SALA_DE_REGISTRO = 'turnos-admisiones-ultima-sala'

/** La sala que se preselecciona: la de la cuenta, si no la ultima usada, y si hay una sola, esa. */
export function salaPreseleccionada(salas: readonly SalaParaRegistrar[], ultimaUsada: string | null): string | null {
  const mia = salas.find((s) => s.mia)
  if (mia) return mia.id
  if (ultimaUsada && salas.some((s) => s.id === ultimaUsada)) return ultimaUsada
  return salas.length === 1 ? salas[0].id : null
}

export function cuerpoDeRegistro(nombre: string, apellido: string, salaId: string, confirmarRepetido = false): Record<string, unknown> {
  const cuerpo: Record<string, unknown> = { firstName: nombre.trim(), lastName: apellido.trim(), roomId: salaId }
  if (confirmarRepetido) cuerpo.confirmDuplicate = true
  return cuerpo
}

export type ResultadoDeRegistro =
  | { tipo: 'registrada'; persona: PersonaEnAdmision; antes: number }
  | { tipo: 'repetida'; persona: PersonaEnAdmision }

export function registroDesdeBackend(v: unknown): ResultadoDeRegistro | null {
  if (!esObjeto(v)) return null
  const persona = personaDesdeBackend(v.ticket)
  return persona ? { tipo: 'registrada', persona, antes: Math.max(0, entero(v.ahead) ?? 0) } : null
}

/** El 409 `already_waiting` con la persona que ya espera; si no, `null`. */
export function repetidoDesdeError(status: number, cuerpo: unknown): PersonaEnAdmision | null {
  if (status !== 409 || !esObjeto(cuerpo) || cuerpo.code !== 'already_waiting') return null
  return personaDesdeBackend(cuerpo.ticket)
}

/** `{ ticket }` de PATCH y cancel. */
export function personaRespondida(v: unknown): PersonaEnAdmision | null {
  return esObjeto(v) ? personaDesdeBackend(v.ticket) : null
}

// ---------------------------------------------------------------------------
// Llamar desde un puesto
// ---------------------------------------------------------------------------

export interface PuestoParaElegir extends PuestoDeAdmision {
  ocupadoPor: string | null
  mio: boolean
}

export interface SalaConPuestos extends LugarDeAdmision {
  esperando: number
  mia: boolean
  puestos: PuestoParaElegir[]
}

export function opcionesDeAdmisionDesdeBackend(v: unknown): SalaConPuestos[] {
  return lista(v, (x) => {
    const lugar = lugarDesdeBackend(x)
    if (!lugar || !esObjeto(x)) return null
    const puestos = lista(x.desks, (d) => {
      const puesto = puestoDesdeBackend(d)
      if (!puesto || !esObjeto(d)) return null
      const ocupado = esObjeto(d.busyBy) ? texto(d.busyBy.name) : null
      return { ...puesto, ocupadoPor: ocupado, mio: d.mine === true }
    }).sort((a, b) => a.numero - b.numero)
    return { ...lugar, esperando: Math.max(0, entero(x.waiting) ?? 0), mia: x.mine === true, puestos }
  })
}

export interface EscritorioDeAdmision {
  sala: LugarDeAdmision
  puesto: PuestoDeAdmision
  abierta: PersonaEnAdmision | null
  fila: PersonaEnAdmision[]
  atendidasHoy: number
  puedeRegistrar: boolean
  ordenLibre: boolean
}

export function escritorioDeAdmisionDesdeBackend(v: unknown): EscritorioDeAdmision | null {
  if (!esObjeto(v)) return null
  const sala = lugarDesdeBackend(v.room)
  const puesto = puestoDesdeBackend(v.desk)
  if (!sala || !puesto) return null
  return {
    sala,
    puesto,
    abierta: personaDesdeBackend(v.open),
    fila: lista(v.waiting, personaDesdeBackend),
    atendidasHoy: Math.max(0, entero(v.attendedToday) ?? 0),
    puedeRegistrar: v.canRegister === true,
    ordenLibre: v.freeOrder === true,
  }
}

/** "Laboratorio · Puesto 1" */
export const rotuloDelPuesto = (sala: LugarDeAdmision, puesto: PuestoDeAdmision) => `${sala.nombre} · ${puesto.nombre}`

export interface ResultadoDeAccion {
  persona: PersonaEnAdmision | null
  /** Nombre de quien quedo atendida al llamar a la siguiente (`closed`). */
  cerrada: string | null
  yaHecho: boolean
}

export function resultadoDeAdmisionDesdeBackend(v: unknown): ResultadoDeAccion {
  if (!esObjeto(v)) return { persona: null, cerrada: null, yaHecho: false }
  const cerrada = esObjeto(v.closed) ? (personaDesdeBackend(v.closed)?.nombreCompleto ?? null) : texto(v.closed)
  return { persona: personaDesdeBackend(v.ticket), cerrada, yaHecho: v.alreadyApplied === true }
}

export type ErrorDeAdmision =
  | { tipo: 'fila-vacia' }
  | { tipo: 'pantalla-vieja'; abierta: PersonaEnAdmision | null }
  | { tipo: 'puesto-ocupado' }
  | { tipo: 'otro' }

export function clasificarErrorDeAdmision(status: number, cuerpo: unknown, alLlamar: boolean): ErrorDeAdmision {
  if (status === 409 && esObjeto(cuerpo) && cuerpo.code === 'stale_screen') {
    return { tipo: 'pantalla-vieja', abierta: personaDesdeBackend(cuerpo.openTicket) }
  }
  if (alLlamar && status === 404) return { tipo: 'fila-vacia' }
  if (alLlamar && status === 409) return { tipo: 'puesto-ocupado' }
  return { tipo: 'otro' }
}

/** El puesto elegido en este equipo. */
export interface PuestoElegido {
  salaId: string
  puestoId: string
}

export const LLAVE_PUESTO_DEL_EQUIPO = 'turnos-admisiones-puesto'

export function leerPuestoGuardado(crudo: string | null): PuestoElegido | null {
  if (!crudo) return null
  try {
    const v: unknown = JSON.parse(crudo)
    return esObjeto(v) && texto(v.salaId) && texto(v.puestoId) ? { salaId: v.salaId as string, puestoId: v.puestoId as string } : null
  } catch {
    return null
  }
}

/** El guardado, si su puesto sigue entre las opciones y no lo usa otra persona. */
export function puestoVigente(guardado: PuestoElegido | null, opciones: readonly SalaConPuestos[]): PuestoElegido | null {
  if (!guardado) return null
  const sala = opciones.find((s) => s.id === guardado.salaId)
  const puesto = sala?.puestos.find((p) => p.id === guardado.puestoId)
  return puesto && (!puesto.ocupadoPor || puesto.mio) ? guardado : null
}

/**
 * Si la pantalla de admisiones relee: un `admissions.changed` de alguna de
 * SUS salas (o sin salas, por si acaso), o el cambio de dia.
 */
export function interesaAAdmisiones(evento: EventoTurno, salaIds: readonly string[]): boolean {
  switch (evento.tipo) {
    case 'admisiones.cambiadas':
      return evento.salaIds.length === 0 || salaIds.length === 0 || evento.salaIds.some((id) => salaIds.includes(id))
    case 'dia.cambiado':
    case 'datos.reiniciados':
      return true
    default:
      return false
  }
}

// ---------------------------------------------------------------------------
// Puestos de una sala (Salas y televisores)
// ---------------------------------------------------------------------------

export interface PuestoDeLaSala extends PuestoDeAdmision {
  activo: boolean
  /** Quien lo esta usando ahora; null = libre. */
  ocupadoPor: string | null
}

export function puestosDeLaSalaDesdeBackend(v: unknown): PuestoDeLaSala[] {
  return lista(v, (d) => {
    const puesto = puestoDesdeBackend(d)
    if (!puesto || !esObjeto(d)) return null
    return { ...puesto, activo: d.isActive !== false, ocupadoPor: esObjeto(d.busyBy) ? texto(d.busyBy.name) : null }
  }).sort((a, b) => a.numero - b.numero)
}

/** El numero mas pequeño que no usa ningun puesto activo. */
export function siguienteNumeroLibre(puestos: readonly Pick<PuestoDeLaSala, 'numero' | 'activo'>[]): number {
  const usados = new Set(puestos.filter((p) => p.activo).map((p) => p.numero))
  let n = 1
  while (usados.has(n)) n += 1
  return n
}

/** "Puesto 1 · Ana" o "Puesto 2 · libre". */
export function chipDelPuesto(p: PuestoDeLaSala): string {
  if (!p.activo) return `${p.nombre} · desactivado`
  return `${p.nombre} · ${p.ocupadoPor ?? 'libre'}`
}
