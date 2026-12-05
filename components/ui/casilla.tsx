'use client'

/**
 * Casilla y boton de opcion PROPIOS.
 *
 * Por dentro sigue habiendo un `<input>` de verdad, oculto a la vista: asi el
 * `onChange` (`e.target.checked`), el `name`, el teclado, el lector de
 * pantalla y los `has-[:checked]` de las etiquetas funcionan igual que antes.
 * Lo que se ve es el recuadro dibujado por el sistema, no el del navegador.
 */
import { Check } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'

type PropsDeEntrada = Omit<React.ComponentProps<'input'>, 'type'>

const ENTRADA_OCULTA = 'peer absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed'
const CAJA = 'relative inline-grid h-[18px] w-[18px] shrink-0 place-items-center'

export function Casilla({ className, ...props }: PropsDeEntrada) {
  return (
    <span className={cn(CAJA, className)}>
      <input type="checkbox" className={ENTRADA_OCULTA} {...props} />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[5px] border border-slate-300 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition-colors duration-150 peer-hover:border-slate-400 peer-checked:border-brand-600 peer-checked:bg-brand-600 peer-focus-visible:ring-[3px] peer-focus-visible:ring-brand-500/25 peer-disabled:border-slate-200 peer-disabled:bg-slate-100 peer-checked:peer-disabled:border-slate-300 peer-checked:peer-disabled:bg-slate-300"
      />
      <Check
        aria-hidden
        size={12}
        weight="bold"
        className="pointer-events-none relative scale-50 text-white opacity-0 transition-[opacity,transform] duration-150 peer-checked:scale-100 peer-checked:opacity-100"
      />
    </span>
  )
}

export function Opcion({ className, ...props }: PropsDeEntrada) {
  return (
    <span className={cn(CAJA, className)}>
      <input type="radio" className={ENTRADA_OCULTA} {...props} />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-full border border-slate-300 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition-colors duration-150 peer-hover:border-slate-400 peer-checked:border-brand-600 peer-focus-visible:ring-[3px] peer-focus-visible:ring-brand-500/25 peer-disabled:border-slate-200 peer-disabled:bg-slate-100"
      />
      <span
        aria-hidden
        className="pointer-events-none relative h-2 w-2 scale-0 rounded-full bg-brand-600 transition-transform duration-150 peer-checked:scale-100"
      />
    </span>
  )
}
