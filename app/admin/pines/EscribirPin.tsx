'use client'

/**
 * "Escribir PIN": el administrador elige los 6 digitos en vez de sortearlos.
 *
 * Aqui solo se exigen los 6 digitos. Si es facil o de otro medico lo decide el
 * servidor (en la demostracion la regla es la inversa, ver
 * `motivoQueImpideElegirPin`), y su mensaje se muestra sin cerrar la ventana
 * para corregir y reintentar.
 */
import { useEffect, useState } from 'react'
import Modal from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Campo, Entrada } from '@/components/admin/Campos'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { rutaPinDelMedico } from '@/lib/consultorio/pines-del-backend'
import { DIGITOS_PIN } from '@/lib/turnos/forma-pin'

export interface EscribirPinProps {
  medico: { profesionalId: string; nombre: string; tienePin: boolean } | null
  onClose: () => void
  onHecho: (nombre: string, pin: string) => void
}

export default function EscribirPin({ medico, onClose, onHecho }: EscribirPinProps) {
  const [pin, setPin] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setPin('')
    setError(null)
  }, [medico])

  const completo = pin.length === DIGITOS_PIN

  async function guardar() {
    if (!medico) return
    setEnviando(true)
    setError(null)
    try {
      await pedir(rutaPinDelMedico(medico.profesionalId), { method: 'PUT', body: JSON.stringify({ pin }) })
      onHecho(medico.nombre, pin)
    } catch (falla) {
      setError(mensajeDeError(falla) ?? 'No se pudo guardar el PIN. Intenta de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal
      open={medico !== null}
      onClose={enviando ? () => {} : onClose}
      title="Escribir PIN"
      description={medico?.nombre}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button variant="secondary" onClick={onClose} disabled={enviando}>
            Volver
          </Button>
          <Button onClick={() => void guardar()} loading={enviando} disabled={!completo}>
            Guardar PIN
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <Campo etiqueta={`PIN de ${DIGITOS_PIN} digitos`}>
          <Entrada
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, DIGITOS_PIN))}
            inputMode="numeric"
            autoComplete="off"
            maxLength={DIGITOS_PIN}
            aria-label="PIN nuevo"
            className="font-mono tracking-[0.3em]"
          />
        </Campo>
        <p className="text-xs leading-5 text-slate-500">
          No se aceptan los faciles (todos iguales o en escalera) ni el de otro medico.
          {medico?.tienePin ? ' El PIN actual deja de servir en el acto y se cierran sus sesiones abiertas.' : ''}
        </p>
        {error ? (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}
