/**
 * El cursor del televisor (SPEC-60): sin mover el raton, se oculta. Quieto en
 * medio de la cartelera tapaba el nombre de un paciente todo el dia.
 */

/** Cuanto se espera sin movimiento. */
export const MS_CURSOR_EN_REPOSO = 3000

export interface MovimientoDelRaton {
  readonly screenX: number
  readonly screenY: number
}

export interface VentanaConRaton {
  addEventListener(tipo: 'mousemove', alMover: (evento: MovimientoDelRaton) => void): void
  removeEventListener(tipo: 'mousemove', alMover: (evento: MovimientoDelRaton) => void): void
}

/**
 * Avisa `true` cuando hay que ocultarlo y `false` cuando vuelve. Cuenta desde
 * que se llama: un raton que nadie toca tambien se oculta. Devuelve la funcion
 * que deja de hacerlo.
 */
export function vigilarElCursor(ventana: VentanaConRaton, alCambiar: (oculto: boolean) => void): () => void {
  let oculto = false
  let ultimoLugar = ''
  let espera: ReturnType<typeof setTimeout> | undefined

  const poner = (nuevo: boolean) => {
    if (nuevo === oculto) return
    oculto = nuevo
    alCambiar(nuevo)
  }
  const esperar = () => {
    clearTimeout(espera)
    espera = setTimeout(() => poner(true), MS_CURSOR_EN_REPOSO)
  }
  const alMover = (evento: MovimientoDelRaton) => {
    // Hay navegadores que avisan de un "movimiento" cuando lo que cambia es la
    // pagina debajo del cursor quieto: un llamado nuevo lo volveria a mostrar.
    const lugar = `${evento.screenX},${evento.screenY}`
    if (lugar === ultimoLugar) return
    ultimoLugar = lugar
    poner(false)
    esperar()
  }

  esperar()
  ventana.addEventListener('mousemove', alMover)
  return () => {
    clearTimeout(espera)
    ventana.removeEventListener('mousemove', alMover)
  }
}
