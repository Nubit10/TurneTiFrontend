'use client'

/**
 * Integraciones (SPEC-37; SPEC-32 del Backend): las conexiones con las que el
 * sistema del negocio (Salud Plus u otro) se conecta a DigiTurno. Cada una
 * tiene su llave, sus permisos y, si quiere, un webhook.
 *
 * Crear y rotar abren la ventana de secretos, que es el unico lugar donde se
 * ven: el estado `secretos` se suelta al cerrarla.
 */
import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { ArrowSquareOut, CalendarCheck, Plus, PlugsConnected, SignIn } from '@phosphor-icons/react'
import { PanelDePestana, Pestanas } from '@/components/ui/Pestanas'
import { Button } from '@/components/ui/Button'
import ConfirmModal from '@/components/ui/ConfirmModal'
import EmptyState from '@/components/ui/EmptyState'
import Modal from '@/components/ui/Modal'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { Campo, Entrada } from '@/components/admin/Campos'
import { mensajeDeError } from '@/lib/api/cliente'
import type { Integracion } from '@/lib/contratos/integraciones'
import { cuerpoDelFormulario, type FormularioDeConexion, type SecretosRecibidos } from '@/lib/integraciones/panel'
import TarjetaDeConexion, { type AccionDeConexion } from './TarjetaDeConexion'
import VentanaDeConexion from './VentanaDeConexion'
import VentanaDeSecretos from './VentanaDeSecretos'
import PanelDeEntregas from './PanelDeEntregas'
import PanelDelConector from './PanelDelConector'
import PanelDeInicioDeSesion from './PanelDeInicioDeSesion'
import { useIntegraciones } from './useIntegraciones'

type Parte = 'conexiones' | 'agenda' | 'inicio'

const PESTANAS = [
  { id: 'conexiones', etiqueta: 'Conexiones', icono: PlugsConnected },
  { id: 'agenda', etiqueta: 'Traer la agenda', icono: CalendarCheck },
  { id: 'inicio', etiqueta: 'Inicio de sesión', icono: SignIn },
] as const

/** `?parte=agenda` (aviso del conector, SPEC-42) o `?parte=inicio` (Usuarios, SPEC-44). */
function parteDeLaUrl(valor: string | null): Parte {
  return valor === 'agenda' || valor === 'inicio' ? valor : 'conexiones'
}

type Rotacion = 'rotar-llave' | 'rotar-entrada' | 'rotar-webhook'

const QUE_SE_ROTA: Record<Rotacion, string> = {
  'rotar-llave': 'La llave actual',
  'rotar-entrada': 'El secreto de entrada actual',
  'rotar-webhook': 'El secreto del webhook actual',
}

