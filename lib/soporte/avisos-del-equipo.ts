/**
 * Los avisos con Turnetix cerrado (Web Push, SPEC-66): que se puede en este
 * equipo y como se llama. TypeScript puro: el permiso y la suscripcion los pide
 * `components/soporte/useAvisosEnEsteEquipo.ts`.
 */

export interface EquipoDelNavegador {
  /** `window.isSecureContext`: HTTPS o localhost. */
  seguro: boolean
  conServiceWorker: boolean
  conPush: boolean
  esIphone: boolean
  /** Abierta desde el icono de la pantalla de inicio. */
  instalada: boolean
  permiso: 'default' | 'granted' | 'denied' | null
}

export type SePuedeAvisar = 'si' | 'sin-https' | 'falta-instalar' | 'bloqueado' | 'no-compatible'

/** El iPhone solo avisa a la app agregada al inicio; por eso va antes que «no compatible». */
export function sePuedeAvisar(equipo: EquipoDelNavegador): SePuedeAvisar {
  if (!equipo.seguro) return 'sin-https'
  if (equipo.esIphone && !equipo.instalada) return 'falta-instalar'
  if (!equipo.conServiceWorker || !equipo.conPush) return 'no-compatible'
  return equipo.permiso === 'denied' ? 'bloqueado' : 'si'
}

/** Un iPad se presenta como Mac, pero con pantalla tactil. */
export const esIphoneOIpad = (agente: string, puntosDeToque: number): boolean => /iPhone|iPad|iPod/.test(agente) || (/Macintosh/.test(agente) && puntosDeToque > 1)

const NAVEGADORES: readonly [RegExp, string][] = [
  [/Edg/, 'Edge'],
  [/OPR/, 'Opera'],
  [/SamsungBrowser/, 'Samsung Internet'],
  [/Firefox|FxiOS/, 'Firefox'],
  [/Chrome|CriOS/, 'Chrome'],
  [/Safari/, 'Safari'],
]
const SISTEMAS: readonly [RegExp, string][] = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/Mac/, 'Mac'],
  [/Linux/, 'Linux'],
]

/** «Chrome en Windows», para reconocer el equipo en la lista. */
export function nombreDelEquipo(agente: string): string {
  const cual = (lista: readonly [RegExp, string][], respaldo: string) => lista.find(([patron]) => patron.test(agente))?.[1] ?? respaldo
  return `${cual(NAVEGADORES, 'Navegador')} en ${cual(SISTEMAS, 'otro equipo')}`
}

/** La llave publica del Backend (base64url), como la pide `pushManager.subscribe`. */
export function llaveEnBytes(llave: string): Uint8Array<ArrayBuffer> {
  const base64 = llave.replace(/-/g, '+').replace(/_/g, '/')
  const texto = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))
  const bytes = new Uint8Array(texto.length)
  for (let i = 0; i < texto.length; i += 1) bytes[i] = texto.charCodeAt(i)
  return bytes
}
