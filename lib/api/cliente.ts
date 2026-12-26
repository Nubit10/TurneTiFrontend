import type { Turno } from '@/lib/turnos/types'
import { diaColombia } from '@/lib/turnos/tiempo'
import { CODIGO_SESION_INACTIVA } from '@/lib/consultorio/inactividad-reglas'
import { anotarInicioDePeticion, avisarDatosGuardados } from '@/lib/version/actividad'
import { avisarPermisoNegado } from '@/lib/permissions/aviso-de-permisos'
import { LecturasCompartidas } from './lecturas-compartidas'

/**
 * Error de la API que conserva el codigo HTTP (para distinguir un 401) y el
 * cuerpo de la respuesta (el 409 de un turno trae ahi el estado real).
 */
export class ErrorApi extends Error {
  readonly status: number
  readonly cuerpo: unknown
  /**
   * Segundos que pidio esperar el servidor (cabecera `Retry-After` de un 429).
   * `null` si no lo dijo. Es informativo: el cliente NO reintenta solo.
   */
  readonly reintentarEnSegundos: number | null

  constructor(mensaje: string, status: number, cuerpo: unknown = null, reintentarEnSegundos: number | null = null) {
    super(mensaje)
    this.name = 'ErrorApi'
    this.status = status
    this.cuerpo = cuerpo
    this.reintentarEnSegundos = reintentarEnSegundos
  }
}

/**
 * `Retry-After` en segundos. El estandar tambien admite una fecha HTTP: se
 * convierte a los segundos que faltan.
 */
export function segundosDeReintento(valor: string | null, ahora = Date.now()): number | null {
  if (!valor) return null
  const texto = valor.trim()
  if (/^\d+$/.test(texto)) return Number(texto)
  const fecha = Date.parse(texto)
  return Number.isNaN(fecha) ? null : Math.max(0, Math.ceil((fecha - ahora) / 1000))
}

/**
 * Demasiadas acciones seguidas (429 del Backend: 120 cambios por minuto por
 * usuario, 600 por IP). Se muestra el mensaje del servidor tal cual y NO se
 * reintenta en automatico: reintentar es justo lo que alarga el freno.
 */
export function esDemasiadasAcciones(error: unknown): boolean {
  return error instanceof ErrorApi && error.status === 429
}

/**
 * La propia pantalla cancelo la peticion (salio otra mas nueva, o se cerro).
 *
 * NO ES UN ERROR y no se le muestra a nadie: es "la ultima peticion gana"
 * haciendo su trabajo. Tiene su propio tipo para que ninguna pantalla lo
 * confunda con un fallo de red y pinte un aviso rojo por nada.
 */
export class PeticionCancelada extends Error {
  constructor() {
    super('La petición se canceló porque salió otra más nueva.')
    this.name = 'PeticionCancelada'
  }
}

export function esCancelacion(error: unknown): boolean {
  return error instanceof PeticionCancelada
}

/** Lo que ve el funcionario cuando no hay red. Nada de "Failed to fetch". */
export const MENSAJE_SIN_CONEXION = 'Sin conexión con el servidor. Revisa el internet e intenta de nuevo.'
const MENSAJE_SIN_RESPUESTA = 'El servidor tardó demasiado en responder. Revisa la conexión e intenta de nuevo.'
const MENSAJE_SERVIDOR_REINICIANDOSE = 'El servidor no está disponible en este momento (puede estar reiniciándose). Vuelve a intentarlo en unos segundos.'

/**
 * Traduce lo que lanza `fetch` a algo que se pueda leer en un mostrador.
 *
 * `fetch` avisa de la falta de red con un `TypeError` ("Failed to fetch",
 * en ingles y sin decir que hacer). La cancelacion puede venir de quien llama
 * (se ignora) o del limite de tiempo (se dice que tardo demasiado).
 */
function traducirFalloDeRed(error: unknown, cancelacion: { porQuienLlama: boolean; porTiempo: boolean }): Error {
  if (cancelacion.porQuienLlama) return new PeticionCancelada()
  if (cancelacion.porTiempo) return new Error(MENSAJE_SIN_RESPUESTA)
  if (error instanceof TypeError) return new Error(MENSAJE_SIN_CONEXION)
  return error instanceof Error ? error : new Error(MENSAJE_SIN_CONEXION)
}

