'use client'

/**
 * En la tarjeta del medico: "Cambiar consultorio" y, si ya atiende en otro,
 * "En Consultorio X hasta el DD/MM · Cancelar". Sin permiso no pinta nada.
 */
import { useState } from 'react'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { rutaCancelarAsignacion } from '@/lib/contratos/agenda-y-consultorios'
import { avisoDeCancelacion } from '@/lib/citas/backend'
import type { ColumnaHorario } from '@/lib/turnos/types'
import CambiarConsultorio from './CambiarConsultorio'
import { useConsultoriosTemporales } from './ConsultoriosTemporales'

export default function ConsultorioDeLaTarjeta({ columna }: { columna: ColumnaHorario }) {
  const contexto = useConsultoriosTemporales()
  const [cambiando, setCambiando] = useState(false)
  const [cancelando, setCancelando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  if (!contexto) return null

  const { fecha, hoy, soloLectura, puedeCambiarHabitual, asignaciones, modulos, servicios, alCambiar } = contexto
  // Si hubiera dos, manda la ultima de la lista: el Backend ya la eligio para la columna.
  const vigente = asignaciones.filter((a) => a.profesionalId === columna.profesionalId).at(-1) ?? null
  const moduloActual = columna.moduloId ?? modulos.find((m) => m.nombre === columna.moduloNombre)?.id ?? null

  async function cancelar() {
    if (!vigente) return
    setEnviando(true)
    try {
      const respuesta = await pedir<unknown>(rutaCancelarAsignacion(vigente.id), { method: 'POST' })
      const aviso = avisoDeCancelacion(respuesta, columna.profesionalNombre)
      toast.info(aviso.titulo, aviso.detalle)
      setCancelando(false)
      alCambiar()
    } catch (falla) {
      toast.error('No se pudo cancelar', mensajeDeError(falla))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="mt-1.5 space-y-1 text-[11px] font-medium leading-tight">
      {vigente ? (
        <p className="text-amber-700">
          En {vigente.consultorio} {vigente.etiqueta}
          {soloLectura ? null : (
            <>
              {' · '}
              <button type="button" onClick={() => setCancelando(true)} className="font-semibold underline underline-offset-2">
                Cancelar
              </button>
            </>
          )}
        </p>
      ) : null}
      {soloLectura ? null : (
        <button type="button" onClick={() => setCambiando(true)} className="font-semibold text-brand-700 underline-offset-2 hover:underline">
          Cambiar consultorio
        </button>
      )}

      <CambiarConsultorio
        abierto={cambiando}
        medico={{
          id: columna.profesionalId,
          nombre: columna.profesionalNombre,
          consultorio: columna.moduloNombre,
          moduloId: vigente?.moduloId ?? moduloActual,
          // La columna trae el consultorio DEL DIA: con un temporal vigente el
          // habitual no se conoce aqui, y el servidor rechaza "ya es su habitual".
          habitualId: vigente || columna.consultorioTemporal ? null : moduloActual,
        }}
        fecha={fecha}
        hoy={hoy}
        modulos={modulos}
        servicios={servicios}
        puedeDefinitivo={puedeCambiarHabitual}
        onClose={() => setCambiando(false)}
        onHecho={(mensaje, conPacienteEnAtencion) => {
          setCambiando(false)
          toast.success('Consultorio cambiado', mensaje)
          if (conPacienteEnAtencion) {
            toast.info('Tiene un paciente adentro', 'Termina con él; los próximos llamados salen con el consultorio nuevo.')
          }
          alCambiar()
        }}
      />
      <ConfirmModal
        open={cancelando}
        onClose={() => setCancelando(false)}
        onConfirm={() => void cancelar()}
        loading={enviando}
        title="Volver al consultorio habitual"
        message={`${columna.profesionalNombre} vuelve a su consultorio habitual desde ya.`}
        confirmLabel="Volver al habitual"
        cancelLabel="Dejar como está"
        danger
      />
    </div>
  )
}
