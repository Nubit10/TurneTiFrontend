/**
 * Estadisticas contra el Backend (SPEC-33). TypeScript puro: arma la consulta
 * de `GET /api/statistics` y traduce la respuesta (ver
 * `lib/contratos/estadisticas.ts`) a lo que pinta la pantalla. Las cifras se
 * usan TAL CUAL: aqui no se recalcula ningun promedio ni porcentaje.
 *
 * Un `null` del Backend sigue siendo `null` (la pantalla pone "—"): nunca se
 * vuelve 0, que diria "0 min" o "0 %" de algo que no se midio.
 */
import { RUTA_ESTADISTICAS } from '@/lib/contratos/estadisticas'

type Objeto = Record<string, unknown>
const esObjeto = (v: unknown): v is Objeto => typeof v === 'object' && v !== null && !Array.isArray(v)
const texto = (v: unknown, porDefecto = ''): string => (typeof v === 'string' ? v : porDefecto)
const numero = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const numeroONulo = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const lista = (v: unknown): Objeto[] => (Array.isArray(v) ? v.filter(esObjeto) : [])

/** Por debajo de esto el tiempo lleva el rotulo "muestra pequeña". */
export const MUESTRA_MINIMA = 5

export interface Tiempo {
  promedio: number | null
  mediana: number | null
  p90: number | null
  muestras: number
}

export interface Indicadores {
  turnos: number
  atendidos: number
  ausentes: number
  pendientes: number
  cancelados: number
  /** Atendidos que el medico no confirmo: no entran en el tiempo de atencion. */
  sinConfirmar: number
  citas: number
  inasistencias: number
  inasistenciaPct: number | null
  atendidosPct: number | null
  espera: Tiempo
  atencion: Tiempo
}

export type FilaConIndicadores = Indicadores & { id: string; nombre: string }

export interface FilaDeVentanilla {
  id: string
  nombre: string
  turnos: number
  atendidos: number
  ausentes: number
  atendidosPct: number | null
  espera: Tiempo
  atencion: Tiempo
}

export interface Dia {
  fecha: string
  turnos: number
  atendidos: number
  inasistencias: number
  esperaPromedio: number | null
}

export interface Hora {
  hora: number
  llegadas: number
  esperaPromedio: number | null
}

export interface Estadisticas {
  periodo: { desde: string; hasta: string; dias: number }
  total: Indicadores
  porServicio: FilaConIndicadores[]
  porProfesional: FilaConIndicadores[]
  porVentanilla: FilaDeVentanilla[]
  porDia: Dia[]
  /** Desde la primera hora con llegadas hasta la ultima, sin huecos. */
  porHora: Hora[]
}

// --- Consulta -----------------------------------------------------------------------

export interface FiltrosDeEstadisticas {
  desde?: string
  hasta?: string
  servicioId?: string
  profesionalId?: string
}

/** `/api/statistics?from&to&serviceId&professionalId`, sin lo vacio. */
export function consultaDeEstadisticas(filtros: FiltrosDeEstadisticas): string {
  const parametros = new URLSearchParams()
  const poner = (clave: string, valor?: string) => {
    if (valor && valor.trim()) parametros.set(clave, valor.trim())
  }
  poner('from', filtros.desde)
  poner('to', filtros.hasta)
  poner('serviceId', filtros.servicioId)
  poner('professionalId', filtros.profesionalId)
  const q = parametros.toString()
  return q ? `${RUTA_ESTADISTICAS}?${q}` : RUTA_ESTADISTICAS
}

// --- Traduccion ---------------------------------------------------------------------

function tiempo(v: unknown): Tiempo {
  const t = esObjeto(v) ? v : {}
  return { promedio: numeroONulo(t.avg), mediana: numeroONulo(t.median), p90: numeroONulo(t.p90), muestras: numero(t.samples) }
}