/**
 * Cuanto se espera una respuesta antes de darla por perdida.
 *
 * Sin limite, con la red lenta una peticion se quedaba colgada minutos: los
 * botones seguian bloqueados ("cargando") y la pantalla no se ponia al dia.
 * Si la peticion trae su propia `signal`, manda esa.
 */
export const MS_LIMITE_PETICION = 20000

export type OpcionesPedir = RequestInit & {
  /**
   * Desactiva el envio al login cuando la respuesta es 401.
   *
   * Lo usa la pantalla del doctor, que no entra con sesion sino con un enlace
   * temporal: ahi un 401 significa "el enlace vencio", y mandarlo a un login
   * donde no tiene cuenta no le sirve de nada. Esa pantalla ya muestra su
   * propio aviso.
   */
  sinRedirigirAlLogin?: boolean
  /**
   * Limite de tiempo propio, para lo que tarda de verdad (subir y procesar el
   * reporte de citas). Por defecto `MS_LIMITE_PETICION`.
   */
  msLimite?: number
  /** Un POST que solo consulta (una busqueda): no cuenta como datos guardados. */
  soloLee?: boolean
}

/**
 * Cliente HTTP minimo para las pantallas internas.
 *
 * Lanza `ErrorApi` con el mensaje que devuelve la API, para que cada pantalla
 * lo muestre tal cual en su aviso en lugar de un texto generico.
 *
 * SESION CAIDA: un 401 manda al login. Antes no, y el resultado era peligroso
 * en un mostrador: la sesion dura una jornada, asi que vencia estando el
 * funcionario trabajando (o caia en el acto si el administrador desactivaba la
 * cuenta). A partir de ahi la pantalla seguia mostrando los datos de antes
 * —pacientes, citas, la fila— y cada accion respondia "No autorizado" en un
 * aviso pequeño. Nadie lee eso como "volve a entrar": se lee como un error
 * raro, se reintenta, y entretanto se cree haber registrado llegadas que no se
 * registraron.
 */
export async function pedir<T>(url: string, opciones?: OpcionesPedir): Promise<T> {
  const { sinRedirigirAlLogin, msLimite = MS_LIMITE_PETICION, soloLee = false, ...init } = opciones ?? {}
  const { res, cuerpo } = await enviarUnaVez(url, init, msLimite)

  if (!res.ok) {
    irAlLoginSiCaducoLaSesion(res.status, sinRedirigirAlLogin)
    throw new ErrorApi(
      mensajeDeLaApi(cuerpo) ?? mensajePorEstado(res.status),
      res.status,
      cuerpo,
      segundosDeReintento(res.headers.get('retry-after')),
    )
  }
  // 204 (borrar el conector, SPEC-42) no trae cuerpo y es una respuesta buena.
  if (res.status === 204) {
    if (!soloLee && esEscritura(init)) avisarDatosGuardados()
    return undefined as T
  }
  // Un 200 que no es JSON no es una respuesta buena: es un portal cautivo o
  // una pagina intermedia. Antes se devolvia `{}` como si lo fuera, y la
  // pantalla se caia al leer `modulos` o `pendientes` de un objeto vacio.
  if (cuerpo === SIN_JSON) throw new Error(MENSAJE_SIN_CONEXION)
  if (!soloLee && esEscritura(init)) avisarDatosGuardados()
  return cuerpo as T
}

/** Un POST, PUT, PATCH o DELETE aceptado: lo que el formulario tenia ya quedo guardado. */
function esEscritura(init: RequestInit): boolean {
  return (init.method ?? 'GET').toUpperCase() !== 'GET'
}

/**
 * Como `pedir`, pero la respuesta buena son BYTES de audio (SPEC-28:
 * "Escuchar" en Ajustes). Un error trae JSON con `message` y lanza `ErrorApi`.
 */
