import type { FuncionDeVentanilla } from '@/lib/admisiones/funciones'
import { cn } from '@/lib/ui'

/** Lo que hace una ventanilla, un chip por función (SPEC-75). Sin funciones no pinta nada. */
export default function ChipsDeFunciones({ funciones, className }: { funciones: readonly FuncionDeVentanilla[]; className?: string }) {
  if (funciones.length === 0) return null
  return (
    <span className={cn('flex flex-wrap gap-1.5', className)}>
      {funciones.map((f) => (
        <span key={f.id} className="inline-flex max-w-full break-words rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-[13px] font-semibold leading-5 text-violet-900">
          {f.nombre}
        </span>
      ))}
    </span>
  )
}
