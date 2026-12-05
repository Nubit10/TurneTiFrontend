/**
 * "Sugerir para todos" en Ajustes > Abreviaturas: una abreviatura recomendada
 * para cada servicio, programa o especialidad que aun no tenga. UNA sola regla
 * para todos, para que la columna del TV se lea pareja. El administrador las
 * revisa antes de guardar; nunca se guarda nada solo.
 *
 * - Una palabra corta (hasta 6 letras) va entera: "PYM", "ORAL".
 * - Una palabra larga, sus 6 primeras letras y punto: "PEDIAT.", "ODONTO.".
 * - Varias palabras: la inicial de la primera y las 3 primeras letras de las
 *   demas (enteras si tienen hasta 4): "C. EXT.", "R. MAT.", "S. ORAL".
 *   Los conectores (de, del, la, y...) no cuentan.
 * - Si aun queda larga, solo iniciales: "C.P.A.R.".
 *
 * Puro: sin React ni red.
 */
import { MAXIMO_ABREVIATURA, normalizarTexto, type Abreviatura } from './columnas-cartelera'

const CONECTORES = new Set(['DE', 'DEL', 'LA', 'LAS', 'LOS', 'EL', 'Y', 'E', 'EN', 'PARA', 'CON'])
const CORTA = 6

function corte(palabra: string, letras: number, entera: number): string {
  return palabra.length <= entera ? palabra : `${palabra.slice(0, letras)}.`
}

export function sugerirAbreviatura(nombre: string): string {
  const palabras = normalizarTexto(nombre)
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((palabra) => palabra && !CONECTORES.has(palabra))
  if (palabras.length === 0) return ''
  if (palabras.length === 1) return corte(palabras[0], CORTA, CORTA)
  const [primera, ...resto] = palabras
  const larga = [corte(primera, 1, 3), ...resto.map((palabra) => corte(palabra, 3, 4))].join(' ')
  if (larga.length <= MAXIMO_ABREVIATURA) return larga
  return `${palabras.map((palabra) => palabra[0]).join('.')}.`.slice(0, MAXIMO_ABREVIATURA)
}

/**
 * Las abreviaturas de siempre mas una sugerida por cada nombre que no tenga.
 * Las que ya existen no se tocan. Los nombres repetidos (sin contar tildes ni
 * mayusculas) se sugieren una vez.
 */
export function conSugeridas(actuales: readonly Abreviatura[], nombres: readonly string[], maximo: number): Abreviatura[] {
  const yaTienen = new Set(actuales.map((a) => normalizarTexto(a.nombre)))
  const nuevas: Abreviatura[] = []
  for (const nombre of nombres) {
    const clave = normalizarTexto(nombre)
    if (clave.length < 2 || yaTienen.has(clave)) continue
    const abreviatura = sugerirAbreviatura(nombre)
    if (!abreviatura) continue
    yaTienen.add(clave)
    nuevas.push({ nombre: nombre.trim(), abreviatura })
  }
  return [...actuales, ...nuevas].slice(0, maximo)
}
