'use client'

/**
 * El televisor de la sala dibujado dentro de otra pagina: Ajustes → Cartelera
 * (SPEC-59) y la Simulacion (SPEC-62).
 *
 * La cartelera se mide en `vmin` de la ventana, asi que se dibuja en un lienzo
 * 16:9 tan alto como el lado corto de la ventana (100 vmin) y se encoge entero
 * con `transform`: es la MISMA de la sala, no una imitacion.
 */
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react'
import Cartelera from './Cartelera'
import { useEspacioMedido } from './useDistribucion'

/** El lado corto de la ventana, en pixeles: 100 vmin. */
function useLadoCorto(): number {
  const [lado, setLado] = useState(0)
  useEffect(() => {
    const medir = () => setLado(Math.min(window.innerWidth, window.innerHeight))
    medir()
    window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
  }, [])
  return lado
}

/** El marco oscuro y la base. Lo de dentro es decorativo: `etiqueta` dice que se ve. */
export function MarcoDelTelevisor({ etiqueta, children }: { etiqueta: string; children: (ancho: number) => ReactNode }) {
  const [caja, medirCaja] = useEspacioMedido()
  return (
    <>
      <div role="img" aria-label={etiqueta} className="rounded-xl bg-slate-900 p-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.18)]">
        <div ref={medirCaja} aria-hidden className="relative aspect-video w-full overflow-hidden rounded-lg bg-[#EAF2FC]" style={{ containerType: 'inline-size' }}>
          {children(caja.ancho)}
        </div>
      </div>
      <div aria-hidden className="mx-auto h-3 w-16 bg-gradient-to-b from-slate-800 to-slate-500" style={{ clipPath: 'polygon(18% 0, 82% 0, 100% 100%, 0 100%)' }} />
    </>
  )
}

/** La cartelera encogida a `ancho` pixeles. Nada hasta que se conoce el tamaño. */
export function CarteleraAEscala({ ancho: anchoDeLaCaja, ...cartelera }: { ancho: number } & Omit<ComponentProps<typeof Cartelera>, 'enMiniatura' | 'controles'>) {
  const alto = useLadoCorto()
  const ancho = Math.round((alto * 16) / 9)
  if (alto <= 0 || anchoDeLaCaja <= 0) return null
  return (
    <div className="pointer-events-none absolute left-0 top-0 select-none" style={{ width: ancho, height: alto, transform: `scale(${anchoDeLaCaja / ancho})`, transformOrigin: 'left top' }}>
      <Cartelera {...cartelera} enMiniatura controles={null} />
    </div>
  )
}
