/**
 * Como se reparten las TARJETAS de la cartelera en cualquier televisor (SPEC-24 T-24.10).
 *
 * Cada turno es una tarjeta: la franja azul con el lugar («Consultorio 1»,
 * «Admisiones · Ventanilla 1») y, debajo, el nombre del paciente.
 *
 *   - EL NOMBRE MANDA. La letra es la mayor que quepa y LA MISMA en todas las
 *     tarjetas. Un nombre largo se parte en dos lineas antes que achicarse:
 *     con 12 turnos en 1080p pasa de unos 21 a 35 pixeles. Nunca se corta
 *     mientras se pueda leer entero.
 *   - UNA O DOS COLUMNAS segun la cantidad y el espacio, NUNCA segun los
 *     nombres: si no, la tabla se rearmaria con cada llamado. Con el diseño de
 *     fabrica, hasta 5 turnos una columna y desde 6, dos.
 *   - La letra va por escalones (ver `ESCALONES_UNA_LINEA`): no cambia con cada
 *     nombre nuevo, solo cuando entra uno bastante mas largo o mas corto.
 *   - Con uno o dos turnos la tarjeta no crece hasta llenar la pantalla: compacta
 *     y centrada. Desde 3 las tarjetas llenan el alto.
 *   - Hasta 15 turnos, todos a la vista; con mas, paginas que rotan.
 *
 * Todo puro: se prueba con muchas pantallas sin navegador.
 */
import { anchoDeTexto, espacioUtil, ladoCorto, MAXIMO_EN_UNA_PANTALLA, MINIMO_TEXTO, type Espacio } from './legibilidad-pantalla'

