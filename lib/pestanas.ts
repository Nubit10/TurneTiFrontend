/**
 * Navegacion por teclado de una fila de pestanas (patron WAI-ARIA "tabs"):
 * la cuenta sin React, para poder probarla. La pinta `components/ui/Pestanas`.
 *
 * Las flechas dan la vuelta en los extremos porque asi lo espera quien usa
 * lector de pantalla; Home y End saltan a la primera y la ultima.
 */

type Mover = (actual: number, total: number) => number

const MOVIMIENTOS: Record<string, Mover> = {
  ArrowRight: (actual, total) => (actual + 1) % total,
  ArrowLeft: (actual, total) => (actual - 1 + total) % total,
  Home: () => 0,
  End: (_actual, total) => total - 1,
}

/** En una lista vertical, arriba y abajo hacen lo de izquierda y derecha. */
const VERTICALES: Record<string, string> = { ArrowDown: 'ArrowRight', ArrowUp: 'ArrowLeft' }

/** El indice al que lleva la tecla, o null si esa tecla no mueve la seleccion. */
export function indiceTrasTecla(tecla: string, actual: number, total: number, vertical = false): number | null {
  const mover = MOVIMIENTOS[vertical ? (VERTICALES[tecla] ?? tecla) : tecla]
  if (!mover || total <= 0) return null
  return mover(actual, total)
}
