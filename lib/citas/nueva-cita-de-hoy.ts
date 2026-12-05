/**
 * "Nueva cita" desde la cabecera de Citas: el paciente que se presenta en el
 * mostrador y se le da cita para HOY, sin buscar la tarjeta de su medico.
 *
 * TODO SALE DEL HORARIO DE HOY YA CARGADO. Mientras se escribe la cedula o el
 * nombre del medico no se pide nada al servidor: la fila del mostrador no
 * espera a la red por cada tecla. El servidor sigue teniendo la ultima palabra
 * al guardar (`POST /api/turnos/agenda`).
 *
 * LOS MEDICOS SON LAS COLUMNAS DEL DIA. El servidor manda una columna por cada
 * medico activo que atiende la jornada, tenga o no citas (ver
 * `agenda-del-dia.ts`); los consultorios y servicios desactivados no vienen.
 */
import { normalizarDocumento } from '@/lib/turnos/documento'
import { rotuloDeLoQueAtiende } from '@/lib/catalogo-del-medico/lo-que-atiende'
import { franjasLibresDeLaTarjeta, horasOcupadasDelDoctor, problemaConLaHora } from '@/lib/citas/cita-a-mano'
import { horaEn12 } from '@/lib/turnos/tiempo'
import type { BloqueHorario, CitaEnHorario, ColumnaHorario, HorarioDia } from '@/lib/turnos/types'

type Jornada = BloqueHorario['jornada']

/** Un medico que se puede elegir hoy, con las jornadas en que atiende. */
export type MedicoDelDia = Pick<ColumnaHorario, 'profesionalId' | 'profesionalNombre' | 'servicioNombre' | 'moduloNombre' | 'atiende'> & {
  jornadas: Jornada[]
}

/** Una cita del dia con su medico, para mostrarla junto al paciente. */
export type CitaConMedico = CitaEnHorario & { profesionalNombre: string; moduloNombre: string | null }

type BloqueConColumnas = Pick<BloqueHorario, 'jornada' | 'columnas'>

function agregarColumna(medicos: Map<string, MedicoDelDia>, columna: ColumnaHorario, jornada: Jornada) {
  const yaEsta = medicos.get(columna.profesionalId)
  if (yaEsta) yaEsta.jornadas.push(jornada)
  else medicos.set(columna.profesionalId, { ...datosDelMedico(columna), jornadas: [jornada] })
}

function datosDelMedico({ profesionalId, profesionalNombre, servicioNombre, moduloNombre, atiende }: ColumnaHorario) {
  return { profesionalId, profesionalNombre, servicioNombre, moduloNombre, atiende }
}

/** Los medicos del dia en el orden del catalogo; el de dia completo, una sola vez. */
export function medicosDelDia(bloques: readonly BloqueConColumnas[]): MedicoDelDia[] {
  const medicos = new Map<string, MedicoDelDia>()
  for (const bloque of bloques) bloque.columnas.forEach((columna) => agregarColumna(medicos, columna, bloque.jornada))
  return [...medicos.values()]
}

/** Texto comparable: sin tildes ni mayusculas ("angel" encuentra "ÁNGEL"). */
function comparable(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es').trim()
}

// Tambien por consultorio, servicio y lo que atiende: en el mostrador se sabe
// "es el de odontologia" o "el de pediatria" antes que el apellido del medico.
function textoDeBusqueda(medico: MedicoDelDia): string {
  return comparable(`${medico.profesionalNombre} ${medico.moduloNombre ?? ''} ${medico.servicioNombre} ${rotuloDeLoQueAtiende(medico.atiende)}`)
}

/**
 * "Consultorio 3 · Pediatría" (o "· Consulta general"), o solo lo que atiende
 * si aun no tiene consultorio. El consultorio va tal cual lo pinta la tarjeta
 * del medico, para que se reconozca igual en los dos sitios.
 */
export function lugarDelMedico(medico: Pick<MedicoDelDia, 'moduloNombre' | 'atiende'>): string {
  const atiende = rotuloDeLoQueAtiende(medico.atiende)
  return medico.moduloNombre ? `${medico.moduloNombre} · ${atiende}` : atiende
}

/** Los medicos que contienen lo escrito. Sin texto, todos. */
export function medicosQueCoinciden(medicos: readonly MedicoDelDia[], texto: string): MedicoDelDia[] {
  const buscado = comparable(texto)
  return medicos.filter((medico) => textoDeBusqueda(medico).includes(buscado))
}

/** Todas las citas del dia: las de las dos jornadas y las que no tienen columna. */
export function citasDelHorario(horario: Pick<HorarioDia, 'bloques' | 'fueraDeHorario'>): CitaEnHorario[] {
  return [...horario.bloques.flatMap((bloque) => Object.values(bloque.citas).flat()), ...horario.fueraDeHorario]
}

