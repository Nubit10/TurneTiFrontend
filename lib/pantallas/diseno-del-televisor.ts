/**
 * El DISEÑO de la pantalla de un televisor (SPEC-34; SPEC-31 del Backend): las
 * secciones Turnos, Video e Imagenes en una cuadricula de 12 × 12, y lo que el
 * panel calcula sobre las salas (pisos, nombres, cobertura en palabras).
 *
 * Las reglas son las del servidor, con SUS MISMOS TEXTOS: el panel las
 * comprueba antes de guardar para marcar en rojo y apagar "Guardar".
 *
 * TypeScript puro: sin red ni React. Pruebas en `tests/diseno-del-televisor.test.mjs`.
 */
import type { CoberturaDeServicio } from './grupos/repository'

export const CUADROS = 12

export type ClaveDeSeccion = 'turnos' | 'video' | 'imagenes'
export const SECCIONES: readonly ClaveDeSeccion[] = ['turnos', 'video', 'imagenes']

export const NOMBRE_DE_SECCION: Record<ClaveDeSeccion, string> = { turnos: 'Turnos', video: 'Video', imagenes: 'Imágenes' }

/** Lado minimo de una seccion visible. */
export const MINIMO: Record<ClaveDeSeccion, number> = { turnos: 4, video: 2, imagenes: 2 }

export interface Region {
  visible: boolean
  /** Columna de la esquina superior izquierda, 0–11. */
  x: number
  /** Fila de la esquina superior izquierda, 0–11. */
  y: number
  /** Ancho en cuadros, 1–12. */
  w: number
  /** Alto en cuadros, 1–12. */
  h: number
}

/**
 * Las tres secciones y si se ve el encabezado (logo, nombre, reloj). Con
 * Turnos escondido el televisor es "de publicidad" (SPEC-38; SPEC-35 del
 * Backend): no muestra turnos ni dice los llamados.
 */
export type DisenoDelTelevisor = Record<ClaveDeSeccion, Region> & { encabezado: boolean }

/** Televisor solo de publicidad: Turnos escondido. */
export const esDePublicidad = (diseno: Pick<DisenoDelTelevisor, 'turnos'>): boolean => !diseno.turnos.visible

export interface ContenidoDelTelevisor {
  /** null = todos los de la galeria; [] = ninguno; lista = esos, en ese orden. */
  videoIds: string[] | null
  imagenIds: string[] | null
  /** 3–120. */
  segundosPorImagen: number
  videoSinSonido: boolean
}

export const DISENO_DE_FABRICA: DisenoDelTelevisor = {
  turnos: { visible: true, x: 0, y: 0, w: 8, h: 12 },
  video: { visible: true, x: 8, y: 0, w: 4, h: 12 },
  imagenes: { visible: false, x: 8, y: 6, w: 4, h: 6 },
  encabezado: true,
}

export const CONTENIDO_DE_FABRICA: ContenidoDelTelevisor = { videoIds: null, imagenIds: null, segundosPorImagen: 8, videoSinSonido: true }

export const SEGUNDOS_POR_IMAGEN = { minimo: 3, maximo: 120 } as const

export const copiarDiseno = (diseno: DisenoDelTelevisor): DisenoDelTelevisor => ({
  turnos: { ...diseno.turnos },
  video: { ...diseno.video },
  imagenes: { ...diseno.imagenes },
  encabezado: diseno.encabezado,
})

export function mismosDisenos(a: DisenoDelTelevisor, b: DisenoDelTelevisor): boolean {
  return a.encabezado === b.encabezado && SECCIONES.every((k) => (['visible', 'x', 'y', 'w', 'h'] as const).every((c) => a[k][c] === b[k][c]))
}

// --- Plantillas -------------------------------------------------------------------------

const r = (visible: boolean, x: number, y: number, w: number, h: number): Region => ({ visible, x, y, w, h })

export interface Plantilla {
  id: string
  nombre: string
  /** Turnos o publicidad (sin Turnos): el editor las muestra en dos grupos. */
  grupo: 'turnos' | 'publicidad'
  /** El encabezado de la plantilla solo sirve para dibujarla: al aplicarla se queda el del televisor. */
  diseno: DisenoDelTelevisor
}

