/**
 * Que suena en el televisor al llamar (SPEC-59): UNA pregunta con cuatro
 * respuestas, en vez de tres interruptores repartidos ("Sonido encendido" de
 * `/api/settings`, "Voz encendida" y "Campana antes de hablar" de
 * `/api/settings/voice`).
 *
 * Con la voz apagada el televisor toca solo la campana (SPEC-26); con el sonido
 * apagado, nada.
 *
 * TypeScript puro. Pruebas en `tests/que-suena.test.mjs`.
 */
export type QueSuena = 'campana-y-voz' | 'voz' | 'campana' | 'nada'

export interface InterruptoresDelSonido {
  /** El sonido de los televisores (`soundEnabled`). */
  sonido: boolean
  /** La voz del llamado (`enabled`). */
  voz: boolean
  /** La campana antes de la voz (`bell`). */
  campana: boolean
}

export function queSuena({ sonido, voz, campana }: InterruptoresDelSonido): QueSuena {
  if (!sonido) return 'nada'
  if (!voz) return 'campana'
  return campana ? 'campana-y-voz' : 'voz'
}

/** Los interruptores de esa respuesta. En silencio, la voz elegida se conserva para cuando se encienda. */
export function interruptoresDe(eleccion: QueSuena, actuales: InterruptoresDelSonido): InterruptoresDelSonido {
  switch (eleccion) {
    case 'nada':
      return { ...actuales, sonido: false }
    case 'campana':
      return { ...actuales, sonido: true, voz: false }
    case 'voz':
      return { sonido: true, voz: true, campana: false }
    case 'campana-y-voz':
      return { sonido: true, voz: true, campana: true }
  }
}

export const suenaLaCampana = (eleccion: QueSuena) => eleccion === 'campana' || eleccion === 'campana-y-voz'
export const suenaLaVoz = (eleccion: QueSuena) => eleccion === 'voz' || eleccion === 'campana-y-voz'

export const NOMBRE_DE_LO_QUE_SUENA: Record<QueSuena, string> = {
  'campana-y-voz': 'Campana y voz',
  voz: 'Solo voz',
  campana: 'Solo campana',
  nada: 'Sin sonido',
}

// --- La velocidad, en numeros (SPEC-64) ----------------------------------------------------

/** «0,90»: el numero exacto, para poder repetirlo en otro negocio. */
export const velocidadEnNumero = (velocidad: number): string => velocidad.toFixed(2).replace('.', ',')

/** De centesima en centesima y sin salirse: sumar 0.01 varias veces deja 0.9000000000000001. */
export function velocidadAjustada(velocidad: number, minima: number, maxima: number): number {
  return Math.min(maxima, Math.max(minima, Math.round(velocidad * 100) / 100))
}

/** Las decimas entre las dos: 0,7 · 0,8 · 0,9... */
export function decimasEntre(minima: number, maxima: number): number[] {
  const primera = Math.round(minima * 10)
  return Array.from({ length: Math.round(maxima * 10) - primera + 1 }, (_, i) => (primera + i) / 10)
}

// --- La frase, palabra por palabra --------------------------------------------------------

/** Que palabras de la frase son nuevas: de `desde` a `hasta` (sin incluirla). Iguales: `[0, 0]`. */
export function palabrasNuevas(antes: string, ahora: string): [desde: number, hasta: number] {
  const viejas = antes.split(' ')
  const nuevas = ahora.split(' ')
  const tope = Math.min(viejas.length, nuevas.length)
  let desde = 0
  while (desde < tope && viejas[desde] === nuevas[desde]) desde++
  let cola = 0
  while (cola < tope - desde && viejas[viejas.length - 1 - cola] === nuevas[nuevas.length - 1 - cola]) cola++
  return desde < nuevas.length - cola ? [desde, nuevas.length - cola] : [0, 0]
}

/** Cuantas palabras se han dicho cuando va esa fraccion (0 a 1) del audio. */
export function palabrasDichas(frase: string, avance: number): number {
  if (avance <= 0) return 0
  const hastaAqui = avance * frase.length
  let recorrido = 0
  let dichas = 0
  for (const palabra of frase.split(' ')) {
    if (recorrido > hastaAqui) break
    dichas++
    recorrido += palabra.length + 1
  }
  return dichas
}
