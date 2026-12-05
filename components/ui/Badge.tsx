import { cn } from '@/lib/utils'

type BadgeTone = 'blue' | 'acento' | 'green' | 'amber' | 'red' | 'slate'

/*
 * Spec de rediseño §5: etiqueta neutra (blanca, borde gris) con un punto del
 * color del estado. El color deja de pintar superficies y queda en el punto y
 * en el tono del texto, que es lo que se lee.
 */
const tones: Record<BadgeTone, { punto: string; texto: string }> = {
  blue: { punto: 'bg-brand-500', texto: 'text-slate-700' },
  acento: { punto: 'bg-brand-600', texto: 'text-slate-700' },
  green: { punto: 'bg-emerald-500', texto: 'text-slate-700' },
  amber: { punto: 'bg-amber-500', texto: 'text-slate-700' },
  red: { punto: 'bg-red-500', texto: 'text-red-700' },
  slate: { punto: 'bg-slate-400', texto: 'text-slate-600' },
}

export function Badge({ tone = 'slate', className, children }: { tone?: BadgeTone; className?: string; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium leading-5',
        tones[tone].texto,
        className,
      )}
    >
      <span aria-hidden="true" className={cn('h-1.5 w-1.5 shrink-0 rounded-full', tones[tone].punto)} />
      {children}
    </span>
  )
}
