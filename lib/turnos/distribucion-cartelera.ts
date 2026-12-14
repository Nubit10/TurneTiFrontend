/**
 * Como se reparte la tabla de la CARTELERA en cualquier televisor, con las
 * columnas que el administrador haya elegido.
 *
 * LA TABLA CRECE CON LOS PACIENTES LLAMADOS (decision del hospital): hasta 7,
 * una sola columna centrada; desde 8, se parte en DOS columnas equilibradas
 * (8 = 4 + 4, 12 = 6 + 6),
 * con las MISMAS columnas de datos, y la letra se calibra para que se vea lo
 * mas grande posible con las filas que haya (ver `planDeCartelera`). Solo como
 * ultimo recurso, paginas que rotan.
 *
 * Nunca se recorta ni se solapa nada, ni hay scroll. Todo es puro: se prueba
 * con muchas resoluciones y combinaciones de columnas sin navegador.
 */
import type { FormaDeCampo } from './columnas-cartelera'
import { anchoDeTexto, espacioUtil, ladoCorto, MAXIMO_EN_UNA_PANTALLA, MINIMO_TEXTO, type Espacio } from './legibilidad-pantalla'

/** Una columna, con lo que hace falta para medirla. */
export interface ColumnaAMedir {
  forma: FormaDeCampo
  /** El titulo de su encabezado: la columna nunca es mas angosta que el (hasta un tope). */
  titulo: string
  /**
   * Los textos de la columna en las filas de referencia. En `cajita` y `cifra`
   * conviene pasar su FORMA estable ("00", "W-000"): si se midiera el valor del
   * momento, pasar de "C-011" a "M-010" podria cambiar la tabla entera.
   */
  textos: string[]
  /** Solo `nombre`: el hueco que se le reserva en dos lineas (em). Sin el, `RESERVA_NOMBRE_EM`. */
  reservaEm?: number
  /**
   * Solo `nombre` de quien NO cambia con cada llamado (el medico): con el, la
   * columna se mide con los `textos` del dia, sin bajar de esto ni pasar de
   * `reservaEm` (em). Sin el, siempre la reserva entera.
   */
  minimoEm?: number
  /**
   * Lo que la celda pinta ademas del texto, a lo ancho y en em de la letra: el
   * avatar del paciente, el icono de la especialidad con su pastilla, el icono
   * del servicio al lado de la cajita del N.º. Lo decide
   * quien pinta (`FilaCartelera`), que es quien sabe cuanto ocupa.
   */
  adornoEm?: number
}

/**
 * La letra base, en fraccion del lado corto: del minimo legible (2,8 %, ~30 px
 * en 1080p) al tope (5 %, ~54 px), que es lo que alcanza la columna unica.
 */
export const RANGO_DE_LETRA: readonly [number, number] = [MINIMO_TEXTO, 0.05]
/** Si no caben todos en una pantalla con el minimo, se aprieta un poco antes que paginar. */
const APRETAR = [1, 0.85, 0.7, 0.55] as const

// Medidas en "em" de la letra base, las mismas con que pinta `FilaCartelera`.
export const ALTO_LINEA_EM = 1.1
/** La cifra de la cajita (el N.º del consultorio) va bastante mas grande que el texto. */
export const CAJITA_ESCALA = 1.35
/** Alto de la cajita, en em de SU letra: la linea y su relleno arriba y abajo. */
export const CAJITA_ALTO_EM = 1.6
/**
 * EL TITULO VA DENTRO DE LA TARJETA (pedido del dueño, 9-dic-2026): sobre la
 * cajita, la cifra o el texto, en letra chica ("Consultorio" sobre el 1). Ya no
 * hay fila de titulos arriba de la tabla. Su letra, en em de la letra base, y
 * lo que suma al alto de la fila.
 */
export const ETIQUETA_EM = 0.66
export const ALTO_ETIQUETA_EM = 0.92
/** Ancho minimo de la cajita, en em de la letra base: dos cifras holgadas. */
const MINIMO_CAJITA_EM = 2.9
/** Relleno a lo ancho de la cajita, en em de su letra. */
const CAJITA_RELLENO_EM = 0.7
/** Aire arriba y abajo dentro de la fila (que es una tarjeta), en total. */
const RELLENO_VERTICAL_EM = 0.55
const RELLENO_X_EM = 0.45
const SEPARACION_CELDAS_EM = 0.55
/** Por angosta que salga una celda de texto, que quepa al menos una palabra larga. */
const MINIMO_TEXTO_EM = 5

