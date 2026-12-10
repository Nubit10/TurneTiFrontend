/**
 * LAS COLUMNAS DE LA CARTELERA PUBLICA Y LAS ABREVIATURAS DE ESPECIALIDADES.
 *
 * El administrador decide en Ajustes que columnas lleva la tabla del
 * televisor, en que orden y con que titulo, y como se abrevia cada
 * especialidad. Se guarda en la configuracion del sistema (fila `configuracion`
 * de la base) y viaja al televisor con ella: la cartelera se arma SOLO con lo
 * guardado, sin tocar el componente para cada cambio.
 *
 * QUE CAMPOS HAY, Y DE DONDE SALEN. Solo los que tienen una fuente real en el
 * sistema (ver `CAMPOS`). No hay un "codigo de paciente" propio: lo unico que
 * identifica al paciente es su documento, y a la pantalla publica solo pueden
 * salir sus ULTIMOS CUATRO DIGITOS (ver `documentoParcial`).
 *
 * LO QUE NO SE MUESTRA NO VIAJA. El nombre y el documento del paciente solo
 * salen por la ruta publica si una columna ACTIVA los pide (ver
 * `datosDelPacienteParaPantalla` en `casillas.ts`): quitar la columna no es
 * esconderla, es dejar de mandar el dato.
 *
 * Es un dato puro del dominio: no sabe de React ni de Prisma.
 */
import { leerLugarYNumero } from './nombre-consultorio'

// --- Los campos -------------------------------------------------------------------

// "programa" y "especialidadMedico" no estan en las iniciales: nacen fuera de la cartelera y solo el administrador las agrega.
// "especialidad" es la clave historica de la columna del SERVICIO del consultorio: se guarda asi y no se renombra.
export const CAMPOS_CARTELERA = [
  'paciente',
  'documento',
  'especialidad',
  'consultorio',
  'medico',
  'turno',
  'horaLlamado',
  'programa',
  'especialidadMedico',
] as const

export type CampoCartelera = (typeof CAMPOS_CARTELERA)[number]

/**
 * Como se pinta y se mide cada campo en la tabla:
 * - `nombre`: un nombre de persona, hasta DOS lineas, con un hueco reservado
 *   fijo (cambia con cada llamado y la tabla no puede saltar por eso).
 * - `texto`: hasta dos lineas, medido con los textos del dia (fijos).
 * - `cajita`: una sola linea dentro de una cajita de color; nunca se parte.
 * - `cifra`: una sola linea sin cajita; nunca se parte.
 */
export type FormaDeCampo = 'nombre' | 'texto' | 'cajita' | 'cifra'

export interface DefinicionDeCampo {
  campo: CampoCartelera
  /** El titulo con que nace la columna. */
  titulo: string
  /** Como se describe el campo en Ajustes: que dato es y de donde sale. */
  descripcion: string
  forma: FormaDeCampo
  /**
   * Solo `nombre`: el hueco que se le reserva en dos lineas, en em. El del
   * paciente es el mas ancho (dos nombres y dos apellidos en mayusculas); el del
   * medico, algo menos, para que con las dos columnas no se coman la tabla.
   */
  reservaEm?: number
  /**
   * Solo `nombre` que NO cambia con cada llamado (el medico): su columna se
   * mide con los nombres del dia, sin bajar de esto (em) ni pasar de
   * `reservaEm`. El del paciente no lo lleva: con cada llamado cambia, y la
   * tabla saltaria.
   */
  minimoEm?: number
  /** El campo saca a la sala un dato personal del paciente: Ajustes lo avisa. */
  datoPersonal?: boolean
}

