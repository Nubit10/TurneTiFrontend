/**
 * El motor de la simulacion de la sala (SPEC-62): llegan personas, se llaman por
 * orden de llegada y cada llamado ocupa un consultorio o una ventanilla hasta
 * que ese mismo puesto llama a otra.
 *
 * Puro y sin azar: con los mismos ajustes y el mismo tiempo sale siempre lo
 * mismo. Quien lo usa pone el reloj, pinta las casillas y hace sonar los
 * llamados. Los ajustes se pueden cambiar entre un paso y otro, sin reiniciar.
 *
 * Pruebas en `tests/simulacion.test.mjs`.
 */
import type { CasillaPantalla } from '@/lib/turnos/types'
import type { Persona, Sala } from './sala'

export interface Ritmo {
  segundosEntreLlamados: number
  /** Cuantos puestos llaman en la misma tanda. */
  llamadosALaVez: number
  segundosEntreLlegadas: number
  /** Uno de cada cinco llamados repite el ultimo, como cuando la persona no llega. */
  repetirAlQueNoLlega: boolean
}

interface Atencion {
  turnoId: string
  persona: Persona
  /** Milisegundos desde que empezo la simulacion. */
  llamadoEn: number
  vecesLlamado: number
}

export interface EstadoDeLaSimulacion {
  /** Lo que lleva corriendo, sin contar las pausas. */
  ms: number
  proximaLlegada: number
  proximoLlamado: number
  llegaron: number
  /** Personas distintas llamadas: tambien es a quien le toca ahora. */
  llamadas: number
  repetidos: number
  /** Los puestos llaman por turnos. */
  siguientePuesto: number
  /** El que llamo de ultimo: es el que se repite. */
  ultimoPuesto: string | null
  atenciones: Readonly<Record<string, Atencion>>
}

/** Las que ya esperan cuando se abre la sala, para que el primer llamado salga en el acto. */
const ESPERANDO_AL_ABRIR = 6
const CADA_CUANTOS_SE_REPITE = 5
/**
 * Lo mas que avanza un paso. Una pestaña escondida o un equipo suspendido
 * vuelven con minutos de golpe: sin tope, saldrian cien llamados a la vez.
 */
export const MS_MAXIMOS_POR_PASO = 2000

export const SALA_RECIEN_ABIERTA: EstadoDeLaSimulacion = {
  ms: 0,
  proximaLlegada: 0,
  proximoLlamado: 0,
  llegaron: ESPERANDO_AL_ABRIR,
  llamadas: 0,
  repetidos: 0,
  siguientePuesto: 0,
  ultimoPuesto: null,
  atenciones: {},
}

export const enEspera = (estado: EstadoDeLaSimulacion): number => estado.llegaron - estado.llamadas

export interface Paso {
  estado: EstadoDeLaSimulacion
  /** Los puestos que llamaron en este paso, en orden. */
  llamaron: string[]
}

/** Un llamado: el siguiente de la fila o, si toca, el ultimo otra vez. Sin nadie esperando no pasa nada. */
export function llamarAUno(estado: EstadoDeLaSimulacion, sala: Sala, ritmo: Pick<Ritmo, 'repetirAlQueNoLlega'>, enMs = estado.ms): Paso {
  const hechos = estado.llamadas + estado.repetidos
  const ultimo = estado.ultimoPuesto
  const aRepetir = ultimo !== null && sala.puestos.some((p) => p.moduloId === ultimo) ? estado.atenciones[ultimo] : undefined
  if (ritmo.repetirAlQueNoLlega && ultimo && aRepetir && hechos % CADA_CUANTOS_SE_REPITE === CADA_CUANTOS_SE_REPITE - 1) {
    const otraVez = { ...aRepetir, llamadoEn: enMs, vecesLlamado: aRepetir.vecesLlamado + 1 }
    return { estado: { ...estado, repetidos: estado.repetidos + 1, atenciones: { ...estado.atenciones, [ultimo]: otraVez } }, llamaron: [ultimo] }
  }
  if (enEspera(estado) <= 0 || sala.puestos.length === 0) return { estado, llamaron: [] }

  const turno = estado.siguientePuesto % sala.puestos.length
  const puesto = sala.puestos[turno].moduloId
  const atencion: Atencion = {
    turnoId: `simulado-${estado.llamadas + 1}`,
    persona: sala.personas[estado.llamadas % sala.personas.length],
    llamadoEn: enMs,
    vecesLlamado: 1,
  }
  return {
    estado: { ...estado, llamadas: estado.llamadas + 1, siguientePuesto: turno + 1, ultimoPuesto: puesto, atenciones: { ...estado.atenciones, [puesto]: atencion } },
    llamaron: [puesto],
  }
}

/** Una tanda: varios a la vez, pero nunca dos veces el mismo puesto. */
function tanda(estado: EstadoDeLaSimulacion, sala: Sala, ritmo: Ritmo, enMs: number): Paso {
  let actual = estado
  const llamaron: string[] = []
  const cuantos = Math.min(Math.max(1, ritmo.llamadosALaVez), sala.puestos.length)
  for (let i = 0; i < cuantos; i++) {
    // Un milisegundo entre uno y otro: la cartelera los ordena por hora.
    const paso = llamarAUno(actual, sala, i === 0 ? ritmo : { repetirAlQueNoLlega: false }, enMs + i)
    actual = paso.estado
    llamaron.push(...paso.llamaron)
  }
  return { estado: actual, llamaron }
}

export function avanzar(estado: EstadoDeLaSimulacion, msDeMas: number, sala: Sala, ritmo: Ritmo): Paso {
  const entreLlamados = Math.max(1, ritmo.segundosEntreLlamados) * 1000
  const entreLlegadas = Math.max(1, ritmo.segundosEntreLlegadas) * 1000
  const hasta = estado.ms + Math.min(Math.max(0, msDeMas), MS_MAXIMOS_POR_PASO)
  let actual: EstadoDeLaSimulacion = {
    ...estado,
    // Si se acelera el ritmo, lo siguiente no espera lo que faltaba con el de antes.
    proximaLlegada: Math.min(estado.proximaLlegada, estado.ms + entreLlegadas),
    proximoLlamado: Math.min(estado.proximoLlamado, estado.ms + entreLlamados),
  }
  const llamaron: string[] = []
  while (Math.min(actual.proximaLlegada, actual.proximoLlamado) <= hasta) {
    if (actual.proximaLlegada <= actual.proximoLlamado) {
      actual = { ...actual, llegaron: actual.llegaron + 1, proximaLlegada: actual.proximaLlegada + entreLlegadas }
      continue
    }
    const cuando = actual.proximoLlamado
    const paso = tanda(actual, sala, ritmo, cuando)
    actual = { ...paso.estado, proximoLlamado: cuando + entreLlamados }
    llamaron.push(...paso.llamaron)
  }
  return { estado: { ...actual, ms: hasta }, llamaron }
}

/** Lo que pinta la cartelera: cada puesto de la sala con quien atiende, o libre. */
export function casillasDeLaSala(estado: EstadoDeLaSimulacion, sala: Sala, empezoEn: number): CasillaPantalla[] {
  return sala.puestos.map((puesto) => {
    const atencion = estado.atenciones[puesto.moduloId]
    if (!atencion) return puesto
    return {
      ...puesto,
      turnoId: atencion.turnoId,
      nombrePaciente: atencion.persona.nombre,
      documentoParcial: atencion.persona.documentoParcial,
      horaLlamado: new Date(empezoEn + atencion.llamadoEn).toISOString(),
      vecesLlamado: atencion.vecesLlamado,
    }
  })
}
