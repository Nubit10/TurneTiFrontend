'use client'

/**
 * La pagina "Equipos bloqueados", en dos pestanas: los que estan bloqueados
 * ahora (con su boton de desbloquear) y el historial de intentos por equipo,
 * con lo necesario para saber QUE EQUIPO fue y QUIEN era. Todo el hospital
 * sale por una sola IP: la red dice si vino de adentro; el equipo legible y el
 * codigo del navegador dicen que computador.
 *
 * La pestana va en la URL (`?pestana=historial`) para que recargar o compartir
 * el enlace abra la misma; sin parametro abre "Bloqueados ahora", que es lo que
 * busca quien llega desde el aviso del panel.
 */
import { useState } from 'react'
import { ClockCounterClockwise, Info, LockKey, LockKeyOpen } from '@phosphor-icons/react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'
import { PanelDePestana, Pestanas, type Pestana } from '@/components/ui/Pestanas'
import { Tabla, TablaSkeleton } from '@/components/admin/Campos'
import { useEquiposBloqueados, type BloqueoVisto } from './useEquiposBloqueados'
import { CeldaEquipo, CeldaOrigen, CeldaQuienEra, momento } from './CeldasDeBloqueo'
import { HistorialDeIntentos } from './HistorialDeIntentos'
import { PUERTA } from './puertas'
import type { PestanaDeBloqueos } from './pestanas'

const ID_BASE = 'equipos-bloqueados'
const COLUMNAS_ACTIVOS = ['Puerta', 'Equipo', 'Quién era', 'Red e IP', 'Bloqueado', '']

/** Cambia el parametro sin pedir la pagina otra vez al servidor: solo cambia lo que se ve. */
function recordarPestanaEnLaUrl(pestana: PestanaDeBloqueos) {
  const url = new URL(window.location.href)
  if (pestana === 'ahora') url.searchParams.delete('pestana')
  else url.searchParams.set('pestana', pestana)
  window.history.replaceState(null, '', url)
}

export default function EquiposBloqueadosClient({ pestanaInicial }: { pestanaInicial: PestanaDeBloqueos }) {
  const { activos, intentos, desbloquear } = useEquiposBloqueados()
  const [pestana, setPestana] = useState<PestanaDeBloqueos>(pestanaInicial)
  const cambiarPestana = (nueva: PestanaDeBloqueos) => {
    setPestana(nueva)
    recordarPestanaEnLaUrl(nueva)
  }
  const pestanas: Pestana<PestanaDeBloqueos>[] = [
    { id: 'ahora', etiqueta: 'Bloqueados ahora', icono: LockKey, contador: activos?.length ?? null },
    { id: 'historial', etiqueta: 'Historial', icono: ClockCounterClockwise, contador: intentos?.length ?? null },
  ]
  return (
    <div className="space-y-5">
      <p className="flex gap-2.5 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm leading-6 text-slate-600">
        <Info size={18} className="mt-0.5 shrink-0 text-slate-400" />
        Todo el hospital sale a internet por una sola IP. Si dice Red del hospital, el intento vino de adentro (de una red
        registrada en Ajustes); si dice Probablemente del hospital, desde esa IP entra el personal pero nadie la
        registró aún. Para saber qué computador fue, mira el Equipo y el Código del navegador. Las IP internas (10.x) no
        llegan al servidor.
      </p>

      <Pestanas idBase={ID_BASE} etiqueta="Vistas de equipos bloqueados" pestanas={pestanas} activa={pestana} alCambiar={cambiarPestana} />

      <PanelDePestana idBase={ID_BASE} id="ahora" activa={pestana}>
        <BloqueadosAhora activos={activos} alDesbloquear={(id) => void desbloquear(id)} />
      </PanelDePestana>
      <PanelDePestana idBase={ID_BASE} id="historial" activa={pestana}>
        <HistorialDeIntentos intentos={intentos} />
      </PanelDePestana>
    </div>
  )
}

function BloqueadosAhora({ activos, alDesbloquear }: { activos: BloqueoVisto[] | null; alDesbloquear: (id: string) => void }) {
  return (
    <Card padded={false}>
      <CardHeader className="px-5 pt-5">
        <CardTitle>Bloqueados ahora</CardTitle>
      </CardHeader>
      <CardContent padded={false}>
        {activos === null ? (
          <TablaSkeleton columnas={COLUMNAS_ACTIVOS} />
        ) : activos.length === 0 ? (
          <EmptyState icon={LockKeyOpen} title="Ningún equipo bloqueado" description="Todos pueden escribir el PIN." />
        ) : (
          <Tabla columnas={COLUMNAS_ACTIVOS}>
            {activos.map((bloqueo) => (
              <FilaActiva key={bloqueo.id} bloqueo={bloqueo} alDesbloquear={() => alDesbloquear(bloqueo.id)} />
            ))}
          </Tabla>
        )}
      </CardContent>
    </Card>
  )
}

function FilaActiva({ bloqueo, alDesbloquear }: { bloqueo: BloqueoVisto; alDesbloquear: () => void }) {
  return (
    <tr className="hover:bg-slate-50">
      <td className="px-4 py-3 font-medium">{PUERTA[bloqueo.puerta]}</td>
      <CeldaEquipo bloqueo={bloqueo} />
      <CeldaQuienEra bloqueo={bloqueo} />
      <CeldaOrigen bloqueo={bloqueo} />
      <td className="px-4 py-3 text-slate-600">
        {momento(bloqueo.desde)} a {momento(bloqueo.hasta)}
      </td>
      <td className="px-4 py-3 text-right">
        <Button variant="secondary" size="sm" onClick={alDesbloquear}>
          Desbloquear
        </Button>
      </td>
    </tr>
  )
}
