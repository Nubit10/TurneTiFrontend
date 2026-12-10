'use client'

/**
 * Las dos jornadas del dia como dos pestañas subrayadas: el sol de la mañana,
 * la luna de la tarde, el horario debajo del titulo y la cuenta en una
 * pastilla. Nacio en la agenda de Citas y la comparten las listas del
 * administrador, para que "mañana / tarde" se vea igual en todo el sistema.
 *
 * Mismo patron WAI-ARIA que `Pestanas`: flechas, Home y End, y solo la activa
 * en el orden de Tab. Las dos pestañas controlan UN panel, `PanelDeJornada`,
 * cuyo contenido cambia con la jornada elegida.
 */
import { MoonStars, Sun } from '@phosphor-icons/react/dist/ssr'
import { idDePestana, useTecladoDePestanas } from '@/components/ui/Pestanas'
import type { JornadaDePestana, RangoDePestana } from '@/lib/turnos/pestanas-de-jornada'
import { cn } from '@/lib/ui'

export interface PestanaDeJornada extends RangoDePestana {
  /** null mientras carga: no se pinta el contador para no mostrar un 0 falso. */
  contador: number | null
}

/** Lo que se cuenta, para el `title` de la pastilla: "1 cita", "3 citas". */
export interface QueSeCuenta {
  singular: string
  plural: string
}

interface PestanasDeJornadaProps {
  /** Prefijo unico de la pagina para enlazar las pestañas con su panel. */
  idBase: string
  pestanas: readonly PestanaDeJornada[]
  activa: JornadaDePestana
  alCambiar: (jornada: JornadaDePestana) => void
  queSeCuenta: QueSeCuenta
  /**
   * Del alto de un campo (40 px) y en un renglon: "Mañana 99". Para ir en la
   * misma fila que los buscadores; el horario queda en el `title`.
   */
  compacta?: boolean
}

/** "Mañana" / "Tarde": el nombre corto de la pestaña compacta. */
const NOMBRE_CORTO = { MANANA: 'Mañana', TARDE: 'Tarde' } as const

export const idDelPanelDeJornada = (idBase: string) => `${idBase}-panel`

export const ICONO_DE_JORNADA = {
  MANANA: { Icono: Sun, color: 'text-amber-500' },
  TARDE: { Icono: MoonStars, color: 'text-brand-500' },
} as const

export function PestanasDeJornada({ idBase, pestanas, activa, alCambiar, queSeCuenta, compacta = false }: PestanasDeJornadaProps) {
  const { alTeclear, registrar } = useTecladoDePestanas(
    pestanas.map((pestana) => pestana.jornada),
    alCambiar,
  )

  return (
    // Sin `overflow-x-auto`: el -mb-px del subrayado desbordaba un pixel y
    // Windows pintaba una barra vertical. Si no caben, bajan de renglon.
    // Spec §3 (Terram): control segmentado gris; la activa es una pieza blanca.
    <div
      role="tablist"
      aria-label="Jornada"
      className={cn(
        'grid w-full grid-cols-2 gap-1 bg-slate-200/60 p-1 sm:inline-flex sm:w-auto',
        compacta ? 'h-10 rounded-lg' : 'rounded-xl',
      )}
    >
      {pestanas.map((pestana, indice) => (
        <BotonDeJornada
          key={pestana.jornada}
          idBase={idBase}
          pestana={pestana}
          estaActiva={pestana.jornada === activa}
          queSeCuenta={queSeCuenta}
          compacta={compacta}
          ref={registrar(indice)}
          alElegir={() => alCambiar(pestana.jornada)}
          alTeclear={(evento) => alTeclear(evento, indice)}
        />
      ))}
    </div>
  )
}

interface BotonDeJornadaProps {
  idBase: string
  pestana: PestanaDeJornada
  estaActiva: boolean
  queSeCuenta: QueSeCuenta
  compacta: boolean
  ref: React.Ref<HTMLButtonElement>
  alElegir: () => void
  alTeclear: (evento: React.KeyboardEvent) => void
}

