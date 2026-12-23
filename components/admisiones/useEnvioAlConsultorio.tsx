'use client'

/**
 * Enviar a una persona a la fila de un médico (SPEC-47). El mismo camino para
 * las tres formas: la persona abierta o ya atendida (`refer`, que además la
 * cierra o le cambia el destino) y la que se registra y se envía de una vez
 * (`direct`).
 *
 * Un toque envía. Solo se pregunta si la API lo pide: el médico no ha entrado,
 * ya lo espera, o tiene cita hoy. Lo confirmado se acumula, así que el último
 * intento lleva los dos permisos si hicieron falta.
 *
 * CON CITA HOY (SPEC-54) la llegada se registra AQUÍ, de un toque: la
 * admisionista no tiene la pantalla Citas, y mandarla allá la dejaba sin salida.
 */

import { useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { toast } from '@/components/ui/toast'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import { horaEn12 } from '@/lib/turnos/tiempo'
import { RUTA_REGISTRAR_Y_ENVIAR, rutaParaEnviar } from '@/lib/contratos/admisiones'
import {
  clasificarErrorDeEnvio,
  cuerpoDeEnvio,
  cuerpoDeRegistrarYEnviar,
  envioRespondido,
  permisoQueFalta,
  type DestinoParaEnviar,
  type ErrorDeEnvio,
  type PermisosDeEnvio,
  type PersonaEnAdmision,
} from '@/lib/admisiones/backend'

export type QuienVa = { tipo: 'registrada'; persona: PersonaEnAdmision } | { tipo: 'nueva'; puestoId: string; nombre: string; apellido: string }

interface Intento {
  quien: QuienVa
  destino: DestinoParaEnviar
  permisos: PermisosDeEnvio
}

export default function useEnvioAlConsultorio({
  alEnviar,
  alFallar,
}: {
  /** `conCita`: además quedó registrada la llegada de su cita. */
  alEnviar: (persona: PersonaEnAdmision, quien: QuienVa, conCita: boolean) => void
  /** La pantalla o los destinos quedaron viejos: se releen. */
  alFallar: () => void
}) {
  const enVuelo = useRef(false)
  const [enviandoA, setEnviandoA] = useState<string | null>(null)
  /** `intento` es el que hace el botón principal; `sinCita`, el de "Enviarla sin cita". */
  const [pregunta, setPregunta] = useState<{ intento: Intento; sinCita: Intento | null; error: ErrorDeEnvio; mensaje: string } | null>(null)

  async function intentar(intento: Intento) {
    if (enVuelo.current) return
    enVuelo.current = true
    const { quien, destino, permisos } = intento
    setEnviandoA(destino.clave)
    try {
      const [ruta, cuerpo] =
        quien.tipo === 'registrada'
          ? [rutaParaEnviar(quien.persona.id), cuerpoDeEnvio(destino, permisos)]
          : [RUTA_REGISTRAR_Y_ENVIAR, cuerpoDeRegistrarYEnviar(quien.puestoId, quien.nombre, quien.apellido, destino, permisos)]
      const r = envioRespondido(await pedir<unknown>(ruta, { method: 'POST', body: JSON.stringify(cuerpo) }))
      setPregunta(null)
      if (r) alEnviar(r.persona, quien, permisos.conCita === true)
      else alFallar()
    } catch (e) {
      const error: ErrorDeEnvio = e instanceof ErrorApi ? clasificarErrorDeEnvio(e.status, e.cuerpo) : { tipo: 'otro' }
      const mensaje = mensajeDeError(e) ?? 'No hubo respuesta del servidor.'
      const falta = permisoQueFalta(error)
      if (falta && !permisos[falta]) {
        const con = (extra: PermisosDeEnvio): Intento => ({ quien, destino, permisos: { ...permisos, ...extra } })
        setPregunta({ intento: con({ [falta]: true }), sinCita: error.tipo === 'tiene-cita' ? con({ repetida: true }) : null, error, mensaje })
        return
      }
      setPregunta(null)
      toast.error('No se pudo enviar', mensaje)
      if (error.tipo !== 'otro') alFallar()
    } finally {
      enVuelo.current = false
      setEnviandoA(null)
    }
  }

  const cita = pregunta?.error.tipo === 'tiene-cita' ? pregunta.error : null
  const ventana = (
    <Modal
      open={pregunta !== null}
      onClose={() => setPregunta(null)}
      size="sm"
      title={cita ? 'Tiene cita hoy' : pregunta?.error.tipo === 'ya-espera' ? 'Ya está en esa fila' : 'El médico no ha entrado hoy'}
      footer={
        <div className="flex w-full flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" className="min-h-12" onClick={() => setPregunta(null)}>
            Cancelar
          </Button>
          {pregunta?.sinCita ? (
            <Button type="button" variant="secondary" className="min-h-12" disabled={enviandoA !== null} onClick={() => pregunta.sinCita && void intentar(pregunta.sinCita)}>
              Enviar sin cita
            </Button>
          ) : null}
          <Button type="button" className="min-h-12" loading={enviandoA !== null} onClick={() => pregunta && void intentar(pregunta.intento)}>
            {cita ? 'Registrar su llegada' : 'Enviar de todos modos'}
          </Button>
        </div>
      }
    >
      {cita?.hora ? (
        <div className="space-y-2 text-base leading-7 text-slate-700">
          <p>
            Tiene cita{cita.medico ? ` con ${cita.medico}` : ''}. Hora: <strong className="font-semibold text-slate-900">{horaEn12(cita.hora)}</strong>
          </p>
          <p className="text-sm leading-6 text-slate-600">Al registrar su llegada pasa a la fila del médico con la hora de su cita. Sin cita, espera por orden de llegada y la cita queda pendiente.</p>
        </div>
      ) : (
        <p className="text-base text-slate-700">{pregunta?.mensaje}</p>
      )}
    </Modal>
  )

  return {
    enviandoA,
    /** Hay una pregunta abierta: otra ventana se aparta. */
    preguntando: pregunta !== null,
    enviar: (quien: QuienVa, destino: DestinoParaEnviar) => void intentar({ quien, destino, permisos: {} }),
    ventana,
  }
}
