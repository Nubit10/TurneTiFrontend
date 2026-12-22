'use client'

/**
 * «Consultorios de esta sala» (SPEC-43): la lista de la sala (número, nombre,
 * servicio; inactivos en gris) con una × para quitar cada uno, y «Agregar
 * consultorios», que abre el selector con los de la sala ya marcados.
 *
 * Guardar = `PUT /rooms/:id/offices` con la lista COMPLETA: los que no van
 * quedan sin sala y uno de otra sala se mueve a esta.
 */
import { useId, useState } from 'react'
import { DoorOpen, Plus, X } from '@phosphor-icons/react'
import Modal from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { BOTONES_DEL_PIE } from '@/components/ui/PasosDeVentana'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { rutaDeConsultoriosDeLaSala } from '@/lib/contratos/salas'
import type { Sala } from '@/lib/pantallas/salas-del-backend'
import { cn } from '@/lib/ui'
import SelectorDeConsultorios, { type ConsultorioElegible } from './SelectorDeConsultorios'

async function guardarConsultorios(sala: Pick<Sala, 'id'>, ids: readonly string[]) {
  await pedir<unknown>(rutaDeConsultoriosDeLaSala(sala.id), { method: 'PUT', body: JSON.stringify({ officeIds: [...ids] }) })
}

export default function ConsultoriosDeLaSala({ sala, alAgregar, alCambiar }: { sala: Sala; alAgregar: () => void; alCambiar: () => void | Promise<void> }) {
  const [quitando, setQuitando] = useState<string | null>(null)

  async function quitar(id: string, nombre: string) {
    setQuitando(id)
    try {
      await guardarConsultorios(
        sala,
        sala.consultorios.map((c) => c.id).filter((x) => x !== id),
      )
      toast.success('Consultorio quitado', `${nombre} ya no está en ${sala.nombre}.`)
      await alCambiar()
    } catch (error) {
      toast.error('No se pudo quitar', mensajeDeError(error))
    } finally {
      setQuitando(null)
    }
  }

  return (
    <div className="border-t border-borde px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold text-tinta">
          <DoorOpen size={18} className="text-slate-500" aria-hidden /> Consultorios de esta sala
          <span className="font-normal text-tinta-suave">· {sala.consultorios.length}</span>
        </p>
        <Button size="sm" variant="secondary" onClick={alAgregar}>
          <Plus size={14} weight="bold" aria-hidden /> Agregar consultorios
        </Button>
      </div>
      {sala.consultorios.length === 0 ? (
        <p className="mt-2 text-sm text-tinta-suave">Sin consultorios. Los televisores que muestran los consultorios de su sala no tendrán turnos de aquí.</p>
      ) : (
        <ul className="mt-2.5 flex flex-wrap gap-1.5">
          {sala.consultorios.map((c) => (
            <li
              key={c.id}
              className={cn('inline-flex items-center gap-1 rounded-lg bg-canvas py-1 pl-2.5 pr-1 text-xs ring-1 ring-borde', c.activo ? 'text-slate-700' : 'text-slate-400')}
            >
              {c.numero !== null ? <strong className="font-mono">{c.numero}</strong> : null}
              <span>{c.nombre}</span>
              {c.servicio ? <span className="text-slate-400">· {c.servicio}</span> : null}
              {!c.activo ? <span className="text-slate-400">(inactivo)</span> : null}
              <button
                type="button"
                onClick={() => void quitar(c.id, c.nombre)}
                disabled={quitando !== null}
                aria-label={`Quitar ${c.nombre} de la sala`}
                className="ml-0.5 grid h-6 w-6 place-items-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
              >
                <X size={12} weight="bold" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** «Agregar consultorios»: el selector con los de la sala marcados; guarda la lista completa. */
export function VentanaConsultoriosDeLaSala({
  sala,
  consultorios,
  onClose,
  alGuardar,
}: {
  sala: Sala
  consultorios: readonly ConsultorioElegible[]
  onClose: () => void
  alGuardar: () => void | Promise<void>
}) {
  const [elegidos, setElegidos] = useState(() => sala.consultorios.map((c) => c.id))
  const [guardando, setGuardando] = useState(false)
  const id = useId()
  const antes = sala.consultorios.map((c) => c.id)
  const sinCambios = elegidos.length === antes.length && elegidos.every((x) => antes.includes(x))
  // Los de la sala que no estan en el catalogo (p. ej. aun no cargo) se conservan.
  const fuera = antes.filter((x) => !consultorios.some((c) => c.id === x))
  const movidos = consultorios.filter((c) => elegidos.includes(c.id) && c.sala && c.sala.id !== sala.id).length

  async function guardar() {
    setGuardando(true)
    try {
      await guardarConsultorios(sala, [...elegidos, ...fuera.filter((x) => !elegidos.includes(x))])
      toast.success('Consultorios guardados', `${sala.nombre}: los televisores lo muestran enseguida.`)
      await alGuardar()
    } catch (error) {
      toast.error('No se pudieron guardar los consultorios', mensajeDeError(error))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={`Consultorios de ${sala.nombre}`}
      description="Marca los consultorios que están en esta sala. Las ventanillas de admisiones no van aquí."
      footer={
        <div className={`flex ${BOTONES_DEL_PIE}`}>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form={`${id}-form`} loading={guardando} disabled={sinCambios}>
            Guardar cambios
          </Button>
        </div>
      }
    >
      <form
        id={`${id}-form`}
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          void guardar()
        }}
      >
        {movidos > 0 ? (
          <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
            {movidos === 1 ? '1 consultorio se moverá' : `${movidos} consultorios se moverán`} de su sala a {sala.nombre}.
          </p>
        ) : null}
        <SelectorDeConsultorios consultorios={consultorios} elegidos={elegidos} onChange={setElegidos} salaActual={sala.id} />
      </form>
    </Modal>
  )
}
