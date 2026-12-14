'use client'

/**
 * Imprime el PIN de uno o varios medicos (SPEC-40): una tarjeta por medico
 * con su nombre, su PIN con guion y como entrar. Va en un `iframe` escondido,
 * como el comprobante de la ventanilla: sin menu ni el resto de la pagina.
 */
const escapar = (valor: string) =>
  valor.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c)

export interface PinParaImprimir {
  nombre: string
  pin: string
}

function documento(pines: readonly PinParaImprimir[], direccion: string): string {
  const tarjetas = pines
    .map(
      (p) => `<section class="tarjeta">
        <p class="etiqueta">PIN de entrada al consultorio</p>
        <p class="nombre">${escapar(p.nombre)}</p>
        <p class="pin">${escapar(p.pin)}</p>
        <p class="pie">Entra en <strong>${escapar(direccion)}</strong> y escribe tu PIN.<br>Es personal: no lo compartas.</p>
      </section>`,
    )
    .join('')
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>PIN de médicos</title><style>
    @page { margin: 12mm; }
    body { font-family: Arial, Helvetica, sans-serif; color: #000; margin: 0; }
    .tarjeta { border: 1px dashed #555; border-radius: 8px; padding: 14px 18px; margin: 0 0 10mm; width: 85mm; break-inside: avoid; }
    p { margin: 0 0 6px; }
    .etiqueta { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #444; }
    .nombre { font-size: 15px; font-weight: bold; }
    .pin { font-family: 'Courier New', monospace; font-size: 30px; font-weight: bold; letter-spacing: 2px; margin: 6px 0 8px; }
    .pie { font-size: 11px; color: #333; margin: 0; }
  </style></head><body>${tarjetas}</body></html>`
}

export function imprimirPines(pines: readonly PinParaImprimir[]): void {
  if (typeof document === 'undefined' || pines.length === 0) return
  const marco = document.createElement('iframe')
  marco.setAttribute('aria-hidden', 'true')
  marco.tabIndex = -1
  Object.assign(marco.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' })
  document.body.appendChild(marco)
  const ventana = marco.contentWindow
  const doc = ventana?.document
  if (!ventana || !doc) {
    marco.remove()
    return
  }
  doc.open()
  doc.write(documento(pines, `${window.location.origin}/medico`))
  doc.close()
  ventana.focus()
  ventana.print()
  setTimeout(() => marco.remove(), 60_000)
}