/**
 * EL HUECO DE UN NOMBRE DE PERSONA, en dos lineas. Los nombres cambian con cada
 * llamado y, si el hueco se midiera con ellos, la letra de TODA la pantalla
 * saltaria cada vez que llamaran a alguien de nombre mas largo. Se reserva el
 * de un nombre completo de aqui en mayusculas ("MARIA CAMILA / RODRIGUEZ
 * MONTERROSA", unos 14 em la linea larga). Uno mas largo achica solo su letra.
 */
export const RESERVA_NOMBRE_EM = 14.5
/** Los textos del dia (especialidades) se miden; mas alla de esto pasan a dos lineas sin achicar a nadie. */
const TOPE_TEXTO_EM = 11
/** Hasta este ancho un texto (una especialidad abreviada) va siempre en una linea. */
const TEXTO_EN_UNA_LINEA_EM = 8.5
/** Cuanto puede achicarse un nombre muy largo antes que cortarse con puntos suspensivos. */
const PISO_NOMBRE = 0.8

/**
 * LA LETRA DE LOS TITULOS ACOMPAÑA A LA DE LAS FILAS, UN POCO MAS GRANDE, Y ES
 * LA MISMA PARA TODOS: el hospital pidio que "Paciente", "Consultorio",
 * "Medico" se lean claramente desde la sala y que ninguno se vea mas chico.
 * Con 0,85 de la letra se veian mas chicos que los nombres; con 1,08, apenas
 * iguales. Acompaña a la letra (no es fija) porque, al apretarse las filas, un
 * titulo fijo quedaba enorme y le imponia a su columna un ancho que no hacia
 * falta. El tope es el de la letra de las filas. Como el alto del encabezado
 * depende de esta letra, lo calcula el plan (ver `altoDeEncabezado`) en vez de
 * medirlo en la pagina.
 */
export function fuenteDeTitulo(letra: number, lado: number): number {
  return Math.round(Math.max(12, Math.min(RANGO_DE_LETRA[1] * lado, TITULO_SOBRE_LETRA * letra)))
}
const TITULO_SOBRE_LETRA = 1.15
/** El encabezado: una linea de titulo con su icono (1,3 em) y aire arriba y abajo. */
const ALTO_ENCABEZADO_EM = 1.9
export const altoDeEncabezado = (letra: number, lado: number) => Math.round(fuenteDeTitulo(letra, lado) * ALTO_ENCABEZADO_EM)
/** Icono y aire delante del titulo, en em de su letra; solo en las columnas de texto. */
export const ICONO_TITULO_EM = 1.8
export const tituloConIcono = (forma: FormaDeCampo) => forma === 'nombre' || forma === 'texto'
/** Un titulo mas largo que esto no ensancha mas la columna: se corta con puntos suspensivos. */
const TOPE_TITULO_EM = 12
/**
 * Aire minimo entre un titulo y el siguiente, en em de su letra. Sin el, una
 * columna tan ancha como su titulo ("Consultorio" sobre una cajita de dos
 * cifras) dejaba el titulo pegado al de la columna siguiente, y el hospital lo
 * reclamo.
 */
const AIRE_TITULO_EM = 1

/**
 * Cuanto puede crecer la fila por encima de lo que pide su letra. LAS FILAS
 * LLENAN TODO EL ALTO (pedido del dueño, 11-dic-2026): sin franja blanca bajo
 * la ultima fila. Antes el tope era 1,7 y con 9 o 10 turnos sobraba un cuarto
 * de la tarjeta. El tope solo evita que 1 o 2 turnos salgan como un cartel.
 */
const HOLGURA_DE_FILA = 3

export interface PlanDeCartelera {
  /** Columnas de tabla A LA VISTA con estos pacientes: 1 hasta 5, 2 desde 6. */
  bloques: number
  /** Cuantas columnas de tabla admite este televisor: 2 en horizontal, 1 en vertical o 4:3. */
  huecos: number
  /** Filas de la columna mas larga (la izquierda); la derecha lleva las que quedan. */
  filasPorBloque: number
  /** Filas por pagina (todas, si caben en una). */
  porPagina: number
  paginas: number
  /** La letra base, en pixeles. */
  letra: number
  /** La letra de cada columna: la base, salvo un nombre que no cabe ni en dos lineas. */
  fuentes: number[]
  /** Ancho de cada columna, en pixeles; el encabezado usa la misma reja. */
  reja: number[]
  /**
   * Lo que ocupa el dato de cada columna, en pixeles: la cajita y la cifra, su
   * ancho fijo (centradas si el titulo hizo la columna mas ancha); el resto,
   * toda su columna.
   */
  anchosDeDato: number[]
  anchoBloque: number
  altoFila: number
  rellenoX: number
  separacionCeldas: number
  separacionFilas: number
  separacionBloques: number
  /** La letra de TODOS los titulos del encabezado, y su alto: el plan ya lo desconto del espacio. */
  fuenteTitulo: number
  altoEncabezado: number
  /** Donde va el titulo de cada columna (ver `titulosDeLaFila`). */
  titulos: TituloDeColumna[]
}

