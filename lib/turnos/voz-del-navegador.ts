/**
 * Con que voz habla el NAVEGADOR (`speechSynthesis`), el respaldo del audio
 * del servidor.
 *
 * SIEMPRE EN ESPAÑOL (decision del hospital). Un Windows sin voces en
 * español instaladas (el caso del PC de desarrollo: solo David, Zira y Mark en
 * inglés) solo tiene las de Google en Chrome, que llegan tarde. Donde no hay
 * ninguna en español NO se habla: una voz en ingles leyendo un nombre en
 * español confunde a la sala. Queda la campana.
 *
 * PRIMERO EL ACENTO LATINO (decision del hospital, nov. 2026): una voz de
 * España (Microsoft Pablo, Google español) no se entiende bien en la sala.
 * Se elige entre las latinas (es-CO, luego es-419/es-US/es-MX, luego las
 * demas americanas); las de España solo si no hay ninguna latina.
 *
 * EL GENERO lo elige Ajustes, y decide solo DENTRO del mismo grupo: una voz
 * latina de mujer gana a una de hombre de España. El navegador no dice de que
 * genero es cada voz: se reconoce por el nombre de las voces conocidas. Si no
 * hay una del genero pedido se usa otra en español, nunca una en inglés.
 *
 * DETERMINISTA: el mismo juego de voces da siempre la misma, sin importar en
 * que orden las entregue el navegador.
 *
 * Pura: recibe la lista de voces; no conoce el navegador.
 */
import type { GeneroVoz } from './voz-del-llamado'

export interface VozDisponible {
  name: string
  lang: string
}

const PAISES_AMERICANOS = ['ar', 'bo', 'cl', 'cr', 'cu', 'do', 'ec', 'gt', 'hn', 'ni', 'pa', 'pe', 'pr', 'py', 'sv', 'uy', 've']

/**
 * De mas a menos cercana al acento de la sala. Las primeras
 * `GRUPOS_LATINOS` son latinas; la ultima (España y cualquier otro es-*) es
 * el ultimo recurso.
 */
const PREFERENCIAS: ((lengua: string) => boolean)[] = [
  (lengua) => lengua === 'es-co',
  (lengua) => ['es-419', 'es-us', 'es-mx'].includes(lengua),
  (lengua) => PAISES_AMERICANOS.some((pais) => lengua === `es-${pais}`),
  (lengua) => lengua === 'es' || lengua.startsWith('es-'),
]

const GRUPOS_LATINOS = 3

/**
 * Voces de Windows (Microsoft) y de Chrome (Google) por genero. Las "Google
 * español" son todas de mujer. Agregar una voz es agregar su nombre aqui.
 */
const NOMBRES_POR_GENERO: Record<GeneroVoz, readonly string[]> = {
  mujer: ['google espanol', 'sabina', 'helena', 'laura', 'dalia', 'elvira', 'paloma', 'salome', 'elena', 'ximena', 'abril'],
  hombre: ['raul', 'pablo', 'jorge', 'alvaro', 'gonzalo', 'tomas', 'alonso'],
}

const sinTildes = (texto: string) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

const lenguaDe = (voz: VozDisponible) => voz.lang.toLowerCase().replace('_', '-')

const cercaniaDe = (voz: VozDisponible) => PREFERENCIAS.findIndex((prefiere) => prefiere(lenguaDe(voz)))

export function generoDeLaVoz(voz: VozDisponible): GeneroVoz | null {
  const nombre = sinTildes(voz.name)
  const tieneNombre = (genero: GeneroVoz) => NOMBRES_POR_GENERO[genero].some((conocido) => new RegExp(`\\b${conocido}\\b`).test(nombre))
  if (tieneNombre('mujer')) return 'mujer'
  return tieneNombre('hombre') ? 'hombre' : null
}

const esLatina = (voz: VozDisponible) => cercaniaDe(voz) < GRUPOS_LATINOS

/** Orden total: latina antes que España, luego el genero pedido, el acento y el nombre (desempate fijo). */
function comparar(genero: GeneroVoz | null) {
  const grupo = (voz: VozDisponible) => (esLatina(voz) ? 0 : 1)
  const puntos = (voz: VozDisponible) => (genero && generoDeLaVoz(voz) === genero ? 0 : 1)
  return (a: VozDisponible, b: VozDisponible) =>
    grupo(a) - grupo(b) || puntos(a) - puntos(b) || cercaniaDe(a) - cercaniaDe(b) || a.name.localeCompare(b.name) || a.lang.localeCompare(b.lang)
}

export function elegirVozEnEspanol<V extends VozDisponible>(voces: readonly V[], genero: GeneroVoz | null = null): V | null {
  const enEspanol = voces.filter((voz) => cercaniaDe(voz) >= 0)
  return [...enEspanol].sort(comparar(genero))[0] ?? null
}

/** La voz y la lengua de la locucion, o `null` si no hay ninguna voz en español. */
export function vozParaHablar<V extends VozDisponible>(voces: readonly V[], genero: GeneroVoz): { voz: V; lang: string } | null {
  const voz = elegirVozEnEspanol(voces, genero)
  return voz ? { voz, lang: voz.lang } : null
}
