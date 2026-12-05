'use client'

/**
 * La imagen del logo: la que se subio en Ajustes, o la de siempre.
 *
 * Se pide a `/api/marca/logo`, que redirige al logo de Cloudinary o al de
 * `public/img`. SI NO CARGA (sin internet, Cloudinary caido, el televisor
 * arrancando sin wifi) se cambia al de `public/img`, que el televisor tiene
 * guardado (ver `public/sw.js`): el logo nunca se queda en blanco.
 *
 * AL CAMBIAR EL LOGO, CADA PANTALLA ABIERTA LO VUELVE A PEDIR SOLA: el
 * servidor lo avisa por el canal en vivo (`marca.cambiada`) y aqui se escucha
 * (ver `lib/marca/aviso-logo.ts`). El televisor no recarga nunca la pagina:
 * sin esto se quedaba con el logo viejo hasta reiniciarlo.
 */
import { useEffect, useRef, useState } from 'react'
import { alCambiarElLogo } from '@/lib/marca/aviso-logo'
import { TAMANOS_LOGO, juegoDeSiempre, logoDeSiempre } from '@/lib/marca/tamanos-logo'

const LOGO_DINAMICO = '/api/marca/logo'

/**
 * Las direcciones del logo a cada tamaño, para que el navegador elija la que
 * toca segun lo que mide en pantalla y su densidad (`srcSet` + `sizes`). Asi
 * nunca encoge una imagen grande: las letras del aro salen nitidas.
 */
function juegoDeTamanos(version: string): string {
  return TAMANOS_LOGO.map((lado) => `${LOGO_DINAMICO}?tam=${lado}${version} ${lado}w`).join(', ')
}

type Props = {
  alt: string
  className?: string
  /** Lo que mide en pantalla, como medida CSS ("100px", "34vh"). */
  medida: string
}

export default function LogoInstitucional({ alt, className, medida }: Props) {
  /** `null` = el logo de siempre, porque el subido no cargo. */
  const [version, setVersion] = useState<string | null>('')
  const imagen = useRef<HTMLImageElement>(null)

  useEffect(() => {
    // Si fallo antes de que React se enganchara, `onError` no se entero.
    const actual = imagen.current
    if (actual?.complete && actual.naturalWidth === 0) setVersion(null)
    return alCambiarElLogo(() => setVersion(`&v=${Date.now()}`))
  }, [])

  return (
    // eslint-disable-next-line @next/next/no-img-element -- logo configurable, servido por Cloudinary
    <img
      ref={imagen}
      src={version === null ? logoDeSiempre(512) : `${LOGO_DINAMICO}?tam=512${version}`}
      srcSet={version === null ? juegoDeSiempre() : juegoDeTamanos(version)}
      sizes={medida}
      alt={alt}
      className={className}
      decoding="async"
      onError={() => setVersion(null)}
    />
  )
}
