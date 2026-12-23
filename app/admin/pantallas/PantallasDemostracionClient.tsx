'use client'

/**
 * Los televisores de la CUENTA DE DEMOSTRACION: el PIN de demostracion.
 *
 * Con el PIN, cualquier televisor con la app muestra el hospital de
 * demostracion, con la franja "DEMOSTRACIÓN", pero no queda vinculado: al
 * reabrir la app vuelve a pedir el código (ver `lib/pantallas/demostracion.ts`).
 * Los televisores reales del hospital no aparecen aqui ni se tocan.
 */
import { useCallback, useEffect, useState } from 'react'
import { ArrowsClockwise, Key } from '@phosphor-icons/react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { fechaCorta, NumeroDePin } from './compartido'

type PinDeDemostracion = { pin: string | null; creadoEn: string }
type Panel = { pin: PinDeDemostracion | null; conectados: number }

const RUTA = '/api/pantallas/demostracion'

export default function PantallasDemostracionClient() {
  const [panel, setPanel] = useState<Panel | null>(null)
  const [creando, setCreando] = useState(false)

  const cargar = useCallback(async () => {
    try {
      setPanel(await pedir<Panel>(RUTA))
    } catch (error) {
      toast.error('No se pudo cargar el código de demostración', mensajeDeError(error))
    }
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar])

  async function generarPin() {
    setCreando(true)
    try {
      const pin = await pedir<PinDeDemostracion>(RUTA, { method: 'POST' })
      setPanel((actual) => ({ conectados: actual?.conectados ?? 0, pin }))
      toast.info('Código de demostración listo', 'Escríbelo en el televisor con el control remoto.')
    } catch (error) {
      toast.error('No se pudo generar el código', mensajeDeError(error))
    } finally {
      setCreando(false)
    }
  }

  const pin = panel?.pin ?? null

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Código de demostración</CardTitle>
          <Button size="sm" variant="secondary" onClick={() => void cargar()}>
            <ArrowsClockwise size={16} weight="bold" />
            Actualizar
          </Button>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-4">
            {pin ? <NumeroDePin texto={pin.pin ?? '—'} /> : null}
            <Button variant={pin ? 'secondary' : 'primary'} loading={creando} onClick={() => void generarPin()}>
              {pin ? <ArrowsClockwise size={16} weight="bold" /> : <Key size={16} weight="bold" />}
              {pin?.pin ? 'Cambiar código' : 'Generar código de demostración'}
            </Button>
            {pin ? <span className="text-xs font-medium text-slate-500">Creado el {fechaCorta(pin.creadoEn)}.</span> : null}
            {panel ? (
              <Badge tone={panel.conectados > 0 ? 'green' : 'slate'}>
                {panel.conectados === 1 ? '1 televisor conectado' : `${panel.conectados} televisores conectados`}
              </Badge>
            ) : null}
          </div>
          <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-slate-600">
            <li>Abre la app <strong className="font-semibold">Turnetix TV</strong> en el televisor.</li>
            <li>Escribe este código con el control remoto: el televisor muestra el hospital de demostración.</li>
            <li>
              No queda vinculado: al salir de la app o reabrirla vuelve a pedir el código. Los televisores reales del
              hospital no se ven ni se tocan desde esta cuenta.
            </li>
          </ol>
        </CardContent>
      </Card>
    </div>
  )
}
