/**
 * El calendario del hospital: dias, horas y franjas de consulta.
 *
 * Vive aparte porque lo necesitan LAS DOS implementaciones del repositorio (la
 * de memoria y la de base de datos) y ninguna de las dos es dueña de estas
 * reglas: "a que dia pertenece esta cita" y "a que horas se puede agendar" son
 * del dominio, no del almacenamiento. Teniendolo duplicado, cambiar la regla en
 * un sitio y no en el otro haria que la agenda y el historico no cuadraran
 * entre si, que es de los fallos mas dificiles de ver.
 *
 * Todo lo de aqui es PURO: no toca estado ni base de datos.
 */
import type { ConfiguracionSistema, Jornada, JornadaDelDia, Profesional } from './types'

export function ahoraISO() {
  return new Date().toISOString()
}

/**
 * Dia (AAAA-MM-DD) de un instante ISO, EN HORA DE COLOMBIA.
 *
 * Las fechas se guardan en UTC, pero el hospital razona en hora local
 * (America/Bogota, UTC-5). Recortar el ISO daria el dia UTC: despues de las
 * 7 p. m. en Colombia el dia UTC ya es el siguiente, y el historico de "hoy"
 * saldria en cero.
 */
export function diaColombia(iso: string | Date): string {
  return DIA_EN_COLOMBIA.format(new Date(iso))
}

/** "HH:MM" de un instante, en hora de Colombia. */
export function horaColombia(iso: string | Date): string {
  return HORA_EN_COLOMBIA.format(new Date(iso))
}

// Creados UNA vez: construir un `Intl.DateTimeFormat` cuesta decenas de
// microsegundos, y estas dos se llaman por cada cita y cada turno. Con un
// trimestre de citas eso eran segundos de CPU con el unico proceso bloqueado
// (llamados, pantallas y canal en vivo de todo el hospital esperando).
const DIA_EN_COLOMBIA = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' })
const HORA_EN_COLOMBIA = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/Bogota',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

/** Suma dias a una fecha AAAA-MM-DD sin pasar por la zona horaria del equipo. */
export function sumarDias(fecha: string, dias: number): string {
  const [a, m, d] = fecha.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10)
}

/**
 * Todos los dias AAAA-MM-DD entre dos fechas, ambas incluidas (vacio si estan
 * al reves). Quien la llama valida las fechas y pone el tope de dias.
 */
export function diasEntre(desde: string, hasta: string): string[] {
  const dias: string[] = []
  for (let dia = desde; dia <= hasta; dia = sumarDias(dia, 1)) dias.push(dia)
  return dias
}

/** "07:30" -> 450. Devuelve NaN si la hora no tiene forma de hora. */
export function aMinutos(hora: string): number {
  const partes = /^(\d{1,2}):(\d{2})$/.exec(hora.trim())
  if (!partes) return Number.NaN

  const horas = Number(partes[1])
  const minutos = Number(partes[2])
  if (horas > 23 || minutos > 59) return Number.NaN

  return horas * 60 + minutos
}

/** 450 -> "07:30". */
export function aHora(minutos: number): string {
  const dosDigitos = (n: number) => String(n).padStart(2, '0')
  return `${dosDigitos(Math.floor(minutos / 60))}:${dosDigitos(minutos % 60)}`
}

/**
 * "14:12" -> "2:12 p. m.": como se dice la hora en Colombia, para mostrarla.
 * Solo es presentacion: la hora viaja, se guarda y se compara en "HH:MM". Lo
 * que no es una hora se devuelve tal cual, para que el aviso muestre lo escrito.
 */
export function horaEn12(hora: string): string {
  const minutos = aMinutos(hora)
  if (!Number.isFinite(minutos)) return hora
  const horas = Math.floor(minutos / 60)
  const minuto = String(minutos % 60).padStart(2, '0')
  return `${horaDelReloj(horas)}:${minuto} ${meridiano(horas)}`
}

/** "13:05" -> "a la 1:05 p. m."; "14:20" -> "a las 2:20 p. m.". */
export function aLaHora(hora: string): string {
  const dicha = horaEn12(hora)
  return `${/^1:/.test(dicha) ? 'a la' : 'a las'} ${dicha}`
}

/** 16 -> "4 p. m.": la hora en punto, sin minutos, para los botones de hora. */
export function horaEnPuntoEn12(horas: number): string {
  return `${horaDelReloj(horas)} ${meridiano(horas)}`
}

function horaDelReloj(horas: number): number {
  return horas % 12 || 12
}

function meridiano(horas: number): string {
  return horas < 12 ? 'a. m.' : 'p. m.'
}