export const CAMPOS: Record<CampoCartelera, DefinicionDeCampo> = {
  paciente: {
    campo: 'paciente',
    titulo: 'Paciente',
    descripcion: 'Nombre completo del paciente, tal como esta en su cita.',
    forma: 'nombre',
    reservaEm: 14.5,
    datoPersonal: true,
  },
  documento: {
    campo: 'documento',
    titulo: 'Documento',
    descripcion: 'Ultimos 4 digitos del documento del paciente (nunca el documento completo).',
    forma: 'cifra',
    datoPersonal: true,
  },
  especialidad: {
    campo: 'especialidad',
    titulo: 'Servicio',
    descripcion: 'Servicio o tipo de atencion del consultorio, con su abreviatura si tiene una.',
    forma: 'texto',
  },
  consultorio: {
    campo: 'consultorio',
    titulo: 'N.º',
    descripcion: 'Numero del consultorio donde se atiende el turno (el del nombre del consultorio).',
    forma: 'cajita',
  },
  medico: {
    campo: 'medico',
    titulo: 'Medico',
    descripcion: 'Nombre del profesional que llamo al paciente.',
    forma: 'nombre',
    reservaEm: 11.5,
    // Un apellido mediano en su renglon ("JARAMILLO", unos 6,5 em) y algo de aire.
    minimoEm: 7,
  },
  turno: {
    campo: 'turno',
    titulo: 'Turno',
    descripcion: 'Codigo del turno, por ejemplo C-015.',
    forma: 'cajita',
  },
  horaLlamado: {
    campo: 'horaLlamado',
    titulo: 'Hora',
    descripcion: 'Hora del ultimo llamado.',
    forma: 'cifra',
  },
  programa: {
    campo: 'programa',
    titulo: 'Programa',
    descripcion: 'Programa del medico (PYM, Cronicos...) si tiene uno solo; con varios o ninguno queda en blanco.',
    forma: 'texto',
  },
  especialidadMedico: {
    campo: 'especialidadMedico',
    titulo: 'Especialidad',
    descripcion: 'Especialidad del medico (Pediatria, Ginecologia...) si tiene una sola; con varias o ninguna queda en blanco.',
    forma: 'texto',
  },
}

export function esCampoCartelera(valor: unknown): valor is CampoCartelera {
  return typeof valor === 'string' && (CAMPOS_CARTELERA as readonly string[]).includes(valor)
}

// --- Las columnas -----------------------------------------------------------------

/** Una columna de la cartelera tal como la guarda el administrador. Una por campo. */
export interface ColumnaCartelera {
  campo: CampoCartelera
  titulo: string
  activa: boolean
  /**
   * Solo `consultorio`: el icono del servicio (estetoscopio, diente) junto al
   * N.º. Opcion de Ajustes, apagada si falta. Va aqui, dentro del JSON de
   * columnas, para no migrar: una version anterior la ignora al leer.
   */
  iconoDelServicio?: boolean
  /**
   * Solo `especialidad` (la columna "Servicio"): que se ve en ella. Ausente =
   * el servicio, como siempre. Con "programa" o "especialidad" sale el del
   * medico si tiene uno solo; si no, el servicio. Mismo motivo que el icono:
   * dentro del JSON de columnas, sin migrar.
   */
  muestra?: LoQueMuestraElServicio
  /**
   * Solo `especialidad`: excepciones por consultorio (moduloId -> que se ve
   * ahi). Mandan sobre `muestra`. "servicio" fuerza el servicio en ese
   * consultorio aunque la columna muestre otra cosa.
   */
  muestraPorConsultorio?: Record<string, LoQueMuestraEnConsultorio>
}

/**
 * Lo que puede verse en la columna "Servicio", ademas del servicio de siempre.
 * "programaOEspecialidad": el programa si el medico tiene uno solo; si no, su
 * especialidad si tiene una sola; si no, el servicio.
 */
export const LO_QUE_MUESTRA_EL_SERVICIO = ['programa', 'especialidad', 'programaOEspecialidad'] as const
export type LoQueMuestraElServicio = (typeof LO_QUE_MUESTRA_EL_SERVICIO)[number]

/** En una excepcion por consultorio tambien se puede volver al servicio. */
export const LO_QUE_MUESTRA_EN_CONSULTORIO = ['servicio', ...LO_QUE_MUESTRA_EL_SERVICIO] as const
export type LoQueMuestraEnConsultorio = (typeof LO_QUE_MUESTRA_EN_CONSULTORIO)[number]