function BotonDeJornada({ idBase, pestana, estaActiva, queSeCuenta, compacta, ref, alElegir, alTeclear }: BotonDeJornadaProps) {
  const { Icono, color } = ICONO_DE_JORNADA[pestana.jornada]
  const horario = pestana.desde && pestana.hasta ? `${pestana.desde} a ${pestana.hasta}` : ''
  if (compacta) {
    return (
      <button
        ref={ref}
        id={idDePestana(idBase, pestana.jornada)}
        type="button"
        role="tab"
        aria-selected={estaActiva}
        aria-controls={idDelPanelDeJornada(idBase)}
        tabIndex={estaActiva ? 0 : -1}
        onClick={alElegir}
        onKeyDown={alTeclear}
        title={horario ? `${pestana.etiqueta} · ${horario}` : pestana.etiqueta}
        className={cn(
          'flex h-full shrink-0 items-center justify-center gap-1.5 rounded-md border px-2.5 text-[13px] font-semibold transition-colors duration-[var(--suave)] ease-[var(--curva)]',
          estaActiva
            ? 'border-slate-200 bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
            : 'border-transparent text-slate-600 hover:bg-white/60 hover:text-slate-900',
        )}
      >
        <Icono size={15} weight="fill" aria-hidden="true" className={color} />
        {NOMBRE_CORTO[pestana.jornada]}
        {horario ? <span className="sr-only">, {horario}</span> : null}
        <Contador cuenta={pestana.contador} estaActiva={estaActiva} queSeCuenta={queSeCuenta} compacta />
      </button>
    )
  }
  return (
    <button
      ref={ref}
      id={idDePestana(idBase, pestana.jornada)}
      type="button"
      role="tab"
      aria-selected={estaActiva}
      aria-controls={idDelPanelDeJornada(idBase)}
      tabIndex={estaActiva ? 0 : -1}
      onClick={alElegir}
      onKeyDown={alTeclear}
      className={cn(
        'flex shrink-0 items-center gap-2.5 rounded-lg border px-3.5 py-2 text-left transition-colors duration-[var(--suave)] ease-[var(--curva)]',
        estaActiva
          ? 'border-slate-200 bg-white text-slate-900'
          : 'border-transparent text-slate-600 hover:bg-white/60 hover:text-slate-900',
      )}
    >
      <Icono size={16} weight="fill" aria-hidden="true" className={color} />
      <span className="min-w-0">
        <span className="block text-sm font-semibold leading-tight tracking-[-0.01em]">{pestana.etiqueta}</span>
        {pestana.desde && pestana.hasta ? (
          <span className="mt-0.5 block text-xs font-medium tabular-nums text-slate-500">
            {pestana.desde} a {pestana.hasta}
          </span>
        ) : null}
      </span>
      <Contador cuenta={pestana.contador} estaActiva={estaActiva} queSeCuenta={queSeCuenta} />
    </button>
  )
}

function Contador({
  cuenta,
  estaActiva,
  queSeCuenta,
  compacta = false,
}: {
  cuenta: number | null
  estaActiva: boolean
  queSeCuenta: QueSeCuenta
  compacta?: boolean
}) {
  if (cuenta === null) return null
  const descripcion = `${cuenta} ${cuenta === 1 ? queSeCuenta.singular : queSeCuenta.plural}`
  return (
    <span
      className={cn(
        'rounded-md px-1.5 py-0.5 text-xs font-medium tabular-nums',
        compacta ? 'ml-0.5' : 'ml-1',
        estaActiva ? 'bg-slate-100 text-slate-900' : 'bg-white/70 text-slate-500',
      )}
      title={descripcion}
    >
      {/* El lector de pantalla oye "3 consultorios ocupados", no un "3" suelto. */}
      <span aria-hidden="true">{cuenta}</span>
      <span className="sr-only">{descripcion}</span>
    </span>
  )
}

interface PanelDeJornadaProps {
  idBase: string
  activa: JornadaDePestana
  className?: string
  children: React.ReactNode
}

/** El contenido de la jornada elegida. Uno solo para las dos pestañas: cambia con ellas. */
export function PanelDeJornada({ idBase, activa, className, children }: PanelDeJornadaProps) {
  return (
    <div
      id={idDelPanelDeJornada(idBase)}
      role="tabpanel"
      aria-labelledby={idDePestana(idBase, activa)}
      tabIndex={0}
      className={className}
    >
      {children}
    </div>
  )
}
