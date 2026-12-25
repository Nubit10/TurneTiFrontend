/**
 * El aviso, DENTRO DEL NAVEGADOR, de que cambio un ticket de soporte (SPEC-66).
 *
 * Lo dispara el canal en vivo que la pantalla ya tiene abierto
 * (`lib/api/canal-en-vivo.ts`) al recibir `support.changed`; lo escuchan el
 * numero del boton «Soporte» y la conversacion abierta. Asi no se abre un
 * segundo canal ni se pregunta cada pocos segundos.
 */
export type CambioDeSoporte =
  | 'created'
  | 'asked'
  | 'answered'
  | 'priority'
  | 'closed'
  /** Solo de esta pestaña: se leyo un ticket y los numeros bajan. */
  | 'read'

/** `ticketId: null`: el canal se corto y no se sabe que cambio. */
export type AvisoDeSoporte = { ticketId: string | null; cambio: CambioDeSoporte | null }

const EVENTO = 'turnos:soporte-cambiado'

/** Nunca lanza: lo llama el canal que trae los llamados. */
export function avisarSoporteCambiado(aviso: AvisoDeSoporte = { ticketId: null, cambio: null }): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent<AvisoDeSoporte>(EVENTO, { detail: aviso }))
    }
  } catch {
    // Sin el aviso, el numero se pone al dia al volver a la pantalla.
  }
}

/** Devuelve con que dejar de escuchar. */
export function alCambiarElSoporte(hacer: (aviso: AvisoDeSoporte) => void): () => void {
  const oyente = (evento: Event) => hacer((evento as CustomEvent<AvisoDeSoporte>).detail ?? { ticketId: null, cambio: null })
  window.addEventListener(EVENTO, oyente)
  return () => window.removeEventListener(EVENTO, oyente)
}
