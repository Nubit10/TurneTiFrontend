/**
 * Admisiones sin cita (SPEC-39) y envio al consultorio (SPEC-47): traduccion de lo que
 * responde el Backend y las reglas pequeñas de las pantallas. TypeScript puro
 * (sin red ni React); pruebas en `tests/admisiones.test.mjs`.
 *
 * `puesto` es una VENTANILLA de admisiones (`desk` en la API): en pantalla
 * siempre se dice "ventanilla".
 */
import { horaLegible } from '@/lib/consultorio/vista-del-medico'
import type { EventoTurno } from '@/lib/contratos/eventos-en-vivo'
import { pisoDesdeElBackend, pisoYSala } from '@/lib/pantallas/pisos'
import { funcionesDesdeBackend, type FuncionDeVentanilla } from './funciones'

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
  piso: number | null
}

export interface PuestoDeAdmision {
  id: string
  nombre: string
  numero: number
}

export interface PersonaEnAdmision {
  id: string
  nombre: string
  apellido: string
  nombreCompleto: string
  estado: EstadoDeAdmision
  sala: LugarDeAdmision | null
  /** Donde la llamaron. */
  puesto: PuestoDeAdmision | null
  /** A cual la mandaron (SPEC-75); null = a cualquiera de su sala. */
  ventanilla: PuestoDeAdmision | null
  llegoEn: string
  minutosEsperando: number
  /** 1 = la siguiente; null si ya no espera. */
  posicion: number | null
  vecesLlamada: number
  llamadaEn: string | null
  registradaPor: { id: string; nombre: string; rol: string } | null
  /** El consultorio al que la enviaron; null = no la han enviado. */
  envio: EnvioAlConsultorio | null
}

/** En que va una persona enviada a un consultorio. */
export type EstadoDelEnvio = 'en-fila' | 'llamada' | 'en-consulta' | 'atendida' | 'no-vino'

export interface EnvioAlConsultorio {
  turnoId: string
  estado: EstadoDelEnvio
  consultorio: { id: string; nombre: string } | null
  medico: { id: string; nombre: string } | null
}

const ESTADOS_DEL_ENVIO: Readonly<Record<string, EstadoDelEnvio>> = {
  WAITING: 'en-fila',
  CALLED: 'llamada',
  IN_SERVICE: 'en-consulta',
  ATTENDED: 'atendida',
  ABSENT: 'no-vino',
}

function conNombre(v: unknown): { id: string; nombre: string } | null {
  if (!esObjeto(v)) return null
  const id = texto(v.id)
  const nombre = texto(v.name)
  return id && nombre ? { id, nombre } : null
}

/** `referral`: a que consultorio la enviaron y en que va. */
export function envioDesdeBackend(v: unknown): EnvioAlConsultorio | null {
  if (!esObjeto(v)) return null
  const turnoId = texto(v.ticketId)
  const estado = typeof v.status === 'string' ? ESTADOS_DEL_ENVIO[v.status] : undefined
  if (!turnoId || !estado) return null
  return { turnoId, estado, consultorio: conNombre(v.office), medico: conNombre(v.professional) }
}

function lugarDesdeBackend(v: unknown): LugarDeAdmision | null {
  if (!esObjeto(v)) return null
  const id = texto(v.id)
  const nombre = texto(v.name)
  return id && nombre ? { id, nombre, piso: pisoDesdeElBackend(v.floor) } : null
}

function puestoDesdeBackend(v: unknown): PuestoDeAdmision | null {
  if (!esObjeto(v)) return null
  const id = texto(v.id)
  const numero = entero(v.number)
  if (!id || numero === null) return null
  return { id, numero, nombre: texto(v.name) ?? `Ventanilla ${numero}` }
}

