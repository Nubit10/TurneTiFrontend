'use client'

/**
 * Entregar turno (SPEC-32): el mostrador le da un turno sin cita a quien va a
 * caja, facturacion, SIAU... (servicios con fila por orden de llegada) y lo
 * imprime.
 *
 * Un boton grande por servicio con cuantos esperan. Cada `POST` crea un turno
 * nuevo, asi que todos los botones se apagan hasta que llega la respuesta: un
 * doble toque no entrega dos. El comprobante es la misma ventana de la llegada
 * (SPEC-18), sin medico ni hora de cita.
 *
 * Backend: `GET /walk-in-tickets/services`, `POST /walk-in-tickets`,
 * `GET /tickets/:id/receipt` (ver `lib/contratos/ventanilla.ts`).
 */

import { useCallback, useEffect, useState } from 'react'
import { ArrowClockwise, Printer, Storefront, Ticket, WifiSlash } from '@phosphor-icons/react/dist/ssr'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { IndicadorConexion } from '@/components/ui/IndicadorConexion'
import { VentanaDelComprobante, type EnPantalla } from '@/components/citas/ComprobanteDeLlegada'
import { imprimirComprobante } from '@/components/ventanilla/imprimir-comprobante'
import { useCargaConReintento, useRecargaEnVivo, useUltimaPeticion } from '@/lib/hooks'
import { esReintentable, type ResultadoDeCarga } from '@/lib/api/reintento'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { RUTA_ENTREGAR_TURNO, RUTA_SERVICIOS_DE_ENTREGA } from '@/lib/contratos/ventanilla'
import { rutaDelComprobante } from '@/lib/contratos/llegada'
import { comprobanteDesdeBackend, type ComprobanteDeLlegada } from '@/lib/citas/llegada'
import { enEspera, serviciosDeEntregaDesdeBackend, turnoEntregadoDesdeBackend, type ServicioDeEntrega } from '@/lib/ventanilla/backend'

/** Cuantos entregados se dejan a mano para reimprimir. */
const ENTREGADOS_A_LA_VISTA = 8

interface Entregado {
  turnoId: string | null
  codigo: string
  servicio: string | null
  hora: string
}

