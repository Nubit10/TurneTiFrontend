'use client'

/**
 * Piezas sueltas del consultorio (SPEC-19): avisos y la pregunta de
 * `confirm_call`. Lo demas de la vista esta en `VistaDelMedico` (SPEC-45).
 */
import { ArrowClockwise, Warning } from '@phosphor-icons/react/dist/ssr'
import Modal from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { detallesDeLaConfirmacion } from '@/lib/consultorio/escritorio'
import { nombreLegible } from '@/lib/consultorio/vista-del-medico'
import type { PreguntaDeLlamado } from './useEscritorio'

export function AvisoFueraDeUso({ texto }: { texto: string }) {
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
      <Warning size={18} weight="fill" className="mt-0.5 shrink-0" />
      <p>{texto} Mientras tanto no puedes llamar pacientes; sí puedes terminar la consulta de quien está contigo.</p>
    </div>
  )
}

export function AvisoDeLectura({ texto, alReintentar }: { texto: string; alReintentar: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
      <p>{texto}</p>
      <Button variant="secondary" size="sm" onClick={alReintentar}>
        <ArrowClockwise size={15} weight="bold" />
        Reintentar
      </Button>
    </div>
  )
}

export function PreguntaAntesDeLlamar({
  pregunta,
  alAceptar,
  alCancelar,
}: {
  pregunta: PreguntaDeLlamado | null
  alAceptar: () => void
  alCancelar: () => void
}) {
  const c = pregunta?.confirmacion
  return (
    <Modal
      open={pregunta !== null}
      onClose={alCancelar}
      title="¿Llamarlo de todas formas?"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={alCancelar}>
            Cancelar
          </Button>
          <Button onClick={alAceptar}>Sí, llamarlo</Button>
        </>
      }
    >
      {pregunta && c && (
        <div className="space-y-3">
          <p className="text-sm font-semibold text-tinta">{pregunta.mensaje}</p>
          <div className="rounded-xl bg-canvas px-4 py-3">
            <p className="text-base font-semibold text-tinta">{nombreLegible(c.patientName) || 'Paciente'}</p>
            <p className="text-sm text-tinta-suave">Turno {c.code}</p>
            <ul className="mt-2 space-y-1 text-sm text-tinta-suave">
              {detallesDeLaConfirmacion(c).map((linea) => (
                <li key={linea}>{linea}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </Modal>
  )
}
