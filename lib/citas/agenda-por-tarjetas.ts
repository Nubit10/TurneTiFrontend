/**
 * La agenda de Citas por jornada y por tarjetas (SPEC-16; en el Backend, su
 * SPEC-12). TypeScript puro: sin red ni React.
 *
 * El Backend ya filtra (`q`, `serviceId`), separa por jornada y entrega las
 * citas de cada medico por paginas. Aqui se lee esa respuesta, se le pegan las
 * paginas que van llegando y se traduce al `HorarioDia` de siempre, para que
 * el alta, el selector de hora y "Nueva cita" sigan funcionando sin cambios.
 *
 * Contrato: `lib/contratos/agenda-y-consultorios.ts`.
 */
import { CITAS_POR_PAGINA, RUTA_HORARIO } from '@/lib/contratos/agenda-y-consultorios'
import { citaDesdeBackend } from '@/lib/citas/backend'
import type { BloqueHorario, CitaEnHorario, ColumnaHorario, FilaHorario, HorarioDia } from '@/lib/turnos/types'

type Objeto = Record<string, unknown>

function esObjeto(valor: unknown): valor is Objeto {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function texto(objeto: Objeto, clave: string): string | null {
  const valor = objeto[clave]
  return typeof valor === 'string' && valor.trim() ? valor : null
}

function numero(objeto: Objeto, clave: string): number | null {
  const valor = objeto[clave]
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null
}

export type JornadaVisible = 'MANANA' | 'TARDE'

const JORNADA_DESDE_BACKEND: Record<string, JornadaVisible> = { MORNING: 'MANANA', AFTERNOON: 'TARDE' }
const JORNADA_HACIA_BACKEND: Record<JornadaVisible, string> = { MANANA: 'MORNING', TARDE: 'AFTERNOON' }

/** Lo que decide que agenda se pide. */
export interface FiltrosDeLaAgenda {
  fecha: string
  jornada: JornadaVisible
  /** Texto del buscador: paciente, cedula, medico o consultorio. */
  q: string
  servicioId: string
}

/** El Backend rechaza busquedas de mas de 100 caracteres. */
export const MAXIMO_BUSQUEDA = 100

export interface JornadaDeLaAgenda {
  jornada: JornadaVisible
  etiqueta: string
  desde: string
  hasta: string
  /** Citas de la jornada con el filtro puesto: el contador de su pestaña. */
  citas: number
  /** Horas sugeridas para agendar a mano. */
  franjas: string[]
}

export type CoincidePor = 'professional' | 'office' | 'patient' | null

export interface TarjetaDeLaAgenda {
  columna: ColumnaHorario
  servicioId: string | null
  servicioDelConsultorioId: string | null
  total: number
  atendidas: number
  /** Las citas ya cargadas, en el orden del Backend. */
  citas: CitaEnHorario[]
  hayMas: boolean
  /** `patient`: la tarjeta salio por el paciente buscado; se resaltan sus citas. */
  coincidePor: CoincidePor
}

export interface AgendaDelDia {
  fecha: string
  jornada: JornadaVisible
  resumen: { citas: number; atendidas: number; medicos: number }
  jornadas: JornadaDeLaAgenda[]
  tarjetas: TarjetaDeLaAgenda[]
}

// ---------------------------------------------------------------------------
// Rutas
// ---------------------------------------------------------------------------

/** Una consulta de la agenda: va en el cuerpo de un POST (ver `lib/api/agenda-de-citas.ts`). */
export interface ConsultaDeLaAgenda {
  ruta: string
  cuerpo: Record<string, string | number>
}

const FIN_DE_LA_BUSQUEDA = '/search'

function cuerpoDeLosFiltros(filtros: FiltrosDeLaAgenda): ConsultaDeLaAgenda['cuerpo'] {
  const q = filtros.q.trim().slice(0, MAXIMO_BUSQUEDA)
  return {
    date: filtros.fecha,
    shift: JORNADA_HACIA_BACKEND[filtros.jornada],
    ...(q ? { q } : {}),
    ...(filtros.servicioId ? { serviceId: filtros.servicioId } : {}),
  }
}

export function consultaDeLaAgenda(filtros: FiltrosDeLaAgenda): ConsultaDeLaAgenda {
  return { ruta: `${RUTA_HORARIO}${FIN_DE_LA_BUSQUEDA}`, cuerpo: cuerpoDeLosFiltros(filtros) }
}

/** La siguiente pagina de una tarjeta: desde las citas que ya tiene. */
export function consultaDeLaPagina(filtros: FiltrosDeLaAgenda, profesionalId: string, cargadas: number): ConsultaDeLaAgenda {
  return {
    ruta: `${RUTA_HORARIO}/${encodeURIComponent(profesionalId)}${FIN_DE_LA_BUSQUEDA}`,
    cuerpo: { ...cuerpoDeLosFiltros(filtros), offset: cargadas, limit: CITAS_POR_PAGINA },
  }
}

/** La misma consulta como el GET de antes, para el Backend que aun no tiene el POST. */
export function rutaPorGet({ ruta, cuerpo }: ConsultaDeLaAgenda): string {
  const parametros = new URLSearchParams(Object.entries(cuerpo).map(([clave, valor]) => [clave, String(valor)]))
  return `${ruta.slice(0, -FIN_DE_LA_BUSQUEDA.length)}?${parametros}`
}

// ---------------------------------------------------------------------------
// Lectura
// ---------------------------------------------------------------------------

/**
 * Las citas de una tarjeta. A cada una se le pone el medico y el dia de la
 * tarjeta si no los trae: dentro de la tarjeta sobran, y sin ellos la cita no
 * tendria hora completa.
 */
function citasDeLaLista(lista: unknown, profesionalId: string, fecha: string): CitaEnHorario[] {
  return (Array.isArray(lista) ? lista : [])
    .map((dto) => (esObjeto(dto) ? citaDesdeBackend({ professionalId: profesionalId, date: fecha, ...dto }) : null))
    .filter((cita): cita is CitaEnHorario => cita !== null)
}

function jornadaDesdeBackend(dto: unknown): JornadaDeLaAgenda | null {
  if (!esObjeto(dto)) return null
  const jornada = JORNADA_DESDE_BACKEND[texto(dto, 'shift') ?? '']
  if (!jornada) return null
  return {
    jornada,
    etiqueta: texto(dto, 'label') ?? (jornada === 'MANANA' ? 'Jornada de la mañana' : 'Jornada de la tarde'),
    desde: texto(dto, 'from') ?? '',
    hasta: texto(dto, 'to') ?? '',
    citas: numero(dto, 'appointments') ?? 0,
    franjas: Array.isArray(dto.slots) ? dto.slots.filter((h): h is string => typeof h === 'string' && /^\d{2}:\d{2}$/.test(h)) : [],
  }
}

const COINCIDENCIAS: readonly CoincidePor[] = ['professional', 'office', 'patient']

function tarjetaDesdeBackend(dto: unknown, fecha: string): TarjetaDeLaAgenda | null {
  if (!esObjeto(dto)) return null
  const profesionalId = texto(dto, 'professionalId')
  const nombre = texto(dto, 'name')
  if (!profesionalId || !nombre) return null
  const citas = citasDeLaLista(dto.appointments, profesionalId, fecha)
  const total = Math.max(numero(dto, 'total') ?? citas.length, citas.length)
  const coincide = texto(dto, 'matchedBy') as CoincidePor
  return {
    columna: {
      profesionalId,
      profesionalNombre: nombre,
      servicioNombre: texto(dto, 'service') ?? '',
      moduloId: texto(dto, 'officeId'),
      moduloNombre: texto(dto, 'office'),
      servicioDelConsultorio: texto(dto, 'officeService'),
      consultorioTemporal: dto.temporary === true,
      citas: total,
    },
    servicioId: texto(dto, 'serviceId'),
    servicioDelConsultorioId: texto(dto, 'officeServiceId'),
    total,
    atendidas: numero(dto, 'attended') ?? 0,
    citas,
    hayMas: dto.hasMore === true,
    coincidePor: COINCIDENCIAS.includes(coincide) ? coincide : null,
  }
}

/** `POST /appointments/schedule/search` como la agenda de la pantalla. */
export function agendaDesdeBackend(cuerpo: unknown, pedida: FiltrosDeLaAgenda): AgendaDelDia {
  const datos = esObjeto(cuerpo) ? cuerpo : {}
  const fecha = texto(datos, 'date') ?? pedida.fecha
  const resumen = esObjeto(datos.summary) ? datos.summary : {}
  return {
    fecha,
    jornada: JORNADA_DESDE_BACKEND[texto(datos, 'shift') ?? ''] ?? pedida.jornada,
    resumen: {
      citas: numero(resumen, 'appointments') ?? 0,
      atendidas: numero(resumen, 'attended') ?? 0,
      medicos: numero(resumen, 'professionals') ?? 0,
    },
    jornadas: (Array.isArray(datos.shifts) ? datos.shifts : [])
      .map(jornadaDesdeBackend)
      .filter((j): j is JornadaDeLaAgenda => j !== null),
    tarjetas: (Array.isArray(datos.cards) ? datos.cards : [])
      .map((dto) => tarjetaDesdeBackend(dto, fecha))
      .filter((t): t is TarjetaDeLaAgenda => t !== null),
  }
}

export interface PaginaDeTarjeta {
  profesionalId: string
  citas: CitaEnHorario[]
  total: number | null
  hayMas: boolean
}

/** `POST /appointments/schedule/:professionalId/search`. */
export function paginaDesdeBackend(cuerpo: unknown, profesionalId: string, fecha: string): PaginaDeTarjeta | null {
  if (!esObjeto(cuerpo)) return null
  const id = texto(cuerpo, 'professionalId') ?? profesionalId
  return {
    profesionalId: id,
    citas: citasDeLaLista(cuerpo.items, id, fecha),
    total: numero(cuerpo, 'total'),
    hayMas: cuerpo.hasMore === true,
  }
}

/**
 * La agenda con la pagina de una tarjeta pegada al final.
 *
 * Una cita que ya estaba no se repite: si entre una pagina y otra alguien
 * agenda o cancela, el corte se corre y la misma cita puede volver a llegar.
 */
export function conPagina(agenda: AgendaDelDia, pagina: PaginaDeTarjeta): AgendaDelDia {
  return {
    ...agenda,
    tarjetas: agenda.tarjetas.map((tarjeta) => {
      if (tarjeta.columna.profesionalId !== pagina.profesionalId) return tarjeta
      const ya = new Set(tarjeta.citas.map((c) => c.id))
      const citas = [...tarjeta.citas, ...pagina.citas.filter((c) => !ya.has(c.id))]
      const total = Math.max(pagina.total ?? tarjeta.total, citas.length)
      return { ...tarjeta, citas, total, hayMas: pagina.hayMas, columna: { ...tarjeta.columna, citas: total } }
    }),
  }
}

/** ¿Llego el scroll cerca del final del cuerpo de la tarjeta? */
export function cercaDelFinal(medidas: { scrollTop: number; clientHeight: number; scrollHeight: number }, margen = 96): boolean {
  return medidas.scrollTop + medidas.clientHeight >= medidas.scrollHeight - margen
}

/**
 * La otra jornada, si la activa quedo en 0 con el filtro y la otra no: para
 * decir "Hay resultados en la otra jornada" en lugar de una pantalla vacia.
 */
export function otraJornadaConResultados(agenda: AgendaDelDia): JornadaVisible | null {
  const activa = agenda.jornadas.find((j) => j.jornada === agenda.jornada)
  if (activa && activa.citas > 0) return null
  return agenda.jornadas.find((j) => j.jornada !== agenda.jornada && j.citas > 0)?.jornada ?? null
}

/** Servicios de las tarjetas (el de la ficha y el del consultorio), para el selector. */
export function serviciosDeLaAgenda(agenda: AgendaDelDia): { id: string; nombre: string }[] {
  const porId = new Map<string, string>()
  for (const t of agenda.tarjetas) {
    if (t.servicioId && t.columna.servicioNombre) porId.set(t.servicioId, t.columna.servicioNombre)
    if (t.servicioDelConsultorioId && t.columna.servicioDelConsultorio) {
      porId.set(t.servicioDelConsultorioId, t.columna.servicioDelConsultorio)
    }
  }
  return [...porId].map(([id, nombre]) => ({ id, nombre }))
}

// ---------------------------------------------------------------------------
// Al `HorarioDia` de siempre
// ---------------------------------------------------------------------------

function filasDe(franjas: readonly string[], citas: readonly CitaEnHorario[]): FilaHorario[] {
  const agendables = new Set(franjas)
  const horas = new Set([...franjas, ...citas.map((c) => c.hora)])
  return [...horas].sort().map((hora) => ({ hora, agendable: agendables.has(hora) }))
}

/**
 * La agenda como `HorarioDia`: la jornada visible con sus tarjetas y las citas
 * ya cargadas; la otra, solo con su horario y sus franjas (sus tarjetas no
 * llegan hasta abrir su pestaña).
 */
export function horarioDeLaAgenda(agenda: AgendaDelDia): HorarioDia {
  const bloques: BloqueHorario[] = agenda.jornadas.map((j) => {
    if (j.jornada !== agenda.jornada) {
      return { jornada: j.jornada, etiqueta: j.etiqueta, desde: j.desde, hasta: j.hasta, filas: filasDe(j.franjas, []), columnas: [], citas: {} }
    }
    const todas = agenda.tarjetas.flatMap((t) => t.citas)
    const citas: Record<string, CitaEnHorario[]> = {}
    for (const cita of todas) (citas[`${cita.profesionalId}|${cita.hora}`] ??= []).push(cita)
    return {
      jornada: j.jornada,
      etiqueta: j.etiqueta,
      desde: j.desde,
      hasta: j.hasta,
      filas: filasDe(j.franjas, todas),
      columnas: agenda.tarjetas.map((t) => t.columna),
      citas,
    }
  })
  return { fecha: agenda.fecha, duracionCitaMinutos: 0, bloques, fueraDeHorario: [] }
}

/** Una cita del paciente buscado, con el medico que la atiende. */
export interface CitaDelPacienteBuscado {
  cita: CitaEnHorario
  tarjeta: TarjetaDeLaAgenda
}

/**
 * Al buscar un paciente, el paciente es lo que se mira: sus citas salen como
 * tarjetas propias y no dentro de la del medico (que traia una sola fila y
 * obligaba a leer el nombre del medico para hallar al paciente). Las tarjetas
 * que salieron por medico o consultorio siguen como tarjetas de medico.
 *
 * Las citas del paciente van por hora y sin repetir id.
 */
export function separarPorCoincidencia(tarjetas: readonly TarjetaDeLaAgenda[]): {
  pacientes: CitaDelPacienteBuscado[]
  medicos: TarjetaDeLaAgenda[]
} {
  const vistas = new Set<string>()
  const pacientes: CitaDelPacienteBuscado[] = []
  const medicos: TarjetaDeLaAgenda[] = []
  for (const tarjeta of tarjetas) {
    if (tarjeta.coincidePor !== 'patient') {
      medicos.push(tarjeta)
      continue
    }
    for (const cita of tarjeta.citas) {
      if (vistas.has(cita.id)) continue
      vistas.add(cita.id)
      pacientes.push({ cita, tarjeta })
    }
  }
  pacientes.sort((a, b) => a.cita.hora.localeCompare(b.cita.hora) || a.cita.nombrePaciente.localeCompare(b.cita.nombrePaciente, 'es'))
  return { pacientes, medicos }
}
