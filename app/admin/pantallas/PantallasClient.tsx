'use client'

/**
 * Ajustes → Televisores (SPEC-34; SPEC-30 y SPEC-31 del Backend).
 *
 * El negocio crea SALAS (con piso opcional) y dentro sus TELEVISORES; cada
 * televisor tiene su codigo de vinculacion de 3 digitos, lo que muestra, su columna "Servicio",
 * su diseño de pantalla y su contenido. Todo sale de `GET /rooms` (`useSalas`).
 *
 * Las salas se agrupan por piso (sin encabezados si ninguna tiene piso). Los
 * televisores se dibujan como televisores; clic = su editor. Salas y
 * televisores se arrastran: el cambio se pinta enseguida y, si el servidor lo
 * rechaza, se dice su mensaje y se relee.
 *
 * Ya no hay PIN general ni grupos (SPEC-25): el Backend los quito.
 */
import { useState } from 'react'
import { ArrowsClockwise, LinkBreak, Plus, SquaresFour, Television, WifiHigh, WifiSlash } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import ConfirmModal from '@/components/ui/ConfirmModal'
import Modal from '@/components/ui/Modal'
import { BOTONES_DEL_PIE } from '@/components/ui/PasosDeVentana'
import { toast } from '@/components/ui/toast'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import { RUTA_ORDEN_DE_SALAS, rutaDeLaSala, rutaDelDisenoDeLaSala, rutaDelOrdenDeTelevisores, rutaDelTelevisor } from '@/lib/contratos/salas'
import { PLANTILLAS, agruparPorPiso, moverEnLista, pisosExistentes, type DisenoDelTelevisor } from '@/lib/pantallas/diseno-del-televisor'
import { disenoHaciaElBackend, salasDesdeElBackend, type Sala, type TelevisorDeLaSala } from '@/lib/pantallas/salas-del-backend'
import { cn } from '@/lib/ui'
import AvisoDeConsultoriosSinTelevisor from './AvisoDeConsultoriosSinTelevisor'
import { VentanaConsultoriosDeLaSala } from './ConsultoriosDeLaSala'
import EditorDelTelevisor from './EditorDelTelevisor'
import TarjetaDeSala, { type Arrastrado } from './TarjetaDeSala'
import { PantallaEnMiniatura } from './TelevisorDibujado'
import { useGaleria } from '@/components/galeria/useGaleria'
import { useSalas } from './useSalas'
import { VentanaDeNombreAlMover, VentanaDeSala } from './VentanasDeSalas'
import { VentanaAgregarAparato, VentanaVincularTelevisor } from './VincularTelevisor'

type Ventana =
  | { tipo: 'sala'; sala: Sala | null }
  | { tipo: 'vincular-televisor'; sala: Sala }
  | { tipo: 'agregar-aparato'; televisor: TelevisorDeLaSala }
  | { tipo: 'consultorios-de-sala'; sala: Sala }
  | { tipo: 'borrar-sala'; sala: Sala }
  | { tipo: 'diseno-de-sala'; sala: Sala }
  | { tipo: 'nombre-al-mover'; televisor: TelevisorDeLaSala; destino: Sala; mensaje: string }
  | null

const esNombreOcupado = (error: unknown) => error instanceof ErrorApi && error.status === 400 && /Ya hay un televisor llamado/i.test(error.message)