/**
 * El titulo de una columna en el encabezado, en pixeles: desde el borde
 * izquierdo de SU celda (negativo si se corre sobre la de la izquierda) y lo
 * que ocupa.
 */
export interface TituloDeColumna {
  desde: number
  ancho: number
}

// --- Medir cada columna -----------------------------------------------------------

interface Medida {
  forma: FormaDeCampo
  /** Texto: lo que pide en una linea y, partido por la mejor palabra, en dos (em). */
  unaLinea: number
  dosLineas: number
  /** Lo mismo con los textos reales, sin reservas ni topes: solo para achicar un nombre largo. */
  dosLineasReal: number
  /** Cajita y cifra: su ancho fijo (em). */
  fijoEm: number
  /** Avatar, icono, pastilla (em). */
  adornoEm: number
  /** El ancho del titulo del encabezado (icono incluido, sin aire), en em de la letra del titulo. */
  tituloEm: number
}

function medir(columna: ColumnaAMedir): Medida {
  const textos = columna.textos.map(anchoDeTexto)
  const unaLinea = Math.max(0, ...textos.map((t) => t.unaLinea))
  const dosLineasReal = Math.max(0, ...textos.map((t) => t.dosLineas))
  const tituloEm = Math.min(TOPE_TITULO_EM, anchoDeTexto(columna.titulo).unaLinea + (tituloConIcono(columna.forma) ? ICONO_TITULO_EM : 0))
  const base = { forma: columna.forma, dosLineasReal, tituloEm, adornoEm: columna.adornoEm ?? 0, unaLinea: 0, dosLineas: 0, fijoEm: 0 }
  switch (columna.forma) {
    case 'nombre':
      // Siempre en dos lineas, con su hueco (ver `huecoDeNombre`).
      return { ...base, unaLinea: Number.POSITIVE_INFINITY, dosLineas: huecoDeNombre(columna, dosLineasReal) }
    case 'texto': {
      // Las cortas (una abreviatura, "C. EXT."), en UNA linea siempre, AUNQUE
      // en el dia haya otra especialidad larga: se leen de un golpe. Solo las
      // largas pueden partirse en dos antes que achicar a los demas. Antes, una
      // sola especialidad larga dejaba partir tambien las cortas.
      const cortas = textos.filter((t) => t.unaLinea <= TEXTO_EN_UNA_LINEA_EM)
      const largas = textos.filter((t) => t.unaLinea > TEXTO_EN_UNA_LINEA_EM)
      const unRenglonDeCortas = Math.max(3, ...cortas.map((t) => t.unaLinea))
      const dosRenglonesDeLargas = largas.length
        ? Math.max(MINIMO_TEXTO_EM, Math.min(Math.max(...largas.map((t) => t.dosLineas)), TOPE_TEXTO_EM))
        : 0
      return { ...base, unaLinea, dosLineas: Math.max(unRenglonDeCortas, dosRenglonesDeLargas) }
    }
    case 'cajita':
      return { ...base, fijoEm: Math.max(MINIMO_CAJITA_EM, (unaLinea + CAJITA_RELLENO_EM) * CAJITA_ESCALA) }
    case 'cifra':
      return { ...base, fijoEm: unaLinea + 0.1 }
  }
}

/**
 * El hueco de un nombre en dos lineas, en em. El del paciente, siempre la
 * reserva: cambia con cada llamado. El del medico (`minimoEm`), el de los
 * medicos del dia, que se conocen desde la mañana —las casillas libres traen
 * su nombre— y no cambian con los llamados: con la reserva fija, en la
 * demostracion ("Dra. Jaramillo") quedaba media columna vacia que le faltaba a
 * la letra de toda la tabla. Sin nombres todavia, la reserva.
 */
function huecoDeNombre(columna: ColumnaAMedir, dosLineasReal: number): number {
  const reserva = columna.reservaEm ?? RESERVA_NOMBRE_EM
  if (columna.minimoEm === undefined || dosLineasReal <= 0) return reserva
  return Math.min(reserva, Math.max(columna.minimoEm, dosLineasReal))
}

const esFija = (medida: Medida) => medida.forma === 'cajita' || medida.forma === 'cifra'
/**
 * La cajita o la cifra, en pixeles enteros. El adorno se redondea aparte (ver
 * `minimosDeFila`): al redondear la suma, faltaba un pixel y la cajita se encogia.
 */