export const PLANTILLAS: readonly Plantilla[] = [
  { id: 'fabrica', nombre: 'De fábrica', grupo: 'turnos', diseno: DISENO_DE_FABRICA },
  { id: 'solo-turnos', nombre: 'Solo turnos', grupo: 'turnos', diseno: { turnos: r(true, 0, 0, 12, 12), video: r(false, 8, 0, 4, 12), imagenes: r(false, 8, 6, 4, 6), encabezado: true } },
  { id: 'video-abajo', nombre: 'Turnos + video abajo', grupo: 'turnos', diseno: { turnos: r(true, 0, 0, 12, 8), video: r(true, 0, 8, 12, 4), imagenes: r(false, 8, 6, 4, 6), encabezado: true } },
  { id: 'tres', nombre: 'Turnos + video + imágenes', grupo: 'turnos', diseno: { turnos: r(true, 0, 0, 8, 12), video: r(true, 8, 0, 4, 6), imagenes: r(true, 8, 6, 4, 6), encabezado: true } },
  { id: 'mitad', nombre: 'Mitad y mitad', grupo: 'turnos', diseno: { turnos: r(true, 0, 0, 6, 12), video: r(true, 6, 0, 6, 12), imagenes: r(false, 8, 6, 4, 6), encabezado: true } },
  // Publicidad (SPEC-38): Turnos escondido; al aplicarlas conserva sus coordenadas.
  { id: 'solo-video', nombre: 'Solo video', grupo: 'publicidad', diseno: { turnos: r(false, 0, 0, 8, 12), video: r(true, 0, 0, 12, 12), imagenes: r(false, 8, 6, 4, 6), encabezado: true } },
  { id: 'solo-imagenes', nombre: 'Solo imágenes', grupo: 'publicidad', diseno: { turnos: r(false, 0, 0, 8, 12), video: r(false, 8, 0, 4, 12), imagenes: r(true, 0, 0, 12, 12), encabezado: true } },
  { id: 'video-e-imagenes', nombre: 'Video + imágenes', grupo: 'publicidad', diseno: { turnos: r(false, 0, 0, 8, 12), video: r(true, 0, 0, 8, 12), imagenes: r(true, 8, 0, 4, 12), encabezado: true } },
]

/**
 * Una plantilla sobre el diseño actual: las secciones que la plantilla
 * esconde conservan donde estaban (el servidor exige las tres igual) y el
 * encabezado no cambia.
 */
export function aplicarPlantilla(actual: DisenoDelTelevisor, plantilla: Plantilla): DisenoDelTelevisor {
  const nuevo = copiarDiseno(plantilla.diseno)
  for (const k of SECCIONES) if (!nuevo[k].visible) nuevo[k] = { ...actual[k], visible: false }
  nuevo.encabezado = actual.encabezado
  return nuevo
}

// --- Reglas (las del servidor, con sus textos) ---------------------------------------------

export interface ProblemaDelDiseno {
  secciones: ClaveDeSeccion[]
  mensaje: string
}

const esEntero = (n: number) => Number.isInteger(n)

export function seSale(region: Region): boolean {
  const { x, y, w, h } = region
  if (![x, y, w, h].every(esEntero)) return true
  return x < 0 || y < 0 || x > CUADROS - 1 || y > CUADROS - 1 || w < 1 || h < 1 || x + w > CUADROS || y + h > CUADROS
}

export function seMontan(a: Region, b: Region): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
}

const comillas = (k: ClaveDeSeccion) => `"${NOMBRE_DE_SECCION[k]}"`

export const MENSAJE_SIN_SECCIONES = 'La pantalla tiene que mostrar al menos una sección.'

/** Reglas de SPEC-31 y SPEC-35 del Backend. Vacia = se puede guardar. */
export function problemasDelDiseno(diseno: DisenoDelTelevisor): ProblemaDelDiseno[] {
  const problemas: ProblemaDelDiseno[] = []
  if (!SECCIONES.some((k) => diseno[k].visible)) problemas.push({ secciones: [...SECCIONES], mensaje: MENSAJE_SIN_SECCIONES })
  for (const k of SECCIONES) {
    const region = diseno[k]
    if (seSale(region)) {
      problemas.push({ secciones: [k], mensaje: `La sección ${comillas(k)} se sale de la pantalla.` })
      continue
    }
    if (region.visible && (region.w < MINIMO[k] || region.h < MINIMO[k])) {
      problemas.push({ secciones: [k], mensaje: `La sección ${comillas(k)} es muy pequeña (mínimo ${MINIMO[k]} × ${MINIMO[k]} cuadros).` })
    }
  }
  const visibles = SECCIONES.filter((k) => diseno[k].visible && !seSale(diseno[k]))
  for (let i = 0; i < visibles.length; i++) {
    for (let j = i + 1; j < visibles.length; j++) {
      const [a, b] = [visibles[i], visibles[j]]
      if (seMontan(diseno[a], diseno[b])) {
        problemas.push({ secciones: [a, b], mensaje: `Las secciones ${comillas(a)} y ${comillas(b)} se montan. Muévelas para que no se toquen.` })
      }
    }
  }
  return problemas
}

