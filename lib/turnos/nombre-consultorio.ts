/**
 * Como se nombra un consultorio en el TELEVISOR.
 *
 * El reporte del hospital trae nombres como "CONS 01- CONSULTA EXTERNA" o
 * "CONS 02 - ODONTOLOGIA PYM": un numero y de que servicio es. En la sala de
 * espera se lee mejor partido en dos: el lugar ("ODONTOLOGIA PYM") y, aparte y
 * grande, el numero ("2"), que es lo que el paciente busca en la puerta.
 *
 * Solo cambia lo que se MUESTRA: en la base el consultorio sigue llamandose
 * como lo trae el reporte, que es con lo que la carga diaria lo reconoce. Un
 * nombre que no sigue ese patron ("FISIOTERAPIA") queda como lugar, sin numero.
 */

const PATRON = /^\s*CONS(?:ULTORIO)?\.?\s*(?:SIM\s*)?0*(\d+)\s*[-–]?\s*(.*)$/i

/**
 * Marca invisible entre el lugar y el numero dentro de `moduloNombre`, para
 * que la casilla viaje igual que siempre y la cartelera sepa partirla. Quien
 * mide el texto (ver `medirTextos`) mide solo el lugar: el hueco del numero lo
 * reserva aparte, fijo.
 */
export const MARCA_DE_NUMERO = '⁣'

/** Mayusculas y sin tildes, para comparar palabras. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleUpperCase('es')
}

/**
 * Si un servicio (o lugar) es de odontologia, que va en otra ala. "ODONTO" y
 * no la palabra entera: Salud Plus trae variantes ("ODONTOLOGIA PYM",
 * "ODONTOLOGICA"). PYM y CRONICOS sueltos son consulta externa.
 */
export function esDeOdontologia(servicio: string): boolean {
  return normalizar(servicio).includes('ODONTO')
}

/**
 * EL NUMERO DEL CONSULTORIO: el que traiga el nombre, venga como venga.
 *
 * Salud Plus no escribe siempre igual: "CONS 01", "CONSL 01 _CRONICOS",
 * "CONSULTORIO N° 5", "PEDIATRIA 1". Se normaliza (sin tildes, mayusculas,
 * `_ . - # °` a espacios) y se toma el unico grupo de digitos, sin ceros a la
 * izquierda. Los ordinales ("2DO PISO", "1ER PISO", "2°") no son numero de
 * consultorio y se descartan. Si el nombre es el "CONS N" de siempre, manda
 * ese numero ("CONS 01 SALA 2" -> 1). Si no, sin digitos o con dos numeros
 * distintos ("SALA 1 CAMA 2": ambiguo) no hay numero: lo pone el
 * administrador a mano (`Modulo.numero`).
 */
