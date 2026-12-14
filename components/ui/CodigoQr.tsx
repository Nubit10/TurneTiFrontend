/**
 * Un QR dibujado en SVG con el codificador propio (`lib/qr/codificar.ts`).
 * Fondo blanco y 4 modulos de margen, como pide el estandar para leerlo bien.
 */
import { useMemo } from 'react'
import { caminoDelQr, codificarQr } from '@/lib/qr/codificar'

export default function CodigoQr({ texto, etiqueta, className }: { texto: string; etiqueta: string; className?: string }) {
  const { camino, lado } = useMemo(() => caminoDelQr(codificarQr(texto)), [texto])
  return (
    <svg viewBox={`0 0 ${lado} ${lado}`} role="img" aria-label={etiqueta} shapeRendering="crispEdges" className={className}>
      <rect width={lado} height={lado} fill="#ffffff" />
      <path d={camino} fill="#0f172a" />
    </svg>
  )
}