/**
 * Lo que el editor deja hacer al arrastrar: la seccion en su sitio nuevo solo
 * si cabe en la pantalla, respeta su minimo y no pisa otra visible. Si no, el
 * mismo diseño (la seccion no se mueve).
 */
export function intentarCambio(diseno: DisenoDelTelevisor, clave: ClaveDeSeccion, region: Omit<Region, 'visible'>): DisenoDelTelevisor {
  const nueva: Region = { ...region, visible: diseno[clave].visible }
  if (seSale(nueva)) return diseno
  if (nueva.visible && (nueva.w < MINIMO[clave] || nueva.h < MINIMO[clave])) return diseno
  const pisa = SECCIONES.some((k) => k !== clave && diseno[k].visible && nueva.visible && seMontan(diseno[k], nueva))
  if (pisa) return diseno
  return { ...copiarDiseno(diseno), [clave]: nueva }
}

/** Ajusta un numero al rango de la cuadricula (los campos X, Y, Ancho, Alto). */
export function acotar(valor: number, minimo: number, maximo: number): number {
  if (!Number.isFinite(valor)) return minimo
  return Math.min(maximo, Math.max(minimo, Math.round(valor)))
}

/**
 * El primer hueco libre (de arriba abajo, de izquierda a derecha) donde cabe
 * la seccion: primero con su tamaño guardado y, si no, con el minimo. `null` =
 * no hay espacio.
 */
export function buscarHueco(diseno: DisenoDelTelevisor, clave: ClaveDeSeccion): Region | null {
  const otras = SECCIONES.filter((k) => k !== clave && diseno[k].visible).map((k) => diseno[k])
  const guardada = diseno[clave]
  const tamanos = [
    { w: Math.max(guardada.w, MINIMO[clave]), h: Math.max(guardada.h, MINIMO[clave]) },
    { w: MINIMO[clave], h: MINIMO[clave] },
  ]
  for (const { w, h } of tamanos) {
    for (let y = 0; y + h <= CUADROS; y++) {
      for (let x = 0; x + w <= CUADROS; x++) {
        const candidata: Region = { visible: true, x, y, w, h }
        if (!otras.some((o) => seMontan(o, candidata))) return candidata
      }
    }
  }
  return null
}

/** Se puede esconder si queda otra visible. */
export function sePuedeEsconder(diseno: DisenoDelTelevisor, clave: ClaveDeSeccion): boolean {
  return SECCIONES.some((k) => k !== clave && diseno[k].visible)
}

/**
 * Mostrar o esconder una seccion. Al mostrarla, va al primer hueco; sin hueco,
 * `null`. Esconder la ultima visible no se deja: el mismo diseño.
 */
export function cambiarVisible(diseno: DisenoDelTelevisor, clave: ClaveDeSeccion, visible: boolean): DisenoDelTelevisor | null {
  if (!visible && !sePuedeEsconder(diseno, clave)) return diseno
  if (!visible) return { ...copiarDiseno(diseno), [clave]: { ...diseno[clave], visible: false } }
  const actual = { ...diseno[clave], visible: true }
  const cabeDondeEstaba = !seSale(actual) && actual.w >= MINIMO[clave] && actual.h >= MINIMO[clave]
    && !SECCIONES.some((k) => k !== clave && diseno[k].visible && seMontan(diseno[k], actual))
  if (cabeDondeEstaba) return { ...copiarDiseno(diseno), [clave]: actual }
  const hueco = buscarHueco(diseno, clave)
  return hueco ? { ...copiarDiseno(diseno), [clave]: hueco } : null
}