function indicadores(v: Objeto): Indicadores {
  return {
    turnos: numero(v.tickets),
    atendidos: numero(v.attended),
    ausentes: numero(v.absent),
    pendientes: numero(v.pending),
    cancelados: numero(v.cancelled),
    sinConfirmar: numero(v.autoClosed),
    citas: numero(v.appointments),
    inasistencias: numero(v.noShows),
    inasistenciaPct: numeroONulo(v.noShowPercent),
    atendidosPct: numeroONulo(v.attendedPercent),
    espera: tiempo(v.waitMin),
    atencion: tiempo(v.serviceMin),
  }
}

/** Un nombre vacio es un servicio o medico borrado: "—", como lo manda el Backend. */
const nombre = (v: unknown) => texto(v).trim() || '—'

/**
 * Rellena con 0 las horas sin llegadas ENTRE la primera y la ultima: una hora
 * vacia en medio de la mañana es un dato (la sala estuvo quieta), y sin ella
 * las barras de las 8 y las 10 quedarian pegadas.
 */
export function rellenarHoras(horas: readonly Hora[]): Hora[] {
  const validas = horas.filter((h) => Number.isInteger(h.hora) && h.hora >= 0 && h.hora <= 23)
  if (validas.length === 0) return []
  const porHora = new Map(validas.map((h) => [h.hora, h]))
  const primera = Math.min(...porHora.keys())
  const ultima = Math.max(...porHora.keys())
  const resultado: Hora[] = []
  for (let hora = primera; hora <= ultima; hora++) {
    resultado.push(porHora.get(hora) ?? { hora, llegadas: 0, esperaPromedio: null })
  }
  return resultado
}

export function estadisticasDesdeElBackend(respuesta: unknown): Estadisticas {
  const r = esObjeto(respuesta) ? respuesta : {}
  const periodo = esObjeto(r.period) ? r.period : {}
  return {
    periodo: { desde: texto(periodo.from), hasta: texto(periodo.to), dias: numero(periodo.days) },
    total: indicadores(esObjeto(r.total) ? r.total : {}),
    porServicio: lista(r.byService).map((s) => ({ ...indicadores(s), id: texto(s.serviceId), nombre: nombre(s.name) })),
    porProfesional: lista(r.byProfessional).map((p) => ({
      ...indicadores(p),
      id: texto(p.professionalId),
      nombre: nombre(p.name),
    })),
    porVentanilla: lista(r.byCounterUser).map((u) => ({
      id: texto(u.userId),
      nombre: nombre(u.name),
      turnos: numero(u.tickets),
      atendidos: numero(u.attended),
      ausentes: numero(u.absent),
      atendidosPct: numeroONulo(u.attendedPercent),
      espera: tiempo(u.waitMin),
      atencion: tiempo(u.serviceMin),
    })),
    porDia: lista(r.byDay).map((d) => ({
      fecha: texto(d.date),
      turnos: numero(d.tickets),
      atendidos: numero(d.attended),
      inasistencias: numero(d.noShows),
      esperaPromedio: numeroONulo(d.waitAvgMin),
    })),
    porHora: rellenarHoras(
      lista(r.byHour).map((h) => ({ hora: numero(h.hour), llegadas: numero(h.arrivals), esperaPromedio: numeroONulo(h.waitAvgMin) })),
    ),
  }
}

// --- Como se dicen las cifras -------------------------------------------------------

const decimal = (n: number) => n.toLocaleString('es-CO', { maximumFractionDigits: 1 })

/** "14,2 min" o "—". */
export function textoDeMinutos(minutos: number | null): string {
  return minutos === null ? '—' : `${decimal(minutos)} min`
}

/** "64,7 %" o "—". */
export function textoDePorcentaje(porcentaje: number | null): string {
  return porcentaje === null ? '—' : `${decimal(porcentaje)} %`
}

/** Hay tiempo, pero sobre muy pocos turnos para fiarse de el. */
export function esMuestraPequena(t: Tiempo): boolean {
  return t.promedio !== null && t.muestras < MUESTRA_MINIMA
}

/** "9 de cada 10 esperaron menos de 31 min", o '' sin p90. */
export function textoDelP90(t: Tiempo, verbo: string): string {
  return t.p90 === null ? '' : `9 de cada 10 ${verbo} menos de ${decimal(t.p90)} min`
}
