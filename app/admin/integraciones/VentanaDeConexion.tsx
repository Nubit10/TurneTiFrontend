'use client'

/** Crear o editar una conexion: nombre, que puede hacer (con plantillas) y webhook opcional. */
import { useState } from 'react'
import Modal from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Casilla } from '@/components/ui/casilla'
import { Campo, Entrada, Interruptor } from '@/components/admin/Campos'
import type { Integracion, Permiso, TipoDeEvento } from '@/lib/contratos/integraciones'
import {
  EVENTOS,
  GRUPOS_DE_PERMISOS,
  PERMISOS,
  PLANTILLAS,
  formularioDe,
  formularioVacio,
  problemaDelFormulario,
  type FormularioDeConexion,
} from '@/lib/integraciones/panel'
import { cn } from '@/lib/ui'

type Props = {
  /** `null` = nueva. */
  conexion: Integracion | null
  onClose: () => void
  /** Lanza con el mensaje del Backend si no se pudo. */
  alGuardar: (formulario: FormularioDeConexion) => Promise<void>
}

export default function VentanaDeConexion({ conexion, onClose, alGuardar }: Props) {
  const [form, setForm] = useState<FormularioDeConexion>(() => (conexion ? formularioDe(conexion) : formularioVacio()))
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [intento, setIntento] = useState(false)
  const problema = problemaDelFormulario(form)
  const conEventos = form.permisos.includes('events:read')

  const poner = (cambios: Partial<FormularioDeConexion>) => setForm((f) => ({ ...f, ...cambios }))

  function alternarPermiso(permiso: Permiso, marcado: boolean) {
    poner({ permisos: marcado ? [...form.permisos, permiso] : form.permisos.filter((p) => p !== permiso) })
  }

  function alternarEvento(evento: TipoDeEvento, marcado: boolean) {
    const actuales = form.eventos ?? []
    poner({ eventos: marcado ? [...actuales, evento] : actuales.filter((e) => e !== evento) })
  }

  async function guardar() {
    setIntento(true)
    if (problema) return
    setGuardando(true)
    setError(null)
    try {
      await alGuardar(form)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal
      open
      onClose={guardando ? () => undefined : onClose}
      size="xl"
      title={conexion ? `Editar ${conexion.name}` : 'Nueva conexión'}
      description="Cada conexión tiene su llave y sus permisos. Dale solo lo que el otro sistema necesita."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={guardando}>
            Cancelar
          </Button>
          <Button onClick={() => void guardar()} loading={guardando}>
            {conexion ? 'Guardar cambios' : 'Crear conexión'}
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <Campo etiqueta="Nombre" ayuda="Para reconocerla: el sistema que se conecta (Salud Plus, el laboratorio…).">
          <Entrada value={form.nombre} maxLength={60} onChange={(e) => poner({ nombre: e.target.value })} placeholder="Salud Plus" autoFocus />
        </Campo>

        <fieldset>
          <legend className="text-sm font-semibold text-slate-900">Qué puede hacer</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {PLANTILLAS.map((plantilla) => {
              const igual = plantilla.permisos.length === form.permisos.length && plantilla.permisos.every((p) => form.permisos.includes(p))
              return (
                <button
                  key={plantilla.nombre}
                  type="button"
                  onClick={() => poner({ permisos: [...plantilla.permisos] })}
                  aria-pressed={igual}
                  className={cn(
                    'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                    igual ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50',
                  )}
                >
                  {plantilla.nombre}
                </button>
              )
            })}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {GRUPOS_DE_PERMISOS.map((grupo) => (
              <div key={grupo}>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{grupo}</p>
                <ul className="mt-1.5 space-y-1.5">
                  {PERMISOS.filter((p) => p.grupo === grupo).map((p) => (
                    <li key={p.permiso}>
                      <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-800">
                        <Casilla className="mt-0.5" checked={form.permisos.includes(p.permiso)} onChange={(e) => alternarPermiso(p.permiso, e.target.checked)} />
                        {p.texto}
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </fieldset>

        <fieldset className={cn('rounded-xl border border-slate-200 p-4', !conEventos && 'bg-slate-50')}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <legend className="text-sm font-semibold text-slate-900">Webhook (opcional)</legend>
              <p className="mt-0.5 text-xs leading-5 text-slate-500">
                {conEventos
                  ? 'Avisar a una URL cuando pase algo. DigiTurno hará un POST firmado a esta dirección. Si no responde, reintenta durante unas 21 horas.'
                  : "Necesita el permiso 'Recibir eventos'."}
              </p>
            </div>
            <Interruptor
              activo={conEventos && form.conWebhook}
              disabled={!conEventos}
              onChange={(v) => poner({ conWebhook: v })}
              etiqueta="Avisar a una URL cuando pase algo"
            />
          </div>
          {conEventos && form.conWebhook ? (
            <div className="mt-4 space-y-4">
              <Campo etiqueta="URL del webhook">
                <Entrada type="url" inputMode="url" value={form.url} onChange={(e) => poner({ url: e.target.value })} placeholder="https://saludplus.ejemplo.com/digiturno/webhook" />
              </Campo>
              <div>
                <p className="text-sm font-medium text-slate-900">Qué eventos</p>
                <label className="mt-2 flex cursor-pointer items-center gap-2.5 text-sm">
                  <Casilla checked={form.eventos === null} onChange={(e) => poner({ eventos: e.target.checked ? null : [] })} />
                  Todos
                </label>
                {form.eventos !== null ? (
                  <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    {EVENTOS.map((ev) => (
                      <li key={ev.evento}>
                        <label className="flex cursor-pointer items-center gap-2.5 text-sm" title={ev.evento}>
                          <Casilla checked={form.eventos?.includes(ev.evento) ?? false} onChange={(e) => alternarEvento(ev.evento, e.target.checked)} />
                          {ev.texto}
                        </label>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
          ) : null}
        </fieldset>

        {(intento && problema) || error ? (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error ?? problema}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}