/**
 * Franjas ya calculadas, por jornada y duracion.
 *
 * No crece: las claves posibles son las combinaciones de horario que el
 * administrador llegue a configurar, un puñado en toda la vida del sistema. La
 * lista se devuelve tal cual, asi que NADIE debe modificarla.
 */
const franjasMemorizadas = new Map<string, string[]>()

/** Lo que acepta el servidor para la duracion de la consulta (`/api/settings`). */
export const DURACION_DE_CITA_MINIMA = 5
export const DURACION_DE_CITA_MAXIMA = 120

/**
 * La duracion escrita a mano en Ajustes, o `null` si no vale.
 *
 * Decision del hospital: se escribe el numero (12 es la franja de la agenda
 * de Salud Plus) en vez de elegirlo de una lista fija. Mismos limites que el
 * servidor, para avisar antes de guardar y no despues.
 */
export function duracionDeCitaEscrita(texto: string): number | null {
  const limpio = texto.trim()
  if (!/^\d{1,3}$/.test(limpio)) return null
  const minutos = Number(limpio)
  return minutos >= DURACION_DE_CITA_MINIMA && minutos <= DURACION_DE_CITA_MAXIMA ? minutos : null
}

/**
 * Franjas en las que se puede agendar dentro de una jornada.
 *
 * La ultima franja tiene que CABER COMPLETA antes del cierre: con consultas de
 * 15 minutos y una jornada que termina a las 12:00, la ultima cita es a las
 * 11:45 y no a las 11:55. Una configuracion incoherente (cierre antes de la
 * apertura, o una consulta mas larga que la jornada) devuelve una lista vacia
 * en vez de reventar: la pantalla lo muestra como "sin franjas" y el
 * administrador lo corrige.
 */
export function franjasDeJornada(inicio: string, fin: string, duracionMinutos: number): string[] {
  // Esto se llama en bucle (una vez por cita al armar la parrilla, dos por
  // cada comprobacion de franja) para devolver siempre lo mismo.
  const clave = `${inicio}|${fin}|${duracionMinutos}`
  const memorizadas = franjasMemorizadas.get(clave)
  if (memorizadas) return memorizadas

  const desde = aMinutos(inicio)
  const hasta = aMinutos(fin)
  if (!Number.isFinite(desde) || !Number.isFinite(hasta) || duracionMinutos < 1) return []

  const franjas: string[] = []
  for (let minuto = desde; minuto + duracionMinutos <= hasta; minuto += duracionMinutos) {
    franjas.push(aHora(minuto))
  }

  franjasMemorizadas.set(clave, franjas)
  return franjas
}

/**
 * Instante ISO de una hora de un dia concreto EN COLOMBIA.
 *
 * El desfase se escribe a mano (-05:00) en vez de usar la zona del proceso:
 * Colombia no tiene horario de verano, y si el servidor esta en otra zona
 * (pasa: equipos de desarrollo en Europa) la cita caeria en el dia equivocado.
 */
export function instanteDeFranja(dia: string, hora: string): string {
  return new Date(`${dia}T${hora}:00-05:00`).toISOString()
}

/** La jornada en una palabra, para listas y selectores. */
export const ETIQUETA_CORTA_JORNADA: Record<Jornada, string> = {
  MANANA: 'Mañana',
  TARDE: 'Tarde',
  COMPLETA: 'Día completo',
}

export const ETIQUETA_JORNADA: Record<Jornada, string> = {
  MANANA: 'la jornada de la mañana',
  TARDE: 'la jornada de la tarde',
  COMPLETA: 'el día completo',
}

/** Si el doctor trabaja en esa jornada. `COMPLETA` atiende en las dos. */
export function atiendeEnJornada(
  profesional: Pick<Profesional, 'jornada'>,
  bloque: 'MANANA' | 'TARDE',
) {
  return profesional.jornada === 'COMPLETA' || profesional.jornada === bloque
}

/** Las dos jornadas del hospital, para ubicar una hora entre ellas. */
type HorarioDelHospital = Pick<ConfiguracionSistema, 'jornadaMananaFin' | 'jornadaTardeInicio'>

/**
 * A que jornada pertenece una hora del dia, o `null` si esta en el almuerzo.
 *
 * A DIFERENCIA DE "¿cae en una franja?", esto no pregunta si a esa hora se
 * puede agendar: pregunta de quien es esa hora. Por eso responde tambien para
 * las 7:09 o las 16:14, que no son cupos validos pero si horas a las que el
 * hospital cita gente (su reporte viene lleno de ellas).
 *
 * EL HUECO DEL ALMUERZO NO ES DE NADIE, y por eso devuelve `null`. Repartirlo
 * al lado que sea da resultados falsos: en el hospital hay cuatro doctores que
 * atienden de 12:20 a 16:14, o sea la jornada de la tarde entrando un poco
 * antes. Contando esas 12:20 como mañana, los cuatro salian de "dia completo",
 * que es exactamente lo que se quiere dejar de ver. Ignorando el hueco, lo que
 * decide es donde esta de verdad su trabajo: despues de la una.
 */
