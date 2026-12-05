/**
 * El identificador del build. Lo graba `next.config.js` AL COMPILAR
 * (`env.TURNOS_VERSION`, el commit de git), asi que queda igual en el codigo
 * del servidor y en el del navegador de ese mismo build: una pantalla abierta
 * antes de subir la version nueva trae el viejo y el servidor ya dice el nuevo.
 *
 * Vacio si no se pudo leer (sin git): entonces nunca se avisa.
 */
export const VERSION_DEL_SISTEMA: string = process.env.TURNOS_VERSION ?? ''