/** Lo que define que se ve en la columna "Servicio" (la columna misma, o la presentacion de un TV). */
export type ComoSeMuestraElServicio = Pick<ColumnaCartelera, 'muestra' | 'muestraPorConsultorio'>

export function esLoQueMuestraElServicio(valor: unknown): valor is LoQueMuestraElServicio {
  return LO_QUE_MUESTRA_EL_SERVICIO.some((opcion) => opcion === valor)
}

export function esLoQueMuestraEnConsultorio(valor: unknown): valor is LoQueMuestraEnConsultorio {
  return LO_QUE_MUESTRA_EN_CONSULTORIO.some((opcion) => opcion === valor)
}

export const MAXIMO_EXCEPCIONES_POR_CONSULTORIO = 60

/** Las excepciones guardadas, validadas al leerlas: lo que no sirve se descarta. */
export function excepcionesLeidas(valor: unknown): Record<string, LoQueMuestraEnConsultorio> | undefined {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return undefined
  const validas = Object.entries(valor)
    .filter(([moduloId, muestra]) => moduloId.length > 0 && moduloId.length <= 64 && esLoQueMuestraEnConsultorio(muestra))
    .slice(0, MAXIMO_EXCEPCIONES_POR_CONSULTORIO)
  return validas.length ? (Object.fromEntries(validas) as Record<string, LoQueMuestraEnConsultorio>) : undefined
}

/** Lo que se ve en la columna "Servicio" de ese consultorio: su excepcion, o lo de la columna. */
export function muestraEnConsultorio(como: ComoSeMuestraElServicio | null | undefined, moduloId: string | null | undefined): LoQueMuestraElServicio | null {
  const excepcion = moduloId ? como?.muestraPorConsultorio?.[moduloId] : undefined
  if (excepcion) return excepcion === 'servicio' ? null : excepcion
  return como?.muestra ?? null
}

/** Si esa forma de mostrar necesita el programa o la especialidad del medico. */
function pide(muestra: LoQueMuestraEnConsultorio | undefined, dato: 'programa' | 'especialidad'): boolean {
  return muestra === dato || muestra === 'programaOEspecialidad'
}

/** Si lo que se muestra (en general o en algun consultorio) necesita ese dato del medico. */
export function comoPide(como: ComoSeMuestraElServicio | null | undefined, dato: 'programa' | 'especialidad'): boolean {
  if (!como) return false
  return pide(como.muestra, dato) || Object.values(como.muestraPorConsultorio ?? {}).some((muestra) => pide(muestra, dato))
}

/** Mas de cinco columnas no se leen desde el fondo de la sala en ningun televisor. */
export const MAXIMO_COLUMNAS_ACTIVAS = 5
export const MAXIMO_TITULO = 24

/** Las columnas con que arranca la cartelera: Paciente, Servicio y N.º de consultorio. */
export const COLUMNAS_INICIALES: readonly ColumnaCartelera[] = [
  { campo: 'paciente', titulo: CAMPOS.paciente.titulo, activa: true },
  { campo: 'especialidad', titulo: CAMPOS.especialidad.titulo, activa: true },
  { campo: 'consultorio', titulo: CAMPOS.consultorio.titulo, activa: true },
]

/** Lo que esta mal en una lista de columnas, o null si se puede guardar. */
export function problemaDeColumnas(columnas: readonly ColumnaCartelera[]): string | null {
  const vistos = new Set<string>()
  for (const columna of columnas) {
    if (!esCampoCartelera(columna.campo)) return 'Hay una columna con un campo que no existe.'
    if (vistos.has(columna.campo)) return `La columna "${CAMPOS[columna.campo].titulo}" esta repetida.`
    vistos.add(columna.campo)
    const titulo = columna.titulo.trim()
    if (!titulo) return `Ponle un titulo a la columna de ${CAMPOS[columna.campo].titulo.toLowerCase()}.`
    if (titulo.length > MAXIMO_TITULO) return `El titulo "${titulo}" es demasiado largo (maximo ${MAXIMO_TITULO} letras).`
  }
  const activas = columnas.filter((columna) => columna.activa).length
  if (activas === 0) return 'Deja al menos una columna activa: sin columnas la cartelera queda vacia.'
  if (activas > MAXIMO_COLUMNAS_ACTIVAS) {
    return `Como mucho ${MAXIMO_COLUMNAS_ACTIVAS} columnas activas: con mas, no se leen desde el fondo de la sala.`
  }
  return null
}

