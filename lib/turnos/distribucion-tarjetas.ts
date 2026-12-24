/**
 * Como se reparten las TARJETAS de la cartelera en cualquier televisor (SPEC-24 T-24.10).
 *
 * Cada turno es una tarjeta: la franja azul con el lugar («Consultorio 1»,
 * «Admisiones · Ventanilla 1») y, debajo, el nombre del paciente.
 *
 *   - COMO UNA LISTA (SPEC-63): el primero arriba y los demas debajo, uno tras
 *     otro. Con 1, 2 o 3 turnos la tarjeta mide lo mismo: al llegar otro, los que
 *     estaban no se mueven. Desde ahi se achican para que quepan todos.
 *   - EL NOMBRE EN UNA LINEA, con LA MISMA letra en todas las tarjetas: la mayor
 *     que quepa. Se parte en dos solo si asi gana mucho (un nombre muy largo).
 *     Nunca se corta mientras se pueda leer entero.
 *   - UNA O DOS COLUMNAS y el alto de la tarjeta, segun la cantidad y el espacio,
 *     NUNCA segun los nombres: si no, la tabla se rearmaria con cada llamado. Con
 *     el diseño de fabrica, hasta 5 turnos una columna y desde 6, dos (3 y 3, 4 y 3,
 *     4 y 4). Ninguna tarjeta ocupa las dos.
 *   - La letra va por escalones (ver `ESCALONES`): no cambia con cada nombre
 *     nuevo, solo cuando entra uno bastante mas largo o mas corto.
 *   - Hasta 15 turnos, todos a la vista; con mas, paginas que rotan.
 *
 * Todo puro: se prueba con muchas pantallas sin navegador.
 */
import type { IconoDelLugar } from './icono-del-lugar'
import { anchoDeTexto, espacioUtil, ladoCorto, MAXIMO_EN_UNA_PANTALLA, MINIMO_TEXTO, partirEnLineas, type Espacio } from './legibilidad-pantalla'

/** Lo que dice una tarjeta. */
export interface TextosDeTarjeta {
  nombre: string
  /** La franja: «Consultorio 1». */
  lugar: string
  /** Las demas columnas (especialidad, medico...), o vacio. */
  detalle: string
  /** El dibujo delante del lugar; sin el, en una ventanilla. */
  icono?: IconoDelLugar | null
}

export interface PlanDeTarjetas {
  bloques: number
  /** Filas de la columna mas larga (la izquierda). */
  filasPorBloque: number
  porPagina: number
  paginas: number
  anchoTarjeta: number
  altoTarjeta: number
  altoFranja: number
  /** La letra de los nombres, la misma en todas las tarjetas. */
  letra: number
  letraLugar: number
  letraDetalle: number
  /** El detalle cabe en la franja, junto al lugar; si no, va bajo el nombre. */
  detalleEnFranja: boolean
  separacionFilas: number
  separacionBloques: number
}

/** El renglon de un nombre, en em de su letra. */
export const ALTO_DE_RENGLON = 1.08
/** Lo que separa el lugar de su detalle en la franja. */
export const SEPARADOR = ' · '
/** A cada lado del texto, en fraccion del ancho de la tarjeta. */
const MARGEN_LATERAL = 0.03
/** La franja: el alto, en em de su letra; y su letra, en em de la del nombre. */
const FRANJA_EM = 1.45
const LUGAR_MINIMO = 0.68
const LUGAR_MAXIMO = 0.9
/** Aire sobre y bajo el nombre, en total. */
const AIRE_EM = 0.28
/** La letra del detalle bajo el nombre (crece si sobra alto) y su renglon, en em de ella. */
const DETALLE_MINIMO = 0.52
const DETALLE_MAXIMO = 0.75
const RENGLON_DEL_DETALLE = 1.27
const ALTO_DETALLE_EM = DETALLE_MINIMO * RENGLON_DEL_DETALLE
/** «NUEVO» va en la franja junto al lugar: su sitio, en em de la letra del lugar. */
const NUEVO_EM = 3.1
/** El dibujo del lugar (un poco mas alto que la letra) y lo que lo separa de ella. */
export const DIBUJO_EM = 1.3
const ICONO_EM = DIBUJO_EM + 0.4
/** Por mucho sitio que haya, el nombre no pasa de esto (fraccion del lado corto). */
const TOPE_DE_LETRA = 0.085
/** Un nombre mas largo que lo reservado achica SOLO su letra, hasta aqui; despues, puntos suspensivos. */
export const PISO_DEL_NOMBRE = 0.6
/** La tarjeta es compacta: nunca mas alta que si hubiera esta cantidad de filas... */
const FILAS_MINIMAS = 3
/** ...ni que su ancho entre esto, con una columna y con dos (una pantalla vertical). */
const PROPORCION = { 1: 4.9, 2: 3.6 } as const