const anchoFijo = (medida: Medida, letra: number) => Math.ceil(medida.fijoEm * letra)

// --- La fila con una letra dada ---------------------------------------------------

interface Fila {
  cabeAncho: boolean
  reja: number[]
  /** Lo que pide de alto, sin holgura. */
  alto: number
}

const rellenoX = (letra: number) => Math.round(RELLENO_X_EM * letra)
const separacionCeldas = (letra: number) => Math.round(SEPARACION_CELDAS_EM * letra)

/**
 * La fila con la letra `letra` en `ancho` pixeles: si cabe a lo ancho, el ancho
 * de cada columna y lo que pide de alto.
 *
 * Lo fijo va a su medida. Cada texto recibe primero su minimo (dos lineas), lo
 * que sobra va primero a que las especialidades quepan en UNA linea, y el resto
 * a los nombres —el nombre del paciente es lo que se busca—; sin nombres, a los
 * textos, y sin textos, a partes iguales.
 */
function filaCon(medidas: Medida[], letra: number, ancho: number, lado: number): Fila {
  const minimo = minimosDeFila(medidas, letra, lado)
  const aire = 2 * rellenoX(letra) + Math.max(0, medidas.length - 1) * separacionCeldas(letra)
  const base = minimo.reduce((suma, valor) => suma + valor, 0) + aire
  if (base > ancho) return { cabeAncho: false, reja: minimo.map(Math.floor), alto: Number.POSITIVE_INFINITY }

  const celdas = [...minimo]
  let resto = ancho - base
  /** Les da a esas columnas lo que piden (hasta donde alcance), en proporcion a lo pedido. */
  const darLoPedido = (indices: number[], pedido: (i: number) => number) => {
    const total = indices.reduce((suma, i) => suma + pedido(i), 0)
    if (total <= 0 || resto <= 0) return
    const dar = Math.min(resto, total)
    for (const i of indices) celdas[i] += (dar * pedido(i)) / total
    resto -= dar
  }
  /** Les da TODO lo que queda, a partes iguales. */
  const darElResto = (indices: number[]) => {
    if (!indices.length || resto <= 0) return
    for (const i of indices) celdas[i] += resto / indices.length
    resto = 0
  }
  const textos = medidas.flatMap((m, i) => (m.forma === 'texto' ? [i] : []))
  const nombres = medidas.flatMap((m, i) => (m.forma === 'nombre' ? [i] : []))
  darLoPedido(textos, (i) => Math.max(0, (medidas[i].unaLinea + medidas[i].adornoEm) * letra - celdas[i]))
  darElResto(nombres.length ? nombres : textos.length ? textos : medidas.map((_, i) => i))

  const reja = celdas.map(Math.floor)
  const alto = Math.max(
    ...medidas.map((m, i) => {
      // Lo que no es un nombre lleva su titulo encima (`ALTO_ETIQUETA_EM`).
      if (m.forma === 'cajita') return (CAJITA_ALTO_EM * CAJITA_ESCALA + ALTO_ETIQUETA_EM) * letra
      if (m.forma === 'cifra') return (ALTO_LINEA_EM + ALTO_ETIQUETA_EM) * letra
      const lineas = (m.unaLinea + m.adornoEm) * letra <= reja[i] + 0.5 ? 1 : 2
      return (lineas * ALTO_LINEA_EM + (m.forma === 'texto' ? ALTO_ETIQUETA_EM : 0)) * letra
    }),
  )
  return { cabeAncho: true, reja, alto: alto + RELLENO_VERTICAL_EM * letra }
}

// --- Los titulos del encabezado -----------------------------------------------------
//
// TODOS LOS TITULOS DEL MISMO TAMAÑO, ENTEROS, Y SIN INFLAR SU COLUMNA. El de
// una columna de texto (Paciente, Medico) va pegado a la izquierda de su celda,
// sobre su dato, y su celda lo contiene. El de una columna angosta (la cajita
// del consultorio, una cifra) va centrado sobre su dato si cabe y, si no, se
// corre sobre el espacio que el titulo de la columna de la izquierda deja
// libre ("Paciente" es corto y su columna, ancha): asi "Consultorio" se lee
// entero sobre una cajita de dos cifras sin quitarle ancho a los nombres.
// Antes la columna lo contenia y, para no inflarla, se achicaba solo ese
// titulo; el hospital pidio los tres iguales. Entre un titulo y el siguiente
// queda siempre `AIRE_TITULO_EM`.

/** Los titulos de las columnas de texto van pegados a la izquierda de su celda (con su icono). */
const tituloALaIzquierda = (medida: Medida) => tituloConIcono(medida.forma)