/** Cada cita con el nombre y el consultorio de su medico (o "Doctor sin columna"). */
export function conSuMedico(horario: Pick<HorarioDia, 'bloques'>, citas: readonly CitaEnHorario[]): CitaConMedico[] {
  const medicos = new Map(horario.bloques.flatMap((b) => b.columnas).map((c) => [c.profesionalId, c] as const))
  return citas.map((cita) => {
    const medico = medicos.get(cita.profesionalId)
    return { ...cita, profesionalNombre: medico?.profesionalNombre ?? 'Doctor sin columna', moduloNombre: medico?.moduloNombre ?? null }
  })
}

/** El minimo que exige el servidor para agendar: con menos, cualquier cedula "coincide". */
const MINIMO_DE_DOCUMENTO = 4

/**
 * Las citas de HOY de ese documento, no canceladas, en orden de hora.
 *
 * Por documento EXACTO (normalizado igual que el servidor: "1.067.890.123" es
 * "1067890123"), no por parecido: aqui se decide si el paciente que esta
 * delante ya tiene cita, y uno parecido es otra persona.
 */
export function citasDeHoyDelDocumento(horario: Pick<HorarioDia, 'bloques' | 'fueraDeHorario'>, documento: string): CitaConMedico[] {
  const buscado = normalizarDocumento(documento)
  if (buscado.length < MINIMO_DE_DOCUMENTO) return []
  const delPaciente = citasDelHorario(horario).filter(
    (cita) => cita.estado !== 'CANCELADA' && normalizarDocumento(cita.documentoPaciente) === buscado,
  )
  return conSuMedico(horario, delPaciente).sort((a, b) => a.horaCita.localeCompare(b.horaCita))
}

/**
 * El nombre del paciente si ya se sabe por una cita suya de hoy, o `null`.
 * No hay otra fuente: el sistema no guarda un padron de pacientes.
 */
export function nombreConocidoDelPaciente(citas: readonly Pick<CitaEnHorario, 'nombrePaciente'>[]): string | null {
  return citas[0]?.nombrePaciente ?? null
}

/**
 * El nombre del formulario y la cedula (normalizada) de cuya cita de hoy se
 * completo; `null` si nadie lo completo: lo escribio el operador.
 */
export type NombreDelPaciente = { nombre: string; deDocumento: string | null }

const SIN_NOMBRE: NombreDelPaciente = { nombre: '', deDocumento: null }

/**
 * El nombre tras escribir la cedula. El completado desde una cita NO
 * sobrevive a otra cedula, aunque se haya retocado: la voz del llamado dice
 * ese nombre en la sala, y seria el de otra persona. El escrito a mano se
 * respeta. `citasDeHoy` son las de la cedula nueva.
 */
export function nombreTrasCambiarDocumento(
  actual: NombreDelPaciente,
  documento: string,
  citasDeHoy: readonly Pick<CitaEnHorario, 'nombrePaciente'>[],
): NombreDelPaciente {
  const escritoAMano = actual.deDocumento === null && actual.nombre !== ''
  const cedula = normalizarDocumento(documento)
  if (escritoAMano || actual.deDocumento === cedula) return actual
  const conocido = nombreConocidoDelPaciente(citasDeHoy)
  return conocido ? { nombre: conocido, deDocumento: cedula } : SIN_NOMBRE
}

/**
 * La cita de hoy que el paciente ya tiene con ese medico, o `null`. Solo se
 * AVISA: el servidor permite una segunda cita, y quien esta en el mostrador
 * sabe si es un error o una segunda consulta.
 */
export function citaConElMismoMedico<C extends Pick<CitaEnHorario, 'profesionalId'>>(citas: readonly C[], profesionalId: string | null): C | null {
  return citas.find((cita) => cita.profesionalId === profesionalId) ?? null
}

type BloqueParaProponer =Pick<BloqueHorario, 'jornada' | 'desde' | 'hasta' | 'filas' | 'citas' | 'columnas'>

/** De que medico y desde que hora de hoy ("HH:MM", la actual) se pregunta. */
type ConsultaDeHora<B> = { bloques: readonly B[]; profesionalId: string; desde: string }

/** Las jornadas de hoy en que el medico tiene columna, es decir, en que atiende. */
export function bloquesDelMedico<B extends BloqueConColumnas>(bloques: readonly B[], profesionalId: string): B[] {
  return bloques.filter((bloque) => bloque.columnas.some((columna) => columna.profesionalId === profesionalId))
}

/**
 * La primera franja libre del medico desde `desde` (la hora actual), en
 * cualquiera de sus jornadas, o `null` si ya no le queda ninguna hoy.
 */
export function proximaFranjaLibre({ bloques, profesionalId, desde }: ConsultaDeHora<BloqueParaProponer>): { hora: string; jornada: Jornada } | null {
  for (const bloque of bloquesDelMedico(bloques, profesionalId)) {
    const hora = primeraFranjaDelBloque(bloque, profesionalId, desde)
    if (hora) return { hora, jornada: bloque.jornada }
  }
  return null
}

