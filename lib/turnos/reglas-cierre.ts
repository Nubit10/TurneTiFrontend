/**
 * Que hacer cuando piden cerrar o repetir un turno, segun como este de verdad.
 *
 * VIVE APARTE DE LOS REPOSITORIOS porque es la misma regla en memoria y en
 * PostgreSQL, y estaba copiada en los dos (`exigirTurnoEnAtencion`). Contra la
 * base ademas se pregunta dos veces: antes de escribir y otra vez si la
 * escritura condicionada no afecto a ninguna fila (alguien cambio el turno en
 * medio). La respuesta tiene que ser identica en los tres sitios.
 *
 * POR QUE "YA APLICADA" Y NO UN ERROR. Con la red lenta, la respuesta de
 * "Atendido" se pierde aunque el servidor lo haya hecho; el funcionario vuelve
 * a pulsar. Antes recibia "ya esta cerrado", un error alarmante sobre algo que
 * salio bien. Ahora, si el turno ya esta en el estado pedido, es exito; solo si
 * esta en OTRO estado cerrado hay un conflicto real que contar.
 */
import { ConflictoDeTurno, errorDeNegocio } from './errores'
import { ahoraISO, diaColombia } from './tiempo'
import type { EstadoTurno, Turno } from './types'

export type Desenlace = 'aplicar' | 'ya_aplicada'

/**
 * Un cierre explicito que llega sobre un cierre AUTOMATICO lo corrige. El
 * automatico es una suposicion ("Siguiente" da por atendido al anterior); lo
 * que el doctor marco a mano es su palabra, aunque llegue despues porque salio
 * de la cola sin red. Ver `decidirCierre`.
 */
export type DesenlaceDeCierre = Desenlace | 'corregir_automatico'

export type EstadoDeCierre = Extract<EstadoTurno, 'ATENDIDO' | 'AUSENTE'>

type TurnoParaDecidir = Pick<Turno, 'codigo' | 'estado' | 'vecesLlamado' | 'cierreAutomatico' | 'cerradoPor' | 'fechaGeneracion'>

/** Los estados en los que un turno tiene a alguien delante. */
export const ESTADOS_ABIERTOS: readonly EstadoTurno[] = ['LLAMADO', 'EN_ATENCION']

export function estaAbierto(turno: Pick<Turno, 'estado'>): boolean {
  return ESTADOS_ABIERTOS.includes(turno.estado)
}

/** Como se nombra cada estado cerrado en los avisos. Una linea por estado nuevo. */
const NOMBRE_DEL_CIERRE: Partial<Record<EstadoTurno, string>> = {
  ATENDIDO: 'atendido',
  AUSENTE: 'ausente',
  CANCELADO: 'cancelado',
}

function comoSeCerro(turno: TurnoParaDecidir): string {
  const nombre = NOMBRE_DEL_CIERRE[turno.estado] ?? turno.estado.toLowerCase()
  if (!turno.cierreAutomatico) return nombre
  const motivo = esCierrePorFinDeJornada(turno) ? 'al terminar la jornada' : 'al llamar al siguiente'
  return `${nombre} automaticamente ${motivo}`
}

/**
 * Quien "cerro" un turno que se cerro solo al terminar la jornada del medico
 * (ver `cierre-fin-de-jornada.ts`). Va en `cerradoPor`, que es texto libre y
 * en el cierre automatico de "Siguiente" queda vacio: asi se distinguen los
 * dos sin columna nueva. La correccion del medico lo sobrescribe con quien
 * corrige, como en cualquier cierre automatico.
 */
export const CERRADO_POR_FIN_DE_JORNADA = 'sistema:fin-de-jornada'

/** El "Sin confirmar" que dejo el fin de la jornada, no el boton "Siguiente". */
export function esCierrePorFinDeJornada(turno: Pick<Turno, 'estado' | 'cierreAutomatico' | 'cerradoPor'>): boolean {
  return esCierreAutomatico(turno) && turno.cerradoPor === CERRADO_POR_FIN_DE_JORNADA
}