/** Estilo de CSS grid de una seccion: `grid-column: x+1 / span w`. */
export function areaDeLaCuadricula(region: Region): { gridColumn: string; gridRow: string } {
  return { gridColumn: `${region.x + 1} / span ${region.w}`, gridRow: `${region.y + 1} / span ${region.h}` }
}

// --- Contenido ------------------------------------------------------------------------------

export function problemaDelContenido(contenido: ContenidoDelTelevisor): string | null {
  const s = contenido.segundosPorImagen
  if (!Number.isInteger(s) || s < SEGUNDOS_POR_IMAGEN.minimo || s > SEGUNDOS_POR_IMAGEN.maximo) {
    return 'El tiempo de cada imagen va de 3 a 120 segundos.'
  }
  if (contenido.videoIds && new Set(contenido.videoIds).size !== contenido.videoIds.length) return 'Un video aparece dos veces.'
  if (contenido.imagenIds && new Set(contenido.imagenIds).size !== contenido.imagenIds.length) return 'Una imagen aparece dos veces.'
  return null
}

export function mismosContenidos(a: ContenidoDelTelevisor, b: ContenidoDelTelevisor): boolean {
  const lista = (x: string[] | null) => (x === null ? 'todos' : x.join(','))
  return (
    lista(a.videoIds) === lista(b.videoIds) &&
    lista(a.imagenIds) === lista(b.imagenIds) &&
    a.segundosPorImagen === b.segundosPorImagen &&
    a.videoSinSonido === b.videoSinSonido
  )
}

/** Mueve un elemento de una lista (orden de videos, salas, televisores). */
export function moverEnLista<T>(lista: readonly T[], desde: number, hasta: number): T[] {
  const copia = [...lista]
  if (desde < 0 || desde >= copia.length) return copia
  const [elemento] = copia.splice(desde, 1)
  copia.splice(Math.max(0, Math.min(hasta, copia.length)), 0, elemento)
  return copia
}

// --- Salas ------------------------------------------------------------------------------------

export interface PisoConSalas<S> {
  /** `null` = "Sin piso". */
  piso: string | null
  salas: S[]
}

/**
 * Un grupo por piso, en el orden en que aparece la primera sala de cada uno;
 * las salas sin piso al final. Si ninguna tiene piso, un solo grupo `null`.
 */
export function agruparPorPiso<S extends { piso: string | null }>(salas: readonly S[]): PisoConSalas<S>[] {
  const grupos: PisoConSalas<S>[] = []
  const sinPiso: S[] = []
  for (const sala of salas) {
    const piso = sala.piso?.trim() || null
    if (!piso) {
      sinPiso.push(sala)
      continue
    }
    const grupo = grupos.find((g) => g.piso?.toLocaleLowerCase('es') === piso.toLocaleLowerCase('es'))
    if (grupo) grupo.salas.push(sala)
    else grupos.push({ piso, salas: [sala] })
  }
  if (sinPiso.length) grupos.push({ piso: null, salas: sinPiso })
  return grupos
}

/** Los pisos que ya existen, sin repetir (sin distinguir mayusculas), para el `datalist`. */
export function pisosExistentes(salas: readonly { piso: string | null }[]): string[] {
  const vistos = new Map<string, string>()
  for (const s of salas) {
    const piso = s.piso?.trim()
    if (piso && !vistos.has(piso.toLocaleLowerCase('es'))) vistos.set(piso.toLocaleLowerCase('es'), piso)
  }
  return [...vistos.values()]
}

/** "Televisor N" con el siguiente numero libre de la sala. */
export function siguienteNombreDeTelevisor(nombres: readonly string[]): string {
  const usados = new Set(nombres.map((n) => n.trim().toLocaleLowerCase('es')))
  for (let n = nombres.length + 1; ; n++) {
    const candidato = `Televisor ${n}`
    if (!usados.has(candidato.toLocaleLowerCase('es'))) return candidato
  }
}

export const MAXIMO_NOMBRE_DE_SALA = 60
export const MAXIMO_PISO = 40
export const MAXIMO_NOMBRE_DEL_TELEVISOR = 60

export function errorDelNombreDeSala(nombre: string): string | null {
  const limpio = nombre.trim()
  if (!limpio) return 'Escribe un nombre para la sala.'
  if (limpio.length > MAXIMO_NOMBRE_DE_SALA) return `El nombre puede tener hasta ${MAXIMO_NOMBRE_DE_SALA} letras.`
  return null
}

