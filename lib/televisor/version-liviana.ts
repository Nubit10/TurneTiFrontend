/**
 * Que cartelera recibe cada navegador en `/tv` (SPEC-61): la completa, de este
 * Frontend, o la liviana que sirve el Backend en `/api/tv` para los televisores
 * que no pueden con ella.
 */

/** Navegadores de televisor: aunque sean nuevos, ahi va la cartelera liviana. */
const DE_TELEVISOR = /SMART-?TV|Tizen.*TV|Web0S|webOS|NetCast|VIDAA|Hisense|HbbTV|Vewd|Opera TV|OMI\/|DTV|Viera|NETTV/i

/** Lo minimo que pide la cartelera completa (Next 16: `docs/03-architecture/supported-browsers.md`). */
const CHROME_MINIMO = 111

/** `pedido`: `?version=liviana` o `?version=completa`, para probar o forzar una. */
export function necesitaLaLiviana(agente: string, pedido?: string | null): boolean {
  if (pedido === 'completa') return false
  if (pedido === 'liviana') return true
  if (/TurnosTV\//.test(agente)) return false // la app Turnetix TV
  if (DE_TELEVISOR.test(agente)) return true
  const chrome = /Chrom(?:e|ium)\/(\d+)/.exec(agente)
  if (chrome) return Number(chrome[1]) < CHROME_MINIMO
  const safari = /Version\/(\d+)(?:\.(\d+))?.*Safari/.exec(agente)
  if (safari) return Number(safari[1]) + Number(safari[2] ?? 0) / 100 < 16.04
  const firefox = /Firefox\/(\d+)/.exec(agente)
  return firefox ? Number(firefox[1]) < 128 : true
}
