'use client'

/** Un pago no se borra: se anula, con su motivo (SPEC-67). */
import { useState } from 'react'
import { Campo, Entrada } from '@/components/admin/Campos'
import { toast } from '@/components/ui/toast'
import { enviar } from '@/lib/api/plataforma'
import { rutaAnularPago, type Pago } from '@/lib/contratos/plataforma'
import { pesos } from '@/lib/plataforma/precios'
import { fechaCorta } from '@/lib/plataforma/textos'
import { ErrorDelFormulario, useGuardar, Ventana } from './formularios'

export default function AnularPago({ pago, onClose, onAnulado }: { pago: Pago; onClose: () => void; onAnulado: () => void }) {
  const [motivo, setMotivo] = useState('')
  const { guardando, error, guardar } = useGuardar('No se pudo anular el pago.')
  return (
    <Ventana
      titulo="Anular el pago"
      descripcion={`${pesos(pago.amount)} del ${fechaCorta(pago.paidOn)}`}
      formulario="anular"
      textoGuardar="Anular pago"
      guardando={guardando}
      size="md"
      onClose={onClose}
    >
      <form
        id="anular"
        onSubmit={(e) =>
          void guardar(e, async () => {
            await enviar(rutaAnularPago(pago.id), 'POST', { reason: motivo.trim() })
            toast.info('Pago anulado', pesos(pago.amount))
            onAnulado()
          })
        }
        className="space-y-4"
      >
        <p className="text-sm leading-6 text-slate-600">
          Queda en la lista como anulado y deja de sumar.
          {pago.coversFrom ? ' El vencimiento vuelve a ser el que tenía antes de este pago.' : ''}
        </p>
        <Campo etiqueta="Motivo">
          <Entrada value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: se registró dos veces" required minLength={3} maxLength={200} autoComplete="off" autoFocus />
        </Campo>
        <ErrorDelFormulario mensaje={error} />
      </form>
    </Ventana>
  )
}
