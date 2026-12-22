'use client'

/**
 * Registrar la llegada y dictar el comprobante (SPEC-18). Lo comparten
 * Admisiones, Citas y la Agenda: el mismo boton, la misma ventana.
 *
 * `useRegistroDeLlegada` hace la peticion (`POST /appointments/:id/arrival`,
 * sin cuerpo y sin pregunta previa: un clic) o pide de nuevo el comprobante
 * (`GET /tickets/:id/receipt`) y abre la ventana. Despues, siempre, llama a
 * `alTerminar` para recargar la busqueda o la agenda: el 409 ("la cita cambio
 * mientras se registraba") tambien, para que se vea como quedo.
 */
import { useCallback, useState } from 'react'
import { CheckCircle, Clock, Info, MapPin, Stethoscope, UsersThree, Warning } from '@phosphor-icons/react/dist/ssr'
import Modal from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { toast } from '@/components/ui/toast'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import { rutaDeLaLlegada, rutaDelComprobante } from '@/lib/contratos/llegada'
import {
  comprobanteDesdeBackend,
  llegadaDesdeBackend,
  pacientesAntes,
  rotuloDelConsultorioDelComprobante,
  type ComprobanteDeLlegada,
} from '@/lib/citas/llegada'

export interface EnPantalla {
  comprobante: ComprobanteDeLlegada
  /** Se acaba de registrar (true) o se esta volviendo a ver (false). */
  recienRegistrada: boolean
  yaRegistrada: boolean
}

export function useRegistroDeLlegada({ alTerminar }: { alTerminar: () => void }) {
  /** La cita (o el turno) con una peticion en curso. */
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [enPantalla, setEnPantalla] = useState<EnPantalla | null>(null)

  const registrar = useCallback(
    async (citaId: string) => {
      setOcupado(citaId)
      try {
        const llegada = llegadaDesdeBackend(await pedir<unknown>(rutaDeLaLlegada(citaId), { method: 'POST' }))
        if (!llegada) throw new Error('El servidor no devolvio el comprobante. Busca la cita otra vez.')
        setEnPantalla({ comprobante: llegada.comprobante, recienRegistrada: !llegada.yaRegistrada, yaRegistrada: llegada.yaRegistrada })
      } catch (error) {
        const titulo =
          error instanceof ErrorApi && error.status === 409
            ? 'La cita cambió mientras se registraba'
            : 'No se pudo registrar la llegada'
        toast.error(titulo, mensajeDeError(error))
      } finally {
        setOcupado(null)
        alTerminar()
      }
    },
    [alTerminar],
  )

  const verComprobante = useCallback(async (turnoId: string) => {
    setOcupado(turnoId)
    try {
      const comprobante = comprobanteDesdeBackend(await pedir<unknown>(rutaDelComprobante(turnoId)))
      if (!comprobante) throw new Error('El servidor no devolvio el comprobante.')
      setEnPantalla({ comprobante, recienRegistrada: false, yaRegistrada: false })
    } catch (error) {
      toast.error('No se pudo abrir el comprobante', mensajeDeError(error))
    } finally {
      setOcupado(null)
    }
  }, [])

  const ventana = <VentanaDelComprobante enPantalla={enPantalla} onCerrar={() => setEnPantalla(null)} />
  return { registrar, verComprobante, ocupado, ventana }
}

/**
 * La ventana del comprobante. La usa tambien "Entregar turno" (SPEC-32), con
 * comprobantes sin medico ni hora de cita: esas filas no salen y en lugar del
 * medico va el servicio.
 */
export function VentanaDelComprobante({
  enPantalla,
  onCerrar,
  titulo,
  acciones,
}: {
  enPantalla: EnPantalla | null
  onCerrar: () => void
  titulo?: string
  /** Botones antes de "Cerrar" (p. ej. "Imprimir otra vez"). */
  acciones?: React.ReactNode
}) {
  const c = enPantalla?.comprobante
  const consultorio = c ? rotuloDelConsultorioDelComprobante(c) : null
  return (
    <Modal
      open={!!enPantalla}
      onClose={onCerrar}
      title={titulo ?? (enPantalla?.recienRegistrada ? 'Llegada registrada' : 'Comprobante de llegada')}
      footer={
        <>
          {acciones}
          <Button onClick={onCerrar}>Cerrar</Button>
        </>
      }
    >
      {c && enPantalla ? (
        <div className="space-y-4">
          {enPantalla.yaRegistrada ? (
            <p role="status" className="flex items-start gap-2.5 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-medium text-brand-900">
              <Info size={18} weight="fill" className="mt-0.5 shrink-0 text-brand-600" aria-hidden="true" />
              Ya tenía su llegada registrada. Este es el mismo comprobante.
            </p>
          ) : null}

          {/* A la persona se le llama por su nombre: es lo que va en grande (SPEC-48). */}
          <div className="rounded-xl border border-slate-200 px-5 py-5 text-center">
            <p className="flex items-center justify-center gap-1.5 text-[13px] font-medium text-emerald-700">
              <CheckCircle size={16} weight="fill" aria-hidden="true" />
              Lo llamarán por su nombre
            </p>
            <p className="mt-1.5 text-balance break-words text-3xl font-semibold leading-tight tracking-[-0.02em] text-slate-900 sm:text-4xl">
              {c.paciente ?? 'Sin nombre'}
            </p>
            {c.tarde ? (
              <Badge tone="amber" className="mt-3">
                <Warning size={13} weight="fill" aria-hidden="true" className="mr-1" />
                Llegó tarde: pasa después de los que llegaron a tiempo
              </Badge>
            ) : null}
          </div>

          <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm">
            {consultorio || c.profesional ? <Fila icono={MapPin} etiqueta="Consultorio" valor={consultorio ?? 'Se indica en la pantalla'} /> : null}
            {c.profesional ? (
              <Fila icono={Stethoscope} etiqueta="Médico" valor={c.profesional} detalle={c.servicio} />
            ) : (
              <Fila icono={Stethoscope} etiqueta="Servicio" valor={c.servicio ?? '—'} />
            )}
            {c.horaCita || c.profesional ? <Fila icono={Clock} etiqueta="Hora de la cita" valor={c.horaCita ?? 'Sin hora'} /> : null}
            {c.antes !== null ? <Fila icono={UsersThree} etiqueta="En la fila" valor={pacientesAntes(c.antes)} /> : null}
          </dl>
        </div>
      ) : null}
    </Modal>
  )
}

function Fila({
  icono: Icono,
  etiqueta,
  valor,
  detalle,
}: {
  icono: typeof MapPin
  etiqueta: string
  valor: string
  detalle?: string | null
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <dt className="flex shrink-0 items-center gap-2 font-medium text-slate-500">
        <Icono size={16} weight="bold" className="text-slate-400" aria-hidden="true" />
        {etiqueta}
      </dt>
      <dd className="min-w-0 text-right">
        <span className="block truncate font-semibold tabular-nums text-slate-900">{valor}</span>
        {detalle ? <span className="block truncate text-xs font-medium text-slate-500">{detalle}</span> : null}
      </dd>
    </div>
  )
}
