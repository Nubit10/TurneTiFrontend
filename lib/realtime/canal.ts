/**
 * El canal de eventos en vivo, visto desde los DOS lados.
 *
 * Aqui vive lo unico que el servidor (app/api/turnos/stream) y las pantallas
 * tienen que entender igual: como se serializa un mensaje, cada cuanto late el
 * canal y cuanto silencio se tolera antes de desconfiar de lo que se ve.
 *
 * Se separa del hub a proposito: el hub usa `EventEmitter` de Node y solo corre
 * en el servidor; esto lo importa tambien el navegador, asi que del hub solo se
 * toma el TIPO (los tipos se borran al compilar).
 */
import type { EventoTurno } from './hub'
import { esGeneroVoz } from '@/lib/turnos/voz-del-llamado'

/**
 * De donde cuelga el canal de los funcionarios con sesion. El televisor
 * (`/api/pantallas/stream`) y el medico (`/api/consultorio/stream`) tienen el
 * suyo, con su propia credencial: este exige sesion.
 */
export const RUTA_EVENTOS_EN_VIVO = '/api/turnos/stream'

/**
 * Latido del canal.
 *
 * Va como evento CON DATOS, no como comentario SSE, porque los comentarios no
 * llegan a `onmessage`: el cliente no podria notar que dejaron de llegar. Ese
 * aviso es justamente lo que delata una conexion muerta en silencio.
 */
export const LATIDO = { tipo: 'latido' } as const

/**
 * Lo primero que dice el servidor tras abrir (y tras reenviar lo perdido).
 *
 * `alDia: true` significa que la pantalla ya recibio todo lo que paso mientras
 * estuvo fuera (ver `eventosDesde` en el hub) y NO necesita pedir el estado
 * completo. Con `false` lo pide, una sola vez.
 */
export interface CanalListo {
  tipo: 'canal.listo'
  alDia: boolean
}

/**
 * El administrador desvinculo este televisor (o se vinculo otro con la misma
 * sesion): el servidor cierra la conexion y la pantalla vuelve a pedir el PIN.
 * Solo lo recibe el canal de los televisores con sesion (`/api/pantallas/stream`).
 */
export const PANTALLA_DESVINCULADA = { tipo: 'pantalla.desvinculada' } as const

/** Mensajes del propio canal: no traen novedades de los turnos. */
/**
 * El servidor cerro la sesion del MEDICO de este canal: le cambiaron, quitaron
 * o desactivaron el PIN, entro con el en otro equipo o pulso "Cambiar de
 * medico". La pantalla deja de reintentar, vacia la fila y pide el PIN.
 */
export const SESION_CERRADA = { tipo: 'sesion.cerrada' } as const

export type MensajeDeControl = typeof LATIDO | CanalListo | typeof PANTALLA_DESVINCULADA | typeof SESION_CERRADA

export type MensajeEnVivo = EventoTurno | MensajeDeControl

/** Cada cuanto late el servidor por el canal. */
export const MS_LATIDO = 20000

/** Cuantos latidos seguidos puede perder el cliente antes de desconfiar. */
const LATIDOS_TOLERADOS = 3

/** Margen para la red: un latido puede llegar mas tarde de lo previsto. */
const MS_MARGEN_DE_RED = 5000

/**
 * Silencio total (ni datos ni latidos) tras el cual se da la conexion por
 * muerta. Mas corto reconectaria a todo el hospital por un hipo de la red; mas
 * largo deja al consultorio mirando una fila vieja demasiado tiempo.
 */
export const MS_SILENCIO_MAXIMO = MS_LATIDO * LATIDOS_TOLERADOS + MS_MARGEN_DE_RED

/**
 * Silencio tras el cual, al volver la pantalla al frente, el canal se rehace en
 * vez de creerle al navegador que sigue `OPEN`. Un canal vivo late cada
 * `MS_LATIDO`: si en ese tiempo (mas el margen) no llego nada, el equipo
 * estuvo suspendido o congelado y el socket casi seguro murio. Con algo
 * recibido hace menos, no se reconecta: asi veinte televisores que vuelven del
 * salvapantallas a la vez no abren veinte canales nuevos sin motivo.
 */