/**
 * La columna del servicio nacio titulada "Especialidad"; desde que existe la
 * especialidad del MEDICO, ese titulo confundiria. Se corrige al LEER, sin
 * reescribir lo guardado: un titulo propio del administrador se respeta.
 */
const TITULO_VIEJO_DEL_SERVICIO = 'ESPECIALIDAD'

function tituloLeido(campo: CampoCartelera, guardado: unknown): string {
  const titulo = typeof guardado === 'string' ? guardado.trim().slice(0, MAXIMO_TITULO) : ''
  if (!titulo) return CAMPOS[campo].titulo
  const esElViejo = campo === 'especialidad' && normalizarTexto(titulo) === TITULO_VIEJO_DEL_SERVICIO
  return esElViejo ? CAMPOS.especialidad.titulo : titulo
}

/**
 * Las columnas guardadas, validadas al LEERLAS. Lo que viene de la base es un
 * JSON que pudo escribir una version anterior o alguien a mano: si no sirve, la
 * cartelera arranca con las iniciales en vez de quedarse en blanco.
 */
export function normalizarColumnas(valor: unknown): ColumnaCartelera[] {
  if (!Array.isArray(valor)) return COLUMNAS_INICIALES.map((columna) => ({ ...columna }))
  const columnas = valor
    .filter((v): v is Record<string, unknown> => typeof v === 'object' && v !== null)
    .filter((v) => esCampoCartelera(v.campo))
    .map((v) => ({
      campo: v.campo as CampoCartelera,
      titulo: tituloLeido(v.campo as CampoCartelera, v.titulo),
      activa: v.activa !== false,
      ...(v.campo === 'consultorio' && v.iconoDelServicio === true ? { iconoDelServicio: true } : {}),
      ...(v.campo === 'especialidad' && esLoQueMuestraElServicio(v.muestra) ? { muestra: v.muestra } : {}),
      ...(v.campo === 'especialidad' && excepcionesLeidas(v.muestraPorConsultorio)
        ? { muestraPorConsultorio: excepcionesLeidas(v.muestraPorConsultorio) }
        : {}),
    }))
    .filter((columna, i, todas) => todas.findIndex((otra) => otra.campo === columna.campo) === i)
  return problemaDeColumnas(columnas) ? COLUMNAS_INICIALES.map((columna) => ({ ...columna })) : columnas
}

/** Las columnas que se pintan, en su orden. */
export function columnasActivas(columnas: readonly ColumnaCartelera[]): ColumnaCartelera[] {
  return columnas.filter((columna) => columna.activa)
}

/** Si alguna columna activa muestra este campo. */
export function muestraCampo(columnas: readonly ColumnaCartelera[] | undefined, campo: CampoCartelera): boolean {
  return normalizarColumnas(columnas).some((columna) => columna.activa && columna.campo === campo)
}

/** Que se ve en la columna "Servicio": null es el servicio de siempre. */
export function loQueMuestraElServicio(columnas: readonly ColumnaCartelera[]): LoQueMuestraElServicio | null {
  return columnas.find((columna) => columna.campo === 'especialidad')?.muestra ?? null
}

/** Las columnas con la eleccion de la columna "Servicio" (null = el servicio). */
export function ponerLoQueMuestraElServicio(columnas: readonly ColumnaCartelera[], muestra: LoQueMuestraElServicio | null): ColumnaCartelera[] {
  return columnas.map(({ muestra: _anterior, ...columna }) => (columna.campo === 'especialidad' && muestra ? { ...columna, muestra } : columna))
}

