/**
 * Lecturas iguales y a la vez, una sola peticion (SPEC-69).
 *
 * Al abrir una pantalla, el marco, el aviso de soporte y el contenido pedian lo
 * mismo con 5 a 20 ms de diferencia: «Turnos en curso» leia los catalogos tres
 * veces. Con cien equipos abriendo a las 7 a. m. eso es trabajo repetido para el
 * servidor. Quien llega en los primeros `MS_PARA_COMPARTIR` se cuelga de la
 * peticion que ya salio.
 *
 * Nunca se entrega algo viejo: solo se comparte mientras la peticion esta en
 * curso, la ventana es mas corta que la agrupacion de avisos del canal en vivo
 * (300 ms), y `olvidar()` corta el reparto en cuanto se guarda un cambio.
 */
export const MS_PARA_COMPARTIR = 30

interface EnCurso<T> {
  desde: number
  esperan: number
  promesa: Promise<T>
  cancelar: () => void
}

export class LecturasCompartidas<T> {
  private readonly enCurso = new Map<string, EnCurso<T>>()

  /**
   * `lanzar` recibe la señal con que se corta la peticion de verdad: solo se
   * corta cuando ya nadie la espera. Quien cancela la suya recibe `alCancelar()`.
   */
  leer(llave: string, senal: AbortSignal | null | undefined, lanzar: (senal: AbortSignal) => Promise<T>, alCancelar: () => Error): Promise<T> {
    if (senal?.aborted) return Promise.reject(alCancelar())
    let lectura = this.enCurso.get(llave)
    if (!lectura || Date.now() - lectura.desde > MS_PARA_COMPARTIR) {
      const corte = new AbortController()
      const promesa = lanzar(corte.signal)
      // Desde que salio: con el equipo cargado, lanzarla sola ya gasta la ventana.
      const nueva: EnCurso<T> = { desde: Date.now(), esperan: 0, promesa, cancelar: () => corte.abort() }
      this.enCurso.set(llave, nueva)
      const soltar = () => {
        if (this.enCurso.get(llave) === nueva) this.enCurso.delete(llave)
      }
      nueva.promesa.then(soltar, soltar)
      lectura = nueva
    }
    return this.esperar(llave, lectura, senal, alCancelar)
  }

  /** Se guardo un cambio: lo que se pida desde ahora sale de nuevo. */
  olvidar() {
    this.enCurso.clear()
  }

  private esperar(llave: string, lectura: EnCurso<T>, senal: AbortSignal | null | undefined, alCancelar: () => Error): Promise<T> {
    lectura.esperan += 1
    if (!senal) return lectura.promesa
    return new Promise<T>((resolver, rechazar) => {
      const abandonar = () => {
        rechazar(alCancelar())
        lectura.esperan -= 1
        if (lectura.esperan > 0) return
        if (this.enCurso.get(llave) === lectura) this.enCurso.delete(llave)
        lectura.cancelar()
      }
      senal.addEventListener('abort', abandonar, { once: true })
      lectura.promesa.then(resolver, rechazar).finally(() => senal.removeEventListener('abort', abandonar))
    })
  }
}
