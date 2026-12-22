'use client'

/**
 * Entregar turno (SPEC-32, SPEC-48): el mostrador le da un turno sin cita a
 * quien va a caja, facturacion, SIAU... (servicios con fila por orden de
 * llegada) y lo imprime.
 *
 * Primero nombre y apellido (con ellos lo llaman: no hay codigo) y despues un
 * toque en el servicio, que entrega e imprime. Con el teclado: Enter en Nombre
 * pasa a Apellido y Enter en Apellido, al primer servicio. Los errores van
 * junto a su campo y lo escrito no se borra por un error.
 *
 * Si la persona ya espera en ese servicio (409 `already_waiting`) se muestra
 * el mensaje del Backend y se decide: Cancelar o Registrar otra vez.
 *
 * Todos los botones se apagan hasta que llega la respuesta: un doble toque no
 * entrega dos. El comprobante es la misma ventana de la llegada
 * (SPEC-18), sin medico ni hora de cita.
 *
 * Backend: `GET /walk-in-tickets/services`, `POST /walk-in-tickets`,
 * `GET /tickets/:id/receipt` (ver `lib/contratos/ventanilla.ts`).
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowClockwise, Printer, Storefront, Ticket, WifiSlash } from '@phosphor-icons/react/dist/ssr'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { IndicadorConexion } from '@/components/ui/IndicadorConexion'
import CampoGrande from '@/components/admisiones/CampoGrande'
import { VentanaDelComprobante, type EnPantalla } from '@/components/citas/ComprobanteDeLlegada'
import { imprimirComprobante } from '@/components/ventanilla/imprimir-comprobante'
import { useCargaConReintento, useRecargaEnVivo, useUltimaPeticion } from '@/lib/hooks'
import { esReintentable, type ResultadoDeCarga } from '@/lib/api/reintento'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import { problemaDelNombre } from '@/lib/admisiones/backend'
import { RUTA_ENTREGAR_TURNO, RUTA_SERVICIOS_DE_ENTREGA } from '@/lib/contratos/ventanilla'
import { rutaDelComprobante } from '@/lib/contratos/llegada'
import { comprobanteDesdeBackend, type ComprobanteDeLlegada } from '@/lib/citas/llegada'
import {
  cuerpoDeEntrega,
  enEspera,
  serviciosDeEntregaDesdeBackend,
  SIN_NOMBRE,
  turnoEntregadoDesdeBackend,
  yaEstaEnLaFila,
  type ServicioDeEntrega,
} from '@/lib/ventanilla/backend'

/** Cuantos entregados se dejan a mano para reimprimir. */
const ENTREGADOS_A_LA_VISTA = 8

/** El [Cancelar] del repetido recibe el foco: un Enter de mas no entrega dos. */
const ID_CANCELAR_REPETIDO = 'entrega-repetido-cancelar'

interface Entregado {
  turnoId: string | null
  nombre: string
  servicio: string | null
  hora: string
}