const horaAhora = () =>
  new Intl.DateTimeFormat('es-CO', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Bogota' }).format(new Date())

export default function EntregarTurnoClient() {
  const [servicios, setServicios] = useState<ServicioDeEntrega[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  /** El servicio cuyo turno se esta entregando: con uno en vuelo, todos apagados. */
  const [entregando, setEntregando] = useState<string | null>(null)
  const [reimprimiendo, setReimprimiendo] = useState<string | null>(null)
  const [entregados, setEntregados] = useState<Entregado[]>([])
  const [enPantalla, setEnPantalla] = useState<EnPantalla | null>(null)
  const peticiones = useUltimaPeticion()

  const cargar = useCallback(async (): Promise<ResultadoDeCarga> => {
    const peticion = peticiones.iniciar()
    try {
      const cuerpo = await pedir<unknown>(RUTA_SERVICIOS_DE_ENTREGA, { signal: peticion.signal })
      if (!peticion.esVigente()) return 'reemplazada'
      setServicios(serviciosDeEntregaDesdeBackend(cuerpo))
      setError(null)
    } catch (e) {
      if (!peticion.esVigente()) return 'reemplazada'
      setError(mensajeDeError(e) ?? 'No hubo respuesta del servidor.')
      // Solo lo pasajero (sin red, 429, 5xx) se reintenta solo.
      if (esReintentable(e)) throw e
    }
  }, [peticiones])

  const recargar = useCargaConReintento(cargar)

  useEffect(() => {
    void recargar()
  }, [recargar])

  // Cuantos esperan cambia con cada entrega y cada llamado de las ventanillas.
  const conexion = useRecargaEnVivo(() => void recargar(), {
    interesa: (evento) => evento.tipo === 'fila.cambiada' || evento.tipo === 'turno.llamado' || evento.tipo === 'dia.cambiado',
  })

  function mostrar(comprobante: ComprobanteDeLlegada, recien: boolean) {
    setEnPantalla({ comprobante, recienRegistrada: recien, yaRegistrada: false })
  }

  async function entregar(servicio: ServicioDeEntrega) {
    if (entregando) return
    setEntregando(servicio.id)
    try {
      const cuerpo = await pedir<unknown>(RUTA_ENTREGAR_TURNO, { method: 'POST', body: JSON.stringify({ serviceId: servicio.id }) })
      const entregado = turnoEntregadoDesdeBackend(cuerpo)
      if (!entregado) throw new Error('El servidor no devolvió el comprobante. Revisa la fila en la ventanilla antes de entregar otro.')
      const { comprobante, turnoId } = entregado
      setEntregados((lista) =>
        [{ turnoId, codigo: comprobante.codigo, servicio: comprobante.servicio ?? servicio.nombre, hora: horaAhora() }, ...lista].slice(
          0,
          ENTREGADOS_A_LA_VISTA,
        ),
      )
      mostrar(comprobante, true)
      imprimirComprobante(comprobante)
    } catch (e) {
      toast.error('No se pudo entregar el turno', mensajeDeError(e))
    } finally {
      setEntregando(null)
      void recargar()
    }
  }

  async function reimprimir(turnoId: string) {
    setReimprimiendo(turnoId)
    try {
      const comprobante = comprobanteDesdeBackend(await pedir<unknown>(rutaDelComprobante(turnoId)))
      if (!comprobante) throw new Error('El servidor no devolvió el comprobante.')
      mostrar(comprobante, false)
      imprimirComprobante(comprobante)
    } catch (e) {
      toast.error('No se pudo reimprimir', mensajeDeError(e))
    } finally {
      setReimprimiendo(null)
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle>¿A qué servicio va?</CardTitle>
            <CardDescription>Toca el servicio: el turno se entrega y se imprime en el acto.</CardDescription>
          </div>
          <IndicadorConexion estado={conexion} />
        </CardHeader>
        <CardContent>
          {servicios === null && !error ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-36 rounded-xl" />
              ))}
            </div>
          ) : servicios === null ? (
            <EmptyState
              icon={WifiSlash}
              title="No se pudieron cargar los servicios"
              description={error ?? undefined}
              action={
                <Button variant="secondary" onClick={() => void recargar()}>
                  <ArrowClockwise size={16} weight="bold" aria-hidden="true" />
                  Intentar de nuevo
                </Button>
              }
            />
          ) : servicios.length === 0 ? (
            <EmptyState
              icon={Storefront}
              title="No hay servicios de ventanilla"
              description="Créalos en Servicios con modo de fila 'Ventanilla'."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {servicios.map((servicio) => (
                <button
                  key={servicio.id}
                  type="button"
                  onClick={() => void entregar(servicio)}
                  disabled={entregando !== null}
                  aria-busy={entregando === servicio.id}
                  className="group flex min-h-36 flex-col items-start justify-between rounded-xl border border-borde bg-superficie p-5 text-left outline-none transition-[border-color,background-color,opacity] duration-[var(--suave)] hover:border-brand-300 hover:bg-brand-50 focus-visible:ring-2 focus-visible:ring-brand-500 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="flex w-full items-center justify-between gap-3">
                    <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-semibold tracking-wide text-brand-800 group-hover:bg-white">
                      {servicio.prefijo || '—'}
                    </span>
                    <Ticket size={22} weight="duotone" className="text-brand-600" aria-hidden="true" />
                  </span>
                  <span className="mt-4 block text-xl font-semibold tracking-[-0.01em] text-tinta">{servicio.nombre}</span>
                  <span className="mt-1 text-sm font-medium text-slate-500">
                    {entregando === servicio.id ? 'Entregando…' : enEspera(servicio.esperando)}
                  </span>
                </button>
              ))}
            </div>
          )}
          {servicios !== null && error ? <p className="mt-4 text-sm font-medium text-amber-700">{error}</p> : null}
        </CardContent>
      </Card>

      {entregados.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Entregados hace poco</CardTitle>
            <CardDescription>Si la impresora falló, reimprime desde aquí.</CardDescription>
          </CardHeader>
          <CardContent padded={false}>
            <ul className="divide-y divide-slate-100">
              {entregados.map((t) => (
                <li key={`${t.codigo}-${t.hora}`} className="flex items-center justify-between gap-4 px-6 py-3">
                  <span className="min-w-0">
                    <span className="block font-semibold tabular-nums text-tinta">{t.codigo}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {t.servicio} · {t.hora}
                    </span>
                  </span>
                  {t.turnoId ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={reimprimiendo === t.turnoId}
                      disabled={reimprimiendo !== null}
                      onClick={() => t.turnoId && void reimprimir(t.turnoId)}
                    >
                      <Printer size={16} weight="bold" aria-hidden="true" />
                      Reimprimir
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      <VentanaDelComprobante
        enPantalla={enPantalla}
        onCerrar={() => setEnPantalla(null)}
        titulo={enPantalla?.recienRegistrada ? 'Turno entregado' : 'Comprobante del turno'}
        acciones={
          enPantalla ? (
            <Button variant="secondary" onClick={() => imprimirComprobante(enPantalla.comprobante)}>
              <Printer size={16} weight="bold" aria-hidden="true" />
              Imprimir otra vez
            </Button>
          ) : null
        }
      />
    </div>
  )
}
