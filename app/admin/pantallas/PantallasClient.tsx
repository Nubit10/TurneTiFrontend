'use client'

/**
 * Ajustes → Salas y televisores (SPEC-74; SPEC-62 del Backend).
 *
 * Una tarjeta por PISO, de abajo hacia arriba. Adentro, sus televisores, y sus
 * salas de espera como chips (SPEC-75): en los televisores que las muestran o,
 * si ninguno, arriba. Todo sale de `GET /rooms` (`useSalas`).
 *
 * Clic en un televisor = su editor; en un chip = la ventana de su sala. Los dos
 * se arrastran dentro de su piso: el cambio se pinta enseguida y, si el servidor
 * lo rechaza, se dice su mensaje y se relee.
 */
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowsClockwise, Buildings, DoorOpen, LinkBreak, Plus, SquaresFour, Television, WifiHigh, WifiSlash } from '@phosphor-icons/react'
import VentanaDeSala from '@/components/salas/VentanaDeSala'
import { useGaleria } from '@/components/galeria/useGaleria'
import { Button } from '@/components/ui/Button'
import ConfirmModal from '@/components/ui/ConfirmModal'
import FranjaDeAviso from '@/components/ui/FranjaDeAviso'
import Modal from '@/components/ui/Modal'
import { BOTONES_DEL_PIE } from '@/components/ui/PasosDeVentana'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { RUTA_DISENO_DEL_PISO, RUTA_ORDEN_DE_TELEVISORES, rutaDeLaSala, rutaDelTelevisor } from '@/lib/contratos/salas'
import { PLANTILLAS, moverEnLista, type DisenoDelTelevisor } from '@/lib/pantallas/diseno-del-televisor'
import { nombreDelPiso, pisoYSala, pisosEnUso } from '@/lib/pantallas/pisos'
import { cambiarSala, loQueMuestraEnPalabras, salasDelPiso } from '@/lib/pantallas/que-muestra'
import { disenoHaciaElBackend, type Sala, type TelevisorDelPiso } from '@/lib/pantallas/salas-del-backend'
import { cn } from '@/lib/ui'
import EditorDelTelevisor from './EditorDelTelevisor'
import TarjetaDelPiso, { type Arrastrado } from './TarjetaDelPiso'
import { PantallaEnMiniatura } from './TelevisorDibujado'
import { useSalas } from './useSalas'
import { VentanaAgregarAparato, VentanaVincularTelevisor } from './VincularTelevisor'

type Ventana =
  | { tipo: 'piso' }
  | { tipo: 'sala'; sala: Sala | null; piso: number }
  | { tipo: 'vincular-televisor'; piso: number }
  | { tipo: 'agregar-aparato'; televisor: TelevisorDelPiso }
  | { tipo: 'borrar-sala'; sala: Sala }
  | { tipo: 'diseno-del-piso'; piso: number }
  | null