export const MS_SILENCIO_AL_VOLVER = MS_LATIDO + MS_MARGEN_DE_RED

/**
 * Un mensaje en formato SSE. Con `marca`, sale con su `id:`: el navegador la
 * recuerda y la manda sola como `Last-Event-ID` al reconectar.
 */
export function formatearMensajeSse(mensaje: MensajeEnVivo, marca?: string): string {
  const id = marca ? `id: ${marca}\n` : ''
  return `${id}data: ${JSON.stringify(mensaje)}\n\n`
}

/**
 * La marca desde la que reanuda quien reconecta.
 *
 * Primero la cabecera `Last-Event-ID`, que el navegador pone solo cuando el
 * servidor recicla la conexion y es siempre la mas reciente; si no viene, la
 * de `?desde=`, que pone `crearCanalEnVivo` cuando rehace el canal a mano.
 */
export function marcaDeReanudacion(request: Request | undefined): string | null {
  // Sin peticion (las pruebas invocan el handler a secas): no hay desde donde reanudar.
  if (!request) return null
  const cabecera = request.headers.get('last-event-id')
  if (cabecera) return cabecera.slice(0, 64)
  const desde = new URL(request.url).searchParams.get('desde')
  return desde ? desde.slice(0, 64) : null
}

type Objeto = Record<string, unknown>