export async function pedirAudio(url: string, opciones?: OpcionesPedir): Promise<Blob> {
  const { sinRedirigirAlLogin, msLimite = MS_LIMITE_PETICION, ...init } = opciones ?? {}
  const limite = new AbortController()
  const soltarExterna = reenviarCancelacion(init.signal, limite)
  const temporizador = setTimeout(() => limite.abort(), msLimite)
  const terminarPeticion = anotarInicioDePeticion()
  try {
    const res = await fetch(url, { ...init, cache: 'no-store', signal: limite.signal, headers: cabecerasDe(init) })
    if (res.ok) return await res.blob()
    const cuerpo: unknown = await res.json().catch(() => null)
    irAlLoginSiCaducoLaSesion(res.status, sinRedirigirAlLogin)
    throw new ErrorApi(mensajeDeLaApi(cuerpo) ?? mensajePorEstado(res.status), res.status, cuerpo)
  } catch (error) {
    if (error instanceof ErrorApi) throw error
    const porQuienLlama = Boolean(init.signal?.aborted)
    throw traducirFalloDeRed(error, { porQuienLlama, porTiempo: limite.signal.aborted && !porQuienLlama })
  } finally {
    clearTimeout(temporizador)
    soltarExterna()
    terminarPeticion()
  }
}

/**
 * Sube un archivo (`FormData`) y cuenta el avance (SPEC-30: un video de 50 MB
 * tarda). `fetch` no da el avance de la subida; `XMLHttpRequest` si
 * (`upload.onprogress`). `alAvanzar` recibe de 0 a 1. Sin limite de tiempo
 * propio: lo pone quien llama con `signal`. Los errores, como en `pedir`.
 */
export function subirConProgreso<T>(
  url: string,
  formulario: FormData,
  opciones: { metodo?: 'POST' | 'PUT'; alAvanzar?: (fraccion: number) => void; signal?: AbortSignal; sinRedirigirAlLogin?: boolean } = {},
): Promise<T> {
  return new Promise<T>((resolver, rechazar) => {
    const xhr = new XMLHttpRequest()
    const terminarPeticion = anotarInicioDePeticion()
    const cancelar = () => xhr.abort()
    const terminar = () => {
      terminarPeticion()
      opciones.signal?.removeEventListener('abort', cancelar)
    }
    if (opciones.signal?.aborted) {
      terminar()
      rechazar(new PeticionCancelada())
      return
    }
    opciones.signal?.addEventListener('abort', cancelar)
    xhr.open(opciones.metodo ?? 'POST', url)
    xhr.upload.onprogress = (evento) => {
      if (evento.lengthComputable && evento.total > 0) opciones.alAvanzar?.(evento.loaded / evento.total)
    }
    xhr.onload = () => {
      terminar()
      let cuerpo: unknown = null
      try {
        cuerpo = xhr.responseText ? JSON.parse(xhr.responseText) : null
      } catch {
        cuerpo = SIN_JSON
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        irAlLoginSiCaducoLaSesion(xhr.status, opciones.sinRedirigirAlLogin)
        rechazar(new ErrorApi(mensajeDeLaApi(cuerpo) ?? mensajePorEstado(xhr.status), xhr.status, cuerpo))
        return
      }
      if (cuerpo === SIN_JSON) {
        rechazar(new Error(MENSAJE_SIN_CONEXION))
        return
      }
      avisarDatosGuardados()
      resolver(cuerpo as T)
    }
    xhr.onerror = () => {
      terminar()
      rechazar(new Error(MENSAJE_SIN_CONEXION))
    }
    xhr.onabort = () => {
      terminar()
      rechazar(new PeticionCancelada())
    }
    xhr.send(formulario)
  })
}

/** Marca de "la respuesta no traia JSON legible". */
const SIN_JSON = Symbol('sin-json')

type Respuesta = Awaited<ReturnType<typeof enviar>>
const lecturas = new LecturasCompartidas<Respuesta>()

/**
 * Una lectura simple que ya va en camino se comparte (ver `lecturas-compartidas`);
 * cada quien recibe su copia, para que nadie cambie la del vecino. Lo demas sale
 * siempre, y al terminar una escritura ninguna lectura anterior se reparte.
 */
async function enviarUnaVez(url: string, init: RequestInit, msLimite: number): Promise<Respuesta> {
  if (esEscritura(init)) {
    try {
      return await enviar(url, init, msLimite)
    } finally {
      lecturas.olvidar()
    }
  }
  const soloSenal = Object.keys(init).every((campo) => campo === 'signal' || campo === 'method')
  if (!soloSenal || msLimite !== MS_LIMITE_PETICION) return enviar(url, init, msLimite)
  let mia = false
  const respuesta = await lecturas.leer(
    url,
    init.signal,
    (signal) => {
      mia = true
      return enviar(url, { ...init, signal }, msLimite)
    },
    () => new PeticionCancelada(),
  )
  return mia || typeof respuesta.cuerpo !== 'object' ? respuesta : { res: respuesta.res, cuerpo: structuredClone(respuesta.cuerpo) }
}