interface Vecindad {
  medidas: Medida[]
  /** Ancho de cada celda: el que tiene o, para medir, el minimo que tendra. */
  celdas: number[]
  fuenteTitulo: number
  separacion: number
}

/**
 * Cuanto puede salirse el titulo centrado de la celda `i` por cada lado. Con
 * una columna de texto a la izquierda, hasta el aire despues de su titulo; con
 * un titulo pegado a la izquierda a la derecha, hasta el aire antes de el.
 * Junto a otro centrado o al borde, nada: queda medio aire por dentro.
 */
function holgurasDeTitulo({ medidas, celdas, fuenteTitulo, separacion }: Vecindad, i: number): { izquierda: number; derecha: number } {
  const aire = AIRE_TITULO_EM * fuenteTitulo
  const anterior = medidas[i - 1]
  const izquierda = anterior && tituloALaIzquierda(anterior) ? celdas[i - 1] + separacion - anterior.tituloEm * fuenteTitulo - aire : -aire / 2
  const siguiente = medidas[i + 1]
  const derecha = siguiente && tituloALaIzquierda(siguiente) ? separacion - aire : -aire / 2
  return { izquierda, derecha }
}

/**
 * Lo minimo que pide cada celda, en pixeles: su dato (a una cajita o a un
 * nombre no se le puede quitar ni un pixel) y su titulo, menos lo que este
 * pueda salirse de ella.
 */
function minimosDeFila(medidas: Medida[], letra: number, lado: number): number[] {
  const fuenteTitulo = fuenteDeTitulo(letra, lado)
  const datos = medidas.map((m) => (esFija(m) ? anchoFijo(m, letra) + Math.ceil(m.adornoEm * letra) : (m.dosLineas + m.adornoEm) * letra))
  // Primero las de texto: de lo que dejan libre depende cuanto puede correrse el titulo de al lado.
  const celdas = medidas.map((m, i) => (tituloALaIzquierda(m) ? Math.max(datos[i], (m.tituloEm + AIRE_TITULO_EM) * fuenteTitulo) : datos[i]))
  const vecindad = { medidas, celdas, fuenteTitulo, separacion: separacionCeldas(letra) }
  return medidas.map((m, i) => {
    if (tituloALaIzquierda(m)) return Math.ceil(celdas[i])
    const { izquierda, derecha } = holgurasDeTitulo(vecindad, i)
    // El titulo dentro de la tarjeta, sobre la cajita, va entero: la columna mide al menos lo que el.
    const etiqueta = (m.tituloEm + 0.4) * ETIQUETA_EM * letra
    return Math.ceil(Math.max(datos[i], etiqueta, m.tituloEm * fuenteTitulo - izquierda - derecha))
  })
}

/** Donde va cada titulo con la reja ya repartida: centrado si cabe; si no, corrido lo justo. */
function titulosDeLaFila(medidas: Medida[], reja: number[], letra: number, lado: number): TituloDeColumna[] {
  const fuenteTitulo = fuenteDeTitulo(letra, lado)
  const vecindad = { medidas, celdas: reja, fuenteTitulo, separacion: separacionCeldas(letra) }
  return medidas.map((m, i) => {
    const ancho = m.tituloEm * fuenteTitulo
    if (tituloALaIzquierda(m)) return { desde: 0, ancho: Math.min(ancho, reja[i]) }
    const { izquierda, derecha } = holgurasDeTitulo(vecindad, i)
    return { desde: Math.max(-izquierda, Math.min((reja[i] - ancho) / 2, reja[i] + derecha - ancho)), ancho }
  })
}

/** Pasos de la busqueda binaria: con 14, la letra se afina a menos de una centesima de pixel. */
const PASOS = 14

/** La mayor letra entre `desde` y `hasta` con la que `cabe` dice que si, o null si ni con `desde`. */
function mayorLetra(desde: number, hasta: number, cabe: (letra: number) => boolean): number | null {
  if (!cabe(desde)) return null
  if (cabe(hasta)) return hasta
  let [si, no] = [desde, hasta]
  for (let paso = 0; paso < PASOS; paso += 1) {
    const medio = (si + no) / 2
    if (cabe(medio)) si = medio
    else no = medio
  }
  return si
}

// --- Reparto en columnas y paginas ------------------------------------------------

/** Hasta cuantos pacientes van en UNA columna; con uno mas, la tabla se parte en dos. */
export const MAXIMO_POR_COLUMNA = 7
/**
 * La columna unica no va de borde a borde: centrada, en este tanto del ancho.
 * Era 0,78, pero desde que 16:9 admite dos columnas eso le quitaba a la tabla
 * de 1 a 5 pacientes casi un quinto de la letra (de 43 a 34 px en 1080p); con
 * 0,9 vuelve a la que da el alto.
 */
