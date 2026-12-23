/**
 * La sala que se simula (SPEC-62): que consultorios y ventanillas hay y a que
 * personas se llama. Con «Los míos» manda lo del negocio y, si no alcanza, se
 * completa con inventados; con «Inventados», todo lo es.
 *
 * TypeScript puro: sin red ni React. Pruebas en `tests/simulacion.test.mjs`.
 */
import { numeroEfectivo } from '@/lib/turnos/nombre-consultorio'
import type { CasillaPantalla, Modulo } from '@/lib/turnos/types'

export const MAXIMO_DE_CONSULTORIOS = 14
export const MAXIMO_DE_VENTANILLAS = 3

export interface Persona {
  nombre: string
  /** Los cuatro ultimos digitos, como los manda el Backend. */
  documentoParcial: string | null
}

/** Lo del negocio que sirve para simular. Solo se lee. */
export interface DatosDelNegocio {
  /** Casillas libres, en el orden en que se muestran. */
  consultorios: CasillaPantalla[]
  ventanillas: CasillaPantalla[]
  personas: Persona[]
}

export const SIN_DATOS: DatosDelNegocio = { consultorios: [], ventanillas: [], personas: [] }

// --- Inventados ------------------------------------------------------------------------

const NOMBRES = ['Ana', 'Luis', 'María', 'José', 'Valentina', 'Pedro', 'Sofía', 'Carlos', 'Daniela', 'Miguel', 'Rosa', 'Andrés', 'Luz', 'Juan', 'Camila', 'Jorge', 'Elena', 'Iván', 'Paula', 'Óscar']
/** Uno por cada nombre de arriba, en su orden: «Ana Camila», «Luis David». */
const SEGUNDOS_NOMBRES = ['Camila', 'David', 'Alejandra', 'Gregorio', 'Isabel', 'Antonio', 'Margarita', 'Andrés', 'Fernanda', 'Ángel', 'Elena', 'Felipe', 'Marina', 'Sebastián', 'Andrea', 'Enrique', 'Patricia', 'Darío', 'Alexandra', 'Manuel']
const APELLIDOS = ['Torres', 'Pérez', 'Rodríguez', 'Hernández', 'Osorio', 'Díaz', 'Castañeda', 'Martínez', 'Patiño', 'Suárez', 'Montes', 'Ruiz', 'Arrieta', 'Gómez', 'Vargas', 'Mendoza', 'Castro']
const APELLIDOS_LARGOS = ['Monterrosa', 'Bustamante', 'de la Ossa', 'Villadiego', 'de la Hoz', 'Ballesteros', 'Contreras']
const MEDICOS = ['Ana Ruiz', 'Carlos de León', 'Sofía Parra', 'Miguel Rojas', 'Laura Vega', 'Juan Mora']
const ESPECIALIDADES = ['Medicina general', 'Pediatría', 'Medicina interna']
const PROGRAMAS = ['Crónicos', 'Control prenatal', 'Crecimiento y desarrollo']

/** Cuantas personas distintas hay para llamar: de sobra para que dos a la vista no se llamen igual. */
const PERSONAS_DE_LA_SALA = 60

/** Las listas tienen largos sin divisores comunes: no se repite un nombre hasta agotarlas. */
export function personaInventada(i: number, nombreLargo: boolean): Persona {
  const corto = `${NOMBRES[i % NOMBRES.length]} ${APELLIDOS[i % APELLIDOS.length]}`
  const largo = `${NOMBRES[i % NOMBRES.length]} ${SEGUNDOS_NOMBRES[i % SEGUNDOS_NOMBRES.length]} ${APELLIDOS[i % APELLIDOS.length]} ${APELLIDOS_LARGOS[i % APELLIDOS_LARGOS.length]}`
  return { nombre: nombreLargo ? largo : corto, documentoParcial: String(1000 + ((i * 37) % 9000)) }
}

const LIBRE = { turnoId: null, horaLlamado: null, vecesLlamado: 0 } as const

/** Uno de cada cinco es de odontologia, como en el hospital. */
function consultorioInventado(numero: number, i: number): CasillaPantalla {
  const odontologia = i % 5 === 4
  return {
    ...LIBRE,
    moduloId: `simulado-consultorio-${numero}`,
    moduloNombre: `Consultorio ${numero}`,
    moduloNumero: numero,
    servicioId: odontologia ? 'simulado-odontologia' : 'simulado-consulta',
    servicioNombre: odontologia ? 'Odontología' : 'Consulta externa',
    profesionalNombre: MEDICOS[i % MEDICOS.length],
    especialidad: ESPECIALIDADES[i % ESPECIALIDADES.length],
    programa: PROGRAMAS[i % PROGRAMAS.length],
  }
}

export function ventanillaDeAdmision(id: string, nombre: string, salaId: string): CasillaPantalla {
  return { ...LIBRE, moduloId: id, moduloNombre: nombre, moduloNumero: null, servicioId: 'admisiones', servicioNombre: 'Admisiones', esAdmision: true, salaId }
}

/** Los `cuantos` primeros numeros que nadie usa. */
function numerosLibres(cuantos: number, usados: ReadonlySet<number>): number[] {
  const libres: number[] = []
  for (let n = 1; libres.length < cuantos; n++) if (!usados.has(n)) libres.push(n)
  return libres
}

// --- Los del negocio ---------------------------------------------------------------------

/** Un consultorio como lo manda el Backend a la cartelera: con nombre en la pantalla, no lleva numero. */
export function consultorioDelNegocio(modulo: Modulo, servicio: string, medico: string | null): CasillaPantalla {
  return {
    ...LIBRE,
    moduloId: modulo.id,
    moduloNombre: modulo.nombreEnPantalla ?? modulo.nombre,
    moduloNumero: modulo.nombreEnPantalla ? null : numeroEfectivo(modulo),
    servicioId: modulo.servicioId ?? '',
    servicioNombre: servicio,
    profesionalNombre: medico,
  }
}

// --- La sala -------------------------------------------------------------------------------

export interface Sala {
  /** Todas libres: a quien atiende cada una lo lleva el motor. */
  puestos: CasillaPantalla[]
  personas: Persona[]
}

export interface ComoArmarLaSala {
  consultorios: number
  ventanillas: number
  nombresLargos: boolean
  datos: DatosDelNegocio
}

export function armarSala({ consultorios, ventanillas, nombresLargos, datos }: ComoArmarLaSala): Sala {
  const propios = datos.consultorios.slice(0, consultorios)
  const usados = new Set(propios.flatMap((c) => (typeof c.moduloNumero === 'number' ? [c.moduloNumero] : [])))
  const inventados = numerosLibres(consultorios - propios.length, usados).map((numero, i) => consultorioInventado(numero, propios.length + i))

  const deAdmision = datos.ventanillas.slice(0, ventanillas)
  for (let n = deAdmision.length + 1; n <= ventanillas; n++) deAdmision.push(ventanillaDeAdmision(`simulada-ventanilla-${n}`, `Ventanilla ${n}`, 'simulada'))

  // «Nombres largos» es para ver si caben: van solo los inventados.
  const conocidas = nombresLargos ? [] : datos.personas
  const personas = [...conocidas]
  for (let i = 0; personas.length < PERSONAS_DE_LA_SALA; i++) personas.push(personaInventada(i, nombresLargos))
  return { puestos: [...propios, ...inventados, ...deAdmision], personas }
}