export function numeroDelNombre(nombre: string): number | null {
  const sinOrdinales = normalizar(nombre).replace(ORDINAL, ' ')
  const deSiempre = PATRON.exec(sinOrdinales)
  if (deSiempre) return positivo(Number(deSiempre[1]))
  const numeros = new Set((sinOrdinales.replace(/[_.\-#°º–]/g, ' ').match(/\d+/g) ?? []).map(Number))
  if (numeros.size !== 1) return null
  const [numero] = numeros
  return positivo(numero)
}

/** "2DO", "1ER", "3RA", "4TO", "2°", "PISO 2", "PLANTA 1": un piso o un orden, no un consultorio. */
const ORDINAL = /\d+\s*(?:°|º|ER|RO|RA|DO|DA|TO|TA|MO|MA|NO|NA|VO|VA)(?![A-Z0-9])|\b(?:PISO|PLANTA)\s*\d+/g

function positivo(numero: number): number | null {
  return numero > 0 ? numero : null
}

/** El numero que se muestra: el puesto a mano manda siempre; si no, el del nombre. */
export function numeroEfectivo(modulo: { nombre: string; numero?: number | null }): number | null {
  return modulo.numero ?? numeroDelNombre(modulo.nombre)
}

/** Como lo lee el medico en su pantalla: "Consultorio N", o el nombre si no hay numero. */
export function rotuloDeConsultorio(modulo: { nombre: string; numero?: number | null }): string {
  const numero = numeroEfectivo(modulo)
  return numero === null ? modulo.nombre : `Consultorio ${numero}`
}

export interface PartesDeConsultorio {
  /** Donde es: el servicio y lo que el nombre agrega ("ODONTOLOGIA PYM"), o el nombre si no es "CONS N". */
  lugar: string
  /** El numero del consultorio, o null si el nombre no lo trae. */
  numero: string | null
}

/**
 * "C. EXT." u "ODONT.": el Backend manda el servicio con su abreviatura
 * (SPEC-22). En la franja no va: el nombre ya dice "CONSULTA EXTERNA" y salia
 * "C. EXT. CONSULTA EXTERNA 1".
 */
function esAbreviado(servicio: string): boolean {
  const palabras = servicio.trim().split(/\s+/)
  return palabras.every((palabra) => palabra.length > 1 && palabra.endsWith('.'))
}

/**
 * `numeroResuelto` es el que manda el servidor (ver `numeroEfectivo`); sin el,
 * se lee del nombre con la misma regla.
 */
export function partesDeConsultorio(nombre: string, servicio: string, numeroResuelto?: number | null): PartesDeConsultorio {
  const numeroDelModulo = numeroResuelto ?? numeroDelNombre(nombre)
  if (numeroDelModulo === null) return { lugar: nombre, numero: null }
  const numero = String(numeroDelModulo)
  const partes = PATRON.exec(nombre)
  const delServicio = esAbreviado(servicio) ? '' : normalizar(servicio).trim()
  // Un nombre con otra forma ("CONSL 01 _CRONICOS"): en la sala va el servicio
  // y el numero, que es lo que el paciente busca en la puerta.
  if (!partes) return { lugar: delServicio || 'CONSULTORIO', numero }

  const [, , resto] = partes
  const palabrasDelServicio = new Set(delServicio.split(/\s+/).filter(Boolean))
  const extra = normalizar(resto)
    .split(/\s+/)
    .filter((palabra) => palabra && !palabrasDelServicio.has(palabra))
    .join(' ')

  return { lugar: [delServicio, extra].filter(Boolean).join(' ') || 'CONSULTORIO', numero }
}

/**
 * Lo que dice la franja azul de la cartelera: el nombre en la pantalla si
 * tiene; si no, el lugar y el numero ("CONSULTA EXTERNA 2"), o el nombre tal
 * cual si no hay numero ("Obstetricia"). Es el mismo orden del Backend.
 */
export function rotuloEnElTelevisor({
  nombre,
  servicio,
  numero: resuelto,
  nombreEnPantalla,
}: {
  nombre: string
  servicio: string
  numero?: number | null
  nombreEnPantalla?: string | null
}): string {
  if (nombreEnPantalla) return nombreEnPantalla
  const { lugar, numero } = partesDeConsultorio(nombre, servicio, resuelto)
  return numero === null ? lugar : `${lugar} ${numero}`
}

export interface ModuloEnPantalla {
  nombre: string
  servicio: string
  /** Ya resuelto en el servidor (`numeroEfectivo`). */
  numero?: number | null
  /** Servicio de fila compartida, o modulo sin servicio. */
  esVentanilla?: boolean
}

/**
 * El nombre corto para la CUADRICULA, que ya agrupa por servicio bajo su
 * titulo: "CONSULTORIO 2" (y lo que distinga, "CONSULTORIO 3 · PYM"). Una
 * ventanilla no es un consultorio: "VENTANILLA N", o su nombre si no hay numero.
 */
export function nombreDeConsultorioEnPantalla({ nombre, servicio, numero: numeroResuelto, esVentanilla }: ModuloEnPantalla): string {
  if (esVentanilla || normalizar(nombre).trim().startsWith('VENTANILLA')) {
    const deVentanilla = numeroResuelto ?? numeroDelNombre(nombre)
    return deVentanilla === null ? nombre : `VENTANILLA ${deVentanilla}`
  }
  const { numero, lugar } = partesDeConsultorio(nombre, servicio, numeroResuelto)
  if (numero === null) return nombre
  const extra = lugar.replace(normalizar(servicio).trim(), '').trim()
  return extra ? `CONSULTORIO ${numero} · ${extra}` : `CONSULTORIO ${numero}`
}

/** Parte `moduloNombre` de la cartelera en lugar y numero (ver `MARCA_DE_NUMERO`). */
export function leerLugarYNumero(moduloNombre: string): PartesDeConsultorio {
  const corte = moduloNombre.indexOf(MARCA_DE_NUMERO)
  if (corte < 0) return { lugar: moduloNombre, numero: null }
  return { lugar: moduloNombre.slice(0, corte), numero: moduloNombre.slice(corte + MARCA_DE_NUMERO.length) }
}

/** Las casillas con el consultorio como se lee en el televisor, segun el diseño. */
export function conNombresDePantalla<
  T extends { moduloNombre: string; servicioNombre: string; moduloNumero?: number | null; esVentanilla?: boolean; esAdmision?: boolean },
>(casillas: T[], diseno: 'cartelera' | 'cuadricula'): T[] {
  return casillas.map((c) => {
    // Un puesto de admision (SPEC-39) se lee tal cual: "Puesto 1".
    if (c.esAdmision) return c
    // El servidor ya dijo que no lleva numero: el nombre va tal cual, aunque
    // traiga una cifra ("Rayos X 2" puesto como nombre en la pantalla).
    if (c.moduloNumero === null) return c
    if (diseno === 'cuadricula') {
      const enPantalla = { nombre: c.moduloNombre, servicio: c.servicioNombre, numero: c.moduloNumero, esVentanilla: c.esVentanilla }
      return { ...c, moduloNombre: nombreDeConsultorioEnPantalla(enPantalla) }
    }
    const { lugar, numero } = partesDeConsultorio(c.moduloNombre, c.servicioNombre, c.moduloNumero)
    return { ...c, moduloNombre: numero ? `${lugar}${MARCA_DE_NUMERO}${numero}` : lugar }
  })
}

/**
 * Lo que se guarda del campo "Numero en pantalla". Vacio, o igual al que ya
 * se lee del nombre, no fija nada (sigue mandando el nombre: si Salud Plus lo
 * renombra, el numero lo sigue); otro entero de 1 a 999 queda puesto a mano.
 */
export function numeroDelFormulario(texto: string, nombre: string): { numero: number | null } | { error: string } {
  const limpio = texto.trim()
  if (!limpio) return { numero: null }
  if (!/^\d{1,3}$/.test(limpio) || Number(limpio) < 1) return { error: 'El número va de 1 a 999.' }
  const numero = Number(limpio)
  return { numero: numero === numeroDelNombre(nombre) ? null : numero }
}

export const LARGO_MAXIMO_EN_PANTALLA = 40

/** Lo que se guarda del campo "Nombre en la pantalla", con las reglas y los mensajes del Backend. Vacio = quitarlo. */
export function nombreEnPantallaDelFormulario(texto: string): { nombre: string | null } | { error: string } {
  const limpio = texto.trim().replace(/\s+/g, ' ')
  if (!limpio) return { nombre: null }
  if (limpio.length > LARGO_MAXIMO_EN_PANTALLA) return { error: `El nombre en la pantalla no puede superar ${LARGO_MAXIMO_EN_PANTALLA} caracteres.` }
  if (!/\p{L}/u.test(limpio)) return { error: 'El nombre en la pantalla debe tener al menos una letra.' }
  return { nombre: limpio }
}

interface ConsultorioVisible {
  id?: string
  nombre: string
  activo: boolean
  servicioId?: string | null
  numero?: number | null
  nombreEnPantalla?: string | null
}

/**
 * Otro consultorio activo que el paciente veria igual: el mismo nombre en
 * cualquier servicio, o el mismo numero en el mismo servicio. Solo se avisa.
 */
export function consultorioQueSeConfunde<T extends ConsultorioVisible>(uno: Omit<ConsultorioVisible, 'activo'>, todos: readonly T[]): T | null {
  const nombreVisible = (m: Omit<ConsultorioVisible, 'activo'>) =>
    m.nombreEnPantalla || (numeroEfectivo(m) === null ? m.nombre : null)
  const nombre = nombreVisible(uno)
  return (
    todos.find((otro) => {
      if (!otro.activo || (uno.id !== undefined && otro.id === uno.id)) return false
      const suNombre = nombreVisible(otro)
      if (nombre !== null || suNombre !== null) {
        return nombre !== null && suNombre !== null && normalizar(nombre).trim() === normalizar(suNombre).trim()
      }
      return (otro.servicioId ?? '') === (uno.servicioId ?? '') && numeroEfectivo(otro) === numeroEfectivo(uno)
    }) ?? null
  )
}

/** Los consultorios en uso (activos y de servicio activo) que no tienen numero ni nombre para la pantalla. */
export function consultoriosSinNumero<
  T extends { nombre: string; activo: boolean; servicioId?: string | null; numero?: number | null; nombreEnPantalla?: string | null },
>(
  modulos: readonly T[],
  serviciosActivos: ReadonlySet<string>,
): T[] {
  return modulos.filter(
    (modulo) =>
      modulo.activo && !modulo.nombreEnPantalla && (!modulo.servicioId || serviciosActivos.has(modulo.servicioId)) && numeroEfectivo(modulo) === null,
  )
}

export interface NumeroRepetido {
  numero: number
  servicioId: string | null
  nombres: string[]
}

/**
 * Consultorios activos del mismo servicio con el mismo numero efectivo. Solo
 * se avisa, no se bloquea: el paciente veria dos "Consultorio 1" y no sabria a
 * cual entrar, pero puede ser un salon con dos puertas a proposito. Con nombre
 * en la pantalla no cuenta: el paciente no ve su numero.
 */
export function numerosRepetidos(
  modulos: readonly { nombre: string; activo: boolean; servicioId?: string | null; numero?: number | null; nombreEnPantalla?: string | null }[],
): NumeroRepetido[] {
  const porClave = new Map<string, NumeroRepetido>()
  for (const modulo of modulos) {
    const numero = modulo.activo && !modulo.nombreEnPantalla ? numeroEfectivo(modulo) : null
    if (numero === null) continue
    const clave = `${modulo.servicioId ?? ''}|${numero}`
    const grupo = porClave.get(clave) ?? { numero, servicioId: modulo.servicioId ?? null, nombres: [] }
    grupo.nombres.push(modulo.nombre)
    porClave.set(clave, grupo)
  }
  return [...porClave.values()].filter((grupo) => grupo.nombres.length > 1)
}
