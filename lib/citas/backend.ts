/**
 * Traduce la parrilla de citas, los cambios de consultorio y los profesionales
 * entre el Backend (en ingles) y los tipos del Frontend. TypeScript puro: sin
 * red ni React.
 *
 * Contrato: `lib/contratos/agenda-y-consultorios.ts` (SPEC-14).
 *
 * LA CITA AUN NO ESTA ESCRITA EN EL SWAGGER (D-1 de SPEC-14): se aceptan los
 * nombres mas probables, en ingles o en español. Una cita mal formada no tumba
 * la parrilla: se salta.
 */
import type {
  AlChocarDelBackend,
  CambioDeLaCancelacion,
  JornadaDelBackend,
} from '@/lib/contratos/agenda-y-consultorios'
import { elementosDesdeBackend, listaDeLaRespuesta } from '@/lib/catalogo-del-medico/backend'
import type { ElementoDelCatalogo } from '@/lib/catalogo-del-medico/elemento'
import type { GrupoDeDestino } from '@/lib/turnos/cambio-de-profesional'
import { pisoDesdeElBackend } from '@/lib/pantallas/pisos'
import type { AlChocar, ChoqueDeConsultorio } from '@/lib/turnos/cupo-de-consultorio'
import { horaColombia } from '@/lib/turnos/tiempo'
import type {
  BloqueHorario,
  CitaEnHorario,
  ColumnaHorario,
  EstadoCita,
  EstadoTurno,
  FilaHorario,
  HorarioDia,
  Jornada,
  JornadaDelDia,
  Modulo,
  Profesional,
} from '@/lib/turnos/types'

import { turnoDeLaCita } from '@/lib/citas/llegada'
type Objeto = Record<string, unknown>