export function errorDelNombreDelTelevisor(nombre: string): string | null {
  const limpio = nombre.trim()
  if (!limpio) return 'Escribe un nombre para el televisor.'
  if (limpio.length > MAXIMO_NOMBRE_DEL_TELEVISOR) return `El nombre puede tener hasta ${MAXIMO_NOMBRE_DEL_TELEVISOR} letras.`
  return null
}

// --- Estado y cobertura en palabras --------------------------------------------------------------

export type EstadoDelAparato = 'en-linea' | 'sin-conexion' | 'sin-aparato'

export function estadoDelAparato(televisor: { vinculado: boolean; enLinea: boolean }): EstadoDelAparato {
  if (televisor.enLinea) return 'en-linea'
  return televisor.vinculado ? 'sin-conexion' : 'sin-aparato'
}

/** "hace 5 min", "hace 2 h", "hace 3 días"; sin fecha, null. */
export function haceCuanto(iso: string | null, ahoraMs: number): string | null {
  if (!iso) return null
  const ms = ahoraMs - Date.parse(iso)
  if (!Number.isFinite(ms)) return null
  const min = Math.max(0, Math.floor(ms / 60_000))
  if (min < 1) return 'hace un momento'
  if (min < 60) return `hace ${min} min`
  const horas = Math.floor(min / 60)
  if (horas < 24) return `hace ${horas} h`
  const dias = Math.floor(horas / 24)
  return `hace ${dias} ${dias === 1 ? 'día' : 'días'}`
}

export interface CatalogoEnPalabras {
  servicios: { id: string; nombre: string }[]
  programas: { id: string; nombre: string }[]
  especialidades: { id: string; nombre: string }[]
}

/** "A", "A y B", "A, B y C". */
function enumerar(partes: string[]): string {
  if (partes.length < 2) return partes.join('')
  return `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`
}

/**
 * Lo que muestra un televisor, en palabras: "Todo"; o por servicio,
 * "Odontología" (el servicio entero) o "Consulta externa: PYM, HTA y consulta
 * general". Una parte por servicio.
 */
export function coberturaEnPalabras(muestraTodo: boolean, cobertura: readonly CoberturaDeServicio[], catalogo: CatalogoEnPalabras): string[] {
  if (muestraTodo) return ['Todo']
  if (cobertura.length === 0) return ['Nada']
  const nombre = (lista: { id: string; nombre: string }[], id: string) => lista.find((e) => e.id === id)?.nombre
  return cobertura.map((c) => {
    const servicio = nombre(catalogo.servicios, c.servicioId) ?? 'Servicio que ya no existe'
    if (c.todo) return servicio
    const partes = [
      ...c.programaIds.map((id) => nombre(catalogo.programas, id)).filter((n): n is string => Boolean(n)),
      ...c.especialidadIds.map((id) => nombre(catalogo.especialidades, id)).filter((n): n is string => Boolean(n)),
    ]
    if (c.sinPrograma) partes.push('consulta general')
    return partes.length ? `${servicio}: ${enumerar(partes)}` : servicio
  })
}

// --- Editor por arrastre (SPEC-35) ------------------------------------------------------------

/** Lo que se agarra en el lienzo: la seccion entera o una de sus 8 asas (puntos cardinales; o = oeste). */
export type Asa = 'mover' | 'n' | 's' | 'e' | 'o' | 'ne' | 'no' | 'se' | 'so'
export const ASAS_DE_TAMANO: readonly Exclude<Asa, 'mover'>[] = ['n', 's', 'e', 'o', 'ne', 'no', 'se', 'so']

/**
 * La region nueva segun el asa y cuantos cuadros se movio el puntero. Nunca se
 * sale de la pantalla ni baja de `minimo` (asi, al pasarse arrastrando, la
 * seccion se queda en su tope en vez de no moverse).
 */