export default function PantallasClient({ codigoDelNegocio }: { codigoDelNegocio: string }) {
  const { estado, salas, aviso, catalogo, consultorios, recargar, recargarCatalogo, cambiarSalas } = useSalas()
  const galeria = useGaleria()
  const [ventana, setVentana] = useState<Ventana>(null)
  const [abierto, setAbierto] = useState<string | null>(null)
  const [arrastrado, setArrastrado] = useState<Arrastrado | null>(null)
  const [actualizando, setActualizando] = useState(false)

  /** Tras mover consultorios: cambian las salas y el `roomId` de cada consultorio. */
  const trasCambiarConsultorios = async () => {
    await Promise.all([recargar(), recargarCatalogo()])
  }
  const irALaSala = (salaId: string) => document.getElementById(`sala-${salaId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const pisos = agruparPorPiso(salas)
  const conEncabezados = pisos.some((p) => p.piso !== null)
  const televisorAbierto = abierto ? salas.flatMap((s) => s.televisores).find((t) => t.id === abierto) ?? null : null
  const salaDe = (t: TelevisorDeLaSala) => salas.find((s) => s.id === t.salaId)

  const fallo = (titulo: string) => (error: unknown) => {
    toast.error(titulo, mensajeDeError(error))
    void recargar()
  }

  // --- Arrastrar ---------------------------------------------------------------------------

  function soltarSala(destinoId: string) {
    if (arrastrado?.tipo !== 'sala' || arrastrado.salaId === destinoId) return
    const ids = salas.map((s) => s.id)
    const nuevo = moverEnLista(ids, ids.indexOf(arrastrado.salaId), ids.indexOf(destinoId))
    cambiarSalas((actuales) => nuevo.map((id, posicion) => ({ ...(actuales.find((s) => s.id === id) as Sala), posicion })))
    pedir<unknown>(RUTA_ORDEN_DE_SALAS, { method: 'PUT', body: JSON.stringify({ roomIds: nuevo }) })
      .then((respuesta) => {
        const leidas = salasDesdeElBackend(respuesta)
        if (leidas.length) cambiarSalas(() => leidas)
      })
      .catch(fallo('No se pudo cambiar el orden de las salas'))
  }

  function soltarTelevisor(destinoId: string, antesDe: string | null) {
    if (arrastrado?.tipo !== 'televisor') return
    const origen = salas.find((s) => s.id === arrastrado.salaId)
    const destino = salas.find((s) => s.id === destinoId)
    const televisor = origen?.televisores.find((t) => t.id === arrastrado.televisorId)
    if (!origen || !destino || !televisor) return

    if (origen.id === destino.id) {
      const ids = origen.televisores.map((t) => t.id).filter((id) => id !== televisor.id)
      const lugar = antesDe ? ids.indexOf(antesDe) : ids.length
      if (lugar < 0) return
      ids.splice(lugar, 0, televisor.id)
      if (ids.join() === origen.televisores.map((t) => t.id).join()) return
      ordenarEnSala(origen.id, ids)
      pedir<unknown>(rutaDelOrdenDeTelevisores(origen.id), { method: 'PUT', body: JSON.stringify({ screenIds: ids }) }).catch(
        fallo('No se pudo cambiar el orden de los televisores'),
      )
      return
    }
    void moverASala(televisor, destino, antesDe)
  }

  /** Pinta el orden nuevo de los televisores de una sala. */
  function ordenarEnSala(salaId: string, ids: string[]) {
    cambiarSalas((actuales) =>
      actuales.map((s) => {
        if (s.id !== salaId) return s
        const porId = new Map(s.televisores.map((t) => [t.id, t]))
        return { ...s, televisores: ids.map((id, posicion) => ({ ...(porId.get(id) as TelevisorDeLaSala), posicion })) }
      }),
    )
  }

  async function moverASala(televisor: TelevisorDeLaSala, destino: Sala, antesDe: string | null, nombre?: string) {
    // Se pinta ya: sale de su sala y entra al final (o antes de `antesDe`) de la otra.
    cambiarSalas((actuales) =>
      actuales.map((s) => {
        if (s.id === televisor.salaId && s.id !== destino.id) return { ...s, televisores: s.televisores.filter((t) => t.id !== televisor.id) }
        if (s.id !== destino.id) return s
        const sin = s.televisores.filter((t) => t.id !== televisor.id)
        const lugar = antesDe ? Math.max(0, sin.findIndex((t) => t.id === antesDe)) : sin.length
        sin.splice(lugar, 0, { ...televisor, salaId: destino.id, ...(nombre ? { nombre } : {}) })
        return { ...s, televisores: sin }
      }),
    )
    try {
      await pedir<unknown>(rutaDelTelevisor(televisor.id), { method: 'PATCH', body: JSON.stringify({ roomId: destino.id, ...(nombre ? { name: nombre } : {}) }) })
      if (antesDe) {
        const ids = destino.televisores.filter((t) => t.id !== televisor.id).map((t) => t.id)
        ids.splice(Math.max(0, ids.indexOf(antesDe)), 0, televisor.id)
        await pedir<unknown>(rutaDelOrdenDeTelevisores(destino.id), { method: 'PUT', body: JSON.stringify({ screenIds: ids }) })
      }
      toast.success('Televisor movido', `${nombre ?? televisor.nombre} ahora está en ${destino.nombre}.`)
      setVentana(null)
      await recargar()
    } catch (error) {
      await recargar()
      if (esNombreOcupado(error)) {
        setVentana({ tipo: 'nombre-al-mover', televisor, destino, mensaje: (error as Error).message })
        return
      }
      toast.error('No se pudo mover el televisor', mensajeDeError(error))
    }
  }

  // --- Otras acciones ------------------------------------------------------------------------

  async function borrarSala(sala: Sala) {
    try {
      await pedir<unknown>(rutaDeLaSala(sala.id), { method: 'DELETE' })
      toast.info('Sala borrada', sala.nombre)
    } catch (error) {
      toast.error('No se pudo borrar la sala', mensajeDeError(error))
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
        Cargando las salas…
      </p>
    )
  }
  if (estado.tipo === 'error') {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-800">
        <span>No se pudieron cargar las salas: {estado.mensaje}</span>
        <Button size="sm" variant="secondary" loading={actualizando} onClick={() => void actualizar()}>
          Reintentar
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Arriba: titulo con las acciones; debajo el resumen y, si hay, el aviso de medicos. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-tinta">Tus salas y televisores</h2>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" loading={actualizando} onClick={() => void actualizar()} title="Volver a leer el estado de los televisores">
            <ArrowsClockwise size={16} weight="bold" /> Actualizar
          </Button>
          <Button size="sm" onClick={() => setVentana({ tipo: 'sala', sala: null })}>
            <Plus size={16} weight="bold" /> Nueva sala
          </Button>
        </div>
      </div>

      <ResumenDeTelevisores salas={salas} />

      <AvisoDeConsultoriosSinTelevisor consultorios={aviso.aplica ? aviso.consultorios : []} salas={salas} alIrALaSala={irALaSala} />

      {salas.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-slate-300 px-6 py-12 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-brand-50 text-brand-700">
            <Television size={34} weight="duotone" aria-hidden />
          </span>
          <p className="max-w-md text-sm leading-6 text-slate-600">
            Todavía no tienes salas. Crea la primera (por ejemplo «Sala de espera») y dentro agrega sus televisores.
          </p>
          <Button onClick={() => setVentana({ tipo: 'sala', sala: null })}>
            <Plus size={16} weight="bold" /> Crear sala
          </Button>
        </div>
      ) : (
        pisos.map((grupo) => (
          <div key={grupo.piso ?? 'sin-piso'} className="space-y-4">
            {conEncabezados ? (
              <h2 className="flex items-center gap-3 text-sm font-bold uppercase tracking-wide text-tinta-suave">
                {grupo.piso ?? 'Sin piso'}
                <span aria-hidden className="h-px flex-1 bg-borde" />
              </h2>
            ) : null}
            {grupo.salas.map((sala) => (
              <TarjetaDeSala
                key={sala.id}
                sala={sala}
                galeria={galeria.galeria?.elementos ?? null}
                arrastrado={arrastrado}
                setArrastrado={setArrastrado}
                alSoltarSala={soltarSala}
                alSoltarTelevisor={soltarTelevisor}
                alEditar={() => setVentana({ tipo: 'sala', sala })}
                alBorrar={() => setVentana({ tipo: 'borrar-sala', sala })}
                alAplicarDiseno={() => setVentana({ tipo: 'diseno-de-sala', sala })}
                alVincularTelevisor={() => setVentana({ tipo: 'vincular-televisor', sala })}
                alAbrirTelevisor={(t) => setAbierto(t.id)}
                alVincularAparato={(t) => setVentana({ tipo: 'agregar-aparato', televisor: t })}
                alAgregarConsultorios={() => setVentana({ tipo: 'consultorios-de-sala', sala })}
                alCambiarConsultorios={trasCambiarConsultorios}
                alCambiarPuestos={recargar}
              />
            ))}
          </div>
        ))
      )}

      {ventana?.tipo === 'sala' ? (
        <VentanaDeSala
          sala={ventana.sala}
          pisos={pisosExistentes(salas)}
          onClose={() => setVentana(null)}
          alGuardar={(guardada) => {
            const nueva = ventana.sala === null
            setVentana(null)
            void recargar().then(() => {
              if (nueva && guardada) document.getElementById(`sala-${guardada.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            })
          }}
        />
      ) : null}

      {ventana?.tipo === 'vincular-televisor' ? (
        <VentanaVincularTelevisor sala={ventana.sala} consultorios={consultorios} onClose={() => setVentana(null)} alVincular={() => void recargar()} />
      ) : null}

      {ventana?.tipo === 'agregar-aparato' ? (
        <VentanaAgregarAparato
          televisor={ventana.televisor}
          sala={salaDe(ventana.televisor)?.nombre ?? ''}
          onClose={() => setVentana(null)}
          alAgregar={() => void recargar()}
        />
      ) : null}

      {ventana?.tipo === 'consultorios-de-sala' ? (
        <VentanaConsultoriosDeLaSala
          sala={salas.find((s) => s.id === ventana.sala.id) ?? ventana.sala}
          consultorios={consultorios}
          onClose={() => setVentana(null)}
          alGuardar={async () => {
            setVentana(null)
            await trasCambiarConsultorios()
          }}
        />
      ) : null}

      {ventana?.tipo === 'nombre-al-mover' ? (
        <VentanaDeNombreAlMover
          televisor={ventana.televisor}
          destino={ventana.destino}
          mensaje={ventana.mensaje}
          onClose={() => setVentana(null)}
          alReintentar={(nombre) => moverASala(ventana.televisor, ventana.destino, null, nombre)}
        />
      ) : null}

      {ventana?.tipo === 'diseno-de-sala' ? <VentanaDisenoDeLaSala sala={ventana.sala} onClose={() => setVentana(null)} alAplicar={recargar} /> : null}

      <ConfirmModal
        open={ventana?.tipo === 'borrar-sala'}
        onClose={() => setVentana(null)}
        onConfirm={() => {
          const sala = ventana?.tipo === 'borrar-sala' ? ventana.sala : null
          setVentana(null)
          if (sala) void borrarSala(sala)
        }}
        title="Borrar sala"
        description={ventana?.tipo === 'borrar-sala' ? `Se borra la sala «${ventana.sala.nombre}».` : ''}
        confirmLabel="Borrar sala"
        danger
      />

      {televisorAbierto ? (
        <EditorDelTelevisor
          key={televisorAbierto.id}
          televisor={televisorAbierto}
          salas={salas}
          servicios={catalogo.servicios}
          consultorios={consultorios}
          codigoDelNegocio={codigoDelNegocio}
          alCambiarLosDeLaSala={(salaId) => {
            const sala = salas.find((s) => s.id === salaId)
            if (sala) setVentana({ tipo: 'consultorios-de-sala', sala })
          }}
          galeria={galeria}
          onClose={() => setAbierto(null)}
          recargar={recargar}
        />
      ) : null}
    </div>
  )
}

