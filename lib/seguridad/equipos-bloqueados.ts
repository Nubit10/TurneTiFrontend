/**
 * EQUIPOS BLOQUEADOS (SPEC-20): lo que manda el Backend en `/blocked-devices`,
 * leido con tolerancia y listo para mostrar.
 *
 * TypeScript puro: sin red, sin React. Lo que no se reconoce se descarta en
 * vez de inventar datos (una tarjeta sin `id` no se puede desbloquear).
 */
import type {
  BloqueoDeEquipo,
  BloqueoDelHistorial,
  EntradaDespues,
  DesbloqueoDeEquipo,
  EquipoDelIntento,
  HistorialDeBloqueos,
  IntentosDeUnEquipo,
  RedDelIntento,
} from '@/lib/contratos/seguridad'
import { NOMBRE_DE_RED } from './tono-de-red'

type Objeto = Record<string, unknown>
const esObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)
const texto = (valor: unknown): string | null => (typeof valor === 'string' && valor.trim() ? valor : null)
const entero = (valor: unknown): number => (typeof valor === 'number' && Number.isFinite(valor) ? Math.max(0, Math.trunc(valor)) : 0)
const fechaValida = (valor: unknown): string | null => {
  const t = texto(valor)
  return t && !Number.isNaN(Date.parse(t)) ? t : null
}
const lista = (valor: unknown): unknown[] => (Array.isArray(valor) ? valor : [])

/** Que entrada se bloqueo: `screen` es la vinculacion de un televisor (SPEC-23); lo demas, un navegador. */
export function nombreDeLaPuerta(gate: string): 'Televisor' | 'Navegador' {
  return gate === 'screen' ? 'Televisor' : 'Navegador'
}

/** Rangos del selector del historial, en horas (el Backend acepta 1-168). */
export const RANGOS_DEL_HISTORIAL = [
  { horas: 24, etiqueta: '24 h' },
  { horas: 72, etiqueta: '72 h' },
  { horas: 168, etiqueta: '7 días' },
] as const
export const HORAS_POR_DEFECTO = 72

const REDES: readonly RedDelIntento[] = ['local', 'probable', 'outside', 'unknown']
function red(valor: unknown): RedDelIntento {
  return REDES.find((r) => r === valor) ?? 'unknown'
}

function equipo(o: Objeto): EquipoDelIntento | null {
  const code = texto(o.code)
  if (!code) return null
  const network = red(o.network)
  return {
    gate: texto(o.gate) ?? 'doctor',
    ip: texto(o.ip),
    device: texto(o.device) ?? 'Equipo desconocido',
    code,
    network,
    location: texto(o.location) ?? NOMBRE_DE_RED[network],
    identification: texto(o.identification),
    looksLike: texto(o.looksLike),
  }
}

function bloqueo(valor: unknown): BloqueoDeEquipo | null {
  if (!esObjeto(valor)) return null
  const id = texto(valor.id)
  const from = fechaValida(valor.from)
  const until = fechaValida(valor.until)
  const base = equipo(valor)
  if (!id || !from || !until || !base) return null
  return { ...base, id, from, until }
}

function desbloqueo(valor: unknown): DesbloqueoDeEquipo | null {
  if (!esObjeto(valor)) return null
  const at = fechaValida(valor.at)
  return at ? { by: texto(valor.by) ?? 'Alguien', at } : null
}

function entradaDespues(valor: unknown): EntradaDespues | null {
  if (!esObjeto(valor)) return null
  const name = texto(valor.name)
  const at = fechaValida(valor.at)
  return name && at ? { name, at } : null
}

const masNuevoPrimero = (a: string, b: string) => Date.parse(b) - Date.parse(a)

/** `{ blocks }` -> los bloqueos, el mas nuevo arriba. */
export function bloqueosDesdeBackend(cuerpo: unknown): BloqueoDeEquipo[] {
  const blocks = esObjeto(cuerpo) ? cuerpo.blocks : null
  return lista(blocks)
    .map(bloqueo)
    .filter((b): b is BloqueoDeEquipo => b !== null)
    .sort((a, b) => masNuevoPrimero(a.from, b.from))
}

function intentos(valor: unknown): IntentosDeUnEquipo | null {
  if (!esObjeto(valor)) return null
  const key = texto(valor.key)
  const base = equipo(valor)
  const lastAttempt = fechaValida(valor.lastAttempt)
  if (!key || !base || !lastAttempt) return null
  return {
    ...base,
    key,
    ipCount: entero(valor.ipCount),
    failedAttempts: entero(valor.failedAttempts),
    firstAttempt: fechaValida(valor.firstAttempt) ?? lastAttempt,
    lastAttempt,
    timesBlocked: entero(valor.timesBlocked),
    blockedNow: valor.blockedNow === true,
    enteredAfter: entradaDespues(valor.enteredAfter),
    unlock: desbloqueo(valor.unlock),
  }
}

/** `{ hours, history, attempts }`, ordenado (el mas nuevo arriba). */
export function historialDesdeBackend(cuerpo: unknown): HistorialDeBloqueos {
  const o = esObjeto(cuerpo) ? cuerpo : {}
  const history = lista(o.history)
    .flatMap((valor): BloqueoDelHistorial[] => {
      const base = bloqueo(valor)
      if (!base || !esObjeto(valor)) return []
      return [{ ...base, unlock: desbloqueo(valor.unlock), enteredAfter: entradaDespues(valor.enteredAfter), timesBlocked: entero(valor.timesBlocked) }]
    })
    .sort((a, b) => masNuevoPrimero(a.from, b.from))
  const attempts = lista(o.attempts)
    .map(intentos)
    .filter((i): i is IntentosDeUnEquipo => i !== null)
    .sort((a, b) => masNuevoPrimero(a.lastAttempt, b.lastAttempt))
  return { hours: entero(o.hours) || HORAS_POR_DEFECTO, history, attempts }
}

/** Los que siguen bloqueados en `ahora`: al vencer, la tarjeta sale sin esperar la relectura. */
export function bloqueosVigentes<T extends Pick<BloqueoDeEquipo, 'until'>>(bloqueos: readonly T[], ahora: number): T[] {
  return bloqueos.filter((b) => Date.parse(b.until) > ahora)
}

/** "4:07" (minutos:segundos) que faltan; "0:00" si ya paso. */
export function cuentaRegresiva(hasta: string, ahora: number): string {
  const segundos = Math.max(0, Math.ceil((Date.parse(hasta) - ahora) / 1000))
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`
}

/** "+2 IP" cuando el mismo navegador uso mas de una IP; si no, nada. */
export function otrasIps(ipCount: number): string | null {
  return ipCount > 1 ? `+${ipCount - 1} IP` : null
}