const ANCHO_DE_COLUMNA_UNICA = 0.9
/**
 * La letra se calibra para al menos estas filas: con 1, 2 o 3 pacientes no
 * crece hasta llenar la pantalla con un nombre gigante, y no cambia con cada
 * uno de los primeros llamados del dia.
 */
const FILAS_MINIMAS_PARA_LA_LETRA = 5
/**
 * La letra con la que tienen que caber las columnas en medio ancho para partir
 * la tabla en dos, en fraccion del lado corto: la mas apretada que la tabla
 * admite con todos a la vista (ver `APRETAR`). Fue el 85 % del minimo, y con
 * dos nombres (paciente y medico) un 1920x1080 en pantalla completa no partia
 * nunca; luego el 60 %, medido contra el alto de una 16:9 del mismo ancho, que
 * se quedo corto cuando los titulos dejaron de achicarse: "Consultorio" entero
 * sobre su cajita, junto a "Especialidad", ya no dejaba partir cuatro columnas.
 * Por debajo de esto, partir dejaria letra que no se lee.
 */
const LETRA_PARA_DOS_COLUMNAS = MINIMO_TEXTO * APRETAR[APRETAR.length - 1]
/** Desde esta proporcion (ancho / alto) caben dos columnas lado a lado: 16:10, 16:9, 21:9; no un 4:3. */
const PROPORCION_PARA_DOS_COLUMNAS = 1.5

/** Si la pantalla admite dos columnas: apaisada y con medio ancho para una fila con letra de lejos. */
function caben2Columnas(medidas: Medida[], pantalla: Espacio, anchoMitad: number): boolean {
  const lado = ladoCorto(pantalla)
  const apaisada = pantalla.ancho <= 0 || pantalla.ancho >= PROPORCION_PARA_DOS_COLUMNAS * pantalla.alto
  return apaisada && filaCon(medidas, LETRA_PARA_DOS_COLUMNAS * lado, anchoMitad, lado).cabeAncho
}

/**
 * Con mas pacientes de los que caben en una pantalla, se pagina, y al paginar
 * no se baja del 85 % del minimo (ver `paginado`). Dos columnas que en medio
 * ancho no llegan a esa letra paginarian con letra chica: una sola, entonces.
 */
function partirEnDos(medidas: Medida[], filas: number, mitad: { ancho: number; lado: number }, maximoPorColumna: number): boolean {
  if (filas <= maximoPorColumna) return false
  if (filas <= MAXIMO_EN_UNA_PANTALLA) return true
  return filaCon(medidas, RANGO_DE_LETRA[0] * APRETAR[1] * mitad.lado, mitad.ancho, mitad.lado).cabeAncho
}

interface Contexto {
  util: Espacio
  lado: number
  medidas: Medida[]
  anchoBloque: number
  separacionFilas: number
}

/** El alto de cada fila con `filasPorBloque` filas. Sin fila de titulos: van dentro de cada tarjeta. */
function altoDeFilaDisponible(ctx: Contexto, filasPorBloque: number): number {
  return Math.floor((ctx.util.alto - (filasPorBloque - 1) * ctx.separacionFilas) / filasPorBloque)
}

/** Si con esta letra caben `filasPorBloque` filas en un bloque. */
const cabeEn = (ctx: Contexto, filasPorBloque: number) => (letra: number) => {
  const medida = filaCon(ctx.medidas, letra, ctx.anchoBloque, ctx.lado)
  return medida.cabeAncho && medida.alto <= altoDeFilaDisponible(ctx, filasPorBloque)
}

/**
 * Ultimo recurso: con la letra minima, cuantas filas caben por bloque. Si con
 * ella ni una fila cabe a lo ancho (muchas columnas en un televisor angosto),
 * la letra baja hasta que quepa: mejor apretada que desbordada.
 */
function paginado(ctx: Contexto, apretar: number): { filasPorBloque: number; letra: number } {
  const minima = RANGO_DE_LETRA[0] * ctx.lado * apretar
  const cabeAncho = (letra: number) => filaCon(ctx.medidas, letra, ctx.anchoBloque, ctx.lado).cabeAncho
  const letra = cabeAncho(minima) ? minima : (mayorLetra(minima * 0.3, minima, cabeAncho) ?? minima * 0.3)
  const fila = filaCon(ctx.medidas, letra, ctx.anchoBloque, ctx.lado)
  const util = ctx.util.alto
  return { filasPorBloque: Math.max(1, Math.floor((util + ctx.separacionFilas) / (fila.alto + ctx.separacionFilas))), letra }
}