/** Si la columna "Servicio" esta a la vista y muestra ese dato del medico: entonces ese dato tiene que viajar. */
export function servicioMuestra(columnas: readonly ColumnaCartelera[] | undefined, dato: 'programa' | 'especialidad'): boolean {
  return normalizarColumnas(columnas).some((columna) => columna.activa && columna.campo === 'especialidad' && comoPide(columna, dato))
}

/** Las columnas con la presentacion de un TV en la columna "Servicio": manda sobre la general. Sin ella, las mismas. */
export function columnasConPresentacion(columnas: readonly ColumnaCartelera[], como: ComoSeMuestraElServicio | null | undefined): ColumnaCartelera[] {
  if (!como) return [...columnas]
  return columnas.map((columna) => {
    if (columna.campo !== 'especialidad') return columna
    const { muestra: _m, muestraPorConsultorio: _e, ...resto } = columna
    const excepciones = como.muestraPorConsultorio && Object.keys(como.muestraPorConsultorio).length ? { muestraPorConsultorio: { ...como.muestraPorConsultorio } } : {}
    return { ...resto, ...(como.muestra ? { muestra: como.muestra } : {}), ...excepciones }
  })
}

/** Si el administrador encendio el icono del servicio junto al N.º del consultorio. */
export function conIconoDelServicio(columnas: readonly ColumnaCartelera[]): boolean {
  return columnas.some((columna) => columna.campo === 'consultorio' && columna.iconoDelServicio === true)
}

/** Las columnas con el icono del servicio encendido o apagado (se guarda en la del consultorio). */
export function ponerIconoDelServicio(columnas: readonly ColumnaCartelera[], encendido: boolean): ColumnaCartelera[] {
  return columnas.map(({ iconoDelServicio: _anterior, ...columna }) =>
    columna.campo === 'consultorio' && encendido ? { ...columna, iconoDelServicio: true } : columna,
  )
}

/**
 * Si el icono del servicio va junto al N.º del consultorio: solo con la opcion
 * encendida y sin la columna del servicio a la vista, que ya lo lleva (repetirlo
 * seria ruido). Recibe las columnas que se pintan.
 */
export function iconoDelServicioEnConsultorio(columnas: readonly ColumnaCartelera[]): boolean {
  return conIconoDelServicio(columnas) && !columnas.some((columna) => columna.campo === 'especialidad')
}

// --- Las abreviaturas ---------------------------------------------------------------

/** "Consulta externa" -> "C. EXT.". */
export interface Abreviatura {
  nombre: string
  abreviatura: string
}

export const MAXIMO_ABREVIATURA = 16
// Servicios, programas y especialidades comparten la lista (2026-11-17).
export const MAXIMO_ABREVIATURAS = 80

/**
 * Las de partida, para los dos servicios del hospital. Cortas para que el
 * nombre del paciente, que es lo que se busca, gane ancho y letra. El
 * administrador las cambia o agrega otras en Ajustes.
 */
export const ABREVIATURAS_INICIALES: readonly Abreviatura[] = [
  { nombre: 'Consulta externa', abreviatura: 'C. EXT.' },
  { nombre: 'Odontologia', abreviatura: 'ODONT.' },
]

/**
 * Para COMPARAR, nunca para mostrar: sin tildes, en mayusculas y sin espacios
 * de mas. "  Odontología " y "ODONTOLOGIA" son la misma especialidad.
 */
export function normalizarTexto(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLocaleUpperCase('es').replace(/\s+/g, ' ').trim()
}