/** Un `AdmissionTicket`; sin id o estado conocido se descarta. */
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
    nombre,
    apellido,
    nombreCompleto: texto(v.name) ?? `${nombre} ${apellido}`.trim(),
    estado,
    sala: lugarDesdeBackend(v.room),
    puesto: puestoDesdeBackend(v.desk),
    ventanilla: puestoDesdeBackend(v.assignedDesk),
    llegoEn: texto(v.arrivedAt) ?? '',
    minutosEsperando: Math.max(0, entero(v.waitingMinutes) ?? 0),
    posicion: entero(v.position),
    vecesLlamada: Math.max(0, entero(v.timesCalled) ?? 0),
    llamadaEn: texto(v.calledAt),
    registradaPor:
      registro && texto(registro.id) && texto(registro.name)
        ? { id: registro.id as string, nombre: registro.name as string, rol: texto(registro.role) ?? '' }
        : null,
    envio: envioDesdeBackend(v.referral),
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
      return p.puesto ? `Llamado a ${p.puesto.nombre}` : 'Llamado'
    case 'atendida':
      return 'Atendido'
    case 'no-vino':
      return 'No se presentó'
    case 'anulada':
      return 'Anulado'
  }
}

/** "Piso 1, Laboratorio": a donde va, para decirlo en grande. */
export const lugarEnGrande = (sala: LugarDeAdmision | null): string => (sala && pisoYSala(sala.piso, sala.nombre)) || 'Sin sala'

/** "Piso 1, Laboratorio · Ventanilla 2", en una linea. */
export const lugarYVentanilla = (p: Pick<PersonaEnAdmision, 'sala' | 'ventanilla'>): string => [lugarEnGrande(p.sala), p.ventanilla?.nombre].filter(Boolean).join(' · ')

/** Cuantas personas tiene delante quien se acaba de registrar. */
export function colaEnPalabras(antes: number): string {
  if (antes <= 0) return 'Es la siguiente.'
  return antes === 1 ? 'Hay 1 persona antes.' : `Hay ${antes} personas antes.`
}

/** "9:12 a. m." en la hora de Colombia. */
export function horaCorta(iso: string): string {
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return ''
  return new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }).format(fecha)
}

/** La pregunta del 409 `already_waiting`. */
export function preguntaDeRepetido(p: PersonaEnAdmision): string {
  const donde = p.sala ? ` en ${p.sala.nombre}${p.ventanilla ? `, ${p.ventanilla.nombre}` : ''}` : ''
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
  /** Ventanillas que atienden ahora. */
  puestosAtendiendo: number
  /** La sala de la cuenta. */
  mia: boolean
  /** Sus ventanillas activas (SPEC-75); null = una API anterior, que solo sabe de salas. */
  ventanillas: VentanillaParaRegistrar[] | null
}

/** Una ventanilla a la que se puede mandar a la persona: cada una tiene su fila. */
export interface VentanillaParaRegistrar extends PuestoDeAdmision {
  funciones: FuncionDeVentanilla[]
  esperando: number
  /** Alguien la esta usando ahora. */
  atendiendo: boolean
}

function ventanillasParaRegistrar(v: unknown): VentanillaParaRegistrar[] | null {
  if (!Array.isArray(v)) return null
  return lista(v, (d) => {
    const puesto = puestoDesdeBackend(d)
    if (!puesto || !esObjeto(d)) return null
    return { ...puesto, funciones: funcionesDesdeBackend(d.functions), esperando: Math.max(0, entero(d.waiting) ?? 0), atendiendo: d.inUse === true }
  }).sort((a, b) => a.numero - b.numero)
}

export function salasParaRegistrarDesdeBackend(v: unknown): SalaParaRegistrar[] {
  return lista(v, (x) => {
    const lugar = lugarDesdeBackend(x)
    if (!lugar || !esObjeto(x)) return null
    return {
      ...lugar,
      esperando: Math.max(0, entero(x.waiting) ?? 0),
      puestosActivos: Math.max(0, entero(x.desksActive) ?? 0),
      puestosAtendiendo: Math.max(0, entero(x.desksInUse) ?? 0),
      mia: x.mine === true,
      ventanillas: ventanillasParaRegistrar(x.desks),
    }
  })
}

