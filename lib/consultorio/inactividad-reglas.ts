/**
 * EL CIERRE POR INACTIVIDAD DE LA SESION DEL MEDICO: la regla, sin memoria ni
 * servidor (la lee tambien la pantalla del consultorio, en el navegador).
 *
 * DECISION DEL HOSPITAL (28 oct. 2026): si el medico deja el computador del
 * consultorio 3 horas sin tocar nada, su sesion se cierra sola y para volver
 * escribe su PIN otra vez. El PIN no cambia ni se invalida (sigue siendo
 * permanente, ver `lib/turnos/reglas-pin.ts`): lo que se cierra es la sesion.
 * Un equipo abandonado con la agenda abierta deja nombres de pacientes a la
 * vista de quien pase.
 *
 * QUE ES ACTIVIDAD: lo que hace el medico. Sus acciones (llamar, atendido,
 * ausente, repetir, confirmar) y la interaccion con la pantalla (clic, tecla,
 * toque), que la pantalla avisa como mucho cada `MS_ENTRE_AVISOS_DE_ACTIVIDAD`.
 * La recarga automatica y el canal en vivo NO lo son: si contaran, una
 * pantalla abandonada no se cerraria nunca.
 */

export const INACTIVIDAD_MEDICO_MS = 3 * 60 * 60 * 1000

/** Cada cuanto, como mucho, avisa la pantalla de que el medico la esta usando. */
export const MS_ENTRE_AVISOS_DE_ACTIVIDAD = 2 * 60 * 1000

/** El codigo del 401 de una sesion cerrada por inactividad, para que la pantalla vuelva al PIN. */
export const CODIGO_SESION_INACTIVA = 'sesion_inactiva'

export const MENSAJE_SESION_INACTIVA = 'Tu sesion se cerro por 3 horas sin uso. Escribe tu PIN para volver.'

/** El parametro con el que la pantalla del consultorio manda al PIN tras el cierre. */
export const MOTIVO_INACTIVIDAD = 'inactividad'

/** Si la ultima actividad ya quedo mas lejos que el tope. */
export function vencioPorInactividad(ultimaActividad: number, ahora: number): boolean {
  return ahora - ultimaActividad > INACTIVIDAD_MEDICO_MS
}
