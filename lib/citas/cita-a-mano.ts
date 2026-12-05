/**
 * La cita que el operador agenda a mano desde la tarjeta de un doctor.
 *
 * LA FECHA VIAJA CON LA CELDA. Se fija al abrir la franja y no se vuelve a
 * leer del selector al guardar: el selector sigue a "hoy" y a medianoche pasa
 * solo al dia siguiente, asi que con el modal abierto a esa hora la cita caia
 * en un dia que el operador no habia elegido.
 *
 * LA HORA SI SE PUEDE CAMBIAR dentro del modal. Decision del hospital: se
 * agenda a cualquier minuto dentro de la jornada (las 10:05 tambien), y las
 * franjas sugeridas son solo atajos para no escribirla. Cambiarla no toca la
 * fecha fijada.
 */
import { avisoFueraDeJornada, horaEn12, jornadaParaAgendar, type RangosDeJornada } from '@/lib/turnos/tiempo'
import type { BloqueHorario, FilaHorario } from '@/lib/turnos/types'

/** La franja elegida en la parrilla: de que dia, con que doctor y a que hora. */
export type CeldaDeAgenda = {
  fecha: string
  profesionalId: string
  profesionalNombre: string
  hora: string
}

export function celdaDeAgenda(fecha: string, profesional: { id: string; nombre: string }, hora: string): CeldaDeAgenda {
  return { fecha, profesionalId: profesional.id, profesionalNombre: profesional.nombre, hora }
}

/**
 * Instante ISO de una franja del dia EN COLOMBIA.
 *
 * El desfase va escrito a mano (-05:00) y no se usa la zona del navegador: es
 * la misma razon que en el servidor. Colombia no tiene horario de verano, y un
 * equipo configurado en otra zona agendaria la cita en el dia equivocado.
 */
export function instanteDeFranja(fecha: string, hora: string): string {
  return new Date(`${fecha}T${hora}:00-05:00`).toISOString()
}

/** El cuerpo que espera `POST /api/turnos/agenda`. */
export function solicitudDeCita(celda: CeldaDeAgenda, paciente: { documento: string; nombre: string }) {
  return {
    documentoPaciente: paciente.documento,
    nombrePaciente: paciente.nombre,
    profesionalId: celda.profesionalId,
    horaCita: instanteDeFranja(celda.fecha, celda.hora),
  }
}

/** Lo que el formulario necesita de la jornada: su rango, nada mas. */
type RangoDeBloque = Pick<BloqueHorario, 'jornada' | 'desde' | 'hasta'>

const HORA_VALIDA = /^([01]\d|2[0-3]):[0-5]\d$/

function rangosDeLosBloques(bloques: RangoDeBloque[]): RangosDeJornada {
  const manana = bloques.find((b) => b.jornada === 'MANANA')
  const tarde = bloques.find((b) => b.jornada === 'TARDE')
  return {
    jornadaMananaInicio: manana?.desde ?? '',
    jornadaMananaFin: manana?.hasta ?? '',
    jornadaTardeInicio: tarde?.desde ?? '',
    jornadaTardeFin: tarde?.hasta ?? '',
  }
}

/**
 * Por que no se puede agendar a esa hora, o `null` si se puede.
 *
 * Avisa en el formulario lo mismo que el servidor rechazaria (fuera de la
 * jornada, minuto ya ocupado por ese doctor) para no mandar al operador a un
 * error evitable. El servidor sigue teniendo la ultima palabra: aqui no se
 * sabe, por ejemplo, si el doctor trabaja esa jornada ese dia.
 */
export function problemaConLaHora(
  hora: string,
  opciones: { bloques: RangoDeBloque[]; ocupadas: readonly string[]; doctor: string },
): string | null {
  if (!HORA_VALIDA.test(hora)) return 'Escribe la hora de la cita (HH:MM).'
  const rangos = rangosDeLosBloques(opciones.bloques)
  if (!jornadaParaAgendar(hora, rangos)) return avisoFueraDeJornada(hora, rangos)
  if (opciones.ocupadas.includes(hora)) return `${opciones.doctor} ya tiene un paciente a las ${horaEn12(hora)}. Elige otra hora.`
  return null
}

