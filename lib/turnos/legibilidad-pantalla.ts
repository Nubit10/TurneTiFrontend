/**
 * Cuanto tiene que medir la letra del televisor para leerse desde el fondo de
 * la sala, y cuanto mide un texto.
 *
 * Regla de señaletica: unos 2,5 cm de alto de letra por cada 3 m de distancia.
 * Como no se sabe de que tamaño es el televisor, la letra se expresa como
 * fraccion de la PANTALLA y no en pixeles fijos: el mismo porcentaje se ve
 * igual de grande en un 720p que en un 4K del mismo tamaño fisico. Antes las
 * filas se topaban en pixeles y en 4K el turno quedaba diminuto.
 *
 * La fraccion es del LADO CORTO. En horizontal es el alto; en un televisor
 * puesto en vertical, el ancho: medido contra el alto, el minimo pediria una
 * fila mas ancha que la pantalla.
 *
 * Todo puro, para poder probarlo con muchas resoluciones.
 */

export interface Espacio {
  ancho: number
  alto: number
}

/** Por debajo de esto no se lee desde el fondo: se reparte en bloques o paginas. */
export const MINIMO_TEXTO = 0.028

/** Si todavia no se pudo medir la ventana: la de un 1080p. */
const PANTALLA_POR_DEFECTO: Espacio = { ancho: 1920, alto: 1080 }
const ESPACIO_POR_DEFECTO: Espacio = { ancho: 1872, alto: 900 }

export function espacioUtil(espacio: Espacio): Espacio {
  return espacio.ancho > 0 && espacio.alto > 0 ? espacio : ESPACIO_POR_DEFECTO
}

export function ladoCorto(pantalla: Espacio): number {
  const util = pantalla.ancho > 0 && pantalla.alto > 0 ? pantalla : PANTALLA_POR_DEFECTO
  return Math.min(util.ancho, util.alto)
}

/**
 * Ancho de cada caracter, en em, medido sobre los archivos de Geist (la letra
 * del sistema) en negrita y redondeado hacia arriba: mejor sobrar un poco que
 * partir un codigo en dos. Van por clases y no con un ancho unico porque la
 * diferencia es grande: una M mide el triple que una I, y con un promedio los
 * nombres con muchas M ("RAMON", "MARIA") se subestimaban y se cortaban.
 * Las cifras, todas iguales: la pantalla las pinta con `tabular-nums`.
 */
const ANCHOS_EM: ReadonlyArray<readonly [RegExp, number]> = [
  [/[MWmw]/, 1.04],
  [/[ACDGHNOQVÁÓÑ]/, 0.8],
  [/[BKRSUPXÚ]/, 0.73],
  [/[EFJLTYZÉ]/, 0.65],
  [/[IÍijlí]/, 0.34],
  [/[frt]/, 0.48],
  [/\p{Ll}/u, 0.65],
  [/\p{L}/u, 0.8],
  [/\d/, 0.71],
  [/[ .,]/, 0.27],
  [/-/, 0.44],
]
const ANCHO_OTRO_SIGNO_EM = 0.56

function anchoDeCaracter(caracter: string): number {
  return ANCHOS_EM.find(([clase]) => clase.test(caracter))?.[1] ?? ANCHO_OTRO_SIGNO_EM
}

/** Ancho de un texto en una linea, en em. */
export function anchoEnEm(texto: string): number {
  let ancho = 0
  for (const caracter of texto) ancho += anchoDeCaracter(caracter)
  return ancho
}

/** Un texto partido por palabras, y lo que mide su linea mas larga, en em. */
export interface TextoPartido {
  lineas: string[]
  ancho: number
}

/** El texto en `cuantas` lineas o menos, partido por las palabras que mejor las equilibran. */
export function partirEnLineas(texto: string, cuantas: number): TextoPartido {
  const palabras = texto.trim().split(/\s+/)
  const entero = palabras.join(' ')
  let mejor: TextoPartido = { lineas: [entero], ancho: anchoEnEm(entero) }
  if (cuantas <= 1) return mejor
  for (let corte = 1; corte < palabras.length; corte += 1) {
    const primera = palabras.slice(0, corte).join(' ')
    const resto = partirEnLineas(palabras.slice(corte).join(' '), cuantas - 1)
    const ancho = Math.max(anchoEnEm(primera), resto.ancho)
    if (ancho < mejor.ancho) mejor = { lineas: [primera, ...resto.lineas], ancho }
  }
  return mejor
}

/** Lo que ocupa un texto en una linea y, partido por la mejor palabra, en dos. En em. */
export interface AnchoDeTexto {
  unaLinea: number
  dosLineas: number
}

export function anchoDeTexto(texto: string): AnchoDeTexto {
  return { unaLinea: anchoEnEm(texto.trim()), dosLineas: partirEnLineas(texto, 2).ancho }
}

/**
 * Hasta cuantos turnos se ven SIEMPRE en una sola pantalla, sin paginas.
 *
 * Es un solo televisor en la sala de espera: una pagina 2 que rota cada diez
 * segundos es un paciente que no ve su turno cuando mira. El hospital trabaja
 * con unos 10 consultorios y hasta 12; se deja margen hasta 15.
 */
export const MAXIMO_EN_UNA_PANTALLA = 15