export function regionArrastrada(r: Omit<Region, 'visible'>, asa: Asa, dx: number, dy: number, minimo = 1): Omit<Region, 'visible'> {
  if (asa === 'mover') return { x: acotar(r.x + dx, 0, CUADROS - r.w), y: acotar(r.y + dy, 0, CUADROS - r.h), w: r.w, h: r.h }
  let { x, y, w, h } = r
  if (asa.includes('e')) w = acotar(r.w + dx, Math.min(minimo, r.w), CUADROS - r.x)
  if (asa.includes('s')) h = acotar(r.h + dy, Math.min(minimo, r.h), CUADROS - r.y)
  if (asa.includes('o')) {
    x = acotar(r.x + dx, 0, r.x + r.w - Math.min(minimo, r.w))
    w = r.w + (r.x - x)
  }
  if (asa.includes('n')) {
    y = acotar(r.y + dy, 0, r.y + r.h - Math.min(minimo, r.h))
    h = r.h + (r.y - y)
  }
  return { x, y, w, h }
}

const area = (r: Region) => r.w * r.h

/** `o` sin la parte que le pisa `n`, quitada por un solo lado; la que deja mas area y respeta el minimo. */
function recortar(o: Region, n: Region, minimo: number): Region | null {
  const opciones: Region[] = []
  if (n.x <= o.x && n.x + n.w < o.x + o.w) opciones.push({ ...o, x: n.x + n.w, w: o.x + o.w - (n.x + n.w) })
  if (n.x + n.w >= o.x + o.w && n.x > o.x) opciones.push({ ...o, w: n.x - o.x })
  if (n.y <= o.y && n.y + n.h < o.y + o.h) opciones.push({ ...o, y: n.y + n.h, h: o.y + o.h - (n.y + n.h) })
  if (n.y + n.h >= o.y + o.h && n.y > o.y) opciones.push({ ...o, h: n.y - o.y })
  const validas = opciones.filter((r) => r.w >= minimo && r.h >= minimo && !seMontan(r, n))
  validas.sort((a, b) => area(b) - area(a))
  return validas[0] ?? null
}

function ningunaSeMonta(diseno: DisenoDelTelevisor): boolean {
  const visibles = SECCIONES.filter((k) => diseno[k].visible)
  return visibles.every((a, i) => visibles.slice(i + 1).every((b) => !seMontan(diseno[a], diseno[b])))
}

/**
 * Agrandar una seccion contra su vecina: si no cabe, la vecina cede ese borde
 * mientras le quede su minimo. Si nada cede, el mismo diseño.
 */
export function cambiarEmpujando(diseno: DisenoDelTelevisor, clave: ClaveDeSeccion, region: Omit<Region, 'visible'>): DisenoDelTelevisor {
  const directo = intentarCambio(diseno, clave, region)
  if (directo !== diseno) return directo
  const nueva: Region = { ...region, visible: diseno[clave].visible }
  if (!nueva.visible || seSale(nueva) || nueva.w < MINIMO[clave] || nueva.h < MINIMO[clave]) return diseno
  const siguiente = copiarDiseno(diseno)
  siguiente[clave] = nueva
  for (const k of SECCIONES) {
    if (k === clave || !diseno[k].visible || !seMontan(diseno[k], nueva)) continue
    const recortada = recortar(diseno[k], nueva, MINIMO[k])
    if (!recortada) return diseno
    siguiente[k] = recortada
  }
  return ningunaSeMonta(siguiente) ? siguiente : diseno
}

/**
 * Mostrar una seccion escondida. Si no hay hueco, parte en dos la seccion mas
 * grande que pueda (primero Video o Imagenes, Turnos al final) por su lado mas
 * largo a la vista (la pantalla es 16:9). `null` = imposible.
 */
export function mostrarHaciendoEspacio(diseno: DisenoDelTelevisor, clave: ClaveDeSeccion): DisenoDelTelevisor | null {
  const simple = cambiarVisible(diseno, clave, true)
  if (simple) return simple
  const candidatas = SECCIONES.filter((k) => k !== clave && diseno[k].visible).sort(
    (a, b) => Number(a === 'turnos') - Number(b === 'turnos') || area(diseno[b]) - area(diseno[a]),
  )
  for (const k of candidatas) {
    const o = diseno[k]
    const porAncho = o.w * 16 >= o.h * 9
    for (const ancho of porAncho ? [true, false] : [false, true]) {
      const total = ancho ? o.w : o.h
      const primera = Math.ceil(total / 2)
      const segunda = total - primera
      const queda: Region = ancho ? { ...o, w: primera } : { ...o, h: primera }
      const nueva: Region = ancho ? { visible: true, x: o.x + primera, y: o.y, w: segunda, h: o.h } : { visible: true, x: o.x, y: o.y + primera, w: o.w, h: segunda }
      const caben = queda.w >= MINIMO[k] && queda.h >= MINIMO[k] && nueva.w >= MINIMO[clave] && nueva.h >= MINIMO[clave]
      if (caben) return { ...copiarDiseno(diseno), [k]: queda, [clave]: nueva }
    }
  }
  return null
}