export default function IntegracionesClient() {
  const { conexiones, error, recargar, crear, cambiar, rotarLlave, rotarSecreto, probar, borrar } = useIntegraciones()
  const [editando, setEditando] = useState<Integracion | 'nueva' | null>(null)
  const [secretos, setSecretos] = useState<{ datos: SecretosRecibidos; motivo: 'creada' | 'rotada' } | null>(null)
  const [entregasDe, setEntregasDe] = useState<Integracion | null>(null)
  const [rotando, setRotando] = useState<{ conexion: Integracion; que: Rotacion } | null>(null)
  const [rotacionEnCurso, setRotacionEnCurso] = useState(false)
  const [borrando, setBorrando] = useState<Integracion | null>(null)
  const [probando, setProbando] = useState<string | null>(null)
  const ahora = useAhora()
  const [parte, setParte] = useState<Parte>(parteDeLaUrl(useSearchParams().get('parte')))

  function cambiarParte(nueva: Parte) {
    setParte(nueva)
    const url = new URL(window.location.href)
    if (nueva !== 'conexiones') url.searchParams.set('parte', nueva)
    else url.searchParams.delete('parte')
    window.history.replaceState(null, '', url)
  }

  async function guardar(formulario: FormularioDeConexion) {
    if (editando === 'nueva') {
      const creada = await crear(cuerpoDelFormulario(formulario))
      setEditando(null)
      setSecretos({
        motivo: 'creada',
        datos: {
          integracionId: creada.integration.id,
          nombre: creada.integration.name,
          apiKey: creada.apiKey,
          inboundSecret: creada.inboundSecret,
          webhookSecret: creada.webhookSecret,
        },
      })
      return
    }
    if (!editando) return
    const cambios = cuerpoDelFormulario(formulario, editando)
    if (Object.keys(cambios).length === 0) {
      setEditando(null)
      return
    }
    await cambiar(editando.id, cambios)
    setEditando(null)
    toast.success('Conexión guardada', cambios.scopes || cambios.events ? 'Sus WebSocket se reconectan solos con los permisos nuevos.' : undefined)
  }

  async function activar(conexion: Integracion, activa: boolean) {
    try {
      await cambiar(conexion.id, { isActive: activa })
      toast.success(activa ? 'Conexión encendida' : 'Conexión apagada', activa ? undefined : 'Su llave responde 401 y sus WebSocket se cerraron.')
    } catch (e) {
      toast.error('No se pudo cambiar', mensajeDeError(e))
    }
  }

  async function probarWebhook(conexion: Integracion) {
    setProbando(conexion.id)
    try {
      const r = await probar(conexion.id)
      const detalle = [r.statusCode ?? 'sin respuesta', r.ms !== null && r.ms !== undefined ? `${r.ms} ms` : null].filter(Boolean).join(', ')
      if (r.delivered) toast.success(`Entregado (${detalle})`, conexion.webhook.disabled ? 'El webhook quedó encendido otra vez.' : undefined)
      else toast.error(`No se entregó (${detalle})`, r.error)
    } catch (e) {
      toast.error('No se pudo probar', mensajeDeError(e))
    } finally {
      setProbando(null)
    }
  }

  async function rotar() {
    if (!rotando) return
    const { conexion, que } = rotando
    setRotacionEnCurso(true)
    try {
      const base = { integracionId: conexion.id, nombre: conexion.name }
      if (que === 'rotar-llave') {
        const r = await rotarLlave(conexion.id)
        setSecretos({ motivo: 'rotada', datos: { ...base, apiKey: r.apiKey } })
      } else if (que === 'rotar-entrada') {
        const r = await rotarSecreto(conexion.id, 'inbound')
        setSecretos({ motivo: 'rotada', datos: { ...base, inboundSecret: r.secret } })
      } else {
        const r = await rotarSecreto(conexion.id, 'webhook')
        setSecretos({ motivo: 'rotada', datos: { ...base, webhookSecret: r.secret } })
      }
      setRotando(null)
    } catch (e) {
      toast.error('No se pudo rotar', mensajeDeError(e))
    } finally {
      setRotacionEnCurso(false)
    }
  }

  function alAccion(conexion: Integracion, accion: AccionDeConexion) {
    if (accion === 'editar') setEditando(conexion)
    else if (accion === 'probar') void probarWebhook(conexion)
    else if (accion === 'entregas') setEntregasDe(conexion)
    else if (accion === 'borrar') setBorrando(conexion)
    else setRotando({ conexion, que: accion })
  }

  return (
    <div className="max-w-[1180px] space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.015em] text-tinta">Integraciones</h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Conecta DigiTurno con el sistema de tu negocio (Salud Plus u otro). Cada conexión tiene su llave y sus permisos.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <a
            href="/desarrolladores"
            target="_blank"
            rel="noopener"
            className="inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-brand-700 hover:bg-brand-50"
          >
            Guía para desarrolladores
            <ArrowSquareOut size={15} weight="bold" aria-hidden />
          </a>
          <Button onClick={() => setEditando('nueva')}>
            <Plus size={16} weight="bold" aria-hidden />
            Nueva conexión
          </Button>
        </div>
      </header>

      <Pestanas idBase="integraciones" etiqueta="Integraciones" pestanas={PESTANAS} activa={parte} alCambiar={cambiarParte} />

      <PanelDePestana idBase="integraciones" id="conexiones" activa={parte}>
        {error && !conexiones ? (
          <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between">
            <span>{error}</span>
            <Button size="sm" variant="secondary" onClick={() => void recargar()}>
              Reintentar
            </Button>
          </div>
        ) : !conexiones ? (
          <div className="grid gap-4 lg:grid-cols-2" aria-busy="true" aria-label="Cargando conexiones">
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-[220px] rounded-xl" />
            ))}
          </div>
        ) : conexiones.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-superficie">
            <EmptyState
              icon={PlugsConnected}
              title="Todavía no hay conexiones"
              description="Crea una para que el sistema de tu negocio mande la agenda a DigiTurno y reciba los turnos."
              action={
                <Button onClick={() => setEditando('nueva')}>
                  <Plus size={16} weight="bold" aria-hidden />
                  Nueva conexión
                </Button>
              }
            />
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {conexiones.map((c) => (
              <TarjetaDeConexion
                key={c.id}
                conexion={c}
                ahora={ahora}
                probando={probando === c.id}
                alActivar={(v) => activar(c, v)}
                alAccion={(a) => alAccion(c, a)}
              />
            ))}
          </div>
        )}
      </PanelDePestana>

      <PanelDePestana idBase="integraciones" id="agenda" activa={parte}>
        <PanelDelConector
          conexiones={conexiones}
          ahora={ahora}
          alCrearConexion={() => {
            cambiarParte('conexiones')
            setEditando('nueva')
          }}
        />
      </PanelDePestana>

      <PanelDePestana idBase="integraciones" id="inicio" activa={parte}>
        <PanelDeInicioDeSesion />
      </PanelDePestana>

      {editando ? <VentanaDeConexion conexion={editando === 'nueva' ? null : editando} onClose={() => setEditando(null)} alGuardar={guardar} /> : null}

      {secretos ? <VentanaDeSecretos secretos={secretos.datos} motivo={secretos.motivo} onClose={() => setSecretos(null)} /> : null}

      {entregasDe ? <PanelDeEntregas conexion={entregasDe} onClose={() => setEntregasDe(null)} /> : null}

      <ConfirmModal
        open={rotando !== null}
        onClose={() => (rotacionEnCurso ? undefined : setRotando(null))}
        onConfirm={() => void rotar()}
        loading={rotacionEnCurso}
        danger
        title={rotando ? `${rotando.que === 'rotar-llave' ? 'Generar una llave nueva' : 'Generar un secreto nuevo'} para ${rotando.conexion.name}` : ''}
        description={
          rotando
            ? `${QUE_SE_ROTA[rotando.que]} dejará de funcionar de inmediato. El sistema conectado fallará hasta que pongas el valor nuevo.`
            : undefined
        }
        confirmLabel={rotando?.que === 'rotar-llave' ? 'Generar llave nueva' : 'Generar secreto nuevo'}
      />

      {borrando ? (
        <VentanaBorrar
          conexion={borrando}
          onClose={() => setBorrando(null)}
          alBorrar={async () => {
            await borrar(borrando.id)
            setBorrando(null)
            toast.success('Conexión borrada', `La llave de ${borrando.name} ya no funciona.`)
          }}
        />
      ) : null}
    </div>
  )
}

