'use client'

/**
 * Imprime el comprobante de un turno entregado (SPEC-32) en una tirilla de
 * 80 mm. Va en un `iframe` escondido: asi no sale el menu ni el resto de la
 * pagina, y no hace falta abrir una ventana (el navegador la bloquearia,
 * porque se imprime cuando llega la respuesta, no en el clic).
 */
import { pacientesAntes, rotuloDelConsultorioDelComprobante, type ComprobanteDeLlegada } from '@/lib/citas/llegada'

const escapar = (valor: string) =>
  valor.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c)

function documento(c: ComprobanteDeLlegada, negocio: string | null, ahora: Date): string {
  const hora = new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Bogota',
  }).format(ahora)
  const consultorio = rotuloDelConsultorioDelComprobante(c)
  const filas = [
    negocio ? `<p class="negocio">${escapar(negocio)}</p>` : '',
    `<p class="nombre">${escapar(c.paciente ?? 'Sin nombre')}</p>`,
    c.servicio ? `<p class="servicio">${escapar(c.servicio)}</p>` : '',
    c.profesional ? `<p>${escapar(c.profesional)}</p>` : '',
    consultorio ? `<p>${escapar(consultorio)}</p>` : '',
    c.antes !== null ? `<p>${escapar(pacientesAntes(c.antes))}</p>` : '',
    `<p class="pie">Lo llamaremos por su nombre. Esté atento a la pantalla.<br>${escapar(hora)}</p>`,
  ]
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Comprobante</title><style>
    @page { size: 80mm auto; margin: 4mm; }
    body { font-family: Arial, Helvetica, sans-serif; text-align: center; color: #000; margin: 0; }
    p { margin: 0 0 6px; font-size: 13px; }
    .negocio { font-weight: bold; font-size: 14px; }
    .nombre { font-size: 26px; font-weight: bold; line-height: 1.15; margin: 8px 0; overflow-wrap: anywhere; }
    .servicio { font-size: 16px; font-weight: bold; }
    .pie { margin-top: 10px; font-size: 11px; }
  </style></head><body>${filas.join('')}</body></html>`
}

export function imprimirComprobante(c: ComprobanteDeLlegada, negocio: string | null = null): void {
  if (typeof document === 'undefined') return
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
  doc.write(documento(c, negocio, new Date()))
  doc.close()
  // `print` bloquea hasta cerrar el dialogo en casi todos los navegadores; el
  // marco se quita despues, con margen para los que no bloquean.
  ventana.focus()
  ventana.print()
  setTimeout(() => marco.remove(), 60_000)
}