/** En cuantas lineas puede ir un nombre. */
type Lineas = 1 | 2
const LINEAS: readonly Lineas[] = [1, 2]
/** En una linea se entiende mejor: dos, solo si la letra gana al menos esto o en una no se lee desde el fondo. */
const VENTAJA_DE_DOS = 1.3

/**
 * El ancho que se reserva para los nombres, en em, en una linea y en dos. El ultimo escalon es el de un nombre completo de aqui («MARIA DEL
 * CARMEN RODRIGUEZ DE LA OSSA»); uno mas largo no achica a los demas.
 */
const ESCALONES: Record<Lineas, readonly number[]> = {
  1: [7, 8.5, 10, 11.5, 13, 15, 17, 19.5, 22, 25, 28],
  2: [5, 5.75, 6.5, 7.5, 8.5, 9.75, 11, 12, 13, 14.3, 15],
}

type Reserva = Record<Lineas, number>
const porLineas = (medir: (lineas: Lineas) => number): Reserva => ({ 1: medir(1), 2: medir(2) })
const RESERVA_COMPLETA = porLineas((lineas) => ESCALONES[lineas].at(-1)!)

const reservaDe = (nombres: readonly string[]): Reserva =>
  porLineas((lineas) => {
    const pide = Math.max(0, ...nombres.map((nombre) => partirEnLineas(nombre, lineas).ancho))
    return ESCALONES[lineas].find((em) => em >= pide) ?? RESERVA_COMPLETA[lineas]
  })

/** Lo que pide el cuerpo blanco (sin la franja), en em de la letra del nombre. */
const cuerpoEm = (lineas: Lineas, detalleAbajo: boolean) => lineas * ALTO_DE_RENGLON + AIRE_EM + (detalleAbajo ? ALTO_DETALLE_EM : 0)
const tarjetaEm = (lineas: Lineas, detalleAbajo: boolean) => LUGAR_MINIMO * FRANJA_EM + cuerpoEm(lineas, detalleAbajo)

/** La mayor letra con la que caben los nombres en una tarjeta, y en cuantas lineas. */
function letraQueCabe(tarjeta: Espacio, reserva: Reserva, detalleAbajo: boolean, lado: number): { letra: number; lineas: Lineas } {
  const ancho = anchoDeTextoEn(tarjeta.ancho)
  const con = porLineas((lineas) => Math.min(TOPE_DE_LETRA * lado, ancho / reserva[lineas], tarjeta.alto / tarjetaEm(lineas, detalleAbajo)))
  const ventaja = con[1] >= MINIMO_TEXTO * lado ? VENTAJA_DE_DOS : 1
  return con[2] > con[1] * ventaja ? { letra: con[2], lineas: 2 } : { letra: con[1], lineas: 1 }
}

/** El ancho que le queda al texto dentro de una tarjeta (sin su borde de 2 px). */
export const anchoDeTextoEn = (anchoTarjeta: number) => Math.max(1, anchoTarjeta * (1 - 2 * MARGEN_LATERAL) - 4)

// --- Una o dos columnas -------------------------------------------------------------

/**
 * Dos columnas si su letra llega a esta parte de la de una. Desde 6 se acepta perder un
 * 15 % (la franja y la tarjeta se leen mejor); con menos, una lista de arriba abajo, salvo
 * que dos ganen un 40 % (una pantalla ancha y baja).
 */
const exigenciaDeDosColumnas = (cantidad: number) => (cantidad >= 6 ? 0.85 : 1.4)
/** De lo que se lee desde el fondo, lo que se cede antes de paginar o de cortar un lugar larguisimo. */
const CESION = 0.85

