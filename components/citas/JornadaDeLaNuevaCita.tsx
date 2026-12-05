'use client'

/**
 * "Mañana | Tarde" en el paso de hora de "Nueva cita para hoy".
 *
 * Solo para el medico que hoy atiende las dos jornadas: con una sola no hay
 * nada que elegir y solo se muestra su horario. La jornada que ya termino se
 * ve, pero no se elige: el paciente que llega tarde se agenda escribiendo la
 * hora a mano.
 *
 * Son `<input type="radio">` de verdad, ocultos a la vista (como en
 * `CambiarProfesional`): las flechas, el salto de la deshabilitada y el lector
 * de pantalla los da el navegador. Se ve como el control segmentado de
 * `PestanasDeJornada`, para que "mañana / tarde" se lea igual en todo el sistema.
 */
import { ICONO_DE_JORNADA } from '@/components/ui/PestanasDeJornada'
import { ETIQUETA_CORTA_JORNADA, horaEn12 } from '@/lib/turnos/tiempo'
import { NOMBRE_DE_JORNADA, type JornadaParaElegir } from '@/lib/citas/nueva-cita-de-hoy'
import { cn } from '@/lib/ui'
import { ROTULO_DE_CAMPO } from '@/components/ui/estilos'

type Jornada = JornadaParaElegir['jornada']

type Props = {
  jornadas: readonly JornadaParaElegir[]
  activa: Jornada
  onElegir: (jornada: Jornada) => void
}

function rangoEn12({ desde, hasta }: Pick<JornadaParaElegir, 'desde' | 'hasta'>): string {
  return `${horaEn12(desde)} – ${horaEn12(hasta)}`
}

export function JornadaDeLaNuevaCita({ jornadas, activa, onElegir }: Props) {
  if (jornadas.length === 1) return <HorarioDeSuJornada jornada={jornadas[0]} />
  if (jornadas.length < 2) return null
  return (
    <fieldset className="min-w-0">
      <legend className={ROTULO_DE_CAMPO}>Jornada</legend>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200/60 p-1">
        {jornadas.map((jornada) => (
          <OpcionDeJornada
            key={jornada.jornada}
            jornada={jornada}
            estaActiva={jornada.jornada === activa}
            onElegir={() => onElegir(jornada.jornada)}
          />
        ))}
      </div>
    </fieldset>
  )
}

type OpcionProps = { jornada: JornadaParaElegir; estaActiva: boolean; onElegir: () => void }

// Un solo juego de clases por estado: `cn` no fusiona utilidades.
function estiloDeLaOpcion({ jornada, estaActiva }: Pick<OpcionProps, 'jornada' | 'estaActiva'>): string {
  if (estaActiva) return 'cursor-pointer border-slate-200 bg-white text-slate-900'
  if (jornada.termino) return 'cursor-not-allowed border-transparent text-slate-600'
  return 'cursor-pointer border-transparent text-slate-600 hover:bg-white/60 hover:text-slate-900'
}

function OpcionDeJornada({ jornada, estaActiva, onElegir }: OpcionProps) {
  const { Icono, color } = ICONO_DE_JORNADA[jornada.jornada]
  return (
    <label
      className={cn(
        'flex min-w-0 items-center gap-2.5 rounded-lg border px-3.5 py-2 transition-colors duration-[var(--suave)] ease-[var(--curva)]',
        'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-600',
        estiloDeLaOpcion({ jornada, estaActiva }),
      )}
    >
      <input
        type="radio"
        name="jornada-nueva-cita"
        value={jornada.jornada}
        checked={estaActiva}
        disabled={jornada.termino}
        onChange={onElegir}
        className="sr-only"
      />
      <Icono size={16} weight="fill" aria-hidden="true" className={cn('shrink-0', color)} />
      <span className="min-w-0">
        <span className="block text-sm font-semibold leading-tight tracking-[-0.01em]">{ETIQUETA_CORTA_JORNADA[jornada.jornada]}</span>
        <span className="mt-0.5 block text-xs font-medium tabular-nums text-slate-600">
          {jornada.termino ? 'Terminó' : rangoEn12(jornada)}
        </span>
      </span>
    </label>
  )
}

/** Con una sola jornada no hay botones: su horario, para saber entre que horas se elige. */
function HorarioDeSuJornada({ jornada }: { jornada: JornadaParaElegir }) {
  const { Icono, color } = ICONO_DE_JORNADA[jornada.jornada]
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-slate-600">
      <Icono size={16} weight="fill" aria-hidden="true" className={cn('shrink-0', color)} />
      <span className="font-semibold text-slate-900">Atiende hoy en {NOMBRE_DE_JORNADA[jornada.jornada]}</span>
      <span className="tabular-nums">
        {rangoEn12(jornada)}
        {jornada.termino ? ' · Terminó' : null}
      </span>
    </p>
  )
}