/**
 * La admision que se usa sin preguntar (SPEC-53): la fija de la cuenta o la
 * unica. `null` = hay varias y se elige.
 */
export function salaSinPreguntar(salas: readonly Pick<SalaParaRegistrar, 'id' | 'mia'>[]): string | null {
  const elegida = salas.find((s) => s.mia) ?? (salas.length === 1 ? salas[0] : undefined)
  return elegida?.id ?? null
}

/** A donde se manda a la persona: una ventanilla o, con una API anterior, la sala. */
export interface DestinoDeRegistro {
  /** El id de la ventanilla o el de la sala. */
  clave: string
  sala: SalaParaRegistrar
  ventanilla: VentanillaParaRegistrar | null
}

/** Todos los sitios a los que se puede mandar. Una sala sin ventanillas activas no es uno. */
export function destinosDeRegistro(salas: readonly SalaParaRegistrar[]): DestinoDeRegistro[] {
  return salas.flatMap((sala): DestinoDeRegistro[] =>
    sala.ventanillas === null ? [{ clave: sala.id, sala, ventanilla: null }] : sala.ventanillas.map((ventanilla) => ({ clave: ventanilla.id, sala, ventanilla })),
  )
}

/** El destino que se usa sin preguntar: el unico, o el unico de la sala de la cuenta. `null` = se elige. */
export function destinoSinPreguntar(salas: readonly SalaParaRegistrar[]): DestinoDeRegistro | null {
  const salaId = salaSinPreguntar(salas.filter((s) => s.ventanillas === null || s.ventanillas.length > 0))
  const suyos = destinosDeRegistro(salas).filter((d) => d.sala.id === salaId)
  return suyos.length === 1 ? suyos[0] : null
}

/** "3 esperando · atendiendo ahora", "Nadie esperando · nadie atiende ahora". */
export const ocupacionDeLaVentanilla = (v: Pick<VentanillaParaRegistrar, 'esperando' | 'atendiendo'>): string =>
  `${v.esperando === 0 ? 'Nadie esperando' : `${v.esperando} esperando`} · ${v.atendiendo ? 'atendiendo ahora' : 'nadie atiende ahora'}`

/** "4 esperando · 2 ventanillas atendiendo". */
export function ocupacionDelModulo(s: Pick<SalaParaRegistrar, 'esperando' | 'puestosActivos' | 'puestosAtendiendo'>): string {
  const fila = s.esperando === 0 ? 'Nadie esperando' : `${s.esperando} esperando`
  if (s.puestosActivos === 0) return `${fila} · sin ventanillas`
  if (s.puestosAtendiendo === 0) return `${fila} · ninguna ventanilla atendiendo`
  return `${fila} · ${s.puestosAtendiendo === 1 ? '1 ventanilla' : `${s.puestosAtendiendo} ventanillas`} atendiendo`
}

export function cuerpoDeRegistro(nombre: string, apellido: string, destino: Pick<DestinoDeRegistro, 'sala' | 'ventanilla'>, confirmarRepetido = false): Record<string, unknown> {
  const cuerpo: Record<string, unknown> = { firstName: nombre.trim(), lastName: apellido.trim() }
  if (destino.ventanilla) cuerpo.deskId = destino.ventanilla.id
  else cuerpo.roomId = destino.sala.id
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
// Llamar desde una ventanilla
// ---------------------------------------------------------------------------

export interface PuestoParaElegir extends PuestoDeAdmision {
  ocupadoPor: string | null
  mio: boolean
  /** El administrador se la asigno a esta cuenta (SPEC-50): se entra directo a ella. */
  asignada: boolean
  /** Otra persona tiene abierta esa pantalla ahora: se avisa, no se bloquea (SPEC-53). */
  abiertaPor: string | null
  /** Lo que hace, y cuantos esperan a esta ventanilla (null = la API no lo dice). */
  funciones: FuncionDeVentanilla[]
  esperando: number | null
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
      return { ...puesto, ocupadoPor: ocupado, mio: d.mine === true, asignada: d.assigned === true, abiertaPor: esObjeto(d.openBy) ? texto(d.openBy.name) : null, funciones: funcionesDesdeBackend(d.functions), esperando: entero(d.waiting) }
    }).sort((a, b) => a.numero - b.numero)
    return { ...lugar, esperando: Math.max(0, entero(x.waiting) ?? 0), mia: x.mine === true, puestos }
  })
}