export function planDeTarjetas(espacio: Espacio, visibles: readonly TextosDeTarjeta[], referencia: readonly TextosDeTarjeta[], pantalla: Espacio): PlanDeTarjetas {
  const util = espacioUtil(espacio)
  const lado = ladoCorto(pantalla)
  const cantidad = Math.max(1, visibles.length)
  const separacionFilas = Math.max(6, Math.round(lado * 0.011))
  const separacionBloques = Math.max(8, Math.round(lado * 0.014))
  const lugares = [...visibles, ...referencia]
  const conDetalle = lugares.some((t) => t.detalle)

  /** Lo que mide cada tarjeta con esa cantidad de columnas y filas. */
  const tarjeta = (bloques: 1 | 2, filas: number): Espacio => {
    const ancho = Math.max(1, Math.floor((util.ancho - (bloques - 1) * separacionBloques) / bloques))
    const deAlto = Math.max(FILAS_MINIMAS, filas)
    const alto = Math.min((util.alto - (deAlto - 1) * separacionFilas) / deAlto, ancho / PROPORCION[bloques])
    return { ancho, alto: Math.max(1, Math.floor(alto)) }
  }
  /** El texto mas largo de la franja, con el detalle o sin el, en em. */
  const emDeFranja = { con: masLargo(lugares, true), sin: masLargo(lugares, false) }
  /** La letra del lugar: crece con el alto que sobre, sin pasar del nombre ni salirse de la franja. */
  const letraDelLugar = (medida: Espacio, letra: number, lineas: Lineas, enFranja: boolean) => {
    const porAlto = (medida.alto - letra * cuerpoEm(lineas, conDetalle && !enFranja)) / FRANJA_EM
    return Math.min(letra * LUGAR_MAXIMO, porAlto, anchoDeTextoEn(medida.ancho) / (enFranja ? emDeFranja.con : emDeFranja.sin))
  }
  /**
   * Con la reserva completa: lo que decide las columnas y donde va el detalle,
   * sin mirar los nombres. El detalle va en la franja, salvo que alli achique el
   * lugar y bajo el nombre haya sitio (o que en la franja no se lea).
   */
  const conReserva = (bloques: 1 | 2, filas: number) => {
    const medida = tarjeta(bloques, filas)
    const arriba = letraQueCabe(medida, RESERVA_COMPLETA, false, lado)
    if (!conDetalle) return { letra: arriba.letra, detalleEnFranja: true }
    const abajo = letraQueCabe(medida, RESERVA_COMPLETA, true, lado)
    const lugarArriba = letraDelLugar(medida, arriba.letra, arriba.lineas, true)
    const noSeLee = lugarArriba < arriba.letra * LUGAR_MINIMO * 0.8
    const cabeAbajo = abajo.letra >= arriba.letra * 0.98 && letraDelLugar(medida, abajo.letra, abajo.lineas, false) > lugarArriba * 1.05
    return noSeLee || cabeAbajo ? { letra: abajo.letra, detalleEnFranja: false } : { letra: arriba.letra, detalleEnFranja: true }
  }

  // --- Cuantas columnas y cuantas filas ---
  const minima = MINIMO_TEXTO * lado
  const una = conReserva(1, cantidad)
  const dos = conReserva(2, Math.ceil(cantidad / 2))
  const exigencia = exigenciaDeDosColumnas(cantidad)
  const enDos = cantidad > 1 && dos.letra >= una.letra * (dos.letra >= minima ? exigencia : Math.max(1, exigencia))
  const bloques = enDos ? 2 : 1
  let filasPorBloque = Math.ceil(cantidad / bloques)
  if (cantidad > MAXIMO_EN_UNA_PANTALLA) {
    // Con tantos se pagina, antes que achicar la letra.
    while (filasPorBloque > 1 && conReserva(bloques, filasPorBloque).letra < minima * CESION) filasPorBloque -= 1
  }

  // --- Las medidas ---
  const { detalleEnFranja } = conReserva(bloques, filasPorBloque)
  const abajo = conDetalle && !detalleEnFranja
  const medida = tarjeta(bloques, filasPorBloque)
  const nombres = visibles.map((t) => comoSePinta(t.nombre))
  const { letra } = letraQueCabe(medida, reservaDe(nombres), abajo, lado)
  // Si con esa letra todos caben en menos lineas, el alto que sobra es para el lugar.
  const lineas = LINEAS.find((k) => nombres.every((n) => partirEnLineas(n, k).ancho * letra <= anchoDeTextoEn(medida.ancho))) ?? 2
  const altoTarjeta = medida.alto
  // Un lugar larguisimo no achica a los demas mas alla del piso: ese se corta. El piso
  // no crece con el nombre: con un turno en vertical cortaba «CONSULTA EXTERNA 1».
  const letraLugar = Math.max(Math.min(letra * LUGAR_MINIMO * 0.8, minima * CESION), letraDelLugar(medida, letra, lineas, detalleEnFranja))
  const altoFranja = Math.round(letraLugar * FRANJA_EM)
  // Lo que aun sobra, al detalle, mientras quepa a lo ancho.
  const sobra = Math.max(0, altoTarjeta - altoFranja - letra * cuerpoEm(lineas, abajo))
  const emDetalle = Math.max(1, ...lugares.map((t) => anchoDeTexto(t.detalle).unaLinea))
  const letraDetalle = Math.max(
    letra * DETALLE_MINIMO,
    Math.min(letra * DETALLE_MAXIMO, letra * DETALLE_MINIMO + sobra / RENGLON_DEL_DETALLE, anchoDeTextoEn(medida.ancho) / emDetalle),
  )
  const porPagina = bloques * filasPorBloque
  const paginas = Math.max(1, Math.ceil(cantidad / porPagina))
  return {
    bloques,
    filasPorBloque,
    porPagina,
    paginas,
    anchoTarjeta: medida.ancho,
    altoTarjeta,
    altoFranja,
    letra,
    letraLugar,
    letraDetalle,
    detalleEnFranja,
    separacionFilas,
    separacionBloques,
  }
}