export function jornadaDeHora(hora: string, horario: HorarioDelHospital): 'MANANA' | 'TARDE' | null {
  const minutos = aMinutos(hora)
  const cierraLaManana = aMinutos(horario.jornadaMananaFin)
  const abreLaTarde = aMinutos(horario.jornadaTardeInicio)
  if (!Number.isFinite(minutos)) return null

  if (Number.isFinite(cierraLaManana) && minutos < cierraLaManana) return 'MANANA'
  if (Number.isFinite(abreLaTarde) && minutos >= abreLaTarde) return 'TARDE'
  return null
}

/** Los dos rangos completos del hospital: lo que se necesita para agendar a mano. */
export type RangosDeJornada = Pick<
  ConfiguracionSistema,
  'jornadaMananaInicio' | 'jornadaMananaFin' | 'jornadaTardeInicio' | 'jornadaTardeFin'
>

function dentroDelRango(minutos: number, inicio: string, fin: string): boolean {
  return minutos >= aMinutos(inicio) && minutos < aMinutos(fin)
}

/**
 * En que jornada se puede AGENDAR a mano una hora, o `null` si cae fuera de
 * las dos (antes de abrir, el almuerzo o despues de cerrar).
 *
 * POR QUE EL RANGO Y NO LA FRANJA. Antes solo se aceptaban las franjas exactas
 * de la configuracion (cada 15 minutos). El hospital agenda a la hora que el
 * paciente y el doctor acuerden (las 8:07 tambien), asi que la regla pasa a
 * ser "dentro de la jornada", al minuto. Las franjas siguen siendo los atajos
 * que sugiere la agenda, pero ya no son lo unico valido.
 *
 * El fin no cuenta (inicio <= hora < fin): a las 12:00 la mañana ya cerro.
 */
export function jornadaParaAgendar(hora: string, rangos: RangosDeJornada): 'MANANA' | 'TARDE' | null {
  const minutos = aMinutos(hora)
  if (!Number.isFinite(minutos)) return null
  if (dentroDelRango(minutos, rangos.jornadaMananaInicio, rangos.jornadaMananaFin)) return 'MANANA'
  if (dentroDelRango(minutos, rangos.jornadaTardeInicio, rangos.jornadaTardeFin)) return 'TARDE'
  return null
}

/** El aviso para una hora fuera de jornada: el mismo en el servidor y en el formulario. */
export function avisoFueraDeJornada(hora: string, rangos: RangosDeJornada): string {
  const manana = `${horaEn12(rangos.jornadaMananaInicio)} a ${horaEn12(rangos.jornadaMananaFin)}`
  const tarde = `${horaEn12(rangos.jornadaTardeInicio)} a ${horaEn12(rangos.jornadaTardeFin)}`
  // Sin punto final: la ultima hora ya termina en "p. m.".
  return `Las ${horaEn12(hora)} están fuera de la jornada. Se agenda de ${manana} y de ${tarde}`
}

/**
 * La jornada que se deduce de las horas a las que un doctor tiene pacientes.
 *
 * POR QUE SE DEDUCE Y NO SE PREGUNTA. La agenda del hospital llega en un
 * reporte que no trae una columna "jornada", asi que hasta ahora todos los
 * doctores entraban como dia COMPLETO. El efecto en la parrilla es que un
 * medico que solo atiende hasta las once aparece tambien en la tarde y que el
 * que agenda le puede citar un paciente a las tres. Sus horas si lo dicen:
 * quien solo tiene pacientes antes del mediodia es de la mañana, quien solo los
 * tiene de la una en adelante es de la tarde, y quien tiene de los dos lados
 * hace el dia completo.
 *
 * Devuelve `null` cuando no hay ninguna hora que ubicar: sin citas no hay nada
 * que deducir, y en ese caso lo correcto es dejar la jornada como este, no
 * inventarle una.
 */
export function jornadaSegunHoras(horas: string[], horario: HorarioDelHospital): Jornada | null {
  let manana = false
  let tarde = false

  for (const hora of horas) {
    const jornada = jornadaDeHora(hora, horario)
    // El almuerzo no cuenta para ningun lado: ver `jornadaDeHora`.
    if (jornada === 'MANANA') manana = true
    else if (jornada === 'TARDE') tarde = true
    if (manana && tarde) return 'COMPLETA'
  }

  if (manana) return 'MANANA'
  if (tarde) return 'TARDE'
  return null
}