/** Solo el ATENDIDO que puso "Siguiente": un cierre a mano no se corrige por esta via. */
export function esCierreAutomatico(turno: Pick<Turno, 'estado' | 'cierreAutomatico'>): boolean {
  return turno.estado === 'ATENDIDO' && turno.cierreAutomatico === true
}

/**
 * Lo que cambia al corregir un cierre automatico. `cerradoEn` NO se toca: el
 * turno termino cuando se llamo al siguiente, no cuando llego la correccion.
 * Al ausente se le quita la hora de atencion: no se le atendio.
 */
export function datosDeCorreccion(nuevo: EstadoDeCierre, cerradoPor: string | null) {
  return {
    estado: nuevo,
    cerradoPor,
    cierreAutomatico: false,
    ...(nuevo === 'AUSENTE' ? { horaAtencion: null } : {}),
  }
}

/**
 * DIAS ANTERIORES: EL REGISTRO YA QUEDO (decision del hospital, nov. 2026).
 * Un turno de un dia anterior queda como lo dejo su cierre, tambien el
 * automatico de fin de jornada. Es un 400 a proposito: la cola sin red del
 * consultorio lo toma como rechazo DEFINITIVO y lo descarta, en vez de
 * reintentar para siempre un cierre guardado ayer sin red.
 */
export const MENSAJE_TURNO_DE_DIA_ANTERIOR = 'Este turno es de un día anterior y ya quedó registrado; no se puede cambiar.'

export function exigirTurnoDeHoy(turno: Pick<Turno, 'fechaGeneracion'>, hoy: string = diaColombia(ahoraISO())) {
  // Sin fecha no hay dia que comparar: no se inventa un rechazo.
  if (turno.fechaGeneracion && diaColombia(turno.fechaGeneracion) < hoy) errorDeNegocio(MENSAJE_TURNO_DE_DIA_ANTERIOR)
}

function exigirQueFueLlamado(turno: TurnoParaDecidir) {
  if (turno.estado === 'EN_ESPERA') errorDeNegocio(`El turno ${turno.codigo} todavia no ha sido llamado.`)
}

/**
 * Lo marcado a mano manda sobre el cierre automatico, sea cual sea el pedido:
 * un "Atendido" sobre un atendido automatico tambien lo corrige, porque deja de
 * ser una suposicion. Un turno cerrado a mano en otro estado sigue siendo 409.
 */
export function decidirCierre(turno: TurnoParaDecidir, pedido: EstadoDeCierre, hoy?: string): DesenlaceDeCierre {
  exigirTurnoDeHoy(turno, hoy)
  exigirQueFueLlamado(turno)
  if (estaAbierto(turno)) return 'aplicar'
  if (esCierreAutomatico(turno)) return 'corregir_automatico'
  if (turno.estado === pedido) return 'ya_aplicada'

  throw new ConflictoDeTurno(
    `El turno ${turno.codigo} ya se cerro como ${comoSeCerro(turno)}; no se puede marcar como ${NOMBRE_DEL_CIERRE[pedido]}.`,
  )
}

/**
 * Repetir el llamado.
 *
 * `vecesLlamadoVisto` es el conteo que tenia la pantalla al pulsar. Si el
 * servidor ya va por delante, la repeticion ya se hizo (su respuesta se
 * perdio): se devuelve sin volver a sonar en la sala.
 */
export function decidirRepeticion(turno: TurnoParaDecidir, vecesLlamadoVisto?: number, hoy?: string): Desenlace {
  exigirTurnoDeHoy(turno, hoy)
  exigirQueFueLlamado(turno)
  if (!estaAbierto(turno)) {
    throw new ConflictoDeTurno(`El turno ${turno.codigo} ya se cerro; no se puede volver a llamar.`)
  }
  // Distinto y no solo mayor: es la misma condicion con la que PostgreSQL
  // condiciona el update (`vecesLlamado = visto`), y las dos implementaciones
  // tienen que responder igual.
  const yaRepetido = vecesLlamadoVisto !== undefined && turno.vecesLlamado !== vecesLlamadoVisto
  return yaRepetido ? 'ya_aplicada' : 'aplicar'
}
