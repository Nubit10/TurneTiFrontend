/**
 * "Volver a llamar" a un paciente que no respondio: la regla, sin base de
 * datos, para probarla.
 *
 * El doctor llama, el paciente no aparece y el doctor pasa al siguiente (el
 * anterior se cierra solo, ATENDIDO automatico) o lo marca "No se presento".
 * Minutos despues el paciente se asoma: el doctor lo busca en su lista y lo
 * vuelve a llamar. Se reabre EL MISMO turno, con su misma cita: ni cita nueva
 * ni turno nuevo, y la espera se sigue midiendo contra su primer llamado.
 *
 * Recuperables, solo del MISMO DIA y del MISMO doctor:
 *   - AUSENTE.
 *   - ATENDIDO con cierre automatico (nadie lo dio por atendido).
 *   - ATENDIDO cerrado a mano: pedido del hospital, el doctor pudo marcarlo
 *     por error. La pantalla le pide una confirmacion mas explicita y el
 *     rastro guarda el origen (`ATENDIDO_MANUAL`).
 * Uno EN_ESPERA no: llamarlo por aqui seria saltarse la fila.
 *
 * Y SOLO MIENTRAS SIGA ABIERTO EL TURNO DEL MEDICO ESE DIA (decision del
 * hospital, nov. 2026): hasta la MISMA hora en que el cierre automatico lo
 * cerraria (`horaDeCierreDelMedico`), no hasta el fin de jornada a secas. El
 * medico de la mañana atrasado, con citas hasta las 11:50, aun atiende a las
 * 12:15: rechazar alli al paciente que llega tarde seria cerrarle la puerta con
 * el consultorio abierto. Una sola formula para los dos: si cambia el cierre,
 * cambia esto.
 */
import { horaDeCierreDelMedico, type HorarioDeCierre } from './cierre-fin-de-jornada'
import { errorDeNegocio } from './errores'
import { estaAbierto } from './reglas-cierre'
import { aMinutos, diaColombia, horaColombia, jornadaSegunHoras } from './tiempo'
import type { ConfiguracionSistema, Jornada, LlamadoAnterior, OrigenDeRecuperacion, Profesional, Turno } from './types'

/**
 * El momento del intento frente a la jornada del medico: `ahora` y
 * `finDeJornada` (su hora de cierre automatico) en "HH:MM" de Colombia.
 */
export interface JornadaDelIntento {
  hoy: string
  ahora: string
  finDeJornada: string
}

/**
 * El medico frente al intento: su habitual y lo que dicen sus citas vivas de
 * HOY. `jornadaDeHoy` (`jornadaSegunHoras`) y `ultimaCitaDeHoy` ("HH:MM"),
 * `null` o ausentes si hoy no tiene citas.
 */
export type MedicoDelIntento = Pick<Profesional, 'jornada'> & { jornadaDeHoy?: Jornada | null; ultimaCitaDeHoy?: string | null }

type HorarioDeLasCitas = Pick<ConfiguracionSistema, 'jornadaMananaFin' | 'jornadaTardeInicio'>

/** El medico del intento a partir de las horas de sus citas vivas de hoy (las canceladas ya fuera). */
export function medicoConSusCitasDeHoy(jornada: Jornada, horasDeHoy: string[], horario: HorarioDeLasCitas): MedicoDelIntento {
  return { jornada, jornadaDeHoy: jornadaSegunHoras(horasDeHoy, horario), ultimaCitaDeHoy: laMasTarde(horasDeHoy) }
}

/** "HH:MM" con dos digitos se ordena como texto. */
function laMasTarde(horas: string[]): string | null {
  return horas.reduce<string | null>((tarde, hora) => (tarde === null || hora > tarde ? hora : tarde), null)
}

/**
 * El medico en el instante del intento, para `decidirRecuperacion` y la
 * agenda. `finDeJornada` es la hora de cierre automatico de ese medico hoy:
 * manda la jornada de hoy (el habitual de mañana que hoy atiende de tarde no
 * se queda sin "Volver a llamar" a las 14:00) y la estira su ultima cita.
 */
export function jornadaDelIntento(medico: MedicoDelIntento, horario: HorarioDeCierre, instante: string): JornadaDelIntento {
  const hoy = diaColombia(instante)
  const delDia = { jornadaDelDia: medico.jornadaDeHoy, jornadaHabitual: medico.jornada, ultimaCita: medico.ultimaCitaDeHoy }
  return { hoy, ahora: horaColombia(instante), finDeJornada: horaColombia(horaDeCierreDelMedico(hoy, delDia, horario)) }
}

/** Hasta el minuto del fin, inclusive: pasado ese minuto ya no. */
function siguioLaJornada(jornada: Pick<JornadaDelIntento, 'ahora' | 'finDeJornada'>): boolean {
  return aMinutos(jornada.ahora) <= aMinutos(jornada.finDeJornada)
}

type TurnoDeLaAgenda = Pick<Turno, 'estado' | 'cierreAutomatico' | 'fechaGeneracion'>

function recuperableHoy(turno: TurnoDeLaAgenda, jornada: JornadaDelIntento): boolean {
  return esRecuperable(turno) && diaColombia(turno.fechaGeneracion) === jornada.hoy
}

/** Lo que la agenda del medico usa para mostrar u ocultar "Volver a llamar". */
export function sePuedeVolverALlamar(turno: TurnoDeLaAgenda, jornada: JornadaDelIntento): boolean {
  return recuperableHoy(turno, jornada) && siguioLaJornada(jornada)
}