function primeraFranjaDelBloque(bloque: BloqueParaProponer, profesionalId: string, desde: string): string | null {
  return franjasLibresDeLaTarjeta({ bloque, profesionalId, horaDeCorte: desde })[0] ?? null
}

/**
 * La primera franja libre del medico en ESA jornada desde `desde`, o `null`
 * si no le queda ninguna (o no atiende en ella). Es la hora que se pone al
 * tocar "Mañana" o "Tarde": el selector sigue a la hora escrita
 * (`opcionesDelSelectorDeHora`), y sin cambiarla el boton no haria nada.
 */
export function primeraFranjaDeLaJornada(consulta: ConsultaDeHora<BloqueParaProponer> & { jornada: Jornada }): string | null {
  const bloque = bloquesDelMedico(consulta.bloques, consulta.profesionalId).find((b) => b.jornada === consulta.jornada)
  return bloque ? primeraFranjaDelBloque(bloque, consulta.profesionalId, consulta.desde) : null
}

type RangoDeJornada = Pick<BloqueHorario, 'jornada' | 'desde' | 'hasta'>

/** Una jornada del medico entre las que se elige, y si a la hora actual ya termino. */
export type JornadaParaElegir = RangoDeJornada & { termino: boolean }

/** Las jornadas de hoy del medico, en orden: con dos se elige entre ellas; con una, solo se muestra. */
export function jornadasParaElegir({ bloques, profesionalId, desde }: ConsultaDeHora<BloqueConColumnas & RangoDeJornada>): JornadaParaElegir[] {
  return bloquesDelMedico(bloques, profesionalId).map(({ jornada, desde: inicio, hasta }) => ({ jornada, desde: inicio, hasta, termino: desde >= hasta }))
}

/**
 * La jornada que se marca: la de la hora escrita si cae en una del medico (quien
 * escribe "15:30" estando en la mañana queda en la tarde), y si no, la elegida.
 */
export function jornadaActiva({ hora, jornadas, elegida }: { hora: string; jornadas: readonly RangoDeJornada[]; elegida: Jornada }): Jornada {
  return jornadaDeLaHora(jornadas, hora)?.jornada ?? elegida
}

/**
 * En que jornada del medico se abre el selector de hora: la primera suya que
 * no ha terminado, o la ultima si ya terminaron todas (el paciente que llega
 * tarde se agenda igual). `null` si el medico no atiende hoy.
 */
export function jornadaParaElegirHora({
  bloques,
  profesionalId,
  desde,
}: ConsultaDeHora<BloqueConColumnas & Pick<BloqueHorario, 'hasta'>>): Jornada | null {
  const suyos = bloquesDelMedico(bloques, profesionalId)
  return (suyos.find((bloque) => desde < bloque.hasta) ?? suyos.at(-1))?.jornada ?? null
}

export const NOMBRE_DE_JORNADA: Record<Jornada, string> = { MANANA: 'la mañana', TARDE: 'la tarde' }

type BloqueParaValidar = Pick<BloqueHorario, 'jornada' | 'desde' | 'hasta' | 'citas' | 'columnas'>

function jornadaDeLaHora<B extends RangoDeJornada>(bloques: readonly B[], hora: string): B | null {
  return bloques.find((bloque) => hora >= bloque.desde && hora < bloque.hasta) ?? null
}

function avisoDeJornadaAjena(doctor: string, jornada: Jornada, suyos: readonly BloqueParaValidar[]): string {
  const rangos = suyos.map((bloque) => `${horaEn12(bloque.desde)} a ${horaEn12(bloque.hasta)}`).join(' o de ')
  // Sin punto final: el rango ya termina en "a. m." o "p. m.".
  return `${doctor} no atiende hoy en ${NOMBRE_DE_JORNADA[jornada]}. Elige una hora de ${rangos}`
}

/**
 * Lo mismo que `problemaConLaHora` y, ademas, si la hora cae en una jornada
 * en la que ese medico no atiende hoy: el servidor tambien lo rechaza, y en la
 * tarjeta no pasa porque solo se abre desde la jornada del medico.
 */
export function problemaConLaHoraDelMedico(
  hora: string,
  opciones: { bloques: readonly BloqueParaValidar[]; profesionalId: string; doctor: string },
): string | null {
  const { bloques, profesionalId, doctor } = opciones
  const ocupadas = horasOcupadasDelDoctor([...bloques], profesionalId)
  const problema = problemaConLaHora(hora, { bloques: [...bloques], ocupadas, doctor })
  if (problema) return problema
  const jornada = jornadaDeLaHora(bloques, hora)
  const suyos = bloquesDelMedico(bloques, profesionalId)
  const esDeSuJornada = !jornada || suyos.length === 0 || suyos.includes(jornada)
  return esDeSuJornada ? null : avisoDeJornadaAjena(doctor, jornada.jornada, suyos)
}
