'use client'

/** Deslizador propio (patron shadcn/ui sobre Radix Slider). Un solo valor. */
import { Slider as SliderPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'

type Props = {
  valor: number
  alCambiar: (valor: number) => void
  /** Al soltarlo (o con cada tecla): el valor con que se quedo. */
  alSoltar?: (valor: number) => void
  min?: number
  max?: number
  paso?: number
  disabled?: boolean
  className?: string
  'aria-label'?: string
}

export function Slider({ valor, alCambiar, alSoltar, min = 0, max = 100, paso = 1, disabled, className, 'aria-label': etiqueta }: Props) {
  return (
    <SliderPrimitive.Root
      value={[valor]}
      onValueChange={([nuevo]) => alCambiar(nuevo)}
      onValueCommit={alSoltar ? ([nuevo]) => alSoltar(nuevo) : undefined}
      min={min}
      max={max}
      step={paso}
      disabled={disabled}
      className={cn('relative flex h-10 w-full touch-none select-none items-center data-[disabled]:opacity-50', className)}
    >
      <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-slate-200">
        <SliderPrimitive.Range className="absolute h-full rounded-full bg-brand-600" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        aria-label={etiqueta}
        className="block h-[18px] w-[18px] rounded-full border-2 border-brand-600 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.2)] outline-none transition-[box-shadow,transform] duration-150 hover:scale-110 focus-visible:ring-4 focus-visible:ring-brand-500/20 active:scale-110 data-[disabled]:pointer-events-none"
      />
    </SliderPrimitive.Root>
  )
}