function esObjeto(valor: unknown): valor is Objeto {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function texto(objeto: Objeto, claves: readonly string[]): string | null {
  for (const clave of claves) {
    const valor = objeto[clave]
    if (typeof valor === 'string' && valor.trim()) return valor
  }
  return null
}

function numero(objeto: Objeto, claves: readonly string[]): number | null {
  for (const clave of claves) {
    const valor = objeto[clave]
    if (typeof valor === 'number' && Number.isFinite(valor)) return valor
  }
  return null
}

// ---------------------------------------------------------------------------
// Jornadas
// ---------------------------------------------------------------------------

const JORNADA_DESDE_BACKEND: Record<JornadaDelBackend, Jornada> = {
  MORNING: 'MANANA',
  AFTERNOON: 'TARDE',
  FULL_DAY: 'COMPLETA',
}

const JORNADA_HACIA_BACKEND: Record<Jornada, JornadaDelBackend> = {
  MANANA: 'MORNING',
  TARDE: 'AFTERNOON',
  COMPLETA: 'FULL_DAY',
}

export function jornadaDesdeBackend(valor: unknown): Jornada | null {
  return typeof valor === 'string' ? (JORNADA_DESDE_BACKEND[valor as JornadaDelBackend] ?? null) : null
}

export function jornadaHaciaBackend(jornada: Jornada): JornadaDelBackend {
  return JORNADA_HACIA_BACKEND[jornada]
}

const AL_CHOCAR: Record<AlChocar, AlChocarDelBackend> = { intercambiar: 'swap', continuar: 'continue' }

/** `undefined` si no se ha elegido: el Backend pregunta (409) antes de mover. */
export function alChocarHaciaBackend(alChocar: AlChocar | undefined): AlChocarDelBackend | undefined {
  return alChocar ? AL_CHOCAR[alChocar] : undefined
}

// ---------------------------------------------------------------------------
// La cita
// ---------------------------------------------------------------------------

const ESTADO_CITA: Record<string, EstadoCita> = {
  SCHEDULED: 'PROGRAMADA',
  PENDING: 'PROGRAMADA',
  PROGRAMADA: 'PROGRAMADA',
  PRESENTED: 'PRESENTADO',
  CHECKED_IN: 'PRESENTADO',
  ARRIVED: 'PRESENTADO',
  PRESENTADO: 'PRESENTADO',
  ATTENDED: 'ATENDIDA',
  COMPLETED: 'ATENDIDA',
  ATENDIDA: 'ATENDIDA',
  CANCELLED: 'CANCELADA',
  CANCELED: 'CANCELADA',
  CANCELADA: 'CANCELADA',
}

const ESTADO_TURNO: Record<string, EstadoTurno> = {
  WAITING: 'EN_ESPERA',
  EN_ESPERA: 'EN_ESPERA',
  CALLED: 'LLAMADO',
  LLAMADO: 'LLAMADO',
  IN_ATTENTION: 'EN_ATENCION',
  IN_PROGRESS: 'EN_ATENCION',
  SERVING: 'EN_ATENCION',
  EN_ATENCION: 'EN_ATENCION',
  ATTENDED: 'ATENDIDO',
  COMPLETED: 'ATENDIDO',
  ATENDIDO: 'ATENDIDO',
  ABSENT: 'AUSENTE',
  NO_SHOW: 'AUSENTE',
  AUSENTE: 'AUSENTE',
  CANCELLED: 'CANCELADO',
  CANCELED: 'CANCELADO',
  CANCELADO: 'CANCELADO',
}

function estadoTurnoDe(cita: Objeto): EstadoTurno | null {
  const turno = [cita.ticket, cita.turn, cita.turno].find(esObjeto)
  const valor = texto(cita, ['ticketStatus', 'turnStatus', 'estadoTurno']) ?? (turno ? texto(turno, ['status', 'estado']) : null)
  return valor ? (ESTADO_TURNO[valor.toUpperCase()] ?? null) : null
}

/** La hora completa, ISO: `scheduledAt` (o parecido), o `date` + `time` en hora de Colombia. */
function horaCitaDe(cita: Objeto): string | null {
  const iso = texto(cita, ['scheduledAt', 'startsAt', 'dateTime', 'datetime', 'appointmentAt', 'horaCita'])
  if (iso && !Number.isNaN(Date.parse(iso))) return iso
  const dia = texto(cita, ['date', 'fecha'])
  const hora = texto(cita, ['time', 'hora'])
  if (dia && hora && /^\d{4}-\d{2}-\d{2}$/.test(dia.slice(0, 10)) && /^\d{2}:\d{2}$/.test(hora)) {
    return `${dia.slice(0, 10)}T${hora}:00-05:00`
  }
  return null
}

/**
 * Una cita del Backend como la pinta la parrilla. `hora`: la de la celda donde
 * viene (`'<id>|HH:MM'`); si no, la de la propia cita.
 */
export function citaDesdeBackend(dto: unknown, hora?: string): CitaEnHorario | null {
  if (!esObjeto(dto)) return null
  const id = texto(dto, ['id'])
  const profesionalId = texto(dto, ['professionalId', 'profesionalId'])
  const horaCita = horaCitaDe(dto)
  const estado = ESTADO_CITA[(texto(dto, ['status', 'estado']) ?? 'SCHEDULED').toUpperCase()]
  if (!id || !profesionalId || !horaCita || !estado) return null
  return {
    id,
    documentoPaciente: texto(dto, ['patientDocument', 'document', 'documentoPaciente']) ?? '',
    nombrePaciente: texto(dto, ['patientName', 'nombrePaciente']) ?? 'Paciente sin nombre',
    profesionalId,
    hora: hora ?? texto(dto, ['time', 'hora']) ?? horaColombia(horaCita),
    horaCita,
    estado,
    estadoTurno: estadoTurnoDe(dto),
    vecesReprogramada: numero(dto, ['rescheduleCount', 'timesRescheduled', 'vecesReprogramada']) ?? 0,
    horaCitaOriginal: texto(dto, ['originalStartsAt', 'originalScheduledAt', 'horaCitaOriginal']),
    profesionalAnteriorId: texto(dto, ['previousProfessionalId', 'profesionalAnteriorId']),
    profesionalAnteriorNombre: texto(dto, ['previousProfessionalName']),
    reasignadaEn: texto(dto, ['reassignedAt']),
    motivoReasignacion: texto(dto, ['reassignmentReason', 'reassignReason']),
    reasignadaPorNombre: texto(dto, ['reassignedByName']),
    noSeMuevePorque: texto(dto, ['cannotMoveReason']),
    turno: turnoDeLaCita(dto),
    noSeAdmisionaPorque: texto(dto, ['cannotAdmitReason']),
  }
}

function citasDesdeBackend(lista: unknown, hora?: string): CitaEnHorario[] {
  return (Array.isArray(lista) ? lista : [])
    .map((dto) => citaDesdeBackend(dto, hora))
    .filter((cita): cita is CitaEnHorario => cita !== null)
}

// ---------------------------------------------------------------------------
// La parrilla
// ---------------------------------------------------------------------------

function filaDesdeBackend(dto: unknown): FilaHorario | null {
  if (!esObjeto(dto)) return null
  const hora = texto(dto, ['time'])
  return hora ? { hora, agendable: dto.bookable !== false } : null
}

function columnaDesdeBackend(dto: unknown): ColumnaHorario | null {
  if (!esObjeto(dto)) return null
  const profesionalId = texto(dto, ['professionalId'])
  const nombre = texto(dto, ['name'])
  if (!profesionalId || !nombre) return null
  return {
    profesionalId,
    profesionalNombre: nombre,
    servicioNombre: texto(dto, ['service']) ?? '',
    moduloId: texto(dto, ['officeId']),
    moduloNombre: texto(dto, ['office']),
    servicioDelConsultorio: texto(dto, ['officeService']),
    consultorioTemporal: dto.temporary === true,
    citas: numero(dto, ['appointments']) ?? 0,
  }
}

function celdasDesdeBackend(celdas: unknown): Record<string, CitaEnHorario[]> {
  if (!esObjeto(celdas)) return {}
  const citas: Record<string, CitaEnHorario[]> = {}
  for (const [clave, lista] of Object.entries(celdas)) {
    const hora = clave.split('|')[1]
    const deLaCelda = citasDesdeBackend(lista, hora)
    if (deLaCelda.length > 0) citas[clave] = deLaCelda
  }
  return citas
}

function bloqueDesdeBackend(dto: unknown): BloqueHorario | null {
  if (!esObjeto(dto)) return null
  const jornada = dto.shift === 'MORNING' ? 'MANANA' : dto.shift === 'AFTERNOON' ? 'TARDE' : null
  if (!jornada) return null
  const solo = <T>(lista: unknown, leer: (dto: unknown) => T | null) =>
    (Array.isArray(lista) ? lista : []).map(leer).filter((x): x is T => x !== null)
  return {
    jornada,
    etiqueta: texto(dto, ['label']) ?? (jornada === 'MANANA' ? 'Mañana' : 'Tarde'),
    desde: texto(dto, ['from']) ?? '',
    hasta: texto(dto, ['to']) ?? '',
    filas: solo(dto.rows, filaDesdeBackend),
    columnas: solo(dto.columns, columnaDesdeBackend),
    citas: celdasDesdeBackend(dto.cells),
  }
}

/** `GET /appointments/schedule` como el horario del dia de la pantalla. */
export function horarioDesdeBackend(cuerpo: unknown, fechaPedida: string): HorarioDia {
  const datos = esObjeto(cuerpo) ? cuerpo : {}
  return {
    fecha: texto(datos, ['date']) ?? fechaPedida,
    duracionCitaMinutos: numero(datos, ['appointmentMinutes']) ?? 0,
    bloques: (Array.isArray(datos.blocks) ? datos.blocks : [])
      .map(bloqueDesdeBackend)
      .filter((b): b is BloqueHorario => b !== null),
    fueraDeHorario: citasDesdeBackend(datos.outsideHours),
  }
}

// ---------------------------------------------------------------------------
// Programas y especialidades por medico
// ---------------------------------------------------------------------------

function nombresDeLaLista(lista: unknown): string[] {
  return (Array.isArray(lista) ? lista : [])
    .map((e) => (typeof e === 'string' ? e : esObjeto(e) ? texto(e, ['name', 'nombre']) : null))
    .filter((n): n is string => n !== null)
}

/**
 * `{ [professionalId]: [{ name }] }`, o una lista de `{ professionalId, programs|specialties|items }`.
 * Solo nombres: las tarjetas no necesitan mas.
 */
export function nombresPorMedicoDesdeBackend(cuerpo: unknown): Record<string, string[]> {
  if (Array.isArray(cuerpo)) {
    const nombres: Record<string, string[]> = {}
    for (const fila of cuerpo) {
      if (!esObjeto(fila)) continue
      const id = texto(fila, ['professionalId'])
      const lista = fila.programs ?? fila.specialties ?? fila.items
      if (id) nombres[id] = nombresDeLaLista(lista)
    }
    return nombres
  }
  if (!esObjeto(cuerpo)) return {}
  const fuente = [cuerpo.data, cuerpo.programs, cuerpo.specialties].find(esObjeto) ?? cuerpo
  return Object.fromEntries(Object.entries(fuente).map(([id, lista]) => [id, nombresDeLaLista(lista)]))
}

/** Lo asignado a cada medico, entero, para las etiquetas de la lista de Profesionales. */
export function elementosPorMedicoDesdeBackend(cuerpo: unknown): Record<string, ElementoDelCatalogo[]> {
  if (Array.isArray(cuerpo)) {
    const elementos: Record<string, ElementoDelCatalogo[]> = {}
    for (const fila of cuerpo) {
      const id = esObjeto(fila) ? texto(fila, ['professionalId']) : null
      if (id && esObjeto(fila)) elementos[id] = elementosDesdeBackend(fila.programs ?? fila.specialties ?? fila.items)
    }
    return elementos
  }
  if (!esObjeto(cuerpo)) return {}
  const fuente = [cuerpo.data, cuerpo.programs, cuerpo.specialties].find(esObjeto) ?? cuerpo
  return Object.fromEntries(Object.entries(fuente).map(([id, lista]) => [id, elementosDesdeBackend(lista)]))
}

// ---------------------------------------------------------------------------
// Cambio de consultorio
// ---------------------------------------------------------------------------

/** Los ocupantes del 409 del cupo; `null` si el cuerpo no es el del choque. */
export function choquesDesdeBackend(cuerpo: unknown): ChoqueDeConsultorio[] | null {
  if (!esObjeto(cuerpo) || !Array.isArray(cuerpo.conflicts)) return null
  const choques = cuerpo.conflicts
    .filter(esObjeto)
    .map((c) => ({
      id: texto(c, ['id']) ?? '',
      nombre: texto(c, ['name']) ?? 'Otro médico',
      jornada: jornadaDesdeBackend(c.shift) ?? 'COMPLETA',
      pacientes: numero(c, ['patients']) ?? 0,
    }))
  return choques.length > 0 ? choques : null
}

export interface PedidoTemporal {
  moduloId: string
  desde: string
  hasta: string
  motivo: string
  alChocar?: AlChocar
}

export function cuerpoTemporal(pedido: PedidoTemporal) {
  return {
    officeId: pedido.moduloId,
    from: pedido.desde,
    to: pedido.hasta,
    reason: pedido.motivo.trim() || undefined,
    onConflict: alChocarHaciaBackend(pedido.alChocar),
  }
}

export function cuerpoHabitual(pedido: { moduloId: string; cancelarTemporales: readonly string[]; alChocar?: AlChocar }) {
  return {
    officeId: pedido.moduloId,
    onConflict: alChocarHaciaBackend(pedido.alChocar),
    cancelTemporaries: pedido.cancelarTemporales.length > 0 ? [...pedido.cancelarTemporales] : undefined,
  }
}

/** El `message` del Backend al terminar ("Se movió a Ana con sus 5 pacientes…"). */
export function mensajeDelBackend(cuerpo: unknown): string | null {
  return esObjeto(cuerpo) ? texto(cuerpo, ['message']) : null
}

/** Un temporal programado del medico, para elegir cuales cancelar en "Definitivo". */
export interface TemporalPendiente {
  id: string
  moduloId: string
  consultorio: string
  desde: string
  hasta: string
  /** Vigente hoy: se propone cancelarlo, porque taparia el cambio. */
  vigente: boolean
}

export function pendientesDesdeBackend(cuerpo: unknown): TemporalPendiente[] {
  const lista = esObjeto(cuerpo) && Array.isArray(cuerpo.temporaries) ? cuerpo.temporaries : []
  return lista.filter(esObjeto).flatMap((t) => {
    const id = texto(t, ['id'])
    const desde = texto(t, ['startDate'])
    const hasta = texto(t, ['endDate'])
    if (!id || !desde || !hasta) return []
    return [{
      id,
      moduloId: texto(t, ['officeId']) ?? '',
      consultorio: texto(t, ['office']) ?? 'otro consultorio',
      desde: desde.slice(0, 10),
      hasta: hasta.slice(0, 10),
      vigente: t.current === true,
    }]
  })
}

/** Un cambio temporal del dia, como lo lee la tarjeta: "En Consultorio 3 solo hoy". */
export interface TemporalDelDia {
  id: string
  profesionalId: string
  profesional: string
  moduloId: string
  consultorio: string
  desde: string
  hasta: string
  motivo: string | null
  /** 'solo hoy' | 'solo este día' | 'hasta el DD/MM', como lo dice el Backend. */
  etiqueta: string
}

export function temporalesDelDiaDesdeBackend(cuerpo: unknown): TemporalDelDia[] {
  return listaDeLaRespuesta(cuerpo)
    .filter(esObjeto)
    .flatMap((a) => {
      const id = texto(a, ['id'])
      const profesionalId = texto(a, ['professionalId'])
      if (!id || !profesionalId) return []
      const hasta = (texto(a, ['endDate']) ?? '').slice(0, 10)
      return [{
        id,
        profesionalId,
        profesional: texto(a, ['professional']) ?? '',
        moduloId: texto(a, ['officeId']) ?? '',
        consultorio: texto(a, ['office']) ?? 'otro consultorio',
        desde: (texto(a, ['startDate']) ?? '').slice(0, 10),
        hasta,
        motivo: texto(a, ['reason']),
        etiqueta: texto(a, ['label']) ?? (hasta ? `hasta el ${hasta.slice(8, 10)}/${hasta.slice(5, 7)}` : ''),
      }]
    })
}

/** Lo que se le dice al operador tras "Cancelar" el temporal. */
export function avisoDeCancelacion(cuerpo: unknown, medico: string): { titulo: string; detalle: string } {
  const cambio = (esObjeto(cuerpo) ? cuerpo.change : null) as CambioDeLaCancelacion | null
  if (cambio === 'trimmed') {
    return { titulo: 'Cambio recortado', detalle: `Ya había empezado: queda hasta ayer. Desde hoy ${medico} vuelve a su consultorio habitual.` }
  }
  if (cambio === 'none') return { titulo: 'Sin cambios', detalle: 'Ese cambio ya no estaba vigente.' }
  return { titulo: 'Vuelve a su consultorio', detalle: `${medico} atiende otra vez en su consultorio habitual.` }
}

// ---------------------------------------------------------------------------
// Consultorios y profesionales
// ---------------------------------------------------------------------------

function salaDelConsultorio(v: unknown): Modulo['sala'] {
  if (!esObjeto(v)) return null
  const id = texto(v, ['id'])
  const nombre = texto(v, ['name'])
  const piso = pisoDesdeElBackend(v.floor)
  return id && nombre && piso !== null ? { id, nombre, piso } : null
}

export function modulosDesdeBackend(cuerpo: unknown): Modulo[] {
  return listaDeLaRespuesta(cuerpo)
    .filter(esObjeto)
    .flatMap((o) => {
      const id = texto(o, ['id'])
      const nombre = texto(o, ['name'])
      if (!id || !nombre) return []
      return [{ id, nombre, servicioId: texto(o, ['serviceId']), activo: o.isActive !== false, numero: numero(o, ['number']), nombreEnPantalla: texto(o, ['screenName']), sala: salaDelConsultorio(o.room), ...(o.isDesk === true ? { esVentanilla: true } : {}) }]
    })
}

/**
 * Cuerpo de `POST /api/offices` (nuevo) o `PATCH /api/offices/:id`: los mismos
 * campos. Al crear, lo vacio no se manda; al editar, `null` lo quita.
 */
export function cuerpoDeConsultorio(
  datos: { nombre?: string; servicioId?: string | null; numero?: number | null; nombreEnPantalla?: string | null; activo?: boolean; salaId?: string },
  nuevo: boolean,
): Objeto {
  const cuerpo: Objeto = {}
  const va = (valor: unknown) => valor !== undefined && !(nuevo && valor === null)
  if (datos.nombre !== undefined) cuerpo.name = datos.nombre
  if (datos.servicioId !== undefined) cuerpo.serviceId = datos.servicioId
  if (datos.activo !== undefined) cuerpo.isActive = datos.activo
  if (va(datos.numero)) cuerpo.number = datos.numero
  if (va(datos.nombreEnPantalla)) cuerpo.screenName = datos.nombreEnPantalla
  // Obligatoria al crear; sale en los televisores que muestren esa sala (SPEC-74).
  if (datos.salaId) cuerpo.roomId = datos.salaId
  return cuerpo
}

export function profesionalDesdeBackend(dto: unknown): Profesional | null {
  if (!esObjeto(dto)) return null
  const id = texto(dto, ['id'])
  const nombre = texto(dto, ['name'])
  const servicioId = texto(dto, ['serviceId'])
  if (!id || !nombre || !servicioId) return null
  const delDia = esObjeto(dto.dayOffice) ? dto.dayOffice : null
  return {
    id,
    nombre,
    servicioId,
    jornada: jornadaDesdeBackend(dto.shift) ?? 'COMPLETA',
    jornadaFija: dto.fixedShift === true,
    moduloId: texto(dto, ['officeId']),
    consultorioFijo: dto.fixedOffice === true,
    usuarioId: texto(dto, ['userId']),
    activo: dto.isActive !== false,
    consultorioDelDia: delDia
      ? {
          id: texto(delDia, ['id']) ?? '',
          nombre: texto(delDia, ['name']) ?? '',
          temporal: delDia.temporary === true,
          hasta: texto(delDia, ['until']),
        }
      : null,
  }
}

export function profesionalesDesdeBackend(cuerpo: unknown): Profesional[] {
  return listaDeLaRespuesta(cuerpo)
    .map(profesionalDesdeBackend)
    .filter((p): p is Profesional => p !== null)
}

export interface FichaDelProfesional {
  nombre: string
  servicioId: string
  jornada: Jornada
  jornadaFija: boolean
  moduloId: string | null
  consultorioFijo: boolean
  activo: boolean
}

export function cuerpoNuevoProfesional(ficha: Pick<FichaDelProfesional, 'nombre' | 'servicioId' | 'jornada' | 'jornadaFija'>) {
  return { name: ficha.nombre.trim(), serviceId: ficha.servicioId, shift: jornadaHaciaBackend(ficha.jornada), fixedShift: ficha.jornadaFija }
}

export function cuerpoDeLaFicha(ficha: FichaDelProfesional, alChocar?: AlChocar) {
  return {
    name: ficha.nombre.trim(),
    serviceId: ficha.servicioId,
    shift: jornadaHaciaBackend(ficha.jornada),
    fixedShift: ficha.jornadaFija,
    officeId: ficha.moduloId,
    fixedOffice: ficha.consultorioFijo,
    isActive: ficha.activo,
    onConflict: alChocarHaciaBackend(alChocar),
  }
}

/**
 * `GET /professionals/shifts-today`: solo vienen los que tienen citas hoy. El
 * Backend no manda cuantas ni a que hora: esos datos quedan en cero.
 */
export function jornadasDeHoyDesdeBackend(cuerpo: unknown): JornadaDelDia[] {
  const lista = esObjeto(cuerpo) && Array.isArray(cuerpo.shifts) ? cuerpo.shifts : []
  return lista.filter(esObjeto).flatMap((j) => {
    const profesionalId = texto(j, ['professionalId'])
    if (!profesionalId) return []
    return [{
      profesionalId,
      jornada: jornadaDesdeBackend(j.shift),
      citas: numero(j, ['appointments', 'patients']) ?? 0,
      desde: texto(j, ['from']),
      hasta: texto(j, ['to']),
    }]
  })
}

/** `GET /appointments/target-professionals`: a quien se le puede pasar un paciente, por servicio. */
export function destinosDesdeBackend(cuerpo: unknown): GrupoDeDestino[] {
  return listaDeLaRespuesta(cuerpo).filter(esObjeto).flatMap((g) => {
    const servicioId = texto(g, ['serviceId'])
    const medicos = (Array.isArray(g.professionals) ? g.professionals : []).filter(esObjeto).flatMap((m) => {
      const id = texto(m, ['id'])
      const nombre = texto(m, ['name'])
      if (!id || !nombre) return []
      const agendable = Array.isArray(m.bookable)
        ? m.bookable.map(jornadaDesdeBackend).filter((j): j is 'MANANA' | 'TARDE' => j === 'MANANA' || j === 'TARDE')
        : undefined
      return [{ id, nombre, consultorio: texto(m, ['office']), jornada: jornadaDesdeBackend(m.shift) ?? 'COMPLETA', ...(agendable ? { agendable } : {}) }]
    })
    return servicioId && medicos.length > 0 ? [{ servicioId, servicio: texto(g, ['service']) ?? '', medicos }] : []
  })
}
