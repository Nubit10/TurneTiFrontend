'use client'

/**
 * El catalogo de un servicio que se asigna a los medicos: programas (PYM,
 * Cronicos...) o especialidades (Pediatria, Ginecologia...). Crearlos,
 * renombrarlos, activarlos o desactivarlos y borrarlos. Lo desactivado deja de
 * ofrecerse a los medicos y quien ya lo tenia lo conserva guardado. Borrar
 * solo se puede si nadie lo usa: si no, el servidor dice por que.
 *
 * Aqui solo se arma el catalogo; se asigna en la ficha de Profesionales. Lo
 * que cambia entre uno y otro son los textos y la ruta (`TextosDelCatalogo`).
 * Se pinta dentro de una seccion plegable del modal del servicio
 * (`ModalDelServicio`), no en una ventana propia.
 */

import { useState } from 'react'
import { PencilSimple, Plus, Trash } from '@phosphor-icons/react/dist/ssr'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { toast } from '@/components/ui/toast'
import { Campo, Entrada, Interruptor } from '@/components/admin/Campos'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import type { ElementoDelCatalogo } from '@/lib/catalogo-del-medico/elemento'
import type { Servicio } from '@/lib/turnos/types'

export interface TextosDelCatalogo {
  /** La ruta del catalogo: POST aqui, PATCH y DELETE en `${ruta}/${id}`. */
  ruta: string
  titulo: string
  descripcion: string
  nuevo: string
  ejemplo: string
  vacio: string
  creado: string
  noCreado: string
  eliminado: string
  noEliminado: string
  renombrado: string
  activado: string
  desactivado: string
  noGuardado: string
  avisoDeBorrado: string
}

interface Props {
  servicio: Servicio
  elementos: ElementoDelCatalogo[]
  textos: TextosDelCatalogo
  /** Tras cada cambio: vuelve a pedir el catalogo. */
  alCambiar: () => Promise<void>
}

interface DeLaFila {
  textos: TextosDelCatalogo
  alCambiar: () => Promise<void>
}

export default function CatalogoDelServicio({ servicio, elementos, textos, alCambiar }: Props) {
  const propios = elementos.filter((e) => e.servicioId === servicio.id)

  return (
    <div className="space-y-4">
      <p className="text-xs leading-5 text-slate-500">{textos.descripcion}</p>
      <Nuevo servicio={servicio} textos={textos} alCambiar={alCambiar} />
      {propios.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 px-4 py-4 text-center text-sm text-slate-500">{textos.vacio}</p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {propios.map((elemento) => (
            <Fila key={elemento.id} elemento={elemento} textos={textos} alCambiar={alCambiar} />
          ))}
        </ul>
      )}
    </div>
  )
}

function Nuevo({ servicio, textos, alCambiar }: DeLaFila & { servicio: Servicio }) {
  const [nombre, setNombre] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function crear(evento: React.FormEvent) {
    evento.preventDefault()
    setGuardando(true)
    try {
      await pedir(textos.ruta, { method: 'POST', body: JSON.stringify({ nombre, servicioId: servicio.id }) })
      toast.success(textos.creado, nombre.trim())
      setNombre('')
      await alCambiar()
    } catch (error) {
      toast.error(textos.noCreado, mensajeDeError(error))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={crear} className="flex items-end gap-2">
      <Campo etiqueta={textos.nuevo} className="min-w-0 flex-1">
        <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder={textos.ejemplo} required minLength={2} maxLength={60} />
      </Campo>
      <Button type="submit" loading={guardando} className="h-11">
        <Plus size={17} weight="bold" />
        Agregar
      </Button>
    </form>
  )
}

function Fila({ elemento, textos, alCambiar }: DeLaFila & { elemento: ElementoDelCatalogo }) {
  const [nombre, setNombre] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const [borrando, setBorrando] = useState(false)

  async function eliminar() {
    setBorrando(true)
    try {
      await pedir(`${textos.ruta}/${elemento.id}`, { method: 'DELETE' })
      toast.success(textos.eliminado, elemento.nombre)
      setConfirmando(false)
      await alCambiar()
    } catch (error) {
      toast.error(textos.noEliminado, mensajeDeError(error))
    } finally {
      setBorrando(false)
    }
  }

  async function cambiar(cambios: { nombre?: string; activo?: boolean }, aviso: string) {
    try {
      await pedir(`${textos.ruta}/${elemento.id}`, { method: 'PATCH', body: JSON.stringify(cambios) })
      toast.info(aviso, cambios.nombre?.trim() ?? elemento.nombre)
      await alCambiar()
      return true
    } catch (error) {
      toast.error(textos.noGuardado, mensajeDeError(error))
      return false
    }
  }

  async function renombrar(evento: React.FormEvent) {
    evento.preventDefault()
    if (nombre === null) return
    setGuardando(true)
    if (await cambiar({ nombre }, textos.renombrado)) setNombre(null)
    setGuardando(false)
  }

  if (nombre !== null) {
    return (
      <li className="px-3 py-2.5">
        <form onSubmit={renombrar} className="flex flex-wrap items-center gap-2">
          <Entrada
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            aria-label={`Nuevo nombre de ${elemento.nombre}`}
            required
            minLength={2}
            maxLength={60}
            autoFocus
            className="min-w-0 flex-1 basis-40"
          />
          <Button type="button" size="sm" variant="secondary" onClick={() => setNombre(null)}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" loading={guardando}>
            Guardar
          </Button>
        </form>
      </li>
    )
  }

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5">
      <span className="min-w-0 flex-1 basis-32 truncate font-semibold text-slate-900">{elemento.nombre}</span>
      <Badge tone={elemento.activo ? 'green' : 'slate'}>{elemento.activo ? 'Activo' : 'Inactivo'}</Badge>
      <Interruptor
        activo={elemento.activo}
        onChange={async (activo) => {
          await cambiar({ activo }, activo ? textos.activado : textos.desactivado)
        }}
        etiqueta={`${elemento.activo ? 'Desactivar' : 'Activar'} ${elemento.nombre}`}
      />
      <Button size="sm" variant="ghost" onClick={() => setNombre(elemento.nombre)} aria-label={`Renombrar ${elemento.nombre}`}>
        <PencilSimple size={16} />
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setConfirmando(true)} aria-label={`Eliminar ${elemento.nombre}`}>
        <Trash size={16} />
      </Button>
      <ConfirmModal
        open={confirmando}
        onClose={() => setConfirmando(false)}
        onConfirm={eliminar}
        loading={borrando}
        title={`Eliminar ${elemento.nombre}`}
        description={textos.avisoDeBorrado}
        confirmLabel="Eliminar"
        danger
      />
    </li>
  )
}