/**
 * Hace la peticion y lee el cuerpo, con limite de tiempo y la cancelacion de
 * quien llama. El limite corre SIEMPRE, tambien cuando quien llama trae su
 * propia `signal`: antes, con una `signal` propia, la peticion podia quedarse
 * colgada sin limite. Leer el cuerpo entra en el limite: con la red lenta, es
 * ahi donde se queda colgada.
 */
async function enviar(url: string, init: RequestInit, msLimite: number) {
  const limite = new AbortController()
  const soltarExterna = reenviarCancelacion(init.signal, limite)
  const temporizador = setTimeout(() => limite.abort(), msLimite)
  // Con una peticion en curso la pantalla no se recarga sola (ver `lib/version`).
  const terminarPeticion = anotarInicioDePeticion()
  try {
    const res = await fetch(url, { ...init, signal: limite.signal, headers: cabecerasDe(init) })
    const cuerpo: unknown = await res.json().catch(() => SIN_JSON)
    return { res, cuerpo }
  } catch (error) {
    const porQuienLlama = Boolean(init.signal?.aborted)
    throw traducirFalloDeRed(error, { porQuienLlama, porTiempo: limite.signal.aborted && !porQuienLlama })
  } finally {
    clearTimeout(temporizador)
    soltarExterna()
    terminarPeticion()
  }
}

/**
 * Las cabeceras: JSON por defecto, salvo con un formulario (subida de un
 * archivo), donde el navegador tiene que poner la suya con el separador. Con la
 * cabecera equivocada el servidor no encuentra el archivo.
 */
function cabecerasDe(init: RequestInit): HeadersInit | undefined {
  if (init.body instanceof FormData) return init.headers
  return { 'Content-Type': 'application/json', ...init.headers }
}

/**
 * Sesion caida: manda al login y vuelve aqui despues de entrar.
 *
 * Recarga completa a proposito, no `router.push`: con la sesion vencida hay que
 * TIRAR el estado que quedo en memoria —la fila, las citas, el paciente a medio
 * registrar—, no navegar por encima de el. La URL va absoluta contra el origen
 * actual porque Next avisa de los destinos relativos.
 */
function irAlLoginSiCaducoLaSesion(status: number, sinRedirigirAlLogin?: boolean) {
  if (status === 403) avisarPermisoNegado()
  if (status !== 401 || sinRedirigirAlLogin) return
  irAlLoginPorSesionVencida()
}

/** Al login con "la sesion expiro", volviendo despues a esta misma pantalla. */
export function irAlLoginPorSesionVencida() {
  if (typeof window === 'undefined') return
  const volverA = encodeURIComponent(window.location.pathname + window.location.search)
  window.location.href = new URL(`/auth/login?sesion=expirada&volverA=${volverA}`, window.location.origin).toString()
}

/** NestJS antepone donde esta un dato anidado («admins.1.La contraseña debe…»): eso no se le muestra a nadie. */
const sinRutaDelCampo = (mensaje: string) => mensaje.replace(/^(?:[a-z]\w*\.(?:\d+\.)?)+(?=[A-ZÁÉÍÓÚÑ¿¡])/, '')

/**
 * El mensaje que escribio la API, si la respuesta fue JSON y lo trae.
 *
 * NestJS responde `{ message, error, statusCode }`: `message` es el texto para
 * la persona ("Se hicieron demasiadas acciones seguidas. Espera 30 segundos...")
 * y `error` solo el nombre del estado ("Too Many Requests"), asi que manda
 * `message`. `error` queda para respuestas que solo traen ese campo.
 */
export function mensajeDeLaApi(cuerpo: unknown): string | null {
  if (typeof cuerpo !== 'object' || cuerpo === null) return null
  if ('message' in cuerpo) {
    const { message } = cuerpo
    if (typeof message === 'string' && message) return message
    if (Array.isArray(message) && message.length && message.every((m) => typeof m === 'string')) return message.map(sinRutaDelCampo).join(' ')
  }
  if ('error' in cuerpo && typeof cuerpo.error === 'string' && cuerpo.error) return cuerpo.error
  return null
}

