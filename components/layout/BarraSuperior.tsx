'use client'

/**
 * La barra de arriba de quien trabaja sin menu lateral (SPEC-57): admisionista,
 * portero y medico. De orilla a orilla: la marca y la institucion a la
 * izquierda; quien entro y "Cerrar sesión" al final. Lo propio de cada pantalla
 * (pestañas, consultorio, si esta en vivo) va en la pagina, no aqui.
 */
import { SignOut } from '@phosphor-icons/react/dist/ssr'
import { LogoTurnetix } from '@/components/brand/Turnetix'
import { cn } from '@/lib/ui'
import estilos from './barra-superior.module.css'

export default function BarraSuperior({
  institucion,
  iniciales,
  nombre,
  detalle,
  alSalir,
  saliendo = false,
}: {
  institucion?: string | null
  iniciales: string
  nombre: string
  detalle: string
  alSalir: () => void
  saliendo?: boolean
}) {
  return (
    <header className={estilos.barra}>
      <div className={estilos.fila}>
        <div className={estilos.marca}>
          <LogoTurnetix subtitulo="Panel" alto={26} className="shrink-0" />
          {institucion ? (
            <p className={cn(estilos.institucion, 'truncate text-sm font-medium text-slate-600')} title={institucion}>
              {institucion}
            </p>
          ) : null}
        </div>

        <div className={estilos.usuario}>
          <div className="flex min-w-0 items-center gap-2.5" title={`${nombre} · ${detalle}`}>
            <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-800 text-xs font-bold text-white">
              {iniciales}
            </span>
            <div className={estilos.persona}>
              <p className="truncate text-sm font-semibold text-slate-900">{nombre}</p>
              <p className="truncate text-xs text-slate-500">{detalle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={alSalir}
            disabled={saliendo}
            aria-busy={saliendo}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            className={cn(
              estilos.salir,
              'rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-wait disabled:opacity-70',
            )}
          >
            <SignOut size={18} aria-hidden="true" />
            <span className={estilos.textoSalir}>{saliendo ? 'Cerrando…' : 'Cerrar sesión'}</span>
          </button>
        </div>
      </div>
    </header>
  )
}
