'use client'

/**
 * La pregunta antes de llamar (por "Llamar siguiente" o tocando la fila) a
 * alguien cuya cita todavia no llega ("¿Seguro que quieres llamar a NOMBRE?"),
 * o que llego tarde mientras hay puntuales esperando. Si aplican las dos, van
 * en este mismo dialogo. Nunca bloquea: el medico decide. Los datos los manda
 * el servidor (ver `lib/turnos/llamado-de-la-fila.ts`).
 */
import ConfirmModal from '@/components/ui/ConfirmModal'
import { horaCorta } from '@/lib/api/cliente'
import { avisoDeLlegadaTarde, type ConfirmacionAntesDeHora } from '@/lib/turnos/llamado-de-la-fila'

export function ConfirmarAntesDeHora({
  confirmacion,
  cargando,
  alEsperar,
  alLlamarIgual,
}: {
  /** La pregunta del servidor, o null con el dialogo cerrado. */
  confirmacion: ConfirmacionAntesDeHora | null
  cargando: boolean
  alEsperar: () => void
  alLlamarIgual: () => void
}) {
  const nombre = confirmacion?.nombrePaciente ?? `el turno ${confirmacion?.codigo ?? ''}`
  const porTardanza = confirmacion !== null && confirmacion.aTiempoDelante > 0
  return (
    <ConfirmModal
      open={confirmacion !== null}
      onClose={cargando ? () => {} : alEsperar}
      onConfirm={alLlamarIgual}
      loading={cargando}
      title={`¿Seguro que quieres llamar a ${nombre}?`}
      description={confirmacion?.antesDeHora ? `Su cita es a las ${horaCorta(confirmacion.horaCita)} y aun no es su hora.` : undefined}
      confirmLabel="Llamarlo igual"
      cancelLabel="Esperar"
    >
      {porTardanza ? (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {avisoDeLlegadaTarde(confirmacion.aTiempoDelante)}
        </p>
      ) : null}
      {confirmacion && confirmacion.citasAntes > 0 ? (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Hay {confirmacion.citasAntes} {confirmacion.citasAntes === 1 ? 'cita' : 'citas'} antes de la suya que todavia no
          {confirmacion.citasAntes === 1 ? ' ha llegado' : ' han llegado'}.
        </p>
      ) : null}
    </ConfirmModal>
  )
}