export interface EscritorioDeAdmision {
  sala: LugarDeAdmision
  puesto: PuestoDeAdmision
  /** Lo que hace esta ventanilla. */
  funciones: FuncionDeVentanilla[]
  abierta: PersonaEnAdmision | null
  fila: PersonaEnAdmision[]
  atendidasHoy: number
  /** Las ultimas que atendio esta cuenta aqui, para enviarlas o cambiarles el destino. */
  recientes: PersonaEnAdmision[]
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
    funciones: esObjeto(v.desk) ? funcionesDesdeBackend(v.desk.functions) : [],
    abierta: personaDesdeBackend(v.open),
    fila: lista(v.waiting, personaDesdeBackend),
    atendidasHoy: Math.max(0, entero(v.attendedToday) ?? 0),
    recientes: lista(v.recent, personaDesdeBackend),
    puedeRegistrar: v.canRegister === true,
    ordenLibre: v.freeOrder === true,
  }
}

/** "Laboratorio · Ventanilla 1" */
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

/** Lo que recuerda el equipo: la ultima ventanilla y en que ingreso se eligio. */
export interface PuestoGuardado extends PuestoElegido {
  ingreso: number | null
}

export const LLAVE_PUESTO_DEL_EQUIPO = 'turnos-admisiones-puesto'

export function leerPuestoGuardado(crudo: string | null): PuestoGuardado | null {
  if (!crudo) return null
  try {
    const v: unknown = JSON.parse(crudo)
    return esObjeto(v) && texto(v.salaId) && texto(v.puestoId) ? { salaId: v.salaId as string, puestoId: v.puestoId as string, ingreso: entero(v.ingreso) } : null
  } catch {
    return null
  }
}

/** La ventanilla que el administrador le asigno a esta cuenta; `null` = elige una. */
export function puestoAsignado(opciones: readonly SalaConPuestos[]): PuestoElegido | null {
  for (const sala of opciones) {
    const puesto = sala.puestos.find((p) => p.asignada)
    if (puesto) return { salaId: sala.id, puestoId: puesto.id }
  }
  return null
}

/**
 * A que ventanilla se entra sin preguntar (SPEC-53): la asignada; aquella donde
 * dejo a alguien llamado; la que eligio en ESTE ingreso (recargar no pregunta
 * otra vez); o la unica que hay, si nadie la usa. `null` = se pregunta.
 */