/**
 * Lo que se dice cuando la respuesta no trae mensaje propio.
 *
 * Pasa cuando contesta nginx y no la aplicacion (limite de peticiones,
 * servidor reiniciandose, subida demasiado grande): el cuerpo es HTML y antes
 * el funcionario leia "Ocurrio un error inesperado", que no dice que hacer.
 */
const MENSAJE_POR_ESTADO: Record<number, string> = {
  // El Backend siempre explica sus 500: uno sin mensaje es de Next, que no lo encontró encendido.
  500: MENSAJE_SERVIDOR_REINICIANDOSE,
  413: 'El archivo es demasiado grande para subirlo. Divide el reporte e inténtalo de nuevo.',
  429: 'Se hicieron demasiadas acciones seguidas. Espera unos segundos y vuelve a intentarlo.',
  502: MENSAJE_SERVIDOR_REINICIANDOSE,
  503: 'El servidor no está disponible en este momento (está muy ocupado). Vuelve a intentarlo en unos segundos.',
  504: MENSAJE_SIN_RESPUESTA,
}

function mensajePorEstado(status: number): string {
  return MENSAJE_POR_ESTADO[status] ?? 'Ocurrió un error inesperado. Vuelve a intentarlo; si sigue pasando, avisa a sistemas.'
}

/** Si la `signal` de quien llama se cancela, cancela tambien la propia. */
function reenviarCancelacion(externa: AbortSignal | null | undefined, propia: AbortController): () => void {
  if (!externa) return () => {}
  if (externa.aborted) propia.abort()
  const cancelar = () => propia.abort()
  externa.addEventListener('abort', cancelar)
  return () => externa.removeEventListener('abort', cancelar)
}

function pareceTurno(valor: unknown): valor is Turno {
  return typeof valor === 'object' && valor !== null && 'id' in valor && 'estado' in valor
}

/**
 * El turno abierto real que trae un 409 de "llamar al siguiente", o null si el
 * error no es ese conflicto (o si el real es "ninguno").
 *
 * Es lo que deja a la pantalla ponerse al dia en el acto cuando el funcionario
 * pulso sobre un estado viejo (se perdio la respuesta de un llamado anterior).
 */
export function turnoRealDelConflicto(error: unknown): Turno | null {
  if (!(error instanceof ErrorApi) || error.status !== 409) return null
  const { cuerpo } = error
  if (typeof cuerpo !== 'object' || cuerpo === null || !('turnoActual' in cuerpo)) return null
  return pareceTurno(cuerpo.turnoActual) ? cuerpo.turnoActual : null
}

/**
 * Si el servidor RECHAZO el acceso (401/403), en vez de haber fallado la red.
 *
 * La diferencia importa donde el acceso puede vencer de verdad: un microcorte
 * de wifi no es un enlace vencido, y tratarlo como tal deja al doctor mirando
 * un cartel de "enlace no valido" con el enlace bueno en la mano.
 */
export function esRechazoDeAcceso(error: unknown): boolean {
  return error instanceof ErrorApi && (error.status === 401 || error.status === 403)
}

/** El 401 de la sesion del medico cerrada por 3 horas sin uso: se vuelve al PIN, no a "enlace no valido". */
export function esSesionInactiva(error: unknown): boolean {
  if (!(error instanceof ErrorApi) || error.status !== 401) return false
  const { cuerpo } = error
  return typeof cuerpo === 'object' && cuerpo !== null && 'codigo' in cuerpo && cuerpo.codigo === CODIGO_SESION_INACTIVA
}

export function mensajeDeError(error: unknown) {
  if (esCancelacion(error)) return undefined
  return error instanceof Error ? error.message : undefined
}

/** Fecha de hoy en Colombia, en formato AAAA-MM-DD (para inputs `type="date"`). */
export function hoyEnColombia() {
  return diaColombia(new Date())
}

export function horaCorta(iso?: string | null) {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('es-CO', {
    // "4:00 p. m.", como `horaEn12`: con dos digitos salia "04:00 p. m." al lado de "4:00 p. m.".
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/Bogota',
  }).format(new Date(iso))
}