// --- El plan ----------------------------------------------------------------------

/**
 * El plan de la tabla para `cantidad` pacientes llamados en el `espacio`
 * medido de la tabla, ENCABEZADO INCLUIDO (el plan reparte entre el encabezado
 * y las filas) y sin el relleno de las tarjetas.
 *
 *   - Hasta `MAXIMO_POR_COLUMNA` (7) pacientes: UNA columna, centrada.
 *   - Con mas: DOS columnas, equilibradas: la izquierda lleva la mitad (o uno
 *     mas) y la derecha el resto. 8 = 4 + 4, 9 = 5 + 4, 10 = 5 + 5, 12 = 6 + 6, 14 = 7 + 7.
 *   - Con mas de 14, 8 + 7, 8 + 8... apretando la letra; y si ya no caben con
 *     letra legible, paginas que rotan.
 *   - La letra se calibra SIEMPRE con las filas de la columna mas larga: con 10
 *     (5 + 5) sale mas grande que con 14 (7 + 7). Solo cambia cuando cambia ese
 *     numero, no con cada llamado.
 *
 * En un televisor vertical o 4:3, o con tantas columnas que en medio ancho no
 * se leerian, no hay dos columnas: una sola, a todo el ancho.
 */
export function planDeCartelera(
  espacio: Espacio,
  columnas: readonly ColumnaAMedir[],
  cantidad: number,
  pantalla: Espacio,
  /** Solo para medir un corte fijo (pruebas): cuantos van en una columna antes de partir. */
  maximoPorColumna?: number,
): PlanDeCartelera {
  if (maximoPorColumna !== undefined) return planConCorte(espacio, columnas, cantidad, pantalla, maximoPorColumna)
  /*
   * EL CORTE DEPENDE DEL DISEÑO DE LA PANTALLA (pedido del dueño, 11-dic-2026).
   * Se arman las dos tablas, en una y en dos columnas, y gana la de letra mas
   * grande, con ventaja para una sola columna (se lee de arriba a abajo):
   *   - Hasta 5: una columna. Desde 10: dos, si el diseño las admite.
   *   - De 6 a 9, dos solo si dan letra claramente mas grande:
   *     de fabrica (turnos en 2/3 del ancho), una hasta 9;
   *     solo turnos (todo el ancho), dos desde 8;
   *     turnos con video abajo (ancha y baja), dos desde 6.
   *   - Mitad y mitad: no caben dos columnas; una sola (con 12 o mas, paginas).
   * Medido en 1920x1080 y 1366x768 (SPEC-35 T-35.12).
   */
  // Con mas de los que caben en una pantalla se pagina: ahi manda el corte de siempre (ver `partirEnDos`).
  if (cantidad > MAXIMO_EN_UNA_PANTALLA) return planConCorte(espacio, columnas, cantidad, pantalla, MAXIMO_POR_COLUMNA)
  const una = planConCorte(espacio, columnas, cantidad, pantalla, Number.POSITIVE_INFINITY)
  if (cantidad < MINIMO_PARA_PARTIR) return una
  const dos = planConCorte(espacio, columnas, cantidad, pantalla, 0)
  if (dos.bloques < 2) return una
  if (dos.paginas < una.paginas) return dos
  if (dos.paginas > una.paginas) return una
  // Desde 10, dos columnas siempre que quepan: una sola fila de 10 o mas se ve apretada.
  if (cantidad >= SIEMPRE_EN_DOS) return dos
  const ventaja = dos.letra / una.letra
  const umbral = cantidad > MAXIMO_POR_COLUMNA ? VENTAJA_PARA_PARTIR : VENTAJA_PARA_PARTIR_POCOS
  return ventaja >= umbral ? dos : una
}

/** Con menos turnos que esto, siempre una columna. */
const MINIMO_PARA_PARTIR = 6
/** Desde esta cantidad, dos columnas siempre que el diseño las admita (pedido del dueño). */
const SIEMPRE_EN_DOS = 10
/** Desde 8 turnos se parte si dos columnas dan al menos un 8 % mas de letra. */
const VENTAJA_PARA_PARTIR = 1.08
/** Con 6 o 7, solo si la ganancia es clara (una pantalla ancha y baja): un 20 %. */
const VENTAJA_PARA_PARTIR_POCOS = 1.2

