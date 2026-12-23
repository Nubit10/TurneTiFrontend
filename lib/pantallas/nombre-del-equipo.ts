/**
 * Con que se vinculo un televisor, dicho para una persona (SPEC-54): la API
 * guarda el `User-Agent` completo ("Mozilla/5.0 (Windows NT 10.0…)") y eso no
 * le dice nada a quien administra. Lo que no se reconoce se omite.
 */

const NAVEGADORES: readonly [RegExp, string][] = [
  [/Edg(?:e|A|iOS)?\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/SamsungBrowser\//, 'Navegador de Samsung'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
]

const SISTEMAS: readonly [RegExp, string][] = [
  [/Tizen/, 'un televisor Samsung'],
  [/Web0S|webOS/, 'un televisor LG'],
  [/Android.*(?:TV|BRAVIA|AFT)/, 'Android TV'],
  [/Android/, 'Android'],
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Windows/, 'Windows'],
  [/Mac OS X|Macintosh/, 'Mac'],
  [/CrOS/, 'ChromeOS'],
  [/Linux|X11/, 'Linux'],
]

const elPrimero = (lista: readonly [RegExp, string][], texto: string) => lista.find(([patron]) => patron.test(texto))?.[1] ?? null

/** "Chrome en Windows", "App Turnetix TV"; null si no se reconoce. */
export function equipoLegible(agente: string | null): string | null {
  const texto = agente?.trim()
  if (!texto) return null
  if (texto.includes('TurnosTV/')) return 'App Turnetix TV'
  if (!/^\S+\/\d/.test(texto)) return texto
  const navegador = elPrimero(NAVEGADORES, texto)
  const sistema = elPrimero(SISTEMAS, texto)
  if (navegador && sistema) return `${navegador} en ${sistema}`
  return navegador ?? (sistema ? `Navegador en ${sistema}` : null)
}

/** La IP sin el prefijo de IPv4 dentro de IPv6; la del propio servidor no identifica nada. */
export function ipLegible(ip: string | null): string | null {
  const limpia = ip?.trim().replace(/^::ffff:/i, '') ?? ''
  return !limpia || limpia === '::1' || limpia.startsWith('127.') ? null : limpia
}