export function puestoSinPreguntar(opciones: readonly SalaConPuestos[], guardado: PuestoGuardado | null, ingreso: number): PuestoElegido | null {
  const asignado = puestoAsignado(opciones)
  if (asignado) return asignado
  const todos = opciones.flatMap((sala) => sala.puestos.map((puesto) => ({ sala, puesto })))
  const mio = todos.find(({ puesto }) => puesto.mio)
  if (mio) return { salaId: mio.sala.id, puestoId: mio.puesto.id }
  if (guardado && guardado.ingreso === ingreso) {
    const vigente = puestoVigente(guardado, opciones)
    if (vigente) return { salaId: vigente.salaId, puestoId: vigente.puestoId }
  }
  const [unico, otro] = todos
  return unico && !otro && !unico.puesto.ocupadoPor && !unico.puesto.abiertaPor ? { salaId: unico.sala.id, puestoId: unico.puesto.id } : null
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
// Enviar a un consultorio (SPEC-47)
// ---------------------------------------------------------------------------

/** Una tarjeta: un medico en su consultorio (o un consultorio sin medico hoy). */
export interface DestinoParaEnviar {
  clave: string
  consultorioId: string
  consultorio: string
  /** El que tiene en Consultorios; null si no tiene. */
  numero: number | null
  /** "Piso 1, Sala de espera", o null. */
  lugar: string | null
  medicoId: string | null
  medico: string | null
  servicio: string | null
  esperando: number
  /** Entro hoy con su PIN. */
  entroHoy: boolean
  /** "7:00 a. m. a 12:00 p. m.", o null. */
  horario: string | null
  disponible: boolean
  /** Por que no se puede enviar ahi. */
  motivo: string | null
}

/** `GET /admissions/destinations`: una tarjeta por medico; las que no se pueden usar, al final. */
export function destinosDesdeBackend(v: unknown): DestinoParaEnviar[] {
  const todos = lista(v, (x): DestinoParaEnviar[] | null => {
    if (!esObjeto(x) || !esObjeto(x.office)) return null
    const oficina = conNombre(x.office)
    if (!oficina) return null
    const lugar = pisoYSala(pisoDesdeElBackend(x.office.floor), texto(x.office.roomName))
    const disponible = x.available === true
    const comun = { consultorioId: oficina.id, consultorio: oficina.nombre, numero: entero(x.office.number), lugar, disponible, motivo: disponible ? null : (texto(x.reason) ?? 'No disponible ahora') }
    const medicos = lista(x.doctors, (d): DestinoParaEnviar | null => {
      const medico = conNombre(d)
      if (!medico || !esObjeto(d)) return null
      const desde = esObjeto(d.hours) ? horaLegible(texto(d.hours.from)) : null
      const hasta = esObjeto(d.hours) ? horaLegible(texto(d.hours.to)) : null
      return {
        ...comun,
        clave: `${oficina.id}:${medico.id}`,
        medicoId: medico.id,
        medico: medico.nombre,
        servicio: texto(d.serviceName),
        esperando: Math.max(0, entero(d.waiting) ?? 0),
        entroHoy: d.here === true,
        horario: desde && hasta ? `${desde} a ${hasta}` : null,
      }
    })
    if (medicos.length) return medicos
    return [{ ...comun, clave: oficina.id, medicoId: null, medico: null, servicio: null, esperando: 0, entroHoy: true, horario: null }]
  }).flat()
  return [...todos.filter((d) => d.disponible), ...todos.filter((d) => !d.disponible)]
}

/** Hasta cuantos destinos se ven sin buscador. */
export const DESTINOS_SIN_BUSCADOR = 4

const sinTildes = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/**
 * Un solo buscador para el numero del consultorio y el medico (SPEC-55). Cada
 * palabra tiene que estar: las letras, en el consultorio, el medico, el servicio
 * o el lugar; un numero, SOLO en el consultorio ("1" no trae a todo el "Piso 1").
 *
 * El numero es el del consultorio o el que lleve en el nombre ("CONS 05") y se
 * compara desde el principio, tambien con cero: "1" trae el 1 y el 10, "01"
 * solo el 1.
 */
export function filtrarDestinos(destinos: readonly DestinoParaEnviar[], buscado: string): DestinoParaEnviar[] {
  const palabras = sinTildes(buscado).split(/\s+/).filter(Boolean)
  return destinos.filter((d) => {
    const donde = sinTildes([d.consultorio, d.medico, d.servicio, d.lugar].filter(Boolean).join(' '))
    const numeros = [d.numero, ...(d.consultorio.match(/\d+/g) ?? [])].filter((n) => n !== null).map((n) => String(Number(n)))
    return palabras.every((p) => (/^\d+$/.test(p) ? numeros.some((n) => n.startsWith(p) || n.padStart(2, '0').startsWith(p)) : donde.includes(p)))
  })
}

/** "con la Dra. Ruiz", "con el Dr. Mora", "con Laura Ruiz": el articulo solo si el titulo lo dice. */
export function conElMedico(medico: string | null): string {
  if (!medico) return ''
  if (/^(dra\.?|doctora)\s/i.test(medico)) return `con la ${medico}`
  if (/^(dr\.?|doctor)\s/i.test(medico)) return `con el ${medico}`
  return `con ${medico}`
}

/** "CONS 02 · Dra. Ruiz". */
export const destinoEnPalabras = (e: Pick<EnvioAlConsultorio, 'consultorio' | 'medico'>): string =>
  [e.consultorio?.nombre, e.medico?.nombre].filter(Boolean).join(' · ') || 'Consultorio'

/** "Ana Pérez va para CONS 02 con la Dra. Ruiz". */
export function avisoDeEnvio(nombre: string, envio: Pick<EnvioAlConsultorio, 'consultorio' | 'medico'>): string {
  return [`${nombre} va para ${envio.consultorio?.nombre ?? 'el consultorio'}`, conElMedico(envio.medico?.nombre ?? null)].filter(Boolean).join(' ')
}

const ENVIO_EN_PALABRAS: Record<EstadoDelEnvio, string> = {
  'en-fila': 'En la fila',
  llamada: 'Llamada',
  'en-consulta': 'En consulta',
  atendida: 'Atendida',
  'no-vino': 'No se presentó',
}
export const estadoDelEnvio = (envio: EnvioAlConsultorio): string => ENVIO_EN_PALABRAS[envio.estado]

/** Lo que se ofrece en "Atendidos hace poco": sin envio, enviarla; en la fila, cambiar; ya llamada, nada. */
export function accionDeEnvio(p: Pick<PersonaEnAdmision, 'envio'>): 'enviar' | 'cambiar' | null {
  if (!p.envio) return 'enviar'
  return p.envio.estado === 'en-fila' ? 'cambiar' : null
}

/** Lo que la admisionista ya confirmo en un dialogo. Se acumulan: el ultimo intento lleva los dos. */
export interface PermisosDeEnvio {
  sinEntrar?: boolean
  repetida?: boolean
  /** Registrar la llegada de su cita de hoy con ese medico (SPEC-48 del Backend). */
  conCita?: boolean
}

export function cuerpoDeEnvio(destino: Pick<DestinoParaEnviar, 'consultorioId' | 'medicoId'>, permisos: PermisosDeEnvio = {}): Record<string, unknown> {
  return {
    officeId: destino.consultorioId,
    ...(destino.medicoId ? { professionalId: destino.medicoId } : {}),
    ...(permisos.sinEntrar ? { confirmNotHere: true } : {}),
    ...(permisos.repetida ? { confirmDuplicate: true } : {}),
    ...(permisos.conCita ? { withAppointment: true } : {}),
  }
}

/** `{ ticket, referral }` de enviar. */
export function envioRespondido(v: unknown): { persona: PersonaEnAdmision; envio: EnvioAlConsultorio | null } | null {
  if (!esObjeto(v)) return null
  const persona = personaDesdeBackend(v.ticket)
  if (!persona) return null
  const envio = envioDesdeBackend(v.referral) ?? persona.envio
  return { persona: { ...persona, envio }, envio }
}

export type ErrorDeEnvio =
  /** El medico no ha entrado hoy: se pregunta y se repite con `sinEntrar`. */
  | { tipo: 'no-ha-entrado' }
  /** Ya espera a ese medico: se pregunta y se repite con `repetida`. */
  | { tipo: 'ya-espera' }
  /** Tiene cita hoy con ese medico: registrar su llegada (`conCita`) o enviarla sin cita (`repetida`). */
  | { tipo: 'tiene-cita'; hora: string | null; medico: string | null }
  /** El destino ya no sirve: se vuelven a pedir los destinos. */
  | { tipo: 'destino-invalido' }
  /** La pantalla quedo vieja o no se puede: se muestra y se relee. */
  | { tipo: 'releer' }
  | { tipo: 'otro' }

export function clasificarErrorDeEnvio(status: number, cuerpo: unknown): ErrorDeEnvio {
  if (status === 400) return { tipo: 'destino-invalido' }
  if (status === 403 || status === 404) return { tipo: 'releer' }
  if (status !== 409) return { tipo: 'otro' }
  const codigo = esObjeto(cuerpo) ? cuerpo.code : null
  if (codigo === 'doctor_not_here') return { tipo: 'no-ha-entrado' }
  if (codigo === 'already_waiting') return { tipo: 'ya-espera' }
  if (codigo === 'has_appointment') {
    const cita = esObjeto(cuerpo) && esObjeto(cuerpo.appointment) ? cuerpo.appointment : null
    return { tipo: 'tiene-cita', hora: cita ? horaLegible(texto(cita.time)) : null, medico: cita ? texto(cita.professionalName) : null }
  }
  return { tipo: 'releer' }
}

/**
 * El permiso que falta para repetir el envio tras ese error; null = no es de
 * confirmar. Con cita, lo que toca es registrar su llegada: "sin cita" es la
 * excepcion y la ventana la ofrece aparte.
 */
export function permisoQueFalta(error: ErrorDeEnvio): keyof PermisosDeEnvio | null {
  if (error.tipo === 'no-ha-entrado') return 'sinEntrar'
  if (error.tipo === 'tiene-cita') return 'conCita'
  return error.tipo === 'ya-espera' ? 'repetida' : null
}

/** Si cambian las tarjetas de destino: una fila (`queue.changed`) o la cartelera (`board.changed`). */
export function interesaALosDestinos(evento: EventoTurno): boolean {
  return ['fila.cambiada', 'cartelera.cambiada', 'dia.cambiado', 'datos.reiniciados'].includes(evento.tipo)
}

// ---------------------------------------------------------------------------
// Ventanillas de una sala (Admisiones, SPEC-50)
// ---------------------------------------------------------------------------

export interface PuestoDeLaSala extends PuestoDeAdmision {
  activo: boolean
  /** Quien lo esta usando ahora; null = libre. */
  ocupadoPor: string | null
  /** Quien la atiende; null = nadie; `undefined` = la API aun no lo dice. */
  asignadaA: { usuarioId: string; nombre: string } | null | undefined
  /** Lo que hace (SPEC-75). */
  funciones: FuncionDeVentanilla[]
}

export function puestosDeLaSalaDesdeBackend(v: unknown): PuestoDeLaSala[] {
  return lista(v, (d) => {
    const puesto = puestoDesdeBackend(d)
    if (!puesto || !esObjeto(d)) return null
    const de = d.assignedTo
    const usuarioId = esObjeto(de) ? texto(de.userId) : null
    return {
      ...puesto,
      activo: d.isActive !== false,
      ocupadoPor: esObjeto(d.busyBy) ? texto(d.busyBy.name) : null,
      asignadaA: de === undefined ? undefined : esObjeto(de) && usuarioId ? { usuarioId, nombre: texto(de.name) ?? 'Admisionista' } : null,
      funciones: funcionesDesdeBackend(d.functions),
    }
  }).sort((a, b) => a.numero - b.numero)
}

/** El numero mas pequeño que no usa ninguna ventanilla activa. */
export function siguienteNumeroLibre(puestos: readonly Pick<PuestoDeLaSala, 'numero' | 'activo'>[]): number {
  const usados = new Set(puestos.filter((p) => p.activo).map((p) => p.numero))
  let n = 1
  while (usados.has(n)) n += 1
  return n
}
