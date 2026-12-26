/**
 * La vinculacion del televisor con un codigo de 6 digitos (SPEC-37 del
 * Backend, SPEC-40 aqui): el televisor lo muestra con un QR y el
 * administrador lo escribe en el panel.
 *
 *   POST /api/screens/pairing            X-Device-Id -> 201 { pairingId, code, expiresAt, secret }
 *   GET  /api/screens/pairing/:id        X-Pairing-Secret -> { status: 'waiting'|'expired'|'linked', ... }
 *   POST /api/screens/pair               { code, name, floor, roomIds, deviceName?, presentation? } -> 201 { screen, device }
 *   POST /api/screens/:screenId/pair     { code, name? } -> 200 { screen, device }   (AGREGA un aparato, SPEC-43)
 *
 * TypeScript puro: sin red ni React. Pruebas en `tests/vinculacion.test.mjs`.
 */
import { equipoLegible, ipLegible } from './nombre-del-equipo'
import { aparatoDesdeElBackend, televisorDesdeElBackend, type TelevisorDelPiso } from './salas-del-backend'
import { pisoDesdeElBackend } from './pisos'

type Objeto = Record<string, unknown>
const esObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)
const texto = (valor: unknown): string | null => (typeof valor === 'string' && valor.trim() ? valor.trim() : null)
const fecha = (valor: unknown): string | null => {
  const t = texto(valor)
  return t && !Number.isNaN(Date.parse(t)) ? t : null
}

export const DIGITOS_DEL_CODIGO = 6

/** Cada cuanto pregunta el televisor si ya lo vincularon (D4 del Backend). */
export const MS_ENTRE_PREGUNTAS = 3000
/** El codigo siguiente se pide este tiempo antes de que venza el actual: el numero cambia sin quedar vacio. */
export const MS_ANTES_DE_VENCER = 20_000

/** Solo los digitos, hasta 6: acepta `482 193`, `482-193` o pegado con espacios. */
export function limpiarCodigo(valor: string): string {
  return valor.replace(/\D/g, '').slice(0, DIGITOS_DEL_CODIGO)
}

export function esCodigoCompleto(valor: string): boolean {
  return /^\d{6}$/.test(valor)
}

/** `482193` -> `482 193`, como lo dice el televisor. */
export function codigoPartido(codigo: string): string {
  return codigo.length === DIGITOS_DEL_CODIGO ? `${codigo.slice(0, 3)} ${codigo.slice(3)}` : codigo
}

/** El codigo que llega en `?codigo=` del QR, si es valido. */
export function codigoDeLaDireccion(valor: string | string[] | null | undefined): string | null {
  const crudo = Array.isArray(valor) ? valor[0] : valor
  if (typeof crudo !== 'string') return null
  const limpio = limpiarCodigo(crudo)
  return esCodigoCompleto(limpio) ? limpio : null
}

export const RUTA_VINCULAR_EN_EL_PANEL = '/televisores/vincular'

/** A donde lleva el QR: el panel de este mismo Frontend, con el codigo puesto. */
export function direccionDelQr(origen: string, codigo: string): string {
  return `${origen.replace(/\/+$/, '')}${RUTA_VINCULAR_EN_EL_PANEL}?codigo=${encodeURIComponent(codigo)}`
}

// --- El televisor --------------------------------------------------------------------------

/**
 * Las dos formas de abrir la cartelera en un televisor, en el orden en que se
 * recomiendan (SPEC-61). `host` es la direccion con la que se abrio el panel:
 * "la pagina de vinculacion" no decia cual escribir. El OK hace falta porque
 * los navegadores no dejan sonar una pagina hasta que alguien la toca.
 */
export function formasDeAbrirLaCartelera(host: string) {
  return [
    { clave: 'app', titulo: 'TV Box con Google TV', texto: 'Abre la app Turnetix TV.', recomendada: true },
    { clave: 'navegador', titulo: 'Navegador del televisor', texto: `Abre ${host}/tv y pulsa OK en el control para activar el sonido.`, recomendada: false },
  ] as const
}

export interface Emparejamiento {
  id: string
  codigo: string
  venceEn: string
  secreto: string
}

