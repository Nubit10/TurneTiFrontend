/**
 * MEDIO DE LA SECCION: todo video o imagen del televisor LLENA el 100 % de
 * su seccion, sea cual sea el tamaño que le dio el diseño (cuadricula
 * 12 × 12) y el del aparato (pedido del dueño, 13-dic-2026: no quiere
 * franjas; se acepta perder un poco por los bordes).
 *
 * `object-fit: cover` centrado: si la forma no coincide se recorta lo minimo
 * y parejo por los dos lados, asi lo del centro siempre se ve.
 *
 * Los estilos van EN LINEA y no en una hoja aparte: el televisor guardaba la
 * hoja vieja en su cache (misma clase, mismo nombre) y seguia viendose con
 * franjas aunque el codigo ya estuviera cambiado.
 *
 * El tamaño lo manda la caja de la seccion (sin medidas fijas ni
 * `aspect-ratio`): si cambia el diseño o gira la pantalla, el medio se
 * reajusta solo, sin reiniciar el video ni el slide.
 */
import type { CSSProperties, ReactNode } from 'react'

/** El estilo del `<video>` o `<img>` dentro de `MedioCompleto`: llena la caja. */
export const ESTILO_DEL_MEDIO: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  maxWidth: 'none',
  objectFit: 'cover',
  objectPosition: 'center',
  display: 'block',
}

const ESTILO_DEL_MARCO: CSSProperties = {
  position: 'relative',
  width: '100%',
  height: '100%',
  minWidth: 0,
  minHeight: 0,
  overflow: 'hidden',
  borderRadius: 'inherit',
  background: '#000',
}

export function MedioCompleto({
  children,
  className,
  style,
}: {
  /** El `<video>` o la `<img>`, con `style={ESTILO_DEL_MEDIO}`. */
  children: ReactNode
  className?: string
  style?: CSSProperties
}) {
  return (
    <div className={className} style={{ ...ESTILO_DEL_MARCO, ...style }}>
      {children}
    </div>
  )
}