/** Lo que dice la franja: el lugar y, si cabe en ella, su detalle. */
export const textoDeFranja = (textos: TextosDeTarjeta, conDetalle: boolean) => (conDetalle && textos.detalle ? textos.lugar + SEPARADOR + textos.detalle : textos.lugar)

/** Lo que ocupa la franja, en em de su letra: el dibujo y el texto. */
export const emDeLaFranja = (textos: TextosDeTarjeta, conDetalle: boolean) => anchoDeTexto(textoDeFranja(textos, conDetalle)).unaLinea + (textos.icono ? ICONO_EM : 0)

const masLargo = (textos: readonly TextosDeTarjeta[], conDetalle: boolean) => Math.max(1, ...textos.map((t) => emDeLaFranja(t, conDetalle)))

/** La letra de la franja de UNA tarjeta: la de todas, salvo que «NUEVO» le quite el sitio a un lugar largo. */
export function letraDeFranja(textos: TextosDeTarjeta, plan: PlanDeTarjetas, nueva: boolean): number {
  if (!nueva) return plan.letraLugar
  const em = emDeLaFranja(textos, plan.detalleEnFranja) + NUEVO_EM
  return Math.min(plan.letraLugar, anchoDeTextoEn(plan.anchoTarjeta) / em)
}

// --- Un nombre dentro de su tarjeta --------------------------------------------------

/**
 * El nombre sale en mayusculas y asi se mide: «María Patiño», medido como llega,
 * parecia mas angosto de lo que es y se cortaba con puntos suspensivos (SPEC-62).
 */
const comoSePinta = (nombre: string) => nombre.trim().replace(/\s+/g, ' ').toLocaleUpperCase('es')

export interface NombreRepartido {
  /** Una linea, o dos partidas por la palabra que mejor las equilibra. */
  lineas: string[]
  letra: number
}

/**
 * El nombre en su tarjeta, con la letra de todos y en las menos lineas que
 * pueda; y solo si es mas largo que lo reservado, con su propia letra.
 */
export function repartirNombre(nombre: string, plan: PlanDeTarjetas): NombreRepartido {
  const texto = comoSePinta(nombre)
  const ancho = anchoDeTextoEn(plan.anchoTarjeta)
  const cuerpo = plan.altoTarjeta - 4 - plan.altoFranja - (plan.detalleEnFranja ? 0 : plan.letraDetalle * RENGLON_DEL_DETALLE)
  let mejor: NombreRepartido = { lineas: [texto], letra: 0 }
  for (const cuantas of LINEAS) {
    const { lineas, ancho: em } = partirEnLineas(texto, cuantas)
    const letra = Math.min(plan.letra, ancho / Math.max(0.1, em), cuerpo / (lineas.length * ALTO_DE_RENGLON))
    if (letra > mejor.letra) mejor = { lineas, letra }
  }
  return { ...mejor, letra: Math.max(plan.letra * PISO_DEL_NOMBRE, mejor.letra) }
}
