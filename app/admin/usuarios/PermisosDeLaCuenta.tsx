'use client'

/**
 * «Permisos»: el ultimo paso de la ficha de una admisionista (SPEC-65). Cada
 * permiso es una fila con su numero, lo que deja hacer y un interruptor; se puede
 * tocar entera. Lo que depende de otro permiso sale debajo de el al encenderlo.
 */
import { cn } from '@/lib/ui'
import type { SeccionSistema } from '@/lib/permissions/rutas'
import type { Permiso, PermisosDeLaFicha } from '@/lib/usuarios/permisos'

type AlCambiar = (href: string, activo: boolean) => void

/** El interruptor de la casa, como casilla: asi toda la fila lo enciende. */
function Encendido({ activo, onChange, etiqueta }: { activo: boolean; onChange: (activo: boolean) => void; etiqueta: string }) {
  return (
    <span className="relative inline-block h-6 w-11 shrink-0">
      <input
        type="checkbox"
        role="switch"
        aria-label={etiqueta}
        checked={activo}
        onChange={(e) => onChange(e.target.checked)}
        className="peer absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-full bg-slate-200 transition-colors duration-200 peer-checked:bg-brand-600 peer-focus-visible:ring-[3px] peer-focus-visible:ring-brand-500/25"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgba(15,23,42,0.25)] transition-transform duration-200 peer-checked:translate-x-5"
      />
    </span>
  )
}

function Extra({ seccion, activo, onCambiar }: { seccion: SeccionSistema; activo: boolean; onCambiar: AlCambiar }) {
  return (
    <label className="ml-[3.25rem] flex min-h-11 cursor-pointer items-center justify-between gap-4 border-t border-slate-100 py-2.5 pr-3.5 transition-colors hover:bg-slate-50">
      <span className="min-w-0">
        <span className="block text-[13px] font-medium text-slate-800">{seccion.label}</span>
        <span className="block text-xs leading-5 text-slate-500">{seccion.descripcion}</span>
      </span>
      <Encendido activo={activo} onChange={(v) => onCambiar(seccion.href, v)} etiqueta={seccion.label} />
    </label>
  )
}

function FilaDePermiso({ permiso, marcadas, onCambiar }: { permiso: Permiso; marcadas: readonly string[]; onCambiar: AlCambiar }) {
  const { numero, seccion, extras } = permiso
  const activo = marcadas.includes(seccion.href)
  return (
    <li>
      <label className={cn('flex min-h-[3.75rem] cursor-pointer items-center gap-3.5 px-3.5 py-2.5 transition-colors', activo ? 'bg-brand-50/70' : 'hover:bg-slate-50')}>
        <span
          aria-hidden="true"
          className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums', activo ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600')}
        >
          {numero}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold leading-5 text-tinta">{seccion.label}</span>
          {seccion.descripcion ? <span className="block text-xs leading-5 text-slate-600">{seccion.descripcion}</span> : null}
        </span>
        <Encendido activo={activo} onChange={(v) => onCambiar(seccion.href, v)} etiqueta={seccion.label} />
      </label>
      {extras.map((extra) => (
        <Extra key={extra.href} seccion={extra} activo={marcadas.includes(extra.href)} onCambiar={onCambiar} />
      ))}
    </li>
  )
}

function Bloque({
  titulo,
  ayuda,
  permisos,
  marcadas,
  onCambiar,
}: {
  titulo: string
  ayuda: string
  permisos: readonly Permiso[]
  marcadas: readonly string[]
  onCambiar: AlCambiar
}) {
  if (permisos.length === 0) return null
  const activos = permisos.filter((p) => marcadas.includes(p.seccion.href)).length
  return (
    <section>
      <div className="mb-2.5 flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-tinta">{titulo}</h3>
          <p className="text-xs leading-5 text-slate-500">{ayuda}</p>
        </div>
        <span className="text-xs tabular-nums text-slate-500">
          {activos} de {permisos.length} activos
        </span>
      </div>
      <ul className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
        {permisos.map((permiso) => (
          <FilaDePermiso key={permiso.seccion.href} permiso={permiso} marcadas={marcadas} onCambiar={onCambiar} />
        ))}
      </ul>
    </section>
  )
}

export function PermisosDeLaCuenta({
  permisos,
  marcadas,
  onCambiar,
  atiende,
  faltaQuienRegistre,
}: {
  permisos: PermisosDeLaFicha
  marcadas: readonly string[]
  onCambiar: AlCambiar
  /** Si atiende en una ventanilla (se elige en el paso anterior). */
  atiende: boolean
  /** No hay portero ni esta cuenta registra a quien llega sin cita. */
  faltaQuienRegistre: boolean
}) {
  return (
    <div className="space-y-6">
      <Bloque
        titulo={atiende ? '¿Qué más puede hacer?' : '¿Qué puede hacer?'}
        ayuda={atiende ? 'Además de atender en su ventanilla. Cada permiso es una pantalla de su menú.' : 'Cada permiso es una pantalla de su menú.'}
        permisos={permisos.diarios}
        marcadas={marcadas}
        onCambiar={onCambiar}
      />
      {faltaQuienRegistre ? (
        <p role="note" className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
          No hay porteros activos: alguien tiene que registrar a quien llega sin cita. Activa «Admisión» en esta cuenta o crea un portero.
        </p>
      ) : null}
      <Bloque
        titulo="Permisos adicionales de administración"
        ayuda="Normalmente son del administrador. Dáselos solo a quien los necesite."
        permisos={permisos.adicionales}
        marcadas={marcadas}
        onCambiar={onCambiar}
      />
    </div>
  )
}
