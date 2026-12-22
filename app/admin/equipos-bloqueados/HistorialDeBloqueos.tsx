'use client'

/**
 * La pestana "Historial" de "Equipos bloqueados" (SPEC-20): el rango (24 h,
 * 72 h, 7 dias) y dos vistas, "Bloqueos" y "Intentos". El filtro de
 * "Intentos" corre aqui, sobre lo que ya mando el servidor.
 */
import { useState } from 'react'
import { ClockCounterClockwise, LockKey, MagnifyingGlass, Warning } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/Badge'
import EmptyState from '@/components/ui/EmptyState'
import { Campo, Entrada, Seleccion, Tabla, TablaSkeleton } from '@/components/admin/Campos'
import type { BloqueoDelHistorial, HistorialDeBloqueos as Historial, IntentosDeUnEquipo } from '@/lib/contratos/seguridad'
import { otrasIps, RANGOS_DEL_HISTORIAL } from '@/lib/seguridad/equipos-bloqueados'
import { filtrarIntentos, LARGO_MAXIMO_BUSQUEDA } from '@/lib/seguridad/filtro-de-intentos'
import { hora, momento } from './formato'
import { DespuesEntro, EtiquetaDeRed, NombreDelEquipo, Pista } from './PiezasDelEquipo'

type Vista = 'bloqueos' | 'intentos'
const COLUMNAS_BLOQUEOS = ['Fecha y hora', 'Equipo', 'Red', 'Pista', 'Cómo terminó']
const COLUMNAS_INTENTOS = ['Último intento', 'Equipo', 'Red e IP', 'Intentos', 'Bloqueos', 'Quién era']

interface Props {
  horas: number
  alCambiarHoras: (horas: number) => void
  historial: Historial | null
  error: string | null
}

