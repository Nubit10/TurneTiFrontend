'use client'

/**
 * Ventana "Red del hospital" de Ajustes: registrar a mano la IP publica del
 * hospital para que un bloqueo de PIN diga con certeza si vino de adentro.
 * Solo pinta: la IP la decide el servidor (ver `useRedDelHospital`).
 */
import { useState } from 'react'
import { WifiHigh } from '@phosphor-icons/react'
import Modal from '@/components/ui/Modal'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Loader'
import { Campo, Entrada } from '@/components/admin/Campos'
import { MAXIMO_NOMBRE_RED, type RedHospitalRegistrada } from '@/lib/turnos/redes-hospital'
import type { EstadoDeTuIp, PanoramaDeRedes, SugerenciaDeRed } from '@/lib/contratos/seguridad'
import { useRedDelHospital } from './useRedDelHospital'

const formatoFecha = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short' })
const formatoHora = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit', hour12: false })

const ESTADO_DE_TU_IP: Record<EstadoDeTuIp, { texto: string; tono: 'green' | 'amber' | 'red' | 'slate' }> = {
  registrada: { texto: 'Registrada como red del hospital', tono: 'green' },
  'no-registrada': { texto: 'No registrada', tono: 'amber' },
  'no-visible': { texto: 'El servidor no ve tu IP (falta TURNOS_CONFIAR_PROXY=1)', tono: 'red' },
  interna: { texto: 'IP interna: conéctate desde internet', tono: 'slate' },
}

interface VentanaProps {
  abierta: boolean
  alCerrar: () => void
}

export default function VentanaRedDelHospital({ abierta, alCerrar }: VentanaProps) {
  const { panorama, ocupado, registrar, quitar } = useRedDelHospital(abierta)
  const [porQuitar, setPorQuitar] = useState<RedHospitalRegistrada | null>(null)

  async function confirmarQuitar() {
    if (porQuitar && (await quitar(porQuitar.ip))) setPorQuitar(null)
  }

  return (
    <>
      <Modal
        open={abierta}
        onClose={alCerrar}
        size="lg"
        title="Red del hospital"
        description="La IP pública por la que el hospital sale a internet. Con ella, un bloqueo de PIN dice si vino de adentro."
        footer={
          <Button variant="secondary" onClick={alCerrar}>
            Cerrar
          </Button>
        }
      >
        {panorama ? (
          <ContenidoDeRed panorama={panorama} ocupado={ocupado} registrar={registrar} alQuitar={setPorQuitar} />
        ) : (
          <Skeleton className="h-40 w-full" />
        )}
      </Modal>
      <ConfirmModal
        open={porQuitar !== null}
        onClose={() => setPorQuitar(null)}
        onConfirm={() => void confirmarQuitar()}
        loading={ocupado}
        danger
        title="¿Quitar esta red?"
        message={porQuitar ? `Los bloqueos desde ${porQuitar.ip} (${porQuitar.nombre}) dejarán de decir "Red del hospital".` : undefined}
        confirmLabel="Quitar"
      />
    </>
  )
}

interface ContenidoProps {
  panorama: PanoramaDeRedes
  ocupado: boolean
  registrar: (cuerpo: { nombre: string } | { registrarSugerida: string; nombre: string }) => Promise<boolean>
  alQuitar: (red: RedHospitalRegistrada) => void
}

function ContenidoDeRed({ panorama, ocupado, registrar, alQuitar }: ContenidoProps) {
  return (
    <div className="space-y-6">
      <p className="text-sm leading-6 text-slate-600">
        Hazlo conectado al Wi-Fi del hospital. Si el hospital tiene dos proveedores de internet, registra las dos.
      </p>
      <TuIpActual panorama={panorama} ocupado={ocupado} alRegistrar={(nombre) => registrar({ nombre })} />
      {panorama.sugerencias.map((sugerencia) => (
        <Sugerencia
          key={sugerencia.ip}
          sugerencia={sugerencia}
          ocupado={ocupado}
          alRegistrar={() => registrar({ registrarSugerida: sugerencia.ip, nombre: 'Nueva IP del proveedor' })}
        />
      ))}
      <RedesRegistradas redes={panorama.redes} alQuitar={alQuitar} />
    </div>
  )
}

function TuIpActual({ panorama, ocupado, alRegistrar }: { panorama: PanoramaDeRedes; ocupado: boolean; alRegistrar: (nombre: string) => Promise<boolean> }) {
  const [nombre, setNombre] = useState('Principal')
  const { ip, estado } = panorama.tuIp
  const estadoVisible = ESTADO_DE_TU_IP[estado]
  return (
    <section className="rounded-xl border border-slate-200 p-4">
      <h3 className="text-sm font-semibold text-slate-900">Tu conexión ahora</h3>
      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <span className="font-mono text-slate-700">{ip ?? 'IP no visible'}</span>
        <Badge tone={estadoVisible.tono}>{estadoVisible.texto}</Badge>
      </p>
      {estado === 'no-registrada' ? (
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <Campo etiqueta="Nombre de la red" className="flex-1">
            <Entrada value={nombre} maxLength={MAXIMO_NOMBRE_RED} onChange={(evento) => setNombre(evento.target.value)} />
          </Campo>
          <Button onClick={() => void alRegistrar(nombre)} loading={ocupado} disabled={nombre.trim() === ''}>
            <WifiHigh size={16} weight="bold" />
            Esta es la red del hospital
          </Button>
        </div>
      ) : null}
    </section>
  )
}

function Sugerencia({ sugerencia, ocupado, alRegistrar }: { sugerencia: SugerenciaDeRed; ocupado: boolean; alRegistrar: () => void }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center">
      <p className="flex-1 leading-6">
        Parece que la IP del hospital cambió: desde <span className="font-mono font-semibold">{sugerencia.ip}</span> entran
        funcionarios ({sugerencia.accesos} {sugerencia.accesos === 1 ? 'acceso' : 'accesos'}, último{' '}
        {formatoHora.format(new Date(sugerencia.ultimo))}). ¿Registrarla?
      </p>
      <Button variant="secondary" size="sm" onClick={alRegistrar} loading={ocupado}>
        Registrarla
      </Button>
    </section>
  )
}

function RedesRegistradas({ redes, alQuitar }: { redes: RedHospitalRegistrada[]; alQuitar: (red: RedHospitalRegistrada) => void }) {
  if (redes.length === 0) {
    return <p className="text-sm text-slate-500">Aún no hay redes registradas: los bloqueos dicen a lo sumo &quot;Probablemente del hospital&quot;.</p>
  }
  return (
    <section>
      <h3 className="text-sm font-semibold text-slate-900">Redes registradas</h3>
      <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
        {redes.map((red) => (
          <li key={red.ip} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
            <div className="min-w-0 flex-1">
              <p className="font-medium text-slate-900">{red.nombre}</p>
              <p className="font-mono text-xs text-slate-500">{red.ip}</p>
              <p className="text-xs text-slate-500">
                {formatoFecha.format(new Date(red.registradaEn))} · {red.registradaPor}
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => alQuitar(red)}>
              Quitar
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