function planConCorte(
  espacio: Espacio,
  columnas: readonly ColumnaAMedir[],
  cantidad: number,
  pantalla: Espacio,
  maximoPorColumna: number,
): PlanDeCartelera {
  const util = espacioUtil(espacio)
  const lado = ladoCorto(pantalla)
  const lista = columnas.length ? columnas : [{ forma: 'texto' as const, titulo: '', textos: [] }]
  const medidas = lista.map(medir)
  const separacionBloques = Math.max(16, Math.round(lado * 0.022))
  const separacionFilas = Math.max(6, Math.round(lado * 0.008))

  const anchoMitad = Math.max(1, Math.floor((util.ancho - separacionBloques) / 2))
  const dosPosibles = caben2Columnas(medidas, pantalla, anchoMitad)
  const anchoUnico = dosPosibles ? Math.floor(util.ancho * ANCHO_DE_COLUMNA_UNICA) : util.ancho

  const filas = Math.max(1, cantidad)
  const bloquesPedidos = dosPosibles && partirEnDos(medidas, filas, { ancho: anchoMitad, lado }, maximoPorColumna) ? 2 : 1
  const ctx: Contexto = { util, lado, medidas, anchoBloque: bloquesPedidos === 2 ? anchoMitad : anchoUnico, separacionFilas }

  // Equilibradas: la columna mas larga lleva la mitad redondeada hacia arriba.
  const pedidas = Math.ceil(filas / bloquesPedidos)
  const paraLaLetra = Math.max(pedidas, FILAS_MINIMAS_PARA_LA_LETRA)
  // Mientras las columnas no pasen de una fila por encima de su tope, todos a
  // la vista: se aprieta antes que paginar. Con mas, se pagina sin bajar de la
  // letra con la que se decidio partir la tabla.
  const aprietes = pedidas <= Math.max(maximoPorColumna + 1, MAXIMO_EN_UNA_PANTALLA / bloquesPedidos) ? APRETAR : APRETAR.slice(0, 2)
  const [minimo, maximo] = RANGO_DE_LETRA
  let eleccion: { filasPorBloque: number; letra: number } | null = null
  for (const apretar of aprietes) {
    const letra = mayorLetra(minimo * lado * apretar, maximo * lado, cabeEn(ctx, paraLaLetra))
    if (letra) {
      eleccion = { filasPorBloque: pedidas, letra }
      break
    }
  }
  eleccion ??= paginado(ctx, aprietes.at(-1)!)

  const { letra, filasPorBloque } = eleccion
  const fila = filaCon(medidas, letra, ctx.anchoBloque, lado)
  const porPagina = bloquesPedidos * filasPorBloque
  const enPagina = Math.min(filas, porPagina)
  return {
    bloques: Math.min(bloquesPedidos, Math.ceil(enPagina / filasPorBloque)),
    huecos: dosPosibles ? 2 : 1,
    filasPorBloque,
    porPagina,
    paginas: Math.max(1, Math.ceil(filas / porPagina)),
    letra,
    fuentes: medidas.map((medida, i) => fuenteDeColumna(medida, letra, fila.reja[i])),
    reja: fila.reja,
    anchosDeDato: medidas.map((medida, i) => anchoDeDato(medida, letra, fila.reja[i])),
    anchoBloque: ctx.anchoBloque,
    altoFila: Math.max(1, Math.min(altoDeFilaDisponible(ctx, Math.max(filasPorBloque, 1)), Math.round(fila.alto * HOLGURA_DE_FILA))),
    rellenoX: rellenoX(letra),
    separacionCeldas: separacionCeldas(letra),
    separacionFilas,
    separacionBloques,
    fuenteTitulo: fuenteDeTitulo(letra, lado),
    // Los titulos van dentro de cada tarjeta (ver `ETIQUETA_EM`): sin fila de titulos.
    altoEncabezado: 0,
    titulos: titulosDeLaFila(medidas, fila.reja, letra, lado),
  }
}

/**
 * Lo que ocupa el dato de una columna, en pixeles. La cajita y la cifra, su
 * ancho fijo, sin pasar de lo que les deja su adorno (el icono del servicio
 * junto al N.º): el adorno va al lado, no encima. El resto, toda su columna.
 */
function anchoDeDato(medida: Medida, letra: number, columna: number): number {
  if (!esFija(medida)) return columna
  return Math.min(columna - Math.ceil(medida.adornoEm * letra), anchoFijo(medida, letra))
}

/**
 * La letra de una columna. Un nombre (o un texto) que no cabe ni en dos lineas
 * con la letra base achica SOLO el suyo, hasta un piso; si ni asi cabe, el
 * resto se corta con puntos suspensivos. Lo demas no se toca.
 */
function fuenteDeColumna(medida: Medida, letra: number, ancho: number): number {
  if (esFija(medida) || medida.dosLineasReal <= 0) return letra
  const cabe = (ancho - medida.adornoEm * letra) / medida.dosLineasReal
  return Math.max(letra * PISO_NOMBRE, Math.min(letra, cabe))
}
