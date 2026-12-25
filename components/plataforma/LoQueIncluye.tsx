/** Lo que trae un plan, punto por punto. La usan el panel del dueño y «Mi plan» (SPEC-72). */
import { Check } from '@phosphor-icons/react/dist/ssr'
import { cn } from '@/lib/utils'

export function LoQueIncluye({ puntos, className }: { puntos: readonly string[]; className?: string }) {
  return (
    <ul className={cn('space-y-2', className)}>
      {puntos.map((punto) => (
        <li key={punto} className="flex gap-2.5 text-sm leading-5 text-slate-700">
          <Check size={16} weight="bold" aria-hidden="true" className="mt-0.5 shrink-0 text-brand-600" />
          <span className="min-w-0">{punto}</span>
        </li>
      ))}
    </ul>
  )
}
