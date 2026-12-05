/**
 * Lo que el aviso de version necesita saber de la pantalla, sin acoplarse a
 * ella: si el televisor anuncia un llamado y si el medico tiene un paciente en
 * atencion. Las pantallas lo anotan; `AvisoDeVersion` lo lee y escucha.
 *
 * Estado del navegador, una sola pestaña: no viaja al servidor.
 */
const EVENTO_ATENCION = 'turnos:paciente-en-atencion'
export const EVENTO_CANAL_ABIERTO = 'turnos:canal-abierto'

let ultimoAnuncioEn = 0
let pacienteEnAtencion = false

/** El televisor empezo a anunciar un llamado (campana y voz). */
export function anotarAnuncio(): void {
  ultimoAnuncioEn = Date.now()
}

export function msDesdeElUltimoAnuncio(): number {
  return Date.now() - ultimoAnuncioEn
}

export function anotarPacienteEnAtencion(hay: boolean): void {
  if (hay === pacienteEnAtencion) return
  pacienteEnAtencion = hay
  avisar(EVENTO_ATENCION)
}

export function hayPacienteEnAtencion(): boolean {
  return pacienteEnAtencion
}

export function alCambiarLaAtencion(escuchar: () => void): () => void {
  return escucharEvento(EVENTO_ATENCION, escuchar)
}

/**
 * El canal en vivo (re)abrio: tras subir una version el servidor se reinicia y
 * todas las pantallas reconectan. Es el momento de preguntar la version, sin
 * sondeo periodico (todo el hospital sale por una sola IP).
 */
export function avisarCanalAbierto(): void {
  avisar(EVENTO_CANAL_ABIERTO)
}

export function alAbrirseElCanal(escuchar: () => void): () => void {
  return escucharEvento(EVENTO_CANAL_ABIERTO, escuchar)
}

/** Como `avisarLogoCambiado`: un aviso que no llega nunca tumba a quien avisa. */
function avisar(evento: string) {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') window.dispatchEvent(new Event(evento))
  } catch {
    // Sin aviso de version hasta la proxima ocasion; los turnos siguen llegando.
  }
}

function escucharEvento(evento: string, escuchar: () => void): () => void {
  window.addEventListener(evento, escuchar)
  return () => window.removeEventListener(evento, escuchar)
}

let peticionesEnCurso = 0
const EVENTO_GUARDADO = 'turnos:datos-guardados'

/**
 * Una peticion al servidor empezo; la funcion devuelta la da por terminada.
 * Mientras haya alguna en curso la pantalla no se recarga sola: cortaria una
 * llegada, un llamado o un cierre a medias.
 */
export function anotarInicioDePeticion(): () => void {
  peticionesEnCurso += 1
  let terminada = false
  return () => {
    if (terminada) return
    terminada = true
    peticionesEnCurso -= 1
  }
}

/** La tarea cuenta como peticion en curso hasta que termina, bien o mal. */
export async function conPeticionEnCurso<T>(tarea: () => Promise<T>): Promise<T> {
  const terminar = anotarInicioDePeticion()
  try {
    return await tarea()
  } finally {
    terminar()
  }
}

export function hayPeticionEnCurso(): boolean {
  return peticionesEnCurso > 0
}

/** El servidor acepto un cambio: lo escrito en los formularios ya quedo guardado. */
export function avisarDatosGuardados(): void {
  avisar(EVENTO_GUARDADO)
}

export function alGuardarseLosDatos(escuchar: () => void): () => void {
  return escucharEvento(EVENTO_GUARDADO, escuchar)
}
