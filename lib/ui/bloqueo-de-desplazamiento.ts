/*
 * UN SOLO BLOQUEO DEL DESPLAZAMIENTO PARA TODA LA PAGINA.
 *
 * Antes cada ventana (Modal, BottomSheet, menu movil) guardaba el `overflow`
 * del body, ponia `hidden` y al cerrar devolvia lo guardado. Con dos abiertas
 * a la vez (detalle de cita y su confirmacion, o mover paciente) que se
 * cierran en el mismo render, la segunda habia guardado `hidden` y lo
 * devolvia al final: la pagina quedaba sin poder desplazarse hasta recargar.
 * Aqui se cuenta cuantas ventanas lo piden y solo la ultima en cerrar suelta.
 */

type EstiloDelCuerpo = { overflow: string }
type CuerpoDelDocumento = { style: EstiloDelCuerpo }

export type BloqueoDeDesplazamiento = {
  /** Bloquea y devuelve la funcion que lo suelta; soltar dos veces no hace nada. */
  bloquear: () => () => void
  /** Red de seguridad: sin ventanas abiertas, quita un `hidden` que haya quedado. */
  limpiarSiQuedoTrabado: () => void
}

export function crearBloqueoDeDesplazamiento(obtenerCuerpo: () => CuerpoDelDocumento | null): BloqueoDeDesplazamiento {
  let abiertas = 0
  let overflowOriginal = ''

  function ponerBloqueo() {
    const cuerpo = obtenerCuerpo()
    if (!cuerpo) return
    overflowOriginal = cuerpo.style.overflow === 'hidden' ? '' : cuerpo.style.overflow
    cuerpo.style.overflow = 'hidden'
  }

  function quitarBloqueo() {
    const cuerpo = obtenerCuerpo()
    if (cuerpo) cuerpo.style.overflow = overflowOriginal
  }

  function soltarUna() {
    abiertas = Math.max(0, abiertas - 1)
    if (abiertas === 0) quitarBloqueo()
  }

  function bloquear() {
    if (abiertas === 0) ponerBloqueo()
    abiertas += 1
    let suelto = false
    return () => {
      if (suelto) return
      suelto = true
      soltarUna()
    }
  }

  function limpiarSiQuedoTrabado() {
    const cuerpo = obtenerCuerpo()
    if (abiertas === 0 && cuerpo?.style.overflow === 'hidden') cuerpo.style.overflow = ''
  }

  return { bloquear, limpiarSiQuedoTrabado }
}

function cuerpoDelNavegador(): CuerpoDelDocumento | null {
  return typeof document === 'undefined' ? null : document.body
}

/** La instancia compartida por todas las ventanas de la pagina. */
export const bloqueoDeDesplazamiento = crearBloqueoDeDesplazamiento(cuerpoDelNavegador)
