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
/**
 * Botones del pie de las ventanas, como en CliqCut: anchos parejos, altos y
 * con esquinas amplias. Lo comparten el `footer` de `Modal` y `PieDeVentana`.
 */
export const BOTONES_DEL_PIE =
  '[&_button]:min-h-12 [&_button]:flex-1 [&_button]:rounded-xl [&_button]:font-semibold [&>div]:w-full [&>div]:gap-3'

/** Pasos que se ven a la vez; los demas entran corriendose (como en CliqCut). */
const PASOS_VISIBLES = 3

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
  // Estilo de CliqCut (pedido del dueño, 8-dic-2026): cada paso es una
  // pildora con su numero y nombre. El que esta en curso se marca en azul y
  // los que ya pasaron quedan en azul lleno con una palomita. Siempre se ven
  // tres a la vez para que ningun nombre se corte; la tira se corre sola y no
  // se puede arrastrar: la posicion la decide el paso en curso.
  const indiceActivo = Math.max(0, Math.min(actual - 1, pasos.length - 1))
  const corrimiento = Math.max(0, Math.min(indiceActivo - 1, pasos.length - PASOS_VISIBLES))
  const cabenTodos = pasos.length <= PASOS_VISIBLES
  const ancho = 100 / Math.min(PASOS_VISIBLES, pasos.length)

  return (
    <div className={cn('overflow-hidden', className)}>
      <ol
        aria-label={`Paso ${Math.min(actual, pasos.length)} de ${pasos.length}`}
        className="-mx-1 flex transition-transform duration-300 ease-out motion-reduce:transition-none"
        style={{ transform: `translateX(-${corrimiento * ancho}%)` }}
      >
        {pasos.map((titulo, indice) => {
          const numero = indice + 1
          const hecho = numero < actual
          const enCurso = numero === actual
          const clase = cn(
            'flex w-full min-w-0 items-center justify-center gap-1.5 rounded-xl border px-1.5 py-2.5 sm:px-2.5 transition-colors duration-[var(--suave)]',
            hecho && 'border-brand-600 bg-brand-600 text-white',
            enCurso && 'border-brand-600 bg-brand-50 text-brand-700 ring-1 ring-brand-600',
            !hecho && !enCurso && 'border-slate-200 bg-slate-50 text-slate-400',
          )
          const contenido = (
            <>
              <span className="shrink-0 text-xs font-black tabular-nums">
                {hecho ? <Check size={14} weight="bold" aria-hidden="true" /> : numero}
              </span>
              <span className="min-w-0 truncate text-xs font-bold">
                {titulo}
                <span className="sr-only">{hecho ? ' (hecho)' : enCurso ? ' (paso actual)' : ''}</span>
              </span>
            </>
          )
          return (
            <li
              key={titulo}
              aria-current={enCurso ? 'step' : undefined}
              // Si caben todos, en el celular cada uno mide lo que dice su nombre; en ancho, todos iguales.
              className={cn('px-1', cabenTodos ? 'min-w-0 flex-auto sm:flex-1' : 'shrink-0')}
              style={cabenTodos ? undefined : { flexBasis: `${ancho}%` }}
            >
              {alElegir ? (
                <button
                  type="button"
                  onClick={() => alElegir(numero)}
                  className={cn(clase, hecho ? 'hover:bg-brand-700' : !enCurso && 'hover:border-brand-200 hover:text-slate-600')}
                >
                  {contenido}
                </button>
              ) : (
                <div className={clase}>{contenido}</div>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/**
 * El pie de una ventana cuando sus botones viven dentro del formulario del
 * paso: se pega abajo del cuerpo y se ve igual que el `footer` de `Modal`
 * (fondo blanco, linea arriba, botones parejos), sin sacar los botones de su
 * `<form>`.
 */
export function PieDeVentana({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'sticky bottom-0 z-10 -mx-6 -mb-5 mt-5 flex items-center justify-between gap-3 border-t border-slate-100 bg-white px-6 py-4',
        BOTONES_DEL_PIE,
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
