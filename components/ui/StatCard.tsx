import type { Icon } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'

type StatCardProps = {
  title: string
  value: string
  subtitle?: string
  icon: Icon
  tone?: 'blue' | 'green' | 'amber' | 'red' | 'slate'
}

const tones = {
  blue: 'border-brand-200 bg-brand-50 text-brand-600',
  green: 'border-green-200 bg-green-50 text-green-700',
  amber: 'border-amber-200 bg-amber-50 text-amber-700',
  red: 'border-red-200 bg-red-50 text-red-600',
  slate: 'border-slate-200 bg-slate-50 text-slate-600',
}

/*
 * LA CIFRA ES LO UNICO QUE PESA: el rotulo va en gris y peso medio, y el
 * numero queda solo arriba de la jerarquia. `data-cifras` le da ancho fijo a
 * los digitos (ver globals.css) para que la tarjeta no salte al refrescarse.
 */
export default function StatCard({ title, value, subtitle, icon: Icon, tone = 'blue' }: StatCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-slate-500">{title}</p>
          <p data-cifras className="mt-2 text-[1.75rem] font-semibold leading-none tracking-[-0.03em] text-slate-900">
            {value}
          </p>
          {subtitle ? <p className="mt-2 text-xs text-slate-500">{subtitle}</p> : null}
        </div>
        <span className={cn('grid h-9 w-9 place-items-center rounded-xl border', tones[tone])}>
          <Icon size={18} />
        </span>
      </div>
    </div>
  )
}
