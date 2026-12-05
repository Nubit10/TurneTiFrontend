'use client'

/**
 * Los datos del servicio en su modal: nombre, prefijo, modo de fila y, si ya
 * existe, si esta activo. El prefijo forma el codigo del turno (A-025), asi
 * que es unico por servicio y solo admite letras.
 *
 * El boton de guardar vive en el pie del modal (fijo aunque el contenido sea
 * largo) y se une a este formulario por su `id`: las secciones de programas y
 * especialidades tienen sus propios formularios y no pueden ir anidados.
 */

import { Campo, Entrada, Interruptor, Seleccion } from '@/components/admin/Campos'
import type { ModoFila } from '@/lib/turnos/types'

export interface DatosDelServicio {
  nombre: string
  prefijo: string
  modoFila: ModoFila
  activo: boolean
}

export const DATOS_VACIOS: DatosDelServicio = { nombre: '', prefijo: '', modoFila: 'COMPARTIDA', activo: true }

export const ETIQUETA_MODO: Record<ModoFila, string> = {
  COMPARTIDA: 'Ventanilla (orden de llegada)',
  POR_PROFESIONAL: 'Consultorio (por cita)',
}

const MODOS: ModoFila[] = ['COMPARTIDA', 'POR_PROFESIONAL']

interface Props {
  id: string
  datos: DatosDelServicio
  esNuevo: boolean
  onChange: (cambio: Partial<DatosDelServicio>) => void
  onSubmit: () => void
}

export default function FormularioDelServicio({ id, datos, esNuevo, onChange, onSubmit }: Props) {
  return (
    <form
      id={id}
      onSubmit={(evento) => {
        evento.preventDefault()
        onSubmit()
      }}
      className="space-y-4"
    >
      <Campo etiqueta="Nombre">
        <Entrada value={datos.nombre} onChange={(e) => onChange({ nombre: e.target.value })} placeholder="Odontologia" required minLength={3} />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
        <Campo etiqueta="Prefijo" ayuda="1 a 3 letras, unico.">
          <Entrada value={datos.prefijo} onChange={(e) => onChange({ prefijo: e.target.value.toUpperCase() })} placeholder="O" maxLength={3} required />
        </Campo>
        <Campo etiqueta="Modo de fila" ayuda="Ventanilla: cualquiera atiende el siguiente. Consultorio: cada profesional ve solo sus pacientes con cita.">
          <Seleccion value={datos.modoFila} onChange={(e) => onChange({ modoFila: modoElegido(e.target.value) })}>
            {MODOS.map((modo) => (
              <option key={modo} value={modo}>
                {ETIQUETA_MODO[modo]}
              </option>
            ))}
          </Seleccion>
        </Campo>
      </div>
      {esNuevo ? null : <ActivoDelServicio activo={datos.activo} nombre={datos.nombre} onChange={(activo) => onChange({ activo })} />}
    </form>
  )
}

function modoElegido(valor: string): ModoFila {
  return MODOS.find((modo) => modo === valor) ?? 'COMPARTIDA'
}

function ActivoDelServicio({ activo, nombre, onChange }: { activo: boolean; nombre: string; onChange: (activo: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-3.5">
      <div>
        <p className="text-sm font-medium text-slate-900">{activo ? 'Activo' : 'Inactivo'}</p>
        <p className="text-xs text-slate-500">Inactivo no genera turnos ni se ofrece al agendar. No se pierde su historico.</p>
      </div>
      <Interruptor activo={activo} onChange={onChange} etiqueta={`Activar ${nombre}`} />
    </div>
  )
}
