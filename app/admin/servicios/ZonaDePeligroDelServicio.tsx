'use client'

/**
 * Borrar el servicio, al final de su modal y separado de lo demas: es la unica
 * accion que no se deshace. Pide confirmacion, y si el servicio tiene
 * programas o especialidades lo dice antes de intentarlo. El servidor sigue
 * siendo quien decide (rechaza tambien si ya opero) y su mensaje se muestra tal
 * cual, porque dice que hacer: desactivarlo en vez de borrarlo.
 */

import { useId, useState } from 'react'
import { Trash } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { avisoAntesDeBorrarServicio, type UsosDelServicio } from '@/lib/ui/resumen-plegable'
import type { Servicio } from '@/lib/turnos/types'
import { RUTA_SERVICIOS } from '@/lib/contratos/catalogo-de-servicios'

interface Props {
  servicio: Servicio
  usos: UsosDelServicio
  alEliminar: () => Promise<void>
}

export default function ZonaDePeligroDelServicio({ servicio, usos, alEliminar }: Props) {
  const [confirmando, setConfirmando] = useState(false)
  const [eliminando, setEliminando] = useState(false)
  const aviso = avisoAntesDeBorrarServicio(usos)
  const idTitulo = useId()

  async function eliminar() {
    setEliminando(true)
    try {
      await pedir(`${RUTA_SERVICIOS}/${servicio.id}`, { method: 'DELETE' })
      toast.success('Servicio eliminado', servicio.nombre)
      setConfirmando(false)
      await alEliminar()
    } catch (error) {
      // El 400 del Backend ("Este servicio no se puede borrar porque tiene
      // programas.") ya dice que hacer: se muestra tal cual.
      setConfirmando(false)
      toast.error('No se pudo eliminar', mensajeDeError(error))
    } finally {
      setEliminando(false)
    }
  }

  return (
    <section aria-labelledby={idTitulo} className="rounded-lg border border-red-200 bg-red-50/40 p-3.5">
      <h3 id={idTitulo} className="text-sm font-semibold text-red-800">
        Eliminar servicio
      </h3>
      <p className="mt-1 text-xs leading-5 text-slate-600">
        Se borra del catalogo. Si ya genero turnos, citas o tiene profesionales no se puede borrar: desactivalo arriba.
      </p>
      {aviso ? <p className="mt-2 text-xs font-semibold leading-5 text-red-800">{aviso}</p> : null}
      <Button type="button" variant="danger" size="sm" className="mt-3" onClick={() => setConfirmando(true)}>
        <Trash size={16} />
        Eliminar servicio
      </Button>
      <ConfirmModal
        open={confirmando}
        onClose={() => setConfirmando(false)}
        onConfirm={() => void eliminar()}
        loading={eliminando}
        title={`Eliminar ${servicio.nombre}`}
        description="Se borra del catalogo y deja de aparecer al crear modulos, profesionales y citas. Si el servicio ya genero turnos no se puede borrar: en ese caso desactivalo, asi deja de usarse sin perder el historico."
        confirmLabel="Eliminar"
        danger
      />
    </section>
  )
}