export function HistorialDeBloqueos({ horas, alCambiarHoras, historial, error }: Props) {
  const [vista, setVista] = useState<Vista>('bloqueos')
  const [busqueda, setBusqueda] = useState('')
  return (
    <div className="space-y-4 rounded-xl border border-borde bg-superficie p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div role="group" aria-label="Vista del historial" className="inline-flex rounded-lg border border-borde bg-canvas p-1">
          {(['bloqueos', 'intentos'] as const).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={vista === id}
              onClick={() => setVista(id)}
              className={`h-8 rounded-md px-3 text-sm font-medium ${vista === id ? 'bg-superficie text-tinta shadow-sm' : 'text-tinta-suave hover:text-tinta'}`}
            >
              {id === 'bloqueos' ? `Bloqueos${historial ? ` (${historial.history.length})` : ''}` : `Intentos${historial ? ` (${historial.attempts.length})` : ''}`}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          {vista === 'intentos' ? (
            <Campo etiqueta="Buscar equipo, persona o IP">
              <Entrada
                type="search"
                value={busqueda}
                maxLength={LARGO_MAXIMO_BUSQUEDA}
                placeholder="Ej. Chrome, Ana o 181.50.1.1"
                onChange={(evento) => setBusqueda(evento.target.value)}
              />
            </Campo>
          ) : null}
          <Campo etiqueta="Rango">
            <Seleccion value={String(horas)} onChange={(evento) => alCambiarHoras(Number(evento.target.value))}>
              {RANGOS_DEL_HISTORIAL.map((rango) => (
                <option key={rango.horas} value={rango.horas}>
                  {rango.etiqueta}
                </option>
              ))}
            </Seleccion>
          </Campo>
        </div>
      </div>

      {error ? (
        <p role="alert" className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <Warning size={16} weight="fill" /> {error}
        </p>
      ) : null}

      {vista === 'bloqueos' ? <TablaDeBloqueos filas={historial?.history ?? null} /> : <TablaDeIntentos filas={historial ? filtrarIntentos(historial.attempts, busqueda) : null} total={historial?.attempts.length ?? 0} />}

      <p className="text-xs text-tinta-suave">El historial se borra si el servidor se reinicia.</p>
    </div>
  )
}

function TablaDeBloqueos({ filas }: { filas: BloqueoDelHistorial[] | null }) {
  if (filas === null) return <TablaSkeleton columnas={COLUMNAS_BLOQUEOS} />
  if (filas.length === 0) return <EmptyState icon={LockKey} title="Ningún bloqueo en este rango" description="Ningún equipo se bloqueó por el PIN." />
  return (
    <Tabla columnas={COLUMNAS_BLOQUEOS}>
      {filas.map((fila) => (
        <tr key={fila.id} className="align-top hover:bg-canvas">
          <td className="px-4 py-3 text-tinta-suave">{momento(fila.from)}</td>
          <td className="px-4 py-3">
            <NombreDelEquipo equipo={fila} />
          </td>
          <td className="px-4 py-3">
            <EtiquetaDeRed equipo={fila} />
          </td>
          <td className="px-4 py-3">
            <Pista equipo={fila} />
          </td>
          <td className="space-y-1 px-4 py-3 text-sm text-tinta-suave">
            <p>{fila.unlock ? `Lo desbloqueó ${fila.unlock.by} a las ${hora(fila.unlock.at)}` : 'Venció solo'}</p>
            <DespuesEntro entrada={fila.enteredAfter} />
            {fila.timesBlocked > 1 ? <p className="text-xs">Bloqueado {fila.timesBlocked} veces</p> : null}
          </td>
        </tr>
      ))}
    </Tabla>
  )
}

function TablaDeIntentos({ filas, total }: { filas: IntentosDeUnEquipo[] | null; total: number }) {
  if (filas === null) return <TablaSkeleton columnas={COLUMNAS_INTENTOS} />
  if (total === 0) {
    return <EmptyState icon={ClockCounterClockwise} title="Nadie se equivocó con el PIN" description="En este rango ningún equipo escribió mal el PIN." />
  }
  if (filas.length === 0) return <EmptyState icon={MagnifyingGlass} title="Ningún equipo coincide" description="Prueba con otro equipo, persona o IP." />
  return (
    <Tabla columnas={COLUMNAS_INTENTOS}>
      {filas.map((fila) => (
        <tr key={fila.key} className="align-top hover:bg-canvas">
          <td className="px-4 py-3 text-tinta-suave">
            <p>{momento(fila.lastAttempt)}</p>
            <p className="text-xs">Primero: {momento(fila.firstAttempt)}</p>
          </td>
          <td className="px-4 py-3">
            <NombreDelEquipo equipo={fila} />
          </td>
          <td className="px-4 py-3">
            <EtiquetaDeRed equipo={fila} />
            <p className="mt-1 font-mono text-xs text-tinta-suave">
              {fila.ip ?? 'IP desconocida'}
              {otrasIps(fila.ipCount) ? <span className="font-sans"> · {otrasIps(fila.ipCount)}</span> : null}
            </p>
          </td>
          <td className="px-4 py-3 font-semibold text-tinta">{fila.failedAttempts === 1 ? '1 intento' : `${fila.failedAttempts} intentos`}</td>
          <td className="space-y-1 px-4 py-3 text-sm text-tinta-suave">
            {fila.blockedNow ? <Badge tone="red">Bloqueado ahora</Badge> : null}
            <p>{fila.timesBlocked === 0 ? 'No llegó a bloquearse' : fila.timesBlocked === 1 ? 'Bloqueado 1 vez' : `Bloqueado ${fila.timesBlocked} veces`}</p>
            {fila.unlock ? <p className="text-xs">Lo desbloqueó {fila.unlock.by} a las {hora(fila.unlock.at)}</p> : null}
          </td>
          <td className="space-y-1 px-4 py-3">
            <DespuesEntro entrada={fila.enteredAfter} />
            <Pista equipo={fila} />
            {fila.identification ? <p className="text-xs text-tinta-suave">Último en entrar aquí: {fila.identification}</p> : null}
          </td>
        </tr>
      ))}
    </Tabla>
  )
}
