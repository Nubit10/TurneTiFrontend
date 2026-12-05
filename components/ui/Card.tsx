import { cn } from '@/lib/utils'

/*
 * `padded` y `surface` siguen existiendo porque muchas pantallas los usan para
 * quitar el relleno o el fondo de partida. Con el `cn` que resuelve choques,
 * pasar `p-4` o `rounded-lg` por `className` tambien gana.
 */
type CardProps = React.HTMLAttributes<HTMLDivElement> & {
  padded?: boolean
  surface?: boolean
}

/*
 * LA TARJETA ES UNA SUPERFICIE CON BORDE, NO UNA BURBUJA.
 *
 * Al estilo Terram (dic. 2026): borde gris pizarra fino, esquinas de 16px y
 * sin sombra; el lienzo #F8FAFC ya la separa del fondo. Las sombras amplias y los radios grandes
 * daban aspecto de aplicacion de consumo; en un tablero de trabajo, con veinte
 * tarjetas a la vista, el borde ordena mejor que la sombra.
 */
export function Card({ className, padded = true, surface = true, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl',
        surface && 'border border-slate-200 bg-white',
        padded && 'p-6',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}

/*
 * La cabecera es blanca, separada del contenido por una linea: el titulo
 * nombra la seccion y las acciones van a su derecha, como en cualquier panel
 * de administracion. Hereda el radio para no salirse por las esquinas.
 */
export function CardHeader({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-t-[inherit] border-b border-slate-200 px-6 py-4',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}

/* Titulo de seccion: frase normal en semi-negrita, no versalitas. */
export function CardTitle({ className, children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2 className={cn('text-[15px] font-semibold leading-6 tracking-[-0.01em] text-slate-900', className)} {...props}>
      {children}
    </h2>
  )
}

/** La linea de ayuda bajo el titulo de seccion. */
export function CardDescription({ className, children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn('mt-0.5 text-[13px] leading-5 text-slate-500', className)} {...props}>
      {children}
    </p>
  )
}

export function CardContent({ className, padded = true, children, ...props }: CardProps) {
  return (
    <div className={cn(padded && 'p-6', className)} {...props}>
      {children}
    </div>
  )
}