export default function PantallasClient({ codigoDelNegocio }: { codigoDelNegocio: string }) {
  const router = useRouter()
  const { estado, salas, televisores, sinSala, recargar, cambiar } = useSalas()
  const galeria = useGaleria()
  const [ventana, setVentana] = useState<Ventana>(null)
  const [abiertoId, setAbiertoId] = useState<string | null>(null)
  const [arrastrado, setArrastrado] = useState<Arrastrado | null>(null)
  const [actualizando, setActualizando] = useState(false)

  const pisos = pisosEnUso(salas, televisores)
  const televisoresDelPiso = (piso: number) => televisores.filter((t) => t.piso === piso)
  const televisorAbierto = televisores.find((t) => t.id === abiertoId) ?? null
  const cerrarVentana = () => setVentana(null)

  // --- Arrastrar ---------------------------------------------------------------------------

  /** El televisor arrastrado se pone en el lugar de otro de su mismo piso. */
  function soltar(destinoId: string) {
    if (arrastrado?.tipo !== 'televisor') return
    const { id, piso } = arrastrado
    const lista = televisoresDelPiso(piso)
    const ids = lista.map((t) => t.id)
    const orden = moverEnLista(ids, ids.indexOf(id), ids.indexOf(destinoId)).map((x, posicion) => ({ ...(lista.find((t) => t.id === x) as TelevisorDelPiso), posicion }))
    cambiar((actuales) => ({ ...actuales, televisores: [...actuales.televisores.filter((t) => t.piso !== piso), ...orden] }))
    pedir<unknown>(RUTA_ORDEN_DE_TELEVISORES, { method: 'PUT', body: JSON.stringify({ floor: piso, screenIds: orden.map((t) => t.id) }) }).catch((error: unknown) => {
      toast.error('No se pudo cambiar el orden', mensajeDeError(error))
      void recargar()
    })
  }

  /** El chip de una sala llega a un televisor, o se quita de el (SPEC-75). */
  async function mostrarSala(televisor: TelevisorDelPiso, salaId: string, mostrar: boolean) {
    const salaIds = cambiarSala(televisor.salaIds, salaId, mostrar, salasDelPiso(salas, televisor.piso))
    cambiar((actuales) => ({ ...actuales, televisores: actuales.televisores.map((t) => (t.id === televisor.id ? { ...t, salaIds } : t)) }))
    try {
      await pedir<unknown>(rutaDelTelevisor(televisor.id), { method: 'PATCH', body: JSON.stringify({ roomIds: salaIds }) })
      toast.success(mostrar ? `${televisor.nombre} ya muestra la sala` : `${televisor.nombre} dejó de mostrar la sala`, salas.find((s) => s.id === salaId)?.nombre)
    } catch (error) {
      toast.error('No se pudo cambiar lo que muestra', mensajeDeError(error))
    }
    await recargar()
  }

  // --- Otras acciones ------------------------------------------------------------------------

  async function borrarSala(sala: Sala) {
    try {
      await pedir<unknown>(rutaDeLaSala(sala.id), { method: 'DELETE' })
      toast.info('Sala eliminada', sala.nombre)
    } catch (error) {
      toast.error('No se pudo eliminar la sala', mensajeDeError(error))
    }
    await recargar()
  }

  async function actualizar() {
    setActualizando(true)
    await recargar()
    setActualizando(false)
  }

  // --- Pantalla ------------------------------------------------------------------------------

  if (estado.tipo === 'cargando') {
    return (
      <p role="status" className="rounded-2xl border border-borde bg-superficie px-4 py-8 text-center text-sm text-tinta-suave">
        Cargando los pisos…
      </p>
    )
  }
  if (estado.tipo === 'error') {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-800">
        <span>No se pudieron cargar los pisos: {estado.mensaje}</span>
        <Button size="sm" variant="secondary" loading={actualizando} onClick={() => void actualizar()}>
          Reintentar
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-tinta">Tus pisos</h2>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" loading={actualizando} onClick={() => void actualizar()} title="Volver a leer el estado de los televisores">
            <ArrowsClockwise size={16} weight="bold" /> Actualizar
          </Button>
          <Button size="sm" onClick={() => setVentana({ tipo: 'piso' })}>
            <Plus size={16} weight="bold" /> Agregar piso
          </Button>
        </div>
      </div>

      {pisos.length ? <ResumenDeTelevisores salas={salas} televisores={televisores} /> : null}

      {sinSala.length ? (
        <FranjaDeAviso
          icono={DoorOpen}
          cuenta={sinSala.length}
          titulo={sinSala.length === 1 ? '1 consultorio no tiene sala de espera' : `${sinSala.length} consultorios no tienen sala de espera`}
          descripcion="Sus llamados no salen en ningún televisor hasta que le elijas una en Consultorios."
          elementos={sinSala.map((c) => c.nombre)}
          accion={{ texto: 'Ir a Consultorios', onClick: () => router.push('/admin/consultorios') }}
        />
      ) : null}

      {pisos.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-slate-300 px-6 py-12 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-brand-50 text-brand-700">
            <Buildings size={34} weight="duotone" aria-hidden />
          </span>
          <p className="max-w-md text-sm leading-6 text-slate-600">Todavía no tienes pisos. Agrega el primero con su sala de espera; después vinculas sus televisores.</p>
          <Button onClick={() => setVentana({ tipo: 'piso' })}>
            <Plus size={16} weight="bold" /> Agregar piso
          </Button>
        </div>
      ) : (
        pisos.map((piso) => (
          <TarjetaDelPiso
            key={piso}
            piso={piso}
            salas={salasDelPiso(salas, piso)}
            televisores={televisoresDelPiso(piso)}
            galeria={galeria.galeria?.elementos ?? null}
            arrastrado={arrastrado}
            setArrastrado={setArrastrado}
            alSoltar={soltar}
            alMostrarSala={(televisor, salaId, mostrar) => void mostrarSala(televisor, salaId, mostrar)}
            alCrearSala={() => setVentana({ tipo: 'sala', sala: null, piso })}
            alEditarSala={(sala) => setVentana({ tipo: 'sala', sala, piso })}
            alAplicarDiseno={() => setVentana({ tipo: 'diseno-del-piso', piso })}
            alVincularTelevisor={() => setVentana({ tipo: 'vincular-televisor', piso })}
            alAbrirTelevisor={(t) => setAbiertoId(t.id)}
            alVincularAparato={(t) => setVentana({ tipo: 'agregar-aparato', televisor: t })}
          />
        ))
      )}

      {ventana?.tipo === 'sala' || ventana?.tipo === 'piso' ? (
        <VentanaDeSala
          sala={ventana.tipo === 'sala' ? ventana.sala : null}
          pisoNuevo={ventana.tipo === 'piso'}
          pisoInicial={ventana.tipo === 'sala' ? ventana.piso : null}
          enUso={pisos}
          televisores={televisores}
          salas={salas}
          alEliminar={(sala) => setVentana({ tipo: 'borrar-sala', sala })}
          onClose={cerrarVentana}
          alGuardar={(guardada) => {
            cerrarVentana()
            void recargar().then(() => document.getElementById(`piso-${guardada.piso}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }))
          }}
        />
      ) : null}

      {ventana?.tipo === 'vincular-televisor' ? (
        <VentanaVincularTelevisor piso={ventana.piso} salas={salas} televisores={televisores} onClose={cerrarVentana} alVincular={() => void recargar()} alCrearSala={recargar} />
      ) : null}

      {ventana?.tipo === 'agregar-aparato' ? (
        <VentanaAgregarAparato
          televisor={ventana.televisor}
          lugar={pisoYSala(ventana.televisor.piso, ventana.televisor.salaIds.length ? loQueMuestraEnPalabras(ventana.televisor.salaIds, salas) : null) ?? ''}
          onClose={cerrarVentana}
          alAgregar={() => void recargar()}
        />
      ) : null}

      {ventana?.tipo === 'diseno-del-piso' ? (
        <VentanaDisenoDelPiso piso={ventana.piso} televisores={televisoresDelPiso(ventana.piso)} onClose={cerrarVentana} alAplicar={recargar} />
      ) : null}

      <ConfirmModal
        open={ventana?.tipo === 'borrar-sala'}
        onClose={cerrarVentana}
        onConfirm={() => {
          const sala = ventana?.tipo === 'borrar-sala' ? ventana.sala : null
          cerrarVentana()
          if (sala) void borrarSala(sala)
        }}
        title="Eliminar sala de espera"
        description={ventana?.tipo === 'borrar-sala' ? `Se elimina «${ventana.sala.nombre}» del ${nombreDelPiso(ventana.sala.piso)}. No tiene consultorios ni ventanillas.` : ''}
        confirmLabel="Eliminar sala"
        danger
      />

      {televisorAbierto ? (
        <EditorDelTelevisor
          key={televisorAbierto.id}
          televisor={televisorAbierto}
          salas={salas}
          televisores={televisores}
          codigoDelNegocio={codigoDelNegocio}
          galeria={galeria}
          onClose={() => setAbiertoId(null)}
          recargar={recargar}
        />
      ) : null}
    </div>
  )
}

/** "Aplicar un diseño a todo el piso" desde el menu: el de uno de sus televisores o una plantilla. */
function VentanaDisenoDelPiso({ piso, televisores, onClose, alAplicar }: { piso: number; televisores: readonly TelevisorDelPiso[]; onClose: () => void; alAplicar: () => Promise<void> }) {
  const opciones: { id: string; nombre: string; diseno: DisenoDelTelevisor }[] = [
    ...televisores.map((t) => ({ id: `tv-${t.id}`, nombre: `Como ${t.nombre}`, diseno: t.diseno })),
    ...PLANTILLAS.map((p) => ({ id: p.id, nombre: p.nombre, diseno: p.diseno })),
  ]
  const [elegida, setElegida] = useState(opciones[0]?.id ?? '')
  const [guardando, setGuardando] = useState(false)
  const diseno = opciones.find((o) => o.id === elegida)?.diseno

  async function aplicar() {
    if (!diseno) return
    setGuardando(true)
    try {
      await pedir<unknown>(RUTA_DISENO_DEL_PISO, { method: 'PUT', body: JSON.stringify({ floor: piso, layout: disenoHaciaElBackend(diseno) }) })
      toast.success('Aplicado a todo el piso', nombreDelPiso(piso))
      onClose()
      await alAplicar()
    } catch (error) {
      toast.error('No se pudo aplicar al piso', mensajeDeError(error))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={`Diseño para todo el ${nombreDelPiso(piso)}`}
      description={`Los ${televisores.length} televisores del piso quedarán con este diseño.`}
      footer={
        <div className={`flex ${BOTONES_DEL_PIE}`}>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => void aplicar()} loading={guardando} disabled={!diseno}>
            Aplicar a todo el piso
          </Button>
        </div>
      }
    >
      <div role="radiogroup" aria-label="Diseño" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {opciones.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={elegida === o.id}
            onClick={() => setElegida(o.id)}
            className={cn('rounded-xl border-2 p-2 text-left text-xs font-semibold', elegida === o.id ? 'border-brand-600 bg-brand-50/60' : 'border-slate-200 hover:border-slate-300')}
          >
            <span className="mb-1.5 block aspect-video overflow-hidden rounded-md ring-1 ring-slate-200">
              <PantallaEnMiniatura diseno={o.diseno} muestras={{ video: null, imagen: null }} />
            </span>
            {o.nombre}
          </button>
        ))}
      </div>
    </Modal>
  )
}

/**
 * Cuantas salas y televisores hay y como estan, en tarjetas con una linea que
 * explica cada estado con palabras de todos los dias.
 */
function ResumenDeTelevisores({ salas, televisores }: { salas: readonly Sala[]; televisores: readonly TelevisorDelPiso[] }) {
  const enLinea = televisores.filter((t) => t.vinculado && t.enLinea).length
  const sinVincular = televisores.filter((t) => !t.vinculado).length
  const sinConexion = televisores.length - enLinea - sinVincular
  const datos: { clave: string; valor: number; titulo: string; ayuda: string; icono: typeof Television; tono: string }[] = [
    { clave: 'salas', valor: salas.length, titulo: salas.length === 1 ? 'Sala de espera' : 'Salas de espera', ayuda: 'Donde esperan los pacientes', icono: SquaresFour, tono: 'bg-slate-100 text-slate-600' },
    { clave: 'televisores', valor: televisores.length, titulo: televisores.length === 1 ? 'Televisor' : 'Televisores', ayuda: 'Creados en total', icono: Television, tono: 'bg-brand-50 text-brand-700' },
    { clave: 'en-linea', valor: enLinea, titulo: 'En línea', ayuda: 'Funcionando ahora', icono: WifiHigh, tono: 'bg-emerald-50 text-emerald-700' },
    { clave: 'sin-conexion', valor: sinConexion, titulo: 'Sin conexión', ayuda: 'Apagados o sin internet', icono: WifiSlash, tono: sinConexion ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-500' },
    ...(sinVincular
      ? [{ clave: 'sin-vincular', valor: sinVincular, titulo: 'Sin vincular', ayuda: 'Falta poner su código en el TV', icono: LinkBreak, tono: 'bg-amber-50 text-amber-700' }]
      : []),
  ]
  return (
    <ul aria-label="Resumen de televisores" className={cn('grid grid-cols-2 gap-3', datos.length > 4 ? 'md:grid-cols-3 xl:grid-cols-5' : 'md:grid-cols-4')}>
      {datos.map((d) => {
        const Icono = d.icono
        return (
          <li key={d.clave} className="flex items-center gap-3 rounded-2xl border border-borde bg-superficie px-4 py-3 shadow-sm">
            <span aria-hidden className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', d.tono)}>
              <Icono size={20} weight="duotone" />
            </span>
            <span className="min-w-0">
              <span className="flex items-baseline gap-1.5">
                <span className="text-xl font-bold tabular-nums leading-none text-tinta">{d.valor}</span>
                <span className="text-sm font-semibold leading-tight text-tinta">{d.titulo}</span>
              </span>
              <span className="mt-1 block text-xs leading-4 text-tinta-suave">
                {d.ayuda}
              </span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
