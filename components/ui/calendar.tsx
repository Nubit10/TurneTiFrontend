'use client'

/**
 * Calendario propio (patron shadcn/ui sobre react-day-picker), en español y
 * con la semana empezando en lunes. Solo pinta: que dia se puede elegir lo
 * decide quien lo usa con `disabled`.
 */
import { DayPicker } from 'react-day-picker'
import { es } from 'react-day-picker/locale'
import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'

const BOTON_DE_MES =
  'grid h-8 w-8 place-items-center rounded-md border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:pointer-events-none disabled:opacity-40'

export function Calendar({ className, classNames, ...props }: React.ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      locale={es}
      weekStartsOn={1}
      showOutsideDays
      className={cn('select-none', className)}
      classNames={{
        root: 'relative',
        months: 'relative flex flex-col gap-4',
        month: 'flex flex-col gap-3',
        month_caption: 'flex h-8 items-center justify-center px-9',
        caption_label: 'text-sm font-semibold capitalize text-slate-900',
        nav: 'absolute inset-x-0 top-0 z-10 flex h-8 items-center justify-between',
        button_previous: BOTON_DE_MES,
        button_next: BOTON_DE_MES,
        month_grid: 'border-collapse',
        weekdays: 'flex',
        weekday: 'w-9 pb-1 text-center text-xs font-medium text-slate-400',
        week: 'mt-0.5 flex',
        day: 'h-9 w-9 p-0 text-center',
        day_button:
          'grid h-9 w-9 place-items-center rounded-md text-sm font-medium tabular-nums text-slate-700 outline-none transition-colors hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:pointer-events-none',
        selected: '[&>button]:bg-brand-600 [&>button]:font-semibold [&>button]:text-white [&>button:hover]:bg-brand-600',
        today: '[&>button]:font-semibold [&>button]:text-brand-700 [&>button]:ring-1 [&>button]:ring-inset [&>button]:ring-brand-200',
        outside: '[&>button]:text-slate-300',
        disabled: '[&>button]:text-slate-300 [&>button]:line-through [&>button]:decoration-slate-200',
        hidden: 'invisible',
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === 'left' ? <CaretLeft size={14} weight="bold" /> : <CaretRight size={14} weight="bold" />,
      }}
      {...props}
    />
  )
}