function esObjeto(valor: unknown): valor is Objeto {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

const esTexto = (valor: unknown) => typeof valor === 'string'
const esTextoONulo = (valor: unknown) => valor === null || typeof valor === 'string'
const opcionalTextoONulo = (valor: unknown) => valor === undefined || esTextoONulo(valor)

/** Los campos de la casilla que las pantallas leen. */
function esCasilla(valor: unknown): boolean {
  if (!esObjeto(valor)) return false
  return (
    [valor.moduloId, valor.moduloNombre, valor.servicioId, valor.servicioNombre].every(esTexto) &&
    esTextoONulo(valor.codigo) &&
    esTextoONulo(valor.horaLlamado) &&
    typeof valor.vecesLlamado === 'number' &&
    opcionalTextoONulo(valor.profesionalNombre) &&
    opcionalTextoONulo(valor.siguienteCodigo)
  )
}

/**
 * Que tiene que traer cada tipo de mensaje. Una linea por tipo nuevo; lo que
 * no esta aqui se descarta.
 */
const FORMA_POR_TIPO: Record<MensajeEnVivo['tipo'], (mensaje: Objeto) => boolean> = {
  latido: () => true,
  'turno.llamado': (m) => typeof m.repetido === 'boolean' && esCasilla(m.casilla),
  'modulo.liberado': (m) => esTexto(m.moduloId),
  'fila.cambiada': (m) => esTexto(m.servicioId) && esTextoONulo(m.profesionalId),
  'cartelera.cambiada': () => true,
  'configuracion.cambiada': () => true,
  'marca.cambiada': () => true,
  'datos.reiniciados': () => true,
  'dia.cambiado': () => true,
  'televisor.cambiado': (m) => Array.isArray(m.televisorIds),
  'admisiones.cambiadas': (m) => Array.isArray(m.salaIds),
  'conector.cambiado': (m) => esTexto(m.status) && typeof m.failures === 'number',
  'voz.prueba': (m) => esTexto(m.id) && typeof m.volumen === 'number' && typeof m.campanaAntes === 'boolean' && (m.genero === undefined || esGeneroVoz(m.genero)),
  'canal.listo': (m) => typeof m.alDia === 'boolean',
  'pantalla.desvinculada': () => true,
  'sesion.cerrada': () => true,
}

function esTipoConocido(tipo: unknown): tipo is MensajeEnVivo['tipo'] {
  return typeof tipo === 'string' && Object.hasOwn(FORMA_POR_TIPO, tipo)
}

function esMensajeEnVivo(valor: unknown): valor is MensajeEnVivo {
  return esObjeto(valor) && esTipoConocido(valor.tipo) && FORMA_POR_TIPO[valor.tipo](valor)
}

/**
 * Lee un mensaje del canal. Devuelve `null` si no es uno de los nuestros.
 *
 * Se valida la forma y no se da por buena: un evento con otra forma (de otra
 * version del servidor durante un despliegue, o roto) llegaba a la pantalla y
 * la tumbaba al leer `casilla.moduloId`. Lo desconocido se ignora.
 */
export function interpretarMensaje(datos: string): MensajeEnVivo | null {
  try {
    const leido: unknown = JSON.parse(datos)
    return esMensajeEnVivo(leido) ? leido : null
  } catch {
    return null
  }
}

const TIPOS_DE_CONTROL: ReadonlySet<string> = new Set([LATIDO.tipo, 'canal.listo', PANTALLA_DESVINCULADA.tipo, SESION_CERRADA.tipo])

/**
 * Los mensajes de control (latido, canal listo, desvinculada) hablan del canal,
 * no de los turnos: no traen ninguna novedad que pintar.
 */
export function esCambioDeDatos(mensaje: MensajeEnVivo): mensaje is EventoTurno {
  return !TIPOS_DE_CONTROL.has(mensaje.tipo)
}

/**
 * Si el evento cambia servicios, consultorios o profesionales: la
 * configuracion la edito el administrador, o se purgaron los datos. Las
 * pantallas que guardan los catalogos los vuelven a pedir solo entonces.
 */
export function cambiaLosCatalogos(evento: EventoTurno): boolean {
  return evento.tipo === 'configuracion.cambiada' || evento.tipo === 'datos.reiniciados'
}

type Fila = {
  servicioId?: string
  profesionalId?: string
  /**
   * En que consultorio se esta atendiendo esa fila, si es de uno solo. Las
   * ventanillas NO lo declaran: comparten fila, asi que lo que llame una le
   * quita gente a las demas.
   */
  moduloId?: string | null
  /**
   * El consultorio desde el que se llamo al paciente que el doctor tiene
   * abierto. Puede no ser el del selector: si lo llamo desde A y despues
   * cambio a B, que admision cierre ese turno libera A, y ese evento tiene que
   * llegarle o la pantalla sigue mostrando al paciente ya cerrado.
   */
  moduloDelTurnoAbierto?: string | null
}

/** Si el consultorio liberado es alguno de los que le importan a esta fila. */
function esConsultorioDeLaFila(moduloId: string, fila: Fila): boolean {
  if (!fila.moduloId) return true
  return moduloId === fila.moduloId || moduloId === fila.moduloDelTurnoAbierto
}

/**
 * Si el evento obliga a recargar a quien atiende esa fila.
 *
 * Los eventos que no son de fila pasan casi siempre: cambian el estado general
 * y le interesan a cualquiera que mire.
 *
 * La excepcion es el LLAMADO DE OTRO CONSULTORIO cuando quien pregunta atiende
 * una fila propia. Antes pasaban todos, asi que cada paciente que entraba en
 * cualquier consultorio hacia que las pantallas de los otros siete pidieran su
 * fila entera para pintar exactamente lo mismo. Y no le cambia nada: la fila de
 * un doctor son SUS pacientes. El llamado del propio consultorio si pasa,
 * porque ahi acaba de salir uno de la fila.
 */
export function afectaALaFila(evento: EventoTurno, fila: Fila): boolean {
  if (evento.tipo === 'turno.llamado') {
    if (!fila.moduloId || !evento.casilla.moduloId) return true
    return evento.casilla.moduloId === fila.moduloId
  }

  // Que un consultorio quede libre solo le importa a ESE consultorio. Antes
  // pasaba a todos: cada "Atendido" provocaba una recarga pesada en los doce.
  if (evento.tipo === 'modulo.liberado') {
    return esConsultorioDeLaFila(evento.moduloId, fila)
  }

  if (evento.tipo !== 'fila.cambiada') return true

  const esDelServicio = !fila.servicioId || evento.servicioId === fila.servicioId
  const esDelProfesional = !fila.profesionalId || evento.profesionalId === fila.profesionalId
  return esDelServicio && esDelProfesional
}
