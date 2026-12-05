/**
 * Consultorio fijo del medico.
 *
 * A veces el reporte de Salud Plus trae al medico en un consultorio que no es,
 * y la carga diaria le cambiaba la puerta: el televisor la rotulaba mal el dia
 * entero. Con el consultorio fijo, la carga no se lo cambia (lo anota en el
 * resumen). El fijo NO salta la regla de fuera de uso: si ese consultorio se
 * desactiva, el medico no atiende (ver `profesional-atiende.ts`).
 *
 * Puro, compartido por los dos repositorios y por la carga.
 */

/**
 * Si el consultorio queda fijo despues de editar al medico.
 *
 * Quien cambia el consultorio A MANO esta corrigiendo al reporte: por eso queda
 * fijo por defecto, y el administrador lo puede desmarcar en la misma edicion.
 *
 * Sin consultorio no hay nada que fijar: un fijo con el consultorio vacio haria
 * que la carga no le asignara ninguno nunca, sin que nadie lo viera.
 */
export function consultorioFijoTrasEditar(edicion: {
  actual: boolean
  /** Lo que marco el administrador, si lo toco. */
  pedido?: boolean
  cambiaConsultorio: boolean
  /** El medico queda sin consultorio despues de la edicion. */
  sinConsultorio: boolean
}): boolean {
  if (edicion.sinConsultorio) return false
  if (edicion.pedido !== undefined) return edicion.pedido
  return edicion.cambiaConsultorio || edicion.actual
}

/**
 * Lo que marca el formulario al elegir consultorio, con la misma idea: sin
 * consultorio, no fijo; uno distinto del que tenia, fijo; volver al de antes
 * restaura lo que tenia.
 */
export function fijoAlElegirConsultorio(eleccion: {
  elegido: string | null
  original: string | null
  fijoOriginal: boolean
}): boolean {
  if (!eleccion.elegido) return false
  return eleccion.elegido === eleccion.original ? eleccion.fijoOriginal : true
}
