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

/**
 * Lo que pasa ahora mismo y no se guarda (SPEC-71): no cambia ningun ticket,
 * asi que nada se vuelve a pedir.
 */
export type SenalDeSoporte = { tipo: 'escribiendo'; ticketId: string } | { tipo: 'presencia'; persona: string; enLinea: boolean }

const EVENTO_DE_SENAL = 'turnos:soporte-ahora'

/** Nunca lanza: lo llama el canal que trae los llamados. */
function emitir<T>(evento: string, detail: T): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent<T>(evento, { detail }))
    }
  } catch {
    // Sin el aviso, el numero se pone al dia al volver a la pantalla.
  }
}

export const avisarSoporteCambiado = (aviso: AvisoDeSoporte = { ticketId: null, cambio: null }): void => emitir(EVENTO, aviso)

export const avisarSenalDeSoporte = (senal: SenalDeSoporte): void => emitir(EVENTO_DE_SENAL, senal)

/** Devuelve con que dejar de escuchar. */
export function alCambiarElSoporte(hacer: (aviso: AvisoDeSoporte) => void): () => void {
  const oyente = (evento: Event) => hacer((evento as CustomEvent<AvisoDeSoporte>).detail ?? { ticketId: null, cambio: null })
  window.addEventListener(EVENTO, oyente)
  return () => window.removeEventListener(EVENTO, oyente)
}

export function alLlegarSenalDeSoporte(hacer: (senal: SenalDeSoporte) => void): () => void {
  const oyente = (evento: Event) => hacer((evento as CustomEvent<SenalDeSoporte>).detail)
  window.addEventListener(EVENTO_DE_SENAL, oyente)
  return () => window.removeEventListener(EVENTO_DE_SENAL, oyente)
}