/**
 * La hora en que termino el plazo para volver a llamar (la del cierre
 * automatico), si es lo UNICO que lo impide; null si no. Con ella la fila dice
 * "El plazo para volver a llamar terminó a las HH:MM" en vez de quedarse sin
 * accion en silencio.
 */
export function jornadaTerminadaPara(turno: TurnoDeLaAgenda, jornada: JornadaDelIntento): string | null {
  return recuperableHoy(turno, jornada) && !siguioLaJornada(jornada) ? jornada.finDeJornada : null
}

type TurnoParaRecuperar = Pick<Turno, 'estado' | 'cierreAutomatico'>

/** De que estado se recuperaria, o null si no es recuperable. */
export function origenDeRecuperacion(turno: TurnoParaRecuperar): OrigenDeRecuperacion | null {
  if (turno.estado === 'AUSENTE') return 'AUSENTE'
  if (turno.estado === 'ATENDIDO') return turno.cierreAutomatico ? 'CIERRE_AUTOMATICO' : 'ATENDIDO_MANUAL'
  return null
}

/** El 409 del rellamado con la pantalla desactualizada: `aviso` de `exigirTurnoAbiertoEsperado`. */
export function avisoAlRellamar(real: Turno): string {
  return `Tu pantalla no estaba al día: tienes en atención al paciente del turno ${real.codigo}. Revísalo antes de volver a llamar a otro paciente.`
}

export function esRecuperable(turno: TurnoParaRecuperar): boolean {
  return origenDeRecuperacion(turno) !== null
}

/** Por que no se puede volver a llamar, segun el estado en que esta. */
const MOTIVO_DEL_RECHAZO: Partial<Record<Turno['estado'], string>> = {
  EN_ESPERA: 'sigue en la fila de espera: lo llamas con "Llamar siguiente" cuando le toque, sin saltarte a nadie.',
  CANCELADO: 'tiene el turno cancelado, así que no se puede volver a llamar.',
}

type TurnoParaDecidir = TurnoParaRecuperar & Pick<Turno, 'codigo' | 'profesionalId' | 'fechaGeneracion'>

/**
 * Recuperar, o `ya_aplicada` si ya esta en atencion (el doble clic, o el
 * reintento de una respuesta perdida). Lo demas es un error de negocio claro.
 */
export function decidirRecuperacion(
  turno: TurnoParaDecidir,
  contexto: { profesionalId: string } & JornadaDelIntento,
): 'recuperar' | 'ya_aplicada' {
  exigirDelDoctorYDeHoy(turno, contexto)
  if (estaAbierto(turno)) return 'ya_aplicada'
  if (esRecuperable(turno)) return recuperarSiSigueLaJornada(turno, contexto)
  errorDeNegocio(`El paciente del turno ${turno.codigo} ${MOTIVO_DEL_RECHAZO[turno.estado] ?? 'no se puede volver a llamar.'}`)
}

function recuperarSiSigueLaJornada(turno: TurnoParaDecidir, jornada: JornadaDelIntento): 'recuperar' {
  if (siguioLaJornada(jornada)) return 'recuperar'
  errorDeNegocio(
    `El plazo para volver a llamar terminó a las ${jornada.finDeJornada}: el paciente del turno ${turno.codigo} queda cerrado.`,
  )
}

function exigirDelDoctorYDeHoy(turno: TurnoParaDecidir, contexto: { profesionalId: string; hoy: string }) {
  if (turno.profesionalId !== contexto.profesionalId) errorDeNegocio('Ese paciente no está en tu agenda.')
  if (diaColombia(turno.fechaGeneracion) !== contexto.hoy) {
    errorDeNegocio('Solo se puede volver a llamar a un paciente de hoy.')
  }
}

type TurnoParaRellamar = TurnoParaRecuperar &
  Pick<Turno, 'vecesLlamado' | 'horaPrimerLlamado' | 'cerradoEn' | 'cerradoPor'>

/**
 * Los cambios del turno reabierto: llamado otra vez, en el consultorio del
 * doctor, sin el cierre. El primer llamado NO se toca. El cierre que tenia se
 * guarda aparte (`origenRellamado` y compañia): queda en el rastro de donde se
 * recupero. "Retroceder", que lo leia para deshacer, se quito (nov. 2026).
 */
export function datosDeRellamado(
  turno: TurnoParaRellamar,
  llamado: { moduloId: string; funcionarioId: string; instante: string },
) {
  return {
    estado: 'LLAMADO',
    moduloId: llamado.moduloId,
    funcionarioId: llamado.funcionarioId,
    horaLlamado: llamado.instante,
    horaPrimerLlamado: turno.horaPrimerLlamado ?? llamado.instante,
    vecesLlamado: turno.vecesLlamado + 1,
    cerradoEn: null,
    cerradoPor: null,
    cierreAutomatico: false,
    horaAtencion: null,
    origenRellamado: origenDeRecuperacion(turno),
    cerradoEnAnterior: turno.cerradoEn ?? null,
    cerradoPorAnterior: turno.cerradoPor ?? null,
    horaRellamado: llamado.instante,
  } as const
}

/** Lo que se guarda del llamado que se pisa al rellamar. */
export function llamadoAnteriorDe(turno: Pick<Turno, 'moduloId' | 'funcionarioId' | 'horaLlamado'>): LlamadoAnterior {
  return { moduloId: turno.moduloId ?? null, funcionarioId: turno.funcionarioId ?? null, horaLlamado: turno.horaLlamado ?? null }
}

