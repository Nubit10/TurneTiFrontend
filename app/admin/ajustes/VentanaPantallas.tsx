'use client'

/**
 * "Pantallas y salas de espera": TODO lo de las pantallas en una sola ventana
 * de Ajustes (pedido del hospital, oct. 2026), en lugar de dos items sueltos
 * del menu principal ("Pantalla" y "Televisores").
 *
 * No se reescribe nada: cada pestana es el mismo componente que tenia su
 * pantalla, con sus mismas APIs y sus mismos permisos de servidor. Las dos
 * pestanas quedan montadas (la oculta con `hidden`) para que cambiar de una a
 * otra no borre lo que se estaba editando sin guardar.
 */
import { useState } from 'react'
import { MonitorPlay, Television } from '@phosphor-icons/react'
import Modal from '@/components/ui/Modal'
import { cn } from '@/lib/ui'
import type { PestanaDePantallas } from '@/lib/permissions/rutas'
import { nombreDeSeccion, type NombresSecciones } from '@/lib/permissions/nombres-secciones'
import type { AjustesDelNegocio } from '@/lib/ajustes-del-negocio/backend'
import PantallaConfigClient from '../pantalla/PantallaConfigClient'
import PantallasClient from '../pantallas/PantallasClient'
import PantallasDemostracionClient from '../pantallas/PantallasDemostracionClient'
import { DESCRIPCION_TELEVISORES } from '../pantallas/compartido'

type Props = {
  abierta: boolean
  pestanaInicial: PestanaDePantallas
  /** La cuenta de demostracion no ve los televisores reales, solo su PIN de demostracion. */
  esDemostracion: boolean
  alCerrar: () => void
  alGuardarSala: (configuracion: AjustesDelNegocio) => void
  /** Las pestanas se llaman como el hospital nombro sus secciones en Ajustes. */
  nombresSecciones: NombresSecciones
}

/** Cada pestana es una seccion del catalogo; `titulo` es su nombre aqui si no la renombraron. */
const PESTANAS = [
  { id: 'sala', seccion: '/admin/pantalla', titulo: 'Sala de espera', Icono: MonitorPlay },
  { id: 'televisores', seccion: '/admin/pantallas', titulo: 'Televisores', Icono: Television },
] as const

export default function VentanaPantallas(props: Props) {
  const { abierta, pestanaInicial, esDemostracion, alCerrar, alGuardarSala, nombresSecciones } = props
  const [activa, setActiva] = useState<PestanaDePantallas>(pestanaInicial)

  return (
    <Modal
      open={abierta}
      onClose={alCerrar}
      size="2xl"
      title="Pantallas y salas de espera"
      description="La cartelera de la sala, su volumen y fondo, y los televisores vinculados."
    >
      <div role="tablist" aria-label="Pantallas" className="mb-5 inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-slate-200/60 p-1">
        {PESTANAS.map(({ id, seccion, titulo, Icono }) => (
          <button
            key={id}
            id={`pestana-${id}`}
            type="button"
            role="tab"
            aria-selected={activa === id}
            aria-controls={`panel-${id}`}
            onClick={() => setActiva(id)}
            className={cn(
              'flex shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors',
              activa === id
                ? 'border-slate-200 bg-white text-slate-900'
                : 'border-transparent text-slate-500 hover:bg-white/60 hover:text-slate-900',
            )}
          >
            <Icono size={16} weight={activa === id ? 'fill' : 'regular'} aria-hidden="true" className={activa === id ? 'text-brand-700' : undefined} />
            {nombreDeSeccion(seccion, nombresSecciones, titulo)}
          </button>
        ))}
      </div>

      <div id="panel-sala" role="tabpanel" aria-labelledby="pestana-sala" hidden={activa !== 'sala'}>
        <PantallaConfigClient puedeCambiarFondo alGuardar={alGuardarSala} />
      </div>

      <div id="panel-televisores" role="tabpanel" aria-labelledby="pestana-televisores" hidden={activa !== 'televisores'}>
        <p className="mb-5 text-sm leading-6 text-slate-600">
          {esDemostracion ? DESCRIPCION_TELEVISORES.demostracion : DESCRIPCION_TELEVISORES.real}
        </p>
        {esDemostracion ? <PantallasDemostracionClient /> : <PantallasClient />}
      </div>
    </Modal>
  )
}