/** Lo que esta mal en una lista de abreviaturas, o null si se puede guardar. */
export function problemaDeAbreviaturas(abreviaturas: readonly Abreviatura[]): string | null {
  if (abreviaturas.length > MAXIMO_ABREVIATURAS) return `Como mucho ${MAXIMO_ABREVIATURAS} abreviaturas.`
  const vistos = new Set<string>()
  for (const { nombre, abreviatura } of abreviaturas) {
    const clave = normalizarTexto(nombre)
    if (clave.length < 2) return 'Escribe el nombre del servicio de cada abreviatura.'
    if (!abreviatura.trim()) return `Escribe la abreviatura de "${nombre.trim()}".`
    if (abreviatura.trim().length > MAXIMO_ABREVIATURA) {
      return `La abreviatura de "${nombre.trim()}" es demasiado larga (maximo ${MAXIMO_ABREVIATURA} letras).`
    }
    if (vistos.has(clave)) return `"${nombre.trim()}" tiene dos abreviaturas: deja solo una.`
    vistos.add(clave)
  }
  return null
}

/** Las abreviaturas guardadas, validadas al leerlas (ver `normalizarColumnas`). */
export function normalizarAbreviaturas(valor: unknown): Abreviatura[] {
  if (!Array.isArray(valor)) return ABREVIATURAS_INICIALES.map((a) => ({ ...a }))
  const abreviaturas = valor
    .filter((v): v is Record<string, unknown> => typeof v === 'object' && v !== null)
    .filter((v) => typeof v.nombre === 'string' && typeof v.abreviatura === 'string')
    .map((v) => ({ nombre: String(v.nombre).trim(), abreviatura: String(v.abreviatura).trim() }))
  return problemaDeAbreviaturas(abreviaturas) ? ABREVIATURAS_INICIALES.map((a) => ({ ...a })) : abreviaturas
}

/**
 * La especialidad como se lee en la cartelera: con su abreviatura, si la hay.
 *
 * Se busca la abreviatura MAS LARGA cuyo nombre sea la especialidad entera o
 * sus primeras palabras, y lo que sobra se conserva: con "Odontologia" ->
 * "ODONT.", el consultorio "ODONTOLOGIA PYM" se lee "ODONT. PYM". Sin ninguna,
 * el nombre original: la celda nunca queda vacia por falta de abreviatura.
 */
export function abreviarEspecialidad(especialidad: string, abreviaturas: readonly Abreviatura[]): string {
  const texto = normalizarTexto(especialidad)
  if (!texto) return especialidad
  const candidatas = abreviaturas
    .map((a) => ({ clave: normalizarTexto(a.nombre), abreviatura: a.abreviatura.trim() }))
    .filter(({ clave, abreviatura }) => clave && abreviatura && (texto === clave || texto.startsWith(`${clave} `)))
    .sort((a, b) => b.clave.length - a.clave.length)
  const elegida = candidatas[0]
  return elegida ? `${elegida.abreviatura}${texto.slice(elegida.clave.length)}` : especialidad
}

// --- El texto de cada celda ---------------------------------------------------------

/** Lo que la cartelera necesita de una casilla para llenar sus columnas. */
export interface CasillaDeCartelera {
  moduloNombre: string
  /** Para las excepciones por consultorio de la columna "Servicio". */
  moduloId?: string | null
  nombrePaciente?: string | null
  documentoParcial?: string | null
  profesionalNombre?: string | null
  codigo?: string | null
  horaLlamado?: string | null
  programa?: string | null
  especialidad?: string | null
  /** Ya resuelto por el Backend (SPEC-22): manda sobre el calculo de aqui. */
  servicioEnLaSala?: string
  consultorioEnLaSala?: string
}

/** El programa o la especialidad del medico que pide la columna "Servicio"; vacio si no tiene uno solo. */
function delMedicoEnLaColumna(casilla: CasillaDeCartelera, muestra: LoQueMuestraElServicio | null): string {
  const programa = casilla.programa?.trim() ?? ''
  const especialidad = casilla.especialidad?.trim() ?? ''
  if (muestra === 'programa') return programa
  if (muestra === 'especialidad') return especialidad
  if (muestra === 'programaOEspecialidad') return programa || especialidad
  return ''
}

