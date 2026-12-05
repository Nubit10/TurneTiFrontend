/**
 * LA ULTIMA CARTELERA, GUARDADA EN EL TELEVISOR PARA CUANDO NO HAY INTERNET.
 *
 * Un televisor que arranca sin red (corte de luz, el wifi tarda en volver) se
 * quedaba en blanco hasta reconectar. Ahora pinta lo ultimo que vio, y en
 * cuanto vuelve la conexion lo reemplaza el estado real.
 *
 * SIN UN SOLO DATO DEL PACIENTE (requerimiento secc. 17). Lo guardado vive en
 * el almacenamiento del navegador del televisor, fuera del servidor: se quitan
 * el nombre y los digitos del documento, y la cartelera de respaldo muestra el
 * TURNO en lugar de las columnas personales. Solo numeros y consultorios.
 *
 * SOLO DE HOY (dia de Colombia). La de ayer no se muestra: serian los turnos
 * de otra jornada presentados como si fueran los de ahora.
 *
 * SOLO DEL HOSPITAL REAL. La demostracion no guarda ni lee nada aqui: una sala
 * real nunca puede arrancar mostrando pacientes de mentira.
 *
 * Sin React ni navegador: el almacenamiento llega inyectado, para probarlo.
 */
import { z } from 'zod'
import { CAMPOS, normalizarAbreviaturas, normalizarColumnas, type ColumnaCartelera } from './columnas-cartelera'
import { diaColombia } from './tiempo'
import { esFondoValido } from './fondo-pantalla'
import type { CasillaPantalla, ConfiguracionSistema } from './types'

export const CLAVE_PANTALLA_SIN_RED = 'turnos-pantalla-sin-red'

/** Lo minimo del almacenamiento del navegador (`localStorage`). */
export interface Almacen {
  getItem(clave: string): string | null
  setItem(clave: string, valor: string): void
  removeItem(clave: string): void
}

/** Lo que la cartelera necesita de la configuracion para dibujarse. */
type Cartelera = Pick<ConfiguracionSistema, 'columnasCartelera' | 'abreviaturas' | 'mensajePie' | 'fondoPantalla'>

export interface PantallaGuardada {
  casillas: CasillaPantalla[]
  cartelera: Cartelera
  /** Cuando se guardo (ISO). */
  guardadaEn: string
}

const textoONulo = z.string().max(200).nullable().optional()

/** Solo los campos que no son del paciente: lo demas se descarta al leer. */
const casillaSchema = z.object({
  moduloId: z.string().max(100),
  puesto: z.string().max(200).optional(),
  moduloNombre: z.string().max(200),
  servicioId: z.string().max(100),
  servicioNombre: z.string().max(200),
  profesionalNombre: textoONulo,
  codigo: textoONulo,
  horaLlamado: textoONulo,
  vecesLlamado: z.number().int().nonnegative().optional(),
  siguienteCodigo: textoONulo,
})

const guardadaSchema = z.object({
  version: z.literal(1),
  guardadaEn: z.string().max(40),
  casillas: z.array(casillaSchema).max(200),
  cartelera: z.object({
    columnasCartelera: z.unknown(),
    abreviaturas: z.unknown(),
    mensajePie: z.string().max(500),
    fondoPantalla: z.string().max(300).refine(esFondoValido),
  }),
})

/** La casilla sin nombre ni documento del paciente. */
function sinPaciente(casilla: CasillaPantalla): CasillaPantalla {
  const { nombrePaciente: _nombre, documentoParcial: _documento, ...resto } = casilla
  return resto
}

/** Las columnas del administrador, sin las personales y con el turno a la vista. */
export function columnasSinDatosPersonales(columnas: unknown): ColumnaCartelera[] {
  const normalizadas = normalizarColumnas(columnas)
  const conTurno = normalizadas.some((c) => c.campo === 'turno')
    ? normalizadas
    : [{ campo: 'turno' as const, titulo: CAMPOS.turno.titulo, activa: true }, ...normalizadas]
  return conTurno.map((c) => ({ ...c, activa: c.campo === 'turno' || (c.activa && !CAMPOS[c.campo].datoPersonal) }))
}

/** Guarda la cartelera real, sin datos del paciente. Si no se puede, no pasa nada. */
export function guardarPantallaSinRed(
  almacen: Almacen,
  foto: { casillas: CasillaPantalla[]; configuracion: ConfiguracionSistema; ahora?: Date },
): void {
  const { columnasCartelera, abreviaturas, mensajePie, fondoPantalla } = foto.configuracion
  const guardada = {
    version: 1,
    guardadaEn: (foto.ahora ?? new Date()).toISOString(),
    casillas: foto.casillas.map(sinPaciente),
    cartelera: { columnasCartelera: columnasSinDatosPersonales(columnasCartelera), abreviaturas, mensajePie, fondoPantalla },
  }
  intentar(() => almacen.setItem(CLAVE_PANTALLA_SIN_RED, JSON.stringify(guardada)))
}

/** Lo guardado HOY, o null si no hay nada, es de otro dia o no se puede leer (y entonces se borra). */
export function leerPantallaSinRed(almacen: Almacen, ahora: Date = new Date()): PantallaGuardada | null {
  const texto = intentar(() => almacen.getItem(CLAVE_PANTALLA_SIN_RED)) ?? null
  if (!texto) return null
  const leida = guardadaSchema.safeParse(interpretar(texto))
  if (!leida.success || !esDeHoy(leida.data.guardadaEn, ahora)) {
    olvidarPantallaSinRed(almacen)
    return null
  }
  return aPantalla(leida.data)
}

export function olvidarPantallaSinRed(almacen: Almacen): void {
  intentar(() => almacen.removeItem(CLAVE_PANTALLA_SIN_RED))
}

function aPantalla(leida: z.infer<typeof guardadaSchema>): PantallaGuardada {
  const { cartelera } = leida
  return {
    casillas: leida.casillas,
    guardadaEn: leida.guardadaEn,
    cartelera: {
      columnasCartelera: columnasSinDatosPersonales(cartelera.columnasCartelera),
      abreviaturas: normalizarAbreviaturas(cartelera.abreviaturas),
      mensajePie: cartelera.mensajePie,
      fondoPantalla: cartelera.fondoPantalla,
    },
  }
}

function esDeHoy(guardadaEn: string, ahora: Date): boolean {
  const cuando = new Date(guardadaEn)
  return !Number.isNaN(cuando.getTime()) && diaColombia(cuando) === diaColombia(ahora)
}

function interpretar(texto: string): unknown {
  try {
    return JSON.parse(texto)
  } catch {
    return null
  }
}

/** El almacenamiento puede estar bloqueado, lleno o en modo privado: nunca rompe la pantalla. */
function intentar<T>(tarea: () => T): T | undefined {
  try {
    return tarea()
  } catch {
    return undefined
  }
}
