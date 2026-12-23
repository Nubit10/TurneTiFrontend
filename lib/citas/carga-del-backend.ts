/**
 * Traduce las respuestas de la carga del reporte, el recalculo de jornadas y
 * la purga (SPEC-15) a lo que muestran las pantallas. TypeScript puro: sin
 * red ni React.
 *
 * El Backend ya arma las frases (titulo, mensaje, avisos): aqui solo se leen
 * sin inventar nada. Lo que no venga con la forma esperada se descarta en
 * lugar de tumbar la ventana.
 *
 * Contrato: `lib/contratos/carga-de-agenda.ts`.
 */
import { jornadaDesdeBackend } from '@/lib/citas/backend'
import type { FormatoDelArchivo } from '@/lib/contratos/carga-de-agenda'
import { ETIQUETA_CORTA_JORNADA } from '@/lib/turnos/tiempo'

type Objeto = Record<string, unknown>

function esObjeto(valor: unknown): valor is Objeto {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function texto(objeto: Objeto, claves: readonly string[]): string | null {
  for (const clave of claves) {
    const valor = objeto[clave]
    if (typeof valor === 'string' && valor.trim()) return valor.trim()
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

function textos(valor: unknown): string[] {
  return Array.isArray(valor) ? valor.filter((v): v is string => typeof v === 'string' && v.trim() !== '') : []
}

// ---------------------------------------------------------------------------
// Carga del reporte
// ---------------------------------------------------------------------------

/** Peso maximo del archivo que acepta el Backend. */
export const MAXIMO_BYTES_REPORTE = 10 * 1024 * 1024

export const MENSAJE_ARCHIVO_GRANDE = 'El archivo pasa de 10 MB. Exporta solo el día que vas a cargar y vuelve a intentarlo.'

/** El 409 de "es de un dia que ya paso": lo que se pregunta, o `null`. */
export interface PreguntaDeDiaPasado {
  mensaje: string
  fechas: string[]
}

export function preguntaDeDiaPasado(cuerpo: unknown): PreguntaDeDiaPasado | null {
  if (!esObjeto(cuerpo) || cuerpo.requiresConfirmation !== 'past-day') return null
  return {
    mensaje: texto(cuerpo, ['message']) ?? 'El archivo es de un día que ya pasó. ¿Seguro que quieres cargarlo?',
    fechas: textos(cuerpo.dates),
  }
}

export type TonoDeCarga = 'exito' | 'con-problemas' | 'nada'

const TONO_DESDE_BACKEND: Record<string, TonoDeCarga> = {
  success: 'exito',
  'with-problems': 'con-problemas',
  nothing: 'nada',
}

export interface RechazoDeFila {
  fila: number | null
  paciente: string | null
  motivo: string
}

export interface DesenlaceDeCarga {
  tono: TonoDeCarga
  titulo: string
  mensaje: string
  /** Citas guardadas que no se ven: va aparte, sin tono de error. */
  avisoOculto: string | null
  /** Avisos neutros del Backend. */
  avisos: string[]
  rechazos: RechazoDeFila[]
  /** Medicos sin consultorio, para abrir su ficha: el aviso ya viene en `avisos`. */
  porConfigurar: { id: string; nombre: string }[]
}

/** Lee el 201 de la carga. Sin `result` legible devuelve `null`. */
export function desenlaceDeCarga(cuerpo: unknown): DesenlaceDeCarga | null {
  if (!esObjeto(cuerpo) || !esObjeto(cuerpo.result)) return null
  const resultado = cuerpo.result
  const titulo = texto(resultado, ['title'])
  if (!titulo) return null
  const tonoLeido = texto(resultado, ['tone'])
  // Un tono que no se reconoce se trata como "con problemas": ni verde que
  // tranquilice de mas, ni rojo que asuste de mas.
  const tono = (tonoLeido && TONO_DESDE_BACKEND[tonoLeido]) || 'con-problemas'
  // D-1 de SPEC-15: `errors` puede venir en la raiz o dentro de `result`.
  const errores = Array.isArray(cuerpo.errors) ? cuerpo.errors : resultado.errors
  return {
    tono,
    titulo,
    mensaje: texto(resultado, ['message']) ?? '',
    avisoOculto: texto(resultado, ['hiddenNotice']),
    avisos: textos(resultado.notices),
    rechazos: rechazosDeFila(errores),
    porConfigurar: (Array.isArray(cuerpo.toConfigure) ? cuerpo.toConfigure : []).flatMap((medico) => {
      const id = esObjeto(medico) ? texto(medico, ['id']) : null
      const nombre = esObjeto(medico) ? texto(medico, ['name']) : null
      return id && nombre ? [{ id, nombre }] : []
    }),
  }
}

export function rechazosDeFila(valor: unknown): RechazoDeFila[] {
  if (!Array.isArray(valor)) return []
  return valor.flatMap((error): RechazoDeFila[] => {
    if (typeof error === 'string' && error.trim()) return [{ fila: null, paciente: null, motivo: error.trim() }]
    if (!esObjeto(error)) return []
    const motivo = texto(error, ['reason', 'message', 'motivo', 'error'])
    if (!motivo) return []
    return [{ fila: numero(error, ['row', 'fila', 'line']), paciente: texto(error, ['patient', 'paciente']), motivo }]
  })
}

/** "JUAN PEREZ (fila 45): motivo", "Fila 45: motivo" o solo el motivo. */
export function lineaDeRechazo(rechazo: RechazoDeFila): string {
  if (rechazo.paciente && rechazo.fila !== null) return `${rechazo.paciente} (fila ${rechazo.fila}): ${rechazo.motivo}`
  if (rechazo.paciente) return `${rechazo.paciente}: ${rechazo.motivo}`
  if (rechazo.fila !== null) return `Fila ${rechazo.fila}: ${rechazo.motivo}`
  return rechazo.motivo
}

/**
 * El cuerpo de la subida. `confirmPastDays` solo cuando el usuario ya dijo que
 * si; `format`, con un archivo que el Backend no conoce (SPEC-58).
 */
export function cuerpoDeCarga(archivo: Blob, nombre: string, confirmarDiaPasado: boolean, formato?: FormatoDelArchivo): FormData {
  const cuerpo = new FormData()
  cuerpo.append('file', archivo, nombre)
  if (confirmarDiaPasado) cuerpo.append('confirmPastDays', 'true')
  if (formato) cuerpo.append('format', JSON.stringify(formato))
  return cuerpo
}

// ---------------------------------------------------------------------------
// Recalcular jornadas
// ---------------------------------------------------------------------------

/** El periodo pedido: las dos fechas o ninguna. */
export type PeriodoDeRecalculo = { ok: true; cuerpo: { from: string; to: string } | null } | { ok: false; error: string }

const FECHA = /^\d{4}-\d{2}-\d{2}$/

export function periodoDeRecalculo(desde: string, hasta: string): PeriodoDeRecalculo {
  const d = desde.trim()
  const h = hasta.trim()
  if (!d && !h) return { ok: true, cuerpo: null }
  if (!d || !h) return { ok: false, error: 'Escribe las dos fechas, o deja las dos vacías.' }
  if (!FECHA.test(d) || !FECHA.test(h)) return { ok: false, error: 'Las fechas van como AAAA-MM-DD.' }
  if (d > h) return { ok: false, error: '"Desde" no puede ser después de "Hasta".' }
  return { ok: true, cuerpo: { from: d, to: h } }
}

export interface AjusteDeJornada {
  id: string
  linea: string
}

export interface ResumenDeRecalculo {
  desde: string
  hasta: string
  diasMirados: number
  revisados: number
  ajustes: AjusteDeJornada[]
}

/** "Mañana" si el Backend manda MORNING; si no la reconoce, el valor tal cual. */
function jornadaEscrita(valor: string | null): string {
  if (!valor) return '—'
  const jornada = jornadaDesdeBackend(valor)
  return jornada ? ETIQUETA_CORTA_JORNADA[jornada] : valor
}

export function resumenDeRecalculo(cuerpo: unknown): ResumenDeRecalculo | null {
  if (!esObjeto(cuerpo)) return null
  const ajustes = Array.isArray(cuerpo.adjustments) ? cuerpo.adjustments : []
  return {
    desde: texto(cuerpo, ['from']) ?? '',
    hasta: texto(cuerpo, ['to']) ?? '',
    diasMirados: numero(cuerpo, ['daysLooked']) ?? 0,
    revisados: numero(cuerpo, ['professionalsReviewed']) ?? 0,
    ajustes: ajustes.flatMap((ajuste, n): AjusteDeJornada[] => {
      if (!esObjeto(ajuste)) return []
      const nombre = texto(ajuste, ['name']) ?? 'Sin nombre'
      const linea = `${nombre}: ${jornadaEscrita(texto(ajuste, ['before']))} → ${jornadaEscrita(texto(ajuste, ['after']))}`
      return [{ id: texto(ajuste, ['id']) ?? `ajuste-${n}`, linea }]
    }),
  }
}

// ---------------------------------------------------------------------------
// Purga
// ---------------------------------------------------------------------------

export interface ResumenDePurga {
  limite: string
  dias: number
  citas: number
  turnos: number
}

export function resumenDePurga(cuerpo: unknown): ResumenDePurga | null {
  if (!esObjeto(cuerpo)) return null
  const limite = texto(cuerpo, ['before'])
  if (!limite) return null
  return {
    limite,
    dias: numero(cuerpo, ['days']) ?? 0,
    citas: numero(cuerpo, ['appointments']) ?? 0,
    turnos: numero(cuerpo, ['tickets']) ?? 0,
  }
}

/** La vista previa: sin fecha, el Backend usa hoy menos 6 meses. */
export function rutaDeVistaPrevia(limite?: string): string {
  return limite ? `/api/appointments/purge?before=${encodeURIComponent(limite)}` : '/api/appointments/purge'
}