/** Lo que dice una tarjeta. */
export interface TextosDeTarjeta {
  nombre: string
  /** La franja: «Consultorio 1». */
  lugar: string
  /** Las demas columnas (especialidad, medico...), o vacio. */
  detalle: string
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
const AIRE_EM = 0.36
/** La letra del detalle bajo el nombre (crece si sobra alto) y su renglon, en em de ella. */
const DETALLE_MINIMO = 0.52
const DETALLE_MAXIMO = 0.75
const RENGLON_DEL_DETALLE = 1.27
const ALTO_DETALLE_EM = DETALLE_MINIMO * RENGLON_DEL_DETALLE
/** «NUEVO» va en la franja junto al lugar: su sitio, en em de la letra del lugar. */
const NUEVO_EM = 3.1
/** Por mucho sitio que haya, el nombre no pasa de esto (fraccion del lado corto). */
const TOPE_DE_LETRA = 0.085
/** Un nombre mas largo que lo reservado achica SOLO su letra, hasta aqui; despues, puntos suspensivos. */
export const PISO_DEL_NOMBRE = 0.6
/** Con sitio de sobra (uno o dos turnos), la tarjeta no pasa de esto. */
const HOLGURA_DE_TARJETA = 1.35
const ALTO_LIBRE = 0.26

/**
 * El ancho que se reserva para los nombres, en em, en una linea y en dos. El
 * ultimo escalon es el de un nombre completo de aqui («MARIA DEL CARMEN
 * RODRIGUEZ DE LA OSSA»); uno mas largo no achica a los demas.
 */
const ESCALONES_UNA_LINEA = [10, 13, 17, 22, 28] as const
const ESCALONES_DOS_LINEAS = [6.5, 8.5, 11, 15] as const

interface Reserva {
  una: number
  dos: number
}
const RESERVA_COMPLETA: Reserva = { una: ESCALONES_UNA_LINEA.at(-1)!, dos: ESCALONES_DOS_LINEAS.at(-1)! }
const escalon = (escalones: readonly number[], em: number) => escalones.find((e) => e >= em) ?? escalones.at(-1)!

function reservaDe(nombres: readonly string[]): Reserva {
  const medidos = nombres.map(anchoDeTexto)
  return {
    una: escalon(ESCALONES_UNA_LINEA, Math.max(0, ...medidos.map((m) => m.unaLinea))),
    dos: escalon(ESCALONES_DOS_LINEAS, Math.max(0, ...medidos.map((m) => m.dosLineas))),
  }
}

/** Lo que pide el cuerpo blanco (sin la franja), en em de la letra del nombre. */
const cuerpoEm = (lineas: 1 | 2, detalleAbajo: boolean) => lineas * ALTO_DE_RENGLON + AIRE_EM + (detalleAbajo ? ALTO_DETALLE_EM : 0)
const tarjetaEm = (lineas: 1 | 2, detalleAbajo: boolean) => LUGAR_MINIMO * FRANJA_EM + cuerpoEm(lineas, detalleAbajo)

/** La mayor letra con la que caben los nombres en una tarjeta, en una linea o en dos. */
function letraQueCabe(tarjeta: Espacio, reserva: Reserva, detalleAbajo: boolean, tope: number): { letra: number; lineas: 1 | 2 } {
  const ancho = anchoDeTextoEn(tarjeta.ancho)
  const una = Math.min(tope, ancho / reserva.una, tarjeta.alto / tarjetaEm(1, detalleAbajo))
  const dos = Math.min(tope, ancho / reserva.dos, tarjeta.alto / tarjetaEm(2, detalleAbajo))
  return una >= dos ? { letra: una, lineas: 1 } : { letra: dos, lineas: 2 }
}

/** El ancho que le queda al texto dentro de una tarjeta (sin su borde de 2 px). */
export const anchoDeTextoEn = (anchoTarjeta: number) => Math.max(1, anchoTarjeta * (1 - 2 * MARGEN_LATERAL) - 4)

// --- Una o dos columnas -------------------------------------------------------------

/** Desde esta cantidad se prefieren dos columnas; con menos, solo si la letra gana mucho. */
const PREFERIR_DOS_DESDE = 6
/** Desde 6: dos columnas aunque la letra pierda hasta un 15 % (la franja y la tarjeta se leen mejor). */
const PERDIDA_ACEPTADA = 0.85
/** Con 5 o menos: solo si dos columnas dan un 25 % mas de letra (una pantalla ancha y baja). */
const VENTAJA_CON_POCOS = 1.25

export function planDeTarjetas(espacio: Espacio, visibles: readonly TextosDeTarjeta[], referencia: readonly TextosDeTarjeta[], pantalla: Espacio): PlanDeTarjetas {
  const util = espacioUtil(espacio)
  const lado = ladoCorto(pantalla)
  const cantidad = Math.max(1, visibles.length)
  const separacionFilas = Math.max(6, Math.round(lado * 0.011))
  const separacionBloques = Math.max(8, Math.round(lado * 0.014))
  const tope = TOPE_DE_LETRA * lado
  const lugares = [...visibles, ...referencia]
  const conDetalle = lugares.some((t) => t.detalle)

  /** Lo que mide cada tarjeta con esa cantidad de columnas y filas. */
  const tarjeta = (bloques: number, filas: number): Espacio => ({
    ancho: Math.max(1, Math.floor((util.ancho - (bloques - 1) * separacionBloques) / bloques)),
    alto: Math.max(1, Math.floor((util.alto - (filas - 1) * separacionFilas) / filas)),
  })
  /** El texto mas largo de la franja, con el detalle o sin el, en em. */
  const emDeFranja = { con: masLargo(lugares, true), sin: masLargo(lugares, false) }
  /** La letra del lugar: crece con el alto que sobre, sin pasar del nombre ni salirse de la franja. */
  const letraDelLugar = (medida: Espacio, letra: number, lineas: 1 | 2, enFranja: boolean) => {
    const porAlto = (medida.alto - letra * cuerpoEm(lineas, conDetalle && !enFranja)) / FRANJA_EM
    return Math.min(letra * LUGAR_MAXIMO, porAlto, anchoDeTextoEn(medida.ancho) / (enFranja ? emDeFranja.con : emDeFranja.sin))
  }
  /**
   * Con la reserva completa: lo que decide las columnas y donde va el detalle,
   * sin mirar los nombres. El detalle va en la franja, salvo que alli achique el
   * lugar y bajo el nombre haya sitio (o que en la franja no se lea).
   */
  const conReserva = (bloques: number, filas: number) => {
    const medida = tarjeta(bloques, filas)
    const arriba = letraQueCabe(medida, RESERVA_COMPLETA, false, tope)
    if (!conDetalle) return { letra: arriba.letra, detalleEnFranja: true }
    const abajo = letraQueCabe(medida, RESERVA_COMPLETA, true, tope)
    const lugarArriba = letraDelLugar(medida, arriba.letra, arriba.lineas, true)
    const noSeLee = lugarArriba < arriba.letra * LUGAR_MINIMO * 0.8
    const cabeAbajo = abajo.letra >= arriba.letra * 0.98 && letraDelLugar(medida, abajo.letra, abajo.lineas, false) > lugarArriba * 1.05
    return noSeLee || cabeAbajo ? { letra: abajo.letra, detalleEnFranja: false } : { letra: arriba.letra, detalleEnFranja: true }
  }

  // --- Cuantas columnas y cuantas filas ---
  const minima = MINIMO_TEXTO * lado
  const una = conReserva(1, cantidad)
  const dos = conReserva(2, Math.ceil(cantidad / 2))
  const enDos =
    cantidad >= PREFERIR_DOS_DESDE
      ? dos.letra >= una.letra || (dos.letra >= minima && dos.letra >= una.letra * PERDIDA_ACEPTADA)
      : cantidad > 1 && dos.letra >= una.letra * VENTAJA_CON_POCOS
  const bloques = enDos ? 2 : 1
  let filasPorBloque = Math.ceil(cantidad / bloques)
  if (cantidad > MAXIMO_EN_UNA_PANTALLA) {
    // Con tantos se pagina, sin bajar del 85 % de lo que se lee desde el fondo.
    while (filasPorBloque > 1 && conReserva(bloques, filasPorBloque).letra < minima * 0.85) filasPorBloque -= 1
  }

  // --- Las medidas ---
  const { detalleEnFranja } = conReserva(bloques, filasPorBloque)
  const abajo = conDetalle && !detalleEnFranja
  const medida = tarjeta(bloques, filasPorBloque)
  const nombres = visibles.map((t) => comoSePinta(t.nombre))
  const { letra } = letraQueCabe(medida, reservaDe(nombres), abajo, tope)
  // Si con esa letra todos caben en una linea, el alto que sobra es para el lugar.
  const lineas = nombres.some((n) => anchoDeTexto(n).unaLinea * letra > anchoDeTextoEn(medida.ancho)) ? 2 : 1
  const altoTarjeta = Math.min(medida.alto, Math.round(Math.max(letra * tarjetaEm(lineas, abajo) * HOLGURA_DE_TARJETA, ALTO_LIBRE * lado)))
  // Un lugar larguisimo no achica a los demas mas alla del piso: ese se corta.
  const letraLugar = Math.max(letra * LUGAR_MINIMO * 0.8, letraDelLugar({ ancho: medida.ancho, alto: altoTarjeta }, letra, lineas, detalleEnFranja))
  const altoFranja = Math.round(letraLugar * FRANJA_EM)
  // Lo que aun sobra, al detalle, mientras quepa a lo ancho.
  const sobra = Math.max(0, altoTarjeta - altoFranja - letra * cuerpoEm(lineas, abajo))
  const emDetalle = Math.max(1, ...lugares.map((t) => anchoDeTexto(t.detalle).unaLinea))
  const letraDetalle = Math.max(
    letra * DETALLE_MINIMO,
    Math.min(letra * DETALLE_MAXIMO, letra * DETALLE_MINIMO + sobra / RENGLON_DEL_DETALLE, anchoDeTextoEn(medida.ancho) / emDetalle),
  )
  const porPagina = bloques * filasPorBloque
  return {
    bloques,
    filasPorBloque,
    porPagina,
    paginas: Math.max(1, Math.ceil(cantidad / porPagina)),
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

const masLargo = (textos: readonly TextosDeTarjeta[], conDetalle: boolean) =>
  Math.max(1, ...textos.map((t) => anchoDeTexto(textoDeFranja(t, conDetalle)).unaLinea))

/** La letra de la franja de UNA tarjeta: la de todas, salvo que «NUEVO» le quite el sitio a un lugar largo. */
export function letraDeFranja(textos: TextosDeTarjeta, plan: PlanDeTarjetas, nueva: boolean): number {
  if (!nueva) return plan.letraLugar
  const em = anchoDeTexto(textoDeFranja(textos, plan.detalleEnFranja)).unaLinea + NUEVO_EM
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
 * El nombre en su tarjeta: en una linea si cabe con la letra de todos; si no,
 * en dos; y solo si es mas largo que lo reservado, con su propia letra.
 */
export function repartirNombre(nombre: string, plan: PlanDeTarjetas): NombreRepartido {
  const texto = comoSePinta(nombre)
  const ancho = anchoDeTextoEn(plan.anchoTarjeta)
  const cuerpo = plan.altoTarjeta - 4 - plan.altoFranja - (plan.detalleEnFranja ? 0 : plan.letraDetalle * RENGLON_DEL_DETALLE)
  const medido = anchoDeTexto(texto)
  const enUna = Math.min(plan.letra, ancho / Math.max(0.1, medido.unaLinea), cuerpo / ALTO_DE_RENGLON)
  const enDos = medido.dosLineas < medido.unaLinea ? Math.min(plan.letra, ancho / medido.dosLineas, cuerpo / (2 * ALTO_DE_RENGLON)) : 0
  const piso = plan.letra * PISO_DEL_NOMBRE
  if (enUna >= enDos) return { lineas: [texto], letra: Math.max(piso, enUna) }
  return { lineas: partirEnDos(texto), letra: Math.max(piso, enDos) }
}

function partirEnDos(texto: string): string[] {
  const palabras = texto.split(' ')
  let mejor = [texto]
  let menor = Number.POSITIVE_INFINITY
  for (let corte = 1; corte < palabras.length; corte += 1) {
    const lineas = [palabras.slice(0, corte).join(' '), palabras.slice(corte).join(' ')]
    const ancho = Math.max(...lineas.map((linea) => anchoDeTexto(linea).unaLinea))
    if (ancho < menor) [mejor, menor] = [lineas, ancho]
  }
  return mejor
}