/**
 * Las franjas libres que se ofrecen como atajo: en orden de hora y, si se
 * mira HOY, sin las que ya pasaron (`desde` es la hora actual; `null` otro dia).
 *
 * Solo se recortan los ATAJOS: escribir a mano una hora ya pasada de hoy sigue
 * valiendo, porque el servidor lo acepta para el paciente que llega tarde.
 */
export function franjasQueSeOfrecen(libres: readonly string[], desde: string | null): string[] {
  return [...libres].filter((hora) => desde === null || hora >= desde).sort()
}

/** Los minutos que el doctor ya tiene ocupados ese dia, en las dos jornadas. */
export function horasOcupadasDelDoctor(bloques: Pick<BloqueHorario, 'citas'>[], profesionalId: string): string[] {
  return bloques
    .flatMap((bloque) => Object.values(bloque.citas).flat())
    .filter((cita) => cita.profesionalId === profesionalId && cita.estado !== 'CANCELADA')
    .map((cita) => cita.hora)
}

type BloqueParaElegirHora = Pick<BloqueHorario, 'jornada' | 'desde' | 'hasta' | 'filas' | 'citas'>

/** Lo que el selector de hora del alta necesita del dia (ver `SelectorDeHora`). */
export type OpcionesDelSelectorDeHora = {
  /** Rango de la jornada en que se elige; `null` si el dia no tiene jornada configurada. */
  jornada: { desde: string; hasta: string } | null
  ocupadas: ReadonlySet<string>
  sugeridas: string[]
}

/**
 * La jornada que muestra el selector: la de la hora ya elegida si cae en una,
 * y si no, la de la tarjeta que se toco. Asi, quien escribe "15:30" desde la
 * tarjeta de la mañana ve los minutos de la tarde, donde quedo su cita.
 */
function bloqueParaElegirHora(bloques: BloqueParaElegirHora[], hora: string, jornada: BloqueHorario['jornada']) {
  const rangos = rangosDeLosBloques(bloques)
  const deLaHora = HORA_VALIDA.test(hora) ? jornadaParaAgendar(hora, rangos) : null
  return bloques.find((bloque) => bloque.jornada === (deLaHora ?? jornada)) ?? null
}

/**
 * Las franjas configuradas de la jornada que el doctor tiene libres. Un minuto
 * con cita cancelada cuenta como libre: es la misma regla con la que el
 * servidor decide si el minuto esta tomado (`horasOcupadasDelDoctor`).
 */
function franjasLibresDelDoctor(filas: readonly Pick<FilaHorario, 'hora' | 'agendable'>[], ocupadas: ReadonlySet<string>): string[] {
  return filas.filter((fila) => fila.agendable && !ocupadas.has(fila.hora)).map((fila) => fila.hora)
}

/**
 * Las franjas libres que la TARJETA del doctor ofrece al pie de una jornada.
 *
 * Es la misma regla del selector del alta (`opcionesDelSelectorDeHora`): si
 * la tarjeta y el modal decidieran por separado, una franja con cita cancelada
 * saldria libre en uno y ocupada en el otro.
 */
export function franjasLibresDeLaTarjeta(opciones: {
  bloque: Pick<BloqueHorario, 'filas' | 'citas'>
  profesionalId: string
  horaDeCorte: string | null
}): string[] {
  const ocupadas = new Set(horasOcupadasDelDoctor([opciones.bloque], opciones.profesionalId))
  return franjasQueSeOfrecen(franjasLibresDelDoctor(opciones.bloque.filas, ocupadas), opciones.horaDeCorte)
}

export function opcionesDelSelectorDeHora(opciones: {
  bloques: BloqueParaElegirHora[]
  profesionalId: string
  hora: string
  jornada: BloqueHorario['jornada']
  horaDeCorte: string | null
}): OpcionesDelSelectorDeHora {
  const ocupadas = new Set(horasOcupadasDelDoctor(opciones.bloques, opciones.profesionalId))
  const bloque = bloqueParaElegirHora(opciones.bloques, opciones.hora, opciones.jornada)
  if (!bloque) return { jornada: null, ocupadas, sugeridas: [] }
  const sugeridas = franjasQueSeOfrecen(franjasLibresDelDoctor(bloque.filas, ocupadas), opciones.horaDeCorte)
  return { jornada: { desde: bloque.desde, hasta: bloque.hasta }, ocupadas, sugeridas }
}
