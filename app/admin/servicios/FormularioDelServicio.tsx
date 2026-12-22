'use client'

/**
 * Los datos del servicio en su modal, en el orden en que se deciden: como
 * atiende (ventanilla o consultorio) y como se llama. Si ya existe, tambien si
 * esta activo. Sin prefijo (SPEC-48): los turnos no llevan codigo, a la gente
 * se le llama por su nombre.
 *
 * El boton de guardar vive en el pie del modal (fijo aunque el contenido sea
 * largo) y se une a este formulario por su `id`: los programas y las
 * especialidades tienen sus propios formularios y no pueden ir anidados.
 */

import { useId } from 'react'
import { Stethoscope, Storefront } from '@phosphor-icons/react/dist/ssr'
import type { Icon } from '@phosphor-icons/react'
import { Campo, Entrada, InterruptorConAyuda } from '@/components/admin/Campos'
import type { ModoFila } from '@/lib/turnos/types'
import { cn } from '@/lib/utils'

export interface DatosDelServicio {
  nombre: string
  modoFila: ModoFila
  activo: boolean
}

export const DATOS_VACIOS: DatosDelServicio = { nombre: '', modoFila: 'COMPARTIDA', activo: true }

export const ETIQUETA_MODO: Record<ModoFila, string> = {
  COMPARTIDA: 'Ventanilla (orden de llegada)',
  POR_PROFESIONAL: 'Consultorio (con cita)',
}

const MODOS: { modo: ModoFila; titulo: string; ayuda: string; ejemplo: string; icono: Icon }[] = [
  {
    modo: 'COMPARTIDA',
    titulo: 'Ventanilla',
    ayuda: 'Por orden de llegada. Para entregar medicamentos, fórmulas u órdenes.',
    ejemplo: 'Farmacia',
    icono: Storefront,
  },
  {
    modo: 'POR_PROFESIONAL',
    titulo: 'Consultorio',
    ayuda: 'Con cita. Cada profesional atiende a sus propios pacientes.',
    ejemplo: 'Odontología',
    icono: Stethoscope,
  },
]

interface Props {
  id: string
  datos: DatosDelServicio
  esNuevo: boolean
  onChange: (cambio: Partial<DatosDelServicio>) => void
  onSubmit: () => void
}

export default function FormularioDelServicio({ id, datos, esNuevo, onChange, onSubmit }: Props) {
  const ejemplo = MODOS.find((m) => m.modo === datos.modoFila)?.ejemplo

  return (
    <form
      id={id}
      onSubmit={(evento) => {
        evento.preventDefault()
        onSubmit()
      }}
      className="space-y-5"
    >
      <ComoAtiende elegido={datos.modoFila} onElegir={(modoFila) => onChange({ modoFila })} />
      <Campo etiqueta="Nombre del servicio">
        <Entrada value={datos.nombre} onChange={(e) => onChange({ nombre: e.target.value })} placeholder={`Por ejemplo, ${ejemplo}`} required minLength={3} autoComplete="off" />
      </Campo>
      {esNuevo ? null : (
        <InterruptorConAyuda
          titulo={datos.activo ? 'Servicio activo' : 'Servicio inactivo'}
          ayuda={datos.activo ? 'Genera turnos y se puede elegir en el sistema.' : 'No genera turnos ni se ofrece al agendar. Su historial se conserva.'}
          activo={datos.activo}
          onChange={(activo) => onChange({ activo })}
          etiqueta={`Activar ${datos.nombre}`}
        />
      )}
    </form>
  )
}

function ComoAtiende({ elegido, onElegir }: { elegido: ModoFila; onElegir: (modo: ModoFila) => void }) {
  const grupo = useId()
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-tinta">¿Cómo atiende este servicio?</legend>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {MODOS.map(({ modo, titulo, ayuda, icono: Icono }) => {
          const marcado = modo === elegido
          return (
            <label
              key={modo}
              className={cn(
                'relative flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 transition-colors has-[:disabled]:cursor-not-allowed has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 has-[:focus-visible]:ring-offset-2',
                marcado ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-white hover:border-brand-300 hover:bg-slate-50',
              )}
            >
              <input type="radio" name={grupo} value={modo} checked={marcado} onChange={() => onElegir(modo)} className="sr-only" />
              <span
                aria-hidden="true"
                className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', marcado ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600')}
              >
                <Icono size={22} weight={marcado ? 'fill' : 'regular'} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-tinta">{titulo}</span>
                <span className="mt-0.5 block text-xs leading-5 text-slate-500">{ayuda}</span>
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
