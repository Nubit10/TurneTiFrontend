import { Check } from '@phosphor-icons/react/dist/ssr'
import { cn } from '@/lib/utils'

/**
 * LOS PASOS DE UNA VENTANA (spec de rediseño §6).
 *
 * Una ventana que pide varias cosas seguidas (quien, con quien, a que hora) se
 * parte en pasos: arriba se ve en cual se esta y cuantos faltan, y cada paso
 * pide solo lo suyo. Es solo la vista: que paso toca lo decide la ventana.
 *
 * `actual` empieza en 1. Con `actual` mayor que el numero de pasos, todos se
 * ven hechos (el desenlace de la ventana).
 *
 * Con `alElegir`, los pasos se pueden tocar para saltar a cualquiera: es para
 * las fichas que se EDITAN (todo ya tiene valor y no hay orden obligatorio).
 * Ahi "hecho" significa "ya visto", no "completo".
 */
export function PasosDeVentana({
  pasos,
  actual,
  alElegir,
  className,
}: {
  pasos: readonly string[]
  actual: number
  alElegir?: (paso: number) => void
  className?: string
}) {
  return (
    <ol aria-label="Pasos" className={cn('flex items-center gap-2', className)}>
      {pasos.map((titulo, indice) => {
        const numero = indice + 1
        const hecho = numero < actual
        const enCurso = numero === actual
        const contenido = (
          <>
            <span
              className={cn(
                'grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums transition-colors duration-[var(--suave)]',
                hecho && 'bg-brand-700 text-white',
                enCurso && 'border-2 border-brand-700 bg-white text-brand-700',
                !hecho && !enCurso && 'border border-slate-300 bg-white text-slate-400',
              )}
            >
              {hecho ? <Check size={12} weight="bold" aria-hidden="true" /> : numero}
            </span>
            <span
              className={cn(
                'truncate text-[13px] font-medium',
                enCurso ? 'text-slate-900' : hecho ? 'text-slate-600' : 'text-slate-400',
              )}
            >
              {titulo}
              <span className="sr-only">{hecho ? ' (hecho)' : enCurso ? ' (paso actual)' : ''}</span>
            </span>
          </>
        )
        return (
          <li key={titulo} aria-current={enCurso ? 'step' : undefined} className="flex min-w-0 flex-1 items-center gap-2 last:flex-none">
            {alElegir ? (
              <button
                type="button"
                onClick={() => alElegir(numero)}
                className="flex min-w-0 items-center gap-2 rounded-md py-0.5 pr-1 hover:[&>span:last-child]:text-slate-900"
              >
                {contenido}
              </button>
            ) : (
              contenido
            )}
            {numero < pasos.length ? (
              <span aria-hidden="true" className={cn('h-px min-w-4 flex-1', hecho ? 'bg-brand-700' : 'bg-slate-200')} />
            ) : null}
          </li>
        )
      })}
    </ol>
  )
}

/**
 * El pie de una ventana cuando sus botones viven dentro del formulario del
 * paso: se pega abajo del cuerpo y se ve igual que el `footer` de `Modal`
 * (fondo gris, linea arriba), sin sacar los botones de su `<form>`.
 */
export function PieDeVentana({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'sticky bottom-0 z-10 -mx-6 -mb-5 mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5',
        className,
      )}
    >
      {children}
    </div>
  )
}

/**
 * Un bloque con titulo dentro de una ventana (spec §6): rotulo pequeño, una
 * linea de ayuda opcional y el contenido. Entre bloques, una linea fina.
 */
export function SeccionDeVentana({
  titulo,
  descripcion,
  children,
  className,
}: {
  titulo: string
  descripcion?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn('space-y-3 border-t border-slate-100 pt-5 first:border-t-0 first:pt-0', className)}>
      <div>
        <h3 className="text-sm font-semibold text-slate-900">{titulo}</h3>
        {descripcion ? <p className="mt-0.5 text-[13px] leading-5 text-slate-500">{descripcion}</p> : null}
      </div>
      {children}
    </section>
  )
}
