'use client'

/**
 * Los televisores de la CUENTA DE DEMOSTRACION: el PIN de demostracion y los
 * grupos de televisores de la demo (los mismos componentes del panel real).
 *
 * Con el PIN, cualquier televisor con la app muestra el hospital de
 * demostracion, con la franja "DEMOSTRACIÓN", pero no queda vinculado: al
 * reabrir la app vuelve a pedir el PIN (ver `lib/pantallas/demostracion.ts`).
 * Con el PIN de un grupo de la demo, igual, pero solo lo de ese grupo. Los
 * televisores y grupos reales del hospital no aparecen aqui ni se tocan.
 */
import { useCallback, useEffect, useState } from 'react'
import { ArrowsClockwise, Key } from '@phosphor-icons/react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { pinGeneralParaCeder, type PinGeneralDelPanel } from '@/lib/pantallas/grupos/panel'
import { fechaCorta, NumeroDePin } from './compartido'
import AvisoDePinCedido from './AvisoDePinCedido'
import GruposDeTelevisores from './GruposDeTelevisores'
import { useGruposDeTelevisores } from './useGruposDeTelevisores'

type PinDeDemostracion = PinGeneralDelPanel & { creadoEn: string }
type Panel = { pin: PinDeDemostracion | null; conectados: number }

const RUTA = '/api/pantallas/demostracion'

export default function PantallasDemostracionClient() {
  const [panel, setPanel] = useState<Panel | null>(null)
  const [creando, setCreando] = useState(false)
  const grupos = useGruposDeTelevisores()

  const cargar = useCallback(async () => {
    try {
      setPanel(await pedir<Panel>(RUTA))
    } catch (error) {
      toast.error('No se pudo cargar el PIN de demostracion', mensajeDeError(error))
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
      toast.info('PIN de demostracion listo', 'Escribelo en el televisor con el control remoto.')
    } catch (error) {
      toast.error('No se pudo generar el PIN', mensajeDeError(error))
    } finally {
      setCreando(false)
    }
  }

  const pin = panel?.pin ?? null

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>PIN de demostracion</CardTitle>
          <Button size="sm" variant="secondary" onClick={() => void Promise.all([cargar(), grupos.recargar()])}>
            <ArrowsClockwise size={16} weight="bold" />
            Actualizar
          </Button>
        </CardHeader>
        <CardContent>
          {pin ? <AvisoDePinCedido general={pin} /> : null}
          <div className="flex flex-wrap items-center gap-4">
            {pin && !pin.cedidoAGrupo ? <NumeroDePin texto={pin.pin ?? '—'} /> : null}
            <Button variant={pin ? 'secondary' : 'primary'} loading={creando} onClick={() => void generarPin()}>
              {pin ? <ArrowsClockwise size={16} weight="bold" /> : <Key size={16} weight="bold" />}
              {pinGeneralParaCeder(pin) ? 'Cambiar PIN' : 'Generar PIN de demostracion'}
            </Button>
            {pin ? <span className="text-xs font-medium text-slate-500">Creado el {fechaCorta(pin.creadoEn)}.</span> : null}
            {panel ? (
              <Badge tone={panel.conectados > 0 ? 'green' : 'slate'}>
                {panel.conectados === 1 ? '1 televisor conectado' : `${panel.conectados} televisores conectados`}
              </Badge>
            ) : null}
          </div>
          <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-slate-600">
            <li>Abre la app <strong className="font-semibold">Turnos TV</strong> en el televisor.</li>
            <li>Escribe este PIN con el control remoto: el televisor muestra el hospital de demostracion.</li>
            <li>
              No queda vinculado: al salir de la app o reabrirla vuelve a pedir el PIN. Los televisores reales del
              hospital no se ven ni se tocan desde esta cuenta.
            </li>
            <li>Para probar un grupo, escribe en el televisor el PIN de ese grupo (abajo): muestra solo lo del grupo.</li>
          </ol>
        </CardContent>
      </Card>
      <GruposDeTelevisores
        estado={grupos.estado}
        recargar={grupos.recargar}
        pinGeneral={pin}
        alCederPin={() => Promise.all([cargar(), grupos.recargar()]).then(() => undefined)}
      />
    </div>
  )
}