/** `POST /screens/pairing` -> 201. null si llego mal formado. */
export function emparejamientoDesdeElBackend(cuerpo: unknown): Emparejamiento | null {
  if (!esObjeto(cuerpo)) return null
  const id = texto(cuerpo.pairingId)
  const codigo = texto(cuerpo.code)
  const venceEn = fecha(cuerpo.expiresAt)
  const secreto = texto(cuerpo.secret)
  if (!id || !codigo || !venceEn || !secreto) return null
  const limpio = limpiarCodigo(codigo)
  return esCodigoCompleto(limpio) ? { id, codigo: limpio, venceEn, secreto } : null
}

export interface TelevisorRecienVinculado {
  nombre: string
  /** El nombre de este aparato ("Pared norte"), si llega. */
  aparato: string | null
  /** Los nombres de sus salas, juntos. */
  sala: string | null
  piso: number | null
}

export type EstadoDelEmparejamiento =
  | { tipo: 'esperando' }
  | { tipo: 'vencido' }
  | { tipo: 'vinculado'; televisor: TelevisorRecienVinculado }

/**
 * `GET /screens/pairing/:id`. Lo que no se entiende cuenta como "esperando"
 * (se vuelve a preguntar); 404 lo trata quien llama como "vencido".
 * El `token` de `linked` no llega aqui: se lo queda `proxy.ts`.
 */
export function estadoDelEmparejamiento(cuerpo: unknown): EstadoDelEmparejamiento {
  if (!esObjeto(cuerpo)) return { tipo: 'esperando' }
  if (cuerpo.status === 'expired') return { tipo: 'vencido' }
  if (cuerpo.status !== 'linked') return { tipo: 'esperando' }
  const pantalla = esObjeto(cuerpo.screen) ? cuerpo.screen : {}
  const aparato = esObjeto(cuerpo.device) ? texto(cuerpo.device.name) : null
  return {
    tipo: 'vinculado',
    televisor: { nombre: texto(pantalla.name) ?? 'Televisor', aparato, sala: texto(pantalla.roomName), piso: pisoDesdeElBackend(pantalla.floor) },
  }
}

/** Cuanto falta para pedir el codigo siguiente (nunca negativo). */
export function msHastaPedirOtro(venceEn: string, ahora: number): number {
  return Math.max(0, Date.parse(venceEn) - ahora - MS_ANTES_DE_VENCER)
}

/** `9:41` hasta que vence (minutos:segundos). */
export function cuentaAtras(venceEn: string, ahora: number): string {
  const segundos = Math.max(0, Math.ceil((Date.parse(venceEn) - ahora) / 1000))
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`
}

// --- El panel ------------------------------------------------------------------------------

export interface AparatoVinculado {
  /** "Pared norte" o "Aparato 2". */
  nombre: string | null
  agente: string | null
  ip: string | null
  vinculadoEn: string | null
}

/** `{ screen, device }` de los dos `pair` del panel. */
export function vinculacionRespondida(cuerpo: unknown): { televisor: TelevisorDelPiso | null; aparato: AparatoVinculado } {
  if (!esObjeto(cuerpo)) return { televisor: null, aparato: { nombre: null, agente: null, ip: null, vinculadoEn: null } }
  const crudo = esObjeto(cuerpo.device) ? cuerpo.device : {}
  const leido = aparatoDesdeElBackend(crudo)
  return {
    televisor: televisorDesdeElBackend(cuerpo.screen),
    aparato: { nombre: leido?.nombre ?? texto(crudo.name), agente: texto(crudo.agent), ip: texto(crudo.ip), vinculadoEn: fecha(crudo.linkedAt) },
  }
}

/** "Chrome en Android TV, 190.x.x.x" — o lo que se sepa. */
export function textoDelAparato(aparato: Pick<AparatoVinculado, 'agente' | 'ip'>): string | null {
  const partes = [equipoLegible(aparato.agente), ipLegible(aparato.ip)].filter((p): p is string => Boolean(p))
  return partes.length ? partes.join(', ') : null
}

/** El cuerpo de "Vincular televisor": el piso, las salas que muestra y, si hay, el nombre del aparato. */
export function cuerpoDeVincularTelevisor(codigo: string, nombre: string, piso: number, salaIds: readonly string[], nombreDelAparato = '') {
  const aparato = nombreDelAparato.trim()
  return { code: codigo, name: nombre.trim(), floor: piso, roomIds: [...salaIds], ...(aparato ? { deviceName: aparato } : {}) }
}

/** El cuerpo de "+ Agregar aparato": el codigo y, si hay, el nombre. */
export function cuerpoDeAgregarAparato(codigo: string, nombre = '') {
  const limpio = nombre.trim()
  return { code: codigo, ...(limpio ? { name: limpio } : {}) }
}
