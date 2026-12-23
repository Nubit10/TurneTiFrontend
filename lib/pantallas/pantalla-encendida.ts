/**
 * La pantalla del televisor no se apaga sola mientras la cartelera esta a la
 * vista (SPEC-60).
 *
 * Se le pide al navegador (`navigator.wakeLock`), que lo suelta cada vez que la
 * pagina se oculta: por eso se vuelve a pedir al volver a la vista. Donde no
 * existe (navegadores viejos, sin https, la app de Android, que lo hace por su
 * cuenta) o si el sistema lo niega, la cartelera sigue igual y no se dice nada:
 * nadie en la sala puede hacer algo con ese aviso.
 */

/** Lo que devuelve el navegador al concederlo (`WakeLockSentinel`). */
export interface PantallaRetenida {
  release(): Promise<void>
}

/** `navigator.wakeLock`. */
export interface RetenedorDePantalla {
  request(tipo: 'screen'): Promise<PantallaRetenida>
}

export interface DocumentoALaVista {
  readonly visibilityState: string
  addEventListener(tipo: 'visibilitychange', alCambiar: () => void): void
  removeEventListener(tipo: 'visibilitychange', alCambiar: () => void): void
}

/** Devuelve la funcion que deja de hacerlo. */
export function mantenerLaPantallaEncendida(documento: DocumentoALaVista, retenedor: RetenedorDePantalla | undefined): () => void {
  if (!retenedor) return () => {}
  let vivo = true
  let retenida: PantallaRetenida | null = null

  const pedir = async () => {
    if (documento.visibilityState !== 'visible') return
    try {
      const nueva = await retenedor.request('screen')
      const sobra = vivo ? retenida : nueva
      if (vivo) retenida = nueva
      await sobra?.release()
    } catch {
      // Negado (poca bateria, politica del equipo): la cartelera sigue igual.
    }
  }
  const alCambiar = () => void pedir()

  alCambiar()
  documento.addEventListener('visibilitychange', alCambiar)
  return () => {
    vivo = false
    documento.removeEventListener('visibilitychange', alCambiar)
    retenida?.release().catch(() => {})
    retenida = null
  }
}
