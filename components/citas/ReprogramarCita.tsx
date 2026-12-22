'use client'

/**
 * "Cambiar fecha u hora" de una cita que todavia no llega (SPEC-49,
 * `PATCH /api/appointments/:id/reschedule`). El medico no cambia: para eso
 * esta "Cambiar profesional".
 *
 * Del dia que se esta mirando se atenuan los minutos ocupados que ya se
 * cargaron y se ofrecen los libres. Es una ayuda, no la regla: con una busqueda
 * activa o paginas sin cargar no se conocen todos, y de otro dia ninguno. Si la
 * hora esta tomada lo dice el servidor aqui mismo, sin cerrar la ventana.
 */
import { useMemo, useState } from 'react'
import Modal from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Campo, Entrada } from '@/components/admin/Campos'
import { CampoFecha } from '@/components/ui/campos-de-fecha'
import { hoyEnColombia, mensajeDeError, pedir } from '@/lib/api/cliente'
import { fechaLarga } from '@/lib/api/dia-elegido'
import { horasOcupadasDelDoctor, opcionesDelSelectorDeHora, problemaConLaHora } from '@/lib/citas/cita-a-mano'
import { rutaReprogramar } from '@/lib/contratos/agenda-y-consultorios'
import { esFechaValida, horaColombia, horaEn12 } from '@/lib/turnos/tiempo'
import type { CitaEnHorario, HorarioDia } from '@/lib/turnos/types'
import { SelectorDeHora } from './SelectorDeHora'

const NINGUNA: ReadonlySet<string> = new Set()

export interface ReprogramarCitaProps {
  cita: CitaEnHorario
  /** El dia de la cita, que es el que se esta mirando. */
  fecha: string
  medico: string
  horario: HorarioDia | null
  onClose: () => void
  onMovida: (nueva: { fecha: string; hora: string }) => void
}

export default function ReprogramarCita({ cita, fecha, medico, horario, onClose, onMovida }: ReprogramarCitaProps) {
  const [dia, setDia] = useState(fecha)
  const [hora, setHora] = useState(cita.hora)
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const esElMismoDia = dia === fecha
  const sinCambios = esElMismoDia && hora === cita.hora
  const bloques = useMemo(() => horario?.bloques ?? [], [horario])
  const opciones = useMemo(
    () =>
      opcionesDelSelectorDeHora({
        bloques,
        profesionalId: cita.profesionalId,
        hora,
        jornada: cita.hora < '12:00' ? 'MANANA' : 'TARDE',
        horaDeCorte: fecha === hoyEnColombia() ? horaColombia(new Date()) : null,
      }),
    [bloques, cita, hora, fecha],
  )
  const problema = sinCambios
    ? null
    : problemaConLaHora(hora, {
        bloques,
        ocupadas: esElMismoDia ? horasOcupadasDelDoctor(bloques, cita.profesionalId) : [],
        doctor: medico || 'El médico',
      })

  async function mover(evento: React.FormEvent) {
    evento.preventDefault()
    if (sinCambios || problema) return
    setEnviando(true)
    setError(null)
    try {
      await pedir(rutaReprogramar(cita.id), {
        method: 'PATCH',
        body: JSON.stringify({ date: dia, time: hora, reason: motivo.trim() || undefined }),
      })
      onMovida({ fecha: dia, hora })
    } catch (falla) {
      setError(mensajeDeError(falla) ?? 'No se pudo mover la cita. Intenta de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal
      open
      // Mientras se mueve no se cierra: la cita quedaria movida sin que nadie viera el resultado.
      onClose={enviando ? () => {} : onClose}
      size="lg"
      title="Cambiar fecha u hora"
      description={[cita.nombrePaciente, medico].filter(Boolean).join(' · ')}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={enviando}>
            Volver
          </Button>
          <Button type="submit" form="reprogramar-cita" loading={enviando} disabled={sinCambios || !!problema}>
            Mover la cita
          </Button>
        </div>
      }
    >
      <form id="reprogramar-cita" onSubmit={(e) => void mover(e)} className="space-y-4">
        <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          Ahora:{' '}
          <span className="font-semibold text-slate-900">
            {fechaLarga(fecha)}, {horaEn12(cita.hora)}
          </span>
        </p>

        <Campo etiqueta="Día nuevo">
          <CampoFecha
            value={dia}
            min={hoyEnColombia()}
            onChange={(e) => {
              if (esFechaValida(e.target.value)) setDia(e.target.value)
            }}
            aria-label="Día nuevo de la cita"
          />
        </Campo>

        <div>
          <SelectorDeHora
            etiqueta="Hora nueva"
            valor={hora}
            onCambio={setHora}
            jornada={opciones.jornada ?? { desde: '', hasta: '' }}
            ocupadas={esElMismoDia ? opciones.ocupadas : NINGUNA}
            sugeridas={esElMismoDia ? opciones.sugeridas : undefined}
            pasoDeMinutos={horario?.duracionCitaMinutos || undefined}
            id="hora-nueva"
            invalido={!!problema}
            descritoPor={problema ? 'problema-hora-nueva' : undefined}
          />
          {problema ? (
            <p id="problema-hora-nueva" role="alert" className="mt-1.5 text-xs font-medium leading-5 text-rose-700">
              {problema}
            </p>
          ) : null}
        </div>

        <Campo etiqueta="Motivo (opcional)" ayuda="Queda guardado con quien la movió y a qué hora.">
          <Entrada value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200} placeholder="El paciente pidió otra hora" />
        </Campo>

        {error ? (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  )
}