const FRACCIONES: Record<number, string> = { 3: 'un cuarto', 4: 'un tercio', 6: 'la mitad', 8: 'dos tercios', 9: 'tres cuartos', 12: 'todo' }

/** "Ocupa la mitad del ancho y todo el alto". */
export function tamanoEnPalabras(region: Pick<Region, 'w' | 'h'>): string {
  const parte = (n: number, lado: string) => (FRACCIONES[n] ? `${FRACCIONES[n]} ${n === 12 ? 'el' : 'del'} ${lado}` : `${n} de 12 partes del ${lado}`)
  return `Ocupa ${parte(region.w, 'ancho')} y ${parte(region.h, 'alto')}`
}

// --- Contenido entre televisores (SPEC-35) --------------------------------------------------------

/** Que televisores muestran un video o una imagen: los que tienen "todos" o lo eligieron, con su seccion visible. */
export function televisoresQueUsan<T extends { nombre: string; contenido: ContenidoDelTelevisor; diseno: DisenoDelTelevisor }>(
  televisores: readonly T[],
  id: string,
  tipo: 'video' | 'imagen',
): T[] {
  return televisores.filter((t) => {
    const ids = tipo === 'video' ? t.contenido.videoIds : t.contenido.imagenIds
    const visible = tipo === 'video' ? t.diseno.video.visible : t.diseno.imagenes.visible
    return visible && (ids === null || ids.includes(id))
  })
}

/** Copia independiente del contenido de otro televisor (cambiar uno no cambia el otro). */
export function contenidoCopiadoDe(origen: ContenidoDelTelevisor): ContenidoDelTelevisor {
  return {
    videoIds: origen.videoIds === null ? null : [...origen.videoIds],
    imagenIds: origen.imagenIds === null ? null : [...origen.imagenIds],
    segundosPorImagen: origen.segundosPorImagen,
    videoSinSonido: origen.videoSinSonido,
  }
}

/** Marca o desmarca un elemento en una lista con orden; con "todos" (`null`) no cambia. */
export function alternarEnLista(ids: string[] | null, id: string): string[] | null {
  if (ids === null) return null
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]
}

/** Texto del estado del televisor (SPEC-35: "Sin televisor vinculado"). */
export const TEXTO_DEL_ESTADO: Record<EstadoDelAparato, string> = {
  'en-linea': 'En línea',
  'sin-conexion': 'Sin conexión',
  'sin-aparato': 'Sin televisor vinculado',
}

/** Qué partes se ven, para el menú del editor: "Turnos · Video · Imágenes". */
export function resumenDelDiseno(diseno: DisenoDelTelevisor): string {
  return SECCIONES.filter((k) => diseno[k].visible).map((k) => NOMBRE_DE_SECCION[k]).join(' · ')
}

/** Qué videos e imágenes pasan, solo de las partes que se ven: "Todos los videos · 3 imágenes". */
export function resumenDelContenido(contenido: ContenidoDelTelevisor, diseno: DisenoDelTelevisor): string {
  const cuantos = (ids: string[] | null, uno: string, varios: string) =>
    ids === null ? `Todos los ${varios}` : ids.length === 0 ? `Sin ${varios}` : `${ids.length} ${ids.length === 1 ? uno : varios}`
  const partes = [
    diseno.video.visible ? cuantos(contenido.videoIds, 'video', 'videos') : null,
    diseno.imagenes.visible ? cuantos(contenido.imagenIds, 'imagen', 'imágenes') : null,
  ].filter((p): p is string => p !== null)
  return partes.length ? partes.join(' · ') : 'Solo turnos'
}

/** El aviso del editor cuando Turnos esta escondido (SPEC-38). */
export const AVISO_DE_PUBLICIDAD =
  'Este televisor no mostrará turnos, no dirá los llamados por voz y no saldrá en "médicos que no salen en ningún televisor". Lo que elegiste en "Qué muestra" se guarda para cuando vuelvas a activar Turnos.'
