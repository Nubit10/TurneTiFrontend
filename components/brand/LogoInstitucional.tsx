'use client'

/**
 * La imagen del logo: la del negocio (SPEC-29), o la de fabrica.
 *
 * De donde sale la dice `useLogoDelNegocio`: el Backend (personal o
 * televisor) o, sin sesion, la redireccion por el codigo del negocio. SI NO
 * CARGA (sin internet, Cloudinary caido, codigo desconocido) se cambia a la de
 * fabrica (`LOGO_DE_FABRICA`): el logo nunca se queda roto ni en blanco.
 *
 * AL CAMBIAR EL LOGO, CADA PANTALLA ABIERTA LO REPINTA SOLA: el canal en vivo
 * trae `brand.changed` con el logo nuevo (ver `lib/marca/aviso-logo.ts`).
 */
import { useEffect, useRef, useState } from 'react'
import { LOGO_DE_FABRICA } from '@/lib/marca/tamanos-logo'
import { useLogoDelNegocio, type FuenteDelLogo } from './useLogoDelNegocio'

type Props = {
  alt: string
  className?: string
  /** De donde sale el logo; sin ella, la del contexto (el personal, por defecto). */
  fuente?: FuenteDelLogo
}

export default function LogoInstitucional({ alt, className, fuente }: Props) {
  const delNegocio = useLogoDelNegocio(fuente)
  /** La direccion que fallo: mientras sea la misma, se queda el de fabrica. */
  const [fallida, setFallida] = useState<string | null>(null)
  const imagen = useRef<HTMLImageElement>(null)
  const usarFabrica = delNegocio === null || (delNegocio !== undefined && delNegocio === fallida)

  useEffect(() => {
    // Si fallo antes de que React se enganchara, `onError` no se entero.
    const actual = imagen.current
    if (delNegocio && actual?.complete && actual.naturalWidth === 0) setFallida(delNegocio)
  }, [delNegocio])

  // Mientras se averigua cual es, un hueco del mismo tamaño: sin parpadeo del de fabrica.
  if (delNegocio === undefined) return <span aria-hidden className={className} />

  return usarFabrica ? (
    // eslint-disable-next-line @next/next/no-img-element -- logo de fabrica
    <img src={LOGO_DE_FABRICA} alt={alt} className={className} decoding="async" />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- logo del negocio, servido por Cloudinary
    <img
      ref={imagen}
      src={delNegocio}
      alt={alt}
      className={className}
      decoding="async"
      onError={() => setFallida(delNegocio)}
    />
  )
}
