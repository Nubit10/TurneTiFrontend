'use client'

/**
 * Antes de "Volver a llamar", a quien se va a llamar, con lo que hace falta
 * para no equivocarse de paciente: nombre, documento, hora de la cita, hora de
 * llegada y cuantas veces se le ha llamado.
 *
 * Se confirma porque suena en la sala y cierra al paciente que el doctor tenga
 * en atencion, igual que "Llamar siguiente". Si el doctor YA lo habia marcado
 * atendido a mano, la confirmacion lo dice con la hora (`advertenciaDeRellamado`):
 * es corregir un error clinico y queda en el rastro.
 */
import ConfirmModal from '@/components/ui/ConfirmModal'
import { horaCorta } from '@/lib/api/cliente'
import { advertenciaDeRellamado, documentoLegible } from '@/lib/consultorio/presentacion'
import type { ItemAgendaProfesional } from '@/lib/turnos/types'

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-slate-100 py-2 last:border-b-0">
      <dt className="text-sm text-slate-500">{etiqueta}</dt>
      <dd className="text-sm font-semibold tabular-nums text-slate-900">{valor}</dd>
    </div>
  )
}

export function ConfirmarRellamado({
  item,
  hayPacienteEnAtencion,
  cargando,
  alCerrar,
  alConfirmar,
}: {
  /** El paciente elegido, o null con el dialogo cerrado. */
  item: ItemAgendaProfesional | null
  hayPacienteEnAtencion: boolean
  cargando: boolean
  alCerrar: () => void
  alConfirmar: () => void
}) {
  const advertencia = item ? advertenciaDeRellamado(item) : null
  return (
    <ConfirmModal
      open={item !== null}
      onClose={alCerrar}
      onConfirm={alConfirmar}
      loading={cargando}
      title={advertencia ? '¿Volver a llamar a un paciente ya atendido?' : '¿Volver a llamar a este paciente?'}
      description={
        hayPacienteEnAtencion
          ? 'Aparecerá en la pantalla de la sala. El paciente que tienes en atención se cierra, igual que con "Llamar siguiente".'
          : 'Aparecerá en la pantalla de la sala.'
      }
      confirmLabel="Volver a llamar"
    >
      {advertencia ? (
        <p role="alert" className="mb-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium leading-6 text-amber-900">
          {advertencia}
        </p>
      ) : null}
      {item ? (
        <dl className="rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-1">
          <Dato etiqueta="Paciente" valor={item.nombrePaciente} />
          <Dato etiqueta="Documento" valor={documentoLegible(item.documentoPaciente) ?? '—'} />
          <Dato etiqueta="Hora de la cita" valor={horaCorta(item.horaCita)} />
          <Dato etiqueta="Hora de llegada" valor={horaCorta(item.horaLlegada)} />
          <Dato etiqueta="Veces llamado" valor={String(item.vecesLlamado)} />
        </dl>
      ) : null}
    </ConfirmModal>
  )
}
