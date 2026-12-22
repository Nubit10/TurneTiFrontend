import type { ButtonHTMLAttributes } from 'react'
import { CircleNotch } from '@phosphor-icons/react/dist/ssr'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

/*
 * EL BOTON DEL SISTEMA (patron shadcn/ui: variantes con `cva`).
 *
 * LA ACCION PRINCIPAL VA EN EL AZUL DE ACENTO, NO EN EL TEAL DE LA MARCA: el
 * teal ya esta en la barra lateral y en media pantalla, y un boton del mismo
 * color que su entorno hay que buscarlo. El azul se reserva para lo que se
 * toca, asi que el ojo aprende un solo color.
 *
 * El secundario es blanco con borde fino: es el boton "de trabajo" de una
 * herramienta de oficina, el que mas se repite, y por eso el que menos pesa.
 *
 * Peso medio y esquinas de 8px: en negrita y muy redondeado se leia como un
 * boton de aplicacion de consumo. La pulsacion responde en 110ms y solo ella
 * (el color se toma su tiempo), que es lo unico que el dedo espera al instante.
 */
const variantes = cva(
  [
    'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium outline-none',
    'transition-[background-color,border-color,color,opacity] duration-[var(--suave)]',
    'active:scale-[.98] active:transition-transform active:duration-[var(--toque)]',
    'disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100',
  ],
  {
    variants: {
      variant: {
        primary: 'bg-brand-700 text-white hover:bg-brand-800',
        secondary: 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900',
        danger: 'bg-red-600 text-white hover:bg-red-700',
        ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
        dark: 'bg-slate-900 text-white hover:bg-slate-800',
      },
      size: {
        sm: 'h-9 px-3 text-[13px]',
        md: 'h-10 px-4 text-sm',
        lg: 'h-11 px-5 text-[15px]',
        icon: 'h-9 w-9 p-0',
        // Dentro de una pastilla o una fila apretada: sigue por encima de los 24px que pide WCAG para tocar.
        iconSm: 'h-8 w-8 rounded-md p-0',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof variantes> & {
    loading?: boolean
  }

export function Button({ loading = false, variant, size, className, disabled, children, ...props }: ButtonProps) {
  return (
    <button disabled={disabled || loading} className={cn(variantes({ variant, size }), className)} {...props}>
      {loading ? <CircleNotch size={16} className="animate-spin" /> : null}
      {children}
    </button>
  )
}

/** Para un enlace que se ve como botón. */
export const buttonVariants = variantes

export default Button