/** Para "hace 3 min": se mueve cada minuto. */
function useAhora() {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 60000)
    return () => clearInterval(t)
  }, [])
  return ahora
}

function VentanaBorrar({ conexion, onClose, alBorrar }: { conexion: Integracion; onClose: () => void; alBorrar: () => Promise<void> }) {
  const [escrito, setEscrito] = useState('')
  const [borrando, setBorrando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const coincide = escrito.trim() === conexion.name

  async function confirmar() {
    setBorrando(true)
    setError(null)
    try {
      await alBorrar()
    } catch (e) {
      setError(mensajeDeError(e) ?? 'No se pudo completar.')
      setBorrando(false)
    }
  }

  return (
    <Modal
      open
      onClose={borrando ? () => undefined : onClose}
      size="md"
      title="Borrar conexión"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={borrando}>
            Cancelar
          </Button>
          <Button variant="danger" disabled={!coincide} loading={borrando} onClick={() => void confirmar()}>
            Borrar conexión
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm leading-6 text-slate-700">
          Se borra la conexión <strong className="text-slate-900">{conexion.name}</strong>. Su llave deja de funcionar y se pierden sus entregas. No se puede
          deshacer.
        </p>
        <Campo etiqueta={`Escribe "${conexion.name}" para confirmar`}>
          <Entrada value={escrito} onChange={(e) => setEscrito(e.target.value)} autoComplete="off" autoFocus />
        </Campo>
        {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
      </div>
    </Modal>
  )
}
