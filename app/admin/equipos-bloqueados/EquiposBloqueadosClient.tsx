'use client'

/**
 * La pagina "Equipos bloqueados" (SPEC-20), solo del administrador: los que
 * estan bloqueados ahora (tarjetas con cuenta regresiva y Desbloquear) y el
 * historial (bloqueos e intentos por equipo). Cuando un medico escribe mal su
 * PIN 4 veces seguidas, su equipo queda bloqueado 5 minutos.
 *
 * La pestana va en la URL (`?pestana=historial`) para que recargar o compartir
 * el enlace abra la misma.
 */
import { useState } from 'react'
import { ClockCounterClockwise, LockKey, LockKeyOpen, Warning } from '@phosphor-icons/react'
import ConfirmModal from '@/components/ui/ConfirmModal'
import EmptyState from '@/components/ui/EmptyState'
import { PanelDePestana, Pestanas, type Pestana } from '@/components/ui/Pestanas'
import { useBloqueosActivos } from '@/components/seguridad/useBloqueosActivos'
import { HORAS_POR_DEFECTO } from '@/lib/seguridad/equipos-bloqueados'
import { HistorialDeBloqueos } from './HistorialDeBloqueos'
import { TarjetaDeBloqueo } from './TarjetaDeBloqueo'
import { useHistorialDeBloqueos } from './useHistorialDeBloqueos'
import type { PestanaDeBloqueos } from './pestanas'

const ID_BASE = 'equipos-bloqueados'

/** Cambia el parametro sin pedir la pagina otra vez al servidor. */
function recordarPestanaEnLaUrl(pestana: PestanaDeBloqueos) {
  const url = new URL(window.location.href)
  if (pestana === 'ahora') url.searchParams.delete('pestana')
  else url.searchParams.set('pestana', pestana)
  window.history.replaceState(null, '', url)
}

export default function EquiposBloqueadosClient({ pestanaInicial }: { pestanaInicial: PestanaDeBloqueos }) {
  const { bloqueos, ahora, error, desbloquear } = useBloqueosActivos()
  const [horas, setHoras] = useState(HORAS_POR_DEFECTO)
  const historial = useHistorialDeBloqueos(horas)
  const [pestana, setPestana] = useState<PestanaDeBloqueos>(pestanaInicial)
  const [porDesbloquear, setPorDesbloquear] = useState<string | null>(null)
  const [desbloqueando, setDesbloqueando] = useState(false)

  const cambiarPestana = (nueva: PestanaDeBloqueos) => {
    setPestana(nueva)
    recordarPestanaEnLaUrl(nueva)
  }
  const confirmarDesbloqueo = async () => {
    if (!porDesbloquear) return
    setDesbloqueando(true)
    await desbloquear(porDesbloquear)
    setDesbloqueando(false)
    setPorDesbloquear(null)
    void historial.recargar()
  }

  const pestanas: Pestana<PestanaDeBloqueos>[] = [
    { id: 'ahora', etiqueta: 'Bloqueados ahora', icono: LockKey, contador: bloqueos?.length ?? null },
    { id: 'historial', etiqueta: 'Historial', icono: ClockCounterClockwise },
  ]

  return (
    <div className="space-y-5">
      <p className="text-sm leading-6 text-tinta-suave">
        Cuando un médico escribe mal su PIN 4 veces seguidas, su equipo queda bloqueado 5 minutos. Aquí ves qué equipo es, a
        quién se parecían los PIN y lo puedes desbloquear antes. Nunca se muestra el PIN.
      </p>

      <Pestanas idBase={ID_BASE} etiqueta="Vistas de equipos bloqueados" pestanas={pestanas} activa={pestana} alCambiar={cambiarPestana} />

      <PanelDePestana idBase={ID_BASE} id="ahora" activa={pestana}>
        {error ? (
          <p role="alert" className="mb-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <Warning size={16} weight="fill" /> {error}
          </p>
        ) : null}
        {bloqueos === null ? (
          <p className="text-sm text-tinta-suave">Cargando equipos bloqueados...</p>
        ) : bloqueos.length === 0 ? (
          error ? null : <EmptyState icon={LockKeyOpen} title="No hay equipos bloqueados." description="Todos pueden escribir el PIN." />
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {bloqueos.map((bloqueo) => (
              <TarjetaDeBloqueo key={bloqueo.id} bloqueo={bloqueo} ahora={ahora} alDesbloquear={() => setPorDesbloquear(bloqueo.id)} />
            ))}
          </ul>
        )}
      </PanelDePestana>
      <PanelDePestana idBase={ID_BASE} id="historial" activa={pestana}>
        <HistorialDeBloqueos horas={horas} alCambiarHoras={setHoras} historial={historial.historial} error={historial.error} />
      </PanelDePestana>

      <ConfirmModal
        open={porDesbloquear !== null}
        onClose={() => setPorDesbloquear(null)}
        onConfirm={() => void confirmarDesbloqueo()}
        loading={desbloqueando}
        title="¿Desbloquear este equipo?"
        description="Podrá volver a intentar el PIN de inmediato."
        confirmLabel="Desbloquear"
      />
    </div>
  )
}