/** La hora del llamado, en hora de Colombia ("08:30 a. m."). */
export function horaDeLlamado(iso: string | null | undefined): string {
  if (!iso) return ''
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return ''
  return new Intl.DateTimeFormat('es-CO', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Bogota' }).format(fecha)
}

/** Como se escriben los ultimos digitos del documento: la parte oculta se marca. */
export const documentoVisible = (digitos: string | null | undefined) => (digitos ? `•••${digitos}` : '')

/**
 * El texto de una columna para una casilla YA PREPARADA para la cartelera (ver
 * `conNombresDePantalla`: ahi el consultorio viaja partido en lugar y numero).
 *
 * El N.º es el numero REAL del consultorio, sacado de su nombre; si el nombre
 * no lo trae, la celda queda en blanco: nunca se pone el numero del turno ni
 * otro dato en su lugar.
 */
export function textoDeCelda(
  campo: CampoCartelera,
  casilla: CasillaDeCartelera,
  abreviaturas: readonly Abreviatura[],
  como: ComoSeMuestraElServicio | null = null,
): string {
  switch (campo) {
    case 'paciente':
      return casilla.nombrePaciente?.trim() ?? ''
    case 'documento':
      return documentoVisible(casilla.documentoParcial)
    case 'especialidad': {
      if (casilla.servicioEnLaSala !== undefined) return casilla.servicioEnLaSala
      // El programa o la especialidad del medico si se eligio y tiene uno solo; si no, el servicio.
      const texto = delMedicoEnLaColumna(casilla, muestraEnConsultorio(como, casilla.moduloId)) || leerLugarYNumero(casilla.moduloNombre).lugar
      return abreviarEspecialidad(texto, abreviaturas)
    }
    case 'consultorio':
      if (casilla.consultorioEnLaSala !== undefined) return casilla.consultorioEnLaSala
      return leerLugarYNumero(casilla.moduloNombre).numero ?? ''
    case 'medico':
      return casilla.profesionalNombre?.trim() ?? ''
    case 'turno':
      return casilla.codigo ?? ''
    case 'horaLlamado':
      return horaDeLlamado(casilla.horaLlamado)
    // La misma lista de abreviaturas vale para programas y especialidades.
    case 'programa':
      return abreviarEspecialidad(casilla.programa?.trim() ?? '', abreviaturas)
    case 'especialidadMedico':
      return abreviarEspecialidad(casilla.especialidad?.trim() ?? '', abreviaturas)
  }
}

/**
 * Con que textos se MIDE una columna para repartir la tabla (ver
 * `planDeCartelera`). Lo que es de forma fija se mide por su FORMA, no por el
 * valor del momento: si se midiera "C-011" y luego llegara "M-010" (una M es
 * mas ancha), toda la tabla podria rearmarse a mitad del dia sin que nada
 * importante cambiara. Las especialidades y los nombres, tal cual.
 */
export function textosParaMedir(
  campo: CampoCartelera,
  casillas: readonly CasillaDeCartelera[],
  abreviaturas: readonly Abreviatura[],
  como: ComoSeMuestraElServicio | null = null,
): string[] {
  const textos = casillas.map((casilla) => textoDeCelda(campo, casilla, abreviaturas, como)).filter(Boolean)
  switch (campo) {
    case 'consultorio':
    case 'turno': {
      const formas = textos.map((texto) => texto.replace(/\p{L}/gu, 'W').replace(/\d/g, '0'))
      return formas.length ? formas : [campo === 'turno' ? 'W-000' : '00']
    }
    case 'horaLlamado':
      return ['00:00 p. m.']
    case 'documento':
      return [documentoVisible('0000')]
    default:
      return textos
  }
}

/**
 * Los ultimos cuatro digitos de un documento, o null. Es lo UNICO del
 * documento que puede salir a la pantalla publica; se recorta en el servidor,
 * antes de que el dato salga.
 */
export function documentoParcial(documento: string | null | undefined): string | null {
  const digitos = (documento ?? '').replace(/\D/g, '')
  return digitos.length >= 4 ? digitos.slice(-4) : null
}
