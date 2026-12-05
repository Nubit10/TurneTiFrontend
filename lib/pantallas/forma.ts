/**
 * La forma del PIN de los televisores, sin nada de servidor: la lee tambien la
 * pantalla del PIN en el navegador del televisor.
 */

/** Tres digitos: se escriben con el control remoto sin teclado en pantalla. */
export const DIGITOS_PIN_PANTALLA = 3

export function esPinPantallaValido(pin: unknown): pin is string {
  return typeof pin === 'string' && new RegExp(`^\\d{${DIGITOS_PIN_PANTALLA}}$`).test(pin)
}

/**
 * Como viaja la sesion de un televisor de DEMOSTRACION: en la direccion, no en
 * una cookie. La guarda solo la memoria de la pagina, asi que al recargar o
 * reabrir la app se pierde y el televisor vuelve a pedir el PIN.
 */
export const PARAMETRO_SESION_DEMOSTRACION = 'demo'

/**
 * El estado la manda en esta CABECERA, no en la direccion: asi no queda en el
 * registro de peticiones de nginx. El canal (SSE) si la lleva en la direccion,
 * porque `EventSource` no deja poner cabeceras; es una sesion en memoria, sin
 * datos reales, que vence sola y se cierra al salir de la demostracion.
 */
export const CABECERA_SESION_DEMOSTRACION = 'x-turnos-demo'

/**
 * La sesion de demostracion que trae la respuesta del PIN, o null si el PIN
 * vinculo un televisor real (ese queda con su cookie y no trae nada).
 */
export function sesionDeDemostracionDe(respuesta: unknown): string | null {
  if (typeof respuesta !== 'object' || respuesta === null) return null
  const esDemostracion = 'demostracion' in respuesta && respuesta.demostracion === true
  const sesion = 'sesion' in respuesta ? respuesta.sesion : null
  return esDemostracion && typeof sesion === 'string' && sesion ? sesion : null
}

export interface RutasDelTelevisor {
  estado: string
  /** Cabeceras para pedir el estado (la sesion de demostracion, si la hay). */
  cabecerasEstado: Record<string, string>
  canal: string
}

/** De donde lee el televisor su estado y su canal, real o de demostracion. */
export function rutasDelTelevisor(sesionDemostracion: string | null): RutasDelTelevisor {
  if (!sesionDemostracion) return { estado: '/api/pantallas/estado', cabecerasEstado: {}, canal: '/api/pantallas/stream' }
  return {
    estado: '/api/pantallas/estado',
    cabecerasEstado: { [CABECERA_SESION_DEMOSTRACION]: sesionDemostracion },
    canal: `/api/pantallas/stream?${PARAMETRO_SESION_DEMOSTRACION}=${encodeURIComponent(sesionDemostracion)}`,
  }
}
