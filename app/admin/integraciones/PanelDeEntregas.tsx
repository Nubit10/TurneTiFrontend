'use client'

/**
 * Las entregas del webhook de una conexion (ultimos 7 dias, de 50 en 50).
 * Sin canal en vivo: se relee cada 15 s mientras esta abierto y con
 * "Actualizar".
 */
import { useCallback, useEffect, useState } from 'react'
import { ArrowClockwise } from '@phosphor-icons/react'
import Modal from '@/components/ui/Modal'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { toast } from '@/components/ui/toast'
import { mensajeDeError } from '@/lib/api/cliente'
import type { Entrega, EstadoDeEntrega, Integracion } from '@/lib/contratos/integraciones'
import { TEXTO_DE_ENTREGA, TONO_DE_ENTREGA, fechaCorta, proximoIntento, textoDelEvento } from '@/lib/integraciones/panel'
import { cn } from '@/lib/ui'
import { ENTREGAS_POR_PAGINA, pedirEntregas, reintentarEntrega } from './useIntegraciones'

const FILTROS: ReadonlyArray<{ estado: EstadoDeEntrega | null; texto: string }> = [
  { estado: null, texto: 'Todas' },
  { estado: 'PENDING', texto: 'Pendientes' },
  { estado: 'FAILED', texto: 'Fallidas' },
  { estado: 'DELIVERED', texto: 'Entregadas' },
]

const MS_RELECTURA = 15000

export default function PanelDeEntregas({ conexion, onClose }: { conexion: Integracion; onClose: () => void }) {
  const [estado, setEstado] = useState<EstadoDeEntrega | null>(null)
  const [offset, setOffset] = useState(0)
  const [pagina, setPagina] = useState<{ items: Entrega[]; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)
  const [reintentando, setReintentando] = useState<string | null>(null)
  const [ahora, setAhora] = useState(() => Date.now())

  const leer = useCallback(async () => {
    setCargando(true)
    try {
      setPagina(await pedirEntregas(conexion.id, estado, offset))
      setError(null)
      setAhora(Date.now())
    } catch (e) {
      setError(mensajeDeError(e) ?? 'No se pudo completar.')
    } finally {
      setCargando(false)
    }
  }, [conexion.id, estado, offset])

  useEffect(() => {
    void leer()
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') void leer()
    }, MS_RELECTURA)
    return () => clearInterval(t)
  }, [leer])

  async function reintentar(entrega: Entrega) {
    setReintentando(entrega.id)
    try {
      await reintentarEntrega(conexion.id, entrega.id)
      toast.success('Reintento en cola', 'Se vuelve a mandar en un instante.')
      await leer()
    } catch (e) {
      toast.error('No se pudo reintentar', mensajeDeError(e))
    } finally {
      setReintentando(null)
    }
  }

  const total = pagina?.total ?? 0
  const desde = total === 0 ? 0 : offset + 1
  const hasta = Math.min(offset + ENTREGAS_POR_PAGINA, total)

  return (
    <Modal
      open
      onClose={onClose}
      size="3xl"
      title={`Entregas del webhook — ${conexion.name}`}
      description="Los avisos que DigiTurno mandó a su URL en los últimos 7 días."
      headerAction={
        <Button size="sm" variant="secondary" onClick={() => void leer()} loading={cargando}>
          {cargando ? null : <ArrowClockwise size={14} weight="bold" aria-hidden />}
          Actualizar
        </Button>
      }
    >
      <div role="tablist" aria-label="Filtrar entregas" className="mb-4 flex flex-wrap gap-1.5">
        {FILTROS.map((f) => (
          <button
            key={f.texto}
            type="button"
            role="tab"
            aria-selected={estado === f.estado}
            onClick={() => {
              setEstado(f.estado)
              setOffset(0)
            }}
            className={cn(
              'rounded-full px-3 py-1 text-sm font-medium transition-colors',
              estado === f.estado ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
            )}
          >
            {f.texto}
          </button>
        ))}
      </div>

      {error ? <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

      {pagina && pagina.items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500">No hay entregas con este filtro en los últimos 7 días.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                {['Hora', 'Evento', 'Estado', 'Intentos', 'Respuesta', 'Tiempo', 'Error', ''].map((c) => (
                  <th key={c} scope="col" className="px-3 py-2 font-semibold">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(pagina?.items ?? []).map((e) => (
                <tr key={e.id} className="align-top">
                  <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">{fechaCorta(e.createdAt)}</td>
                  <td className="px-3 py-2.5">
                    <span className="block text-slate-900">{textoDelEvento(e.eventType)}</span>
                    <span className="font-mono text-[11px] text-slate-400">{e.eventId}</span>
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge tone={TONO_DE_ENTREGA[e.status]}>{TEXTO_DE_ENTREGA[e.status]}</Badge>
                    {e.status === 'PENDING' ? <span className="mt-1 block text-xs text-slate-500">{proximoIntento(e.nextAttemptAt, ahora)}</span> : null}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-slate-700">{e.attempts}/7</td>
                  <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-slate-700">{e.lastStatusCode ?? 'sin respuesta'}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-slate-700">{e.lastMs !== null ? `${e.lastMs} ms` : '—'}</td>
                  <td className="max-w-[200px] px-3 py-2.5 text-slate-600">
                    {e.lastError ? (
                      <span className="block truncate" title={e.lastError}>
                        {e.lastError}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {e.status !== 'DELIVERED' ? (
                      <Button size="sm" variant="secondary" loading={reintentando === e.id} onClick={() => void reintentar(e)}>
                        Reintentar
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {total > ENTREGAS_POR_PAGINA ? (
        <div className="mt-3 flex items-center justify-between gap-3 text-sm text-slate-600">
          <span className="tabular-nums">
            {desde}–{hasta} de {total}
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={offset === 0} onClick={() => setOffset((o) => Math.max(0, o - ENTREGAS_POR_PAGINA))}>
              Anteriores
            </Button>
            <Button size="sm" variant="secondary" disabled={hasta >= total} onClick={() => setOffset((o) => o + ENTREGAS_POR_PAGINA)}>
              Siguientes
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  )
}