/** "Aplicar diseño a toda la sala" desde el menu: el de uno de sus televisores o una plantilla. */
function VentanaDisenoDeLaSala({ sala, onClose, alAplicar }: { sala: Sala; onClose: () => void; alAplicar: () => Promise<void> }) {
  const opciones: { id: string; nombre: string; diseno: DisenoDelTelevisor }[] = [
    ...sala.televisores.map((t) => ({ id: `tv-${t.id}`, nombre: `Como ${t.nombre}`, diseno: t.diseno })),
    ...PLANTILLAS.map((p) => ({ id: p.id, nombre: p.nombre, diseno: p.diseno })),
  ]
  const [elegida, setElegida] = useState(opciones[0]?.id ?? '')
  const [guardando, setGuardando] = useState(false)
  const diseno = opciones.find((o) => o.id === elegida)?.diseno

  async function aplicar() {
    if (!diseno) return
    setGuardando(true)
    try {
      await pedir<unknown>(rutaDelDisenoDeLaSala(sala.id), { method: 'PUT', body: JSON.stringify({ layout: disenoHaciaElBackend(diseno) }) })
      toast.success('Aplicado a toda la sala', sala.nombre)
      onClose()
      await alAplicar()
    } catch (error) {
      toast.error('No se pudo aplicar a la sala', mensajeDeError(error))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={`Diseño para toda «${sala.nombre}»`}
      description={`Los ${sala.televisores.length} televisores de la sala quedarán con este diseño.`}
      footer={
        <div className={`flex ${BOTONES_DEL_PIE}`}>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => void aplicar()} loading={guardando} disabled={!diseno}>
            Aplicar a toda la sala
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

/** Arriba de la lista: cuántas salas y televisores hay, y cuántos necesitan atención. */
/**
 * Cuantas salas y televisores hay y como estan, en tarjetas con una linea que
 * explica cada estado con palabras de todos los dias.
 */
function ResumenDeTelevisores({ salas }: { salas: Sala[] }) {
  const televisores = salas.flatMap((s) => s.televisores)
  const enLinea = televisores.filter((t) => t.vinculado && t.enLinea).length
  const sinVincular = televisores.filter((t) => !t.vinculado).length
  const sinConexion = televisores.length - enLinea - sinVincular
  const datos: { clave: string; valor: number; titulo: string; ayuda: string; icono: typeof Television; tono: string }[] = [
    { clave: 'salas', valor: salas.length, titulo: salas.length === 1 ? 'Sala' : 'Salas', ayuda: 'Donde están los televisores', icono: SquaresFour, tono: 'bg-slate-100 text-slate-600' },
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