type Errores = { nombre?: string; apellido?: string }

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
  const [nombre, setNombre] = useState('')
  const [apellido, setApellido] = useState('')
  const [errores, setErrores] = useState<Errores>({})
  /** El 409: el servicio que se toco y lo que dijo el Backend. */
  const [repetido, setRepetido] = useState<{ servicio: ServicioDeEntrega; mensaje: string } | null>(null)
  const campoNombre = useRef<HTMLInputElement>(null)
  const campoApellido = useRef<HTMLInputElement>(null)
  const primerServicio = useRef<HTMLButtonElement>(null)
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

  /** Nombre y apellido bien escritos; si no, marca el campo y lleva el foco. */
  function nombresListos(): boolean {
    const nuevos: Errores = {
      nombre: problemaDelNombre(nombre, 'nombre') ?? undefined,
      apellido: problemaDelNombre(apellido, 'apellido') ?? undefined,
    }
    setErrores(nuevos)
    if (nuevos.nombre) campoNombre.current?.focus()
    else if (nuevos.apellido) campoApellido.current?.focus()
    return !nuevos.nombre && !nuevos.apellido
  }

  async function entregar(servicio: ServicioDeEntrega, confirmarRepetido = false) {
    if (entregando || !nombresListos()) return
    setEntregando(servicio.id)
    try {
      const cuerpo = await pedir<unknown>(RUTA_ENTREGAR_TURNO, {
        method: 'POST',
        body: JSON.stringify(cuerpoDeEntrega(servicio.id, nombre, apellido, confirmarRepetido)),
      })
      const entregado = turnoEntregadoDesdeBackend(cuerpo)
      if (!entregado) throw new Error('El servidor no devolvió el comprobante. Revisa la fila en la ventanilla antes de entregar otro.')
      const { comprobante, turnoId } = entregado
      setEntregados((lista) =>
        [{ turnoId, nombre: comprobante.paciente ?? SIN_NOMBRE, servicio: comprobante.servicio ?? servicio.nombre, hora: horaAhora() }, ...lista].slice(
          0,
          ENTREGADOS_A_LA_VISTA,
        ),
      )
      setRepetido(null)
      setNombre('')
      setApellido('')
      mostrar(comprobante, true)
      imprimirComprobante(comprobante)
    } catch (e) {
      const mensaje = mensajeDeError(e)
      if (e instanceof ErrorApi && yaEstaEnLaFila(e.status, e.cuerpo)) {
        setRepetido({ servicio, mensaje: mensaje ?? 'Esa persona ya está en la fila. ¿Registrarla otra vez?' })
        return
      }
      setRepetido(null)
      // Un 400 nombra el campo: el mensaje del Backend va junto a él.
      if (e instanceof ErrorApi && e.status === 400 && mensaje && /apellido/i.test(mensaje)) setErrores({ apellido: mensaje })
      else if (e instanceof ErrorApi && e.status === 400 && mensaje && /nombre/i.test(mensaje)) setErrores({ nombre: mensaje })
      else toast.error('No se pudo entregar el turno', mensaje)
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
            <CardTitle>¿Quién es y a qué servicio va?</CardTitle>
            <CardDescription>Escribe el nombre y el apellido y toca el servicio: el turno se entrega y se imprime en el acto.</CardDescription>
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
              description="Créalos en Servicios eligiendo «Ventanilla»."
            />
          ) : (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <CampoGrande
                  id="entrega-nombre"
                  etiqueta="Nombre"
                  valor={nombre}
                  onCambio={(v) => {
                    setNombre(v)
                    if (errores.nombre) setErrores((x) => ({ ...x, nombre: undefined }))
                  }}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return
                    e.preventDefault()
                    campoApellido.current?.focus()
                  }}
                  error={errores.nombre}
                  campo={campoNombre}
                  autoComplete="off"
                  enterKeyHint="next"
                />
                <CampoGrande
                  id="entrega-apellido"
                  etiqueta="Apellido"
                  valor={apellido}
                  onCambio={(v) => {
                    setApellido(v)
                    if (errores.apellido) setErrores((x) => ({ ...x, apellido: undefined }))
                  }}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return
                    e.preventDefault()
                    if (nombresListos()) primerServicio.current?.focus()
                  }}
                  error={errores.apellido}
                  campo={campoApellido}
                  autoComplete="off"
                  enterKeyHint="next"
                />
              </div>
              <div role="group" aria-label="Servicio" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {servicios.map((servicio, i) => (
                  <button
                    key={servicio.id}
                    ref={i === 0 ? primerServicio : undefined}
                    type="button"
                    onClick={() => void entregar(servicio)}
                    disabled={entregando !== null}
                    aria-busy={entregando === servicio.id}
                    className="group flex min-h-36 flex-col items-start justify-between rounded-xl border border-borde bg-superficie p-5 text-left outline-none transition-[border-color,background-color,opacity] duration-[var(--suave)] hover:border-brand-300 hover:bg-brand-50 focus-visible:ring-2 focus-visible:ring-brand-500 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Ticket size={24} weight="duotone" className="text-brand-600" aria-hidden="true" />
                    <span className="mt-4 block text-xl font-semibold tracking-[-0.01em] text-tinta">{servicio.nombre}</span>
                    <span className="mt-1 text-sm font-medium text-slate-500">
                      {entregando === servicio.id ? 'Entregando…' : enEspera(servicio.esperando)}
                    </span>
                  </button>
                ))}
              </div>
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
                <li key={t.turnoId ?? `${t.nombre}-${t.hora}`} className="flex items-center justify-between gap-4 px-6 py-3">
                  <span className="min-w-0">
                    <span className="block break-words font-semibold text-tinta">{t.nombre}</span>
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
        onCerrar={() => {
          setEnPantalla(null)
          // Listo para el siguiente. Va después de que el Modal devuelva el foco a donde estaba.
          window.setTimeout(() => campoNombre.current?.focus(), 0)
        }}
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

      <VentanaDeRepetido
        mensaje={repetido?.mensaje ?? null}
        enviando={entregando !== null}
        onCancelar={() => setRepetido(null)}
        onRegistrar={() => repetido && void entregar(repetido.servicio, true)}
      />
    </div>
  )
}

function VentanaDeRepetido({
  mensaje,
  enviando,
  onCancelar,
  onRegistrar,
}: {
  mensaje: string | null
  enviando: boolean
  onCancelar: () => void
  onRegistrar: () => void
}) {
  const abierta = mensaje !== null
  useEffect(() => {
    if (!abierta) return
    // El Modal enfoca su caja al montar; [Cancelar] va después, para que un Enter no registre por error.
    const relojes = [60, 160, 320].map((ms) => window.setTimeout(() => document.getElementById(ID_CANCELAR_REPETIDO)?.focus(), ms))
    return () => relojes.forEach((r) => window.clearTimeout(r))
  }, [abierta])

  return (
    <Modal
      open={abierta}
      onClose={onCancelar}
      size="sm"
      title="Ya está en la fila"
      footer={
        <>
          <Button id={ID_CANCELAR_REPETIDO} variant="secondary" onClick={onCancelar} disabled={enviando}>
            Cancelar
          </Button>
          <Button onClick={onRegistrar} loading={enviando}>
            Registrar otra vez
          </Button>
        </>
      }
    >
      <p className="text-base text-slate-700">{mensaje}</p>
    </Modal>
  )
}