/**
 * Que trabajo cada doctor un dia, a partir de las citas de ESE dia.
 *
 * Es `jornadaSegunHoras` aplicado por doctor, y ademas el rango de horas, que
 * es lo que permite mirar el resultado y creerlo: "dia completo" al lado de
 * "40 citas de 07:00 a 16:14" se entiende sin tener que abrir la parrilla.
 *
 * Lo usan la pantalla de Profesionales (para responder "¿que hizo este doctor
 * el lunes?"), la parrilla (para repartir las citas del almuerzo) y la
 * validacion de agendar a mano. Una sola regla: si se deduce distinto en cada
 * sitio, la agenda dice una cosa y el formulario otra.
 *
 * Las citas pueden venir en cualquier orden.
 */
export function jornadasSegunCitas(
  citas: Array<{ profesionalId: string; hora: string }>,
  horario: HorarioDelHospital,
): JornadaDelDia[] {
  const horasPorDoctor = new Map<string, string[]>()
  for (const cita of citas) {
    const horas = horasPorDoctor.get(cita.profesionalId)
    if (horas) horas.push(cita.hora)
    else horasPorDoctor.set(cita.profesionalId, [cita.hora])
  }

  const jornadas: JornadaDelDia[] = []
  for (const [profesionalId, horas] of horasPorDoctor) {
    let desde = horas[0]
    let hasta = horas[0]
    for (const hora of horas) {
      if (hora < desde) desde = hora
      if (hora > hasta) hasta = hora
    }
    jornadas.push({
      profesionalId,
      jornada: jornadaSegunHoras(horas, horario),
      citas: horas.length,
      desde,
      hasta,
    })
  }
  return jornadas
}

/**
 * En que bloque de la parrilla se pinta una cita.
 *
 * Se parece a `jornadaDeHora`, pero aqui NO se puede responder "en ninguno": la
 * cita del almuerzo tiene que verse en algun sitio o el paciente desaparece de
 * la agenda. Se resuelve con la jornada del propio doctor, que es lo que le da
 * sentido a esa hora: las 12:20 del que atiende de 12:20 a 16:14 son su tarde;
 * las 12:20 del que atiende de 7 a 12:30 son su mañana alargada.
 */
export function bloqueDeCita(
  hora: string,
  horario: HorarioDelHospital,
  jornadaDelDoctor: Jornada | null,
): 'MANANA' | 'TARDE' {
  const jornada = jornadaDeHora(hora, horario)
  if (jornada) return jornada

  // Hora de almuerzo: manda el doctor. Si hace el dia completo (o no se sabe),
  // se toma como mañana alargada, que es lo que suele ser.
  return jornadaDelDoctor === 'TARDE' ? 'TARDE' : 'MANANA'
}

/**
 * En que bloques de la parrilla tiene pacientes un doctor un dia, dadas las
 * horas de sus citas de ese dia.
 *
 * ES LA REGLA QUE DECIDE SI UN DOCTOR "ESTA" EN UNA JORNADA, y esta escrita
 * una sola vez porque la usan dos sitios que no se pueden contradecir: la
 * parrilla, para saber si abrirle columna, y la validacion de agendar, para
 * saber si aceptarle un paciente. Con la regla duplicada, el formulario
 * aceptaria citas que la parrilla no pinta y el operador agendaria pacientes
 * que despues no encuentra.
 *
 * Pasa por `bloqueDeCita` y no por la hora pelada para que las citas del
 * almuerzo caigan del lado que les corresponde segun el propio doctor.
 */
export function bloquesConPacientes(
  horas: string[],
  horario: HorarioDelHospital,
): Set<'MANANA' | 'TARDE'> {
  const jornada = jornadaSegunHoras(horas, horario)
  const bloques = new Set<'MANANA' | 'TARDE'>()
  for (const hora of horas) bloques.add(bloqueDeCita(hora, horario, jornada))
  return bloques
}

/**
 * Una fecha AAAA-MM-DD que EXISTE, que es como entran las fechas por la API.
 *
 * El formato solo no basta: "2026-02-30" lo cumple, y una consulta por un dia
 * que no existe responde vacio, como si ese dia no hubiera pasado nada.
 */
export function esFechaValida(fecha: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false
  const instante = new Date(`${fecha}T00:00:00Z`)
  return !Number.isNaN(instante.getTime()) && instante.toISOString().slice(0, 10) === fecha
}
