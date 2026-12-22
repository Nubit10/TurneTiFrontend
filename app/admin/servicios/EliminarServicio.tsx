'use client'

/**
 * Borrar el servicio, al final de sus datos y sin llamar la atencion: es raro
 * hacerlo y es la unica accion que no se deshace. Pide confirmacion, y si el servicio tiene
 * programas o especialidades lo dice antes de intentarlo. El servidor sigue
 * siendo quien decide (rechaza tambien si ya opero) y su mensaje se muestra tal
 * cual, porque dice que hacer: desactivarlo en vez de borrarlo.
 */

import { useState } from 'react'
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

export default function EliminarServicio({ servicio, usos, alEliminar }: Props) {
  const [confirmando, setConfirmando] = useState(false)
  const [eliminando, setEliminando] = useState(false)
  const aviso = avisoAntesDeBorrarServicio(usos)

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
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-slate-100 pt-4">
      <p className="min-w-0 flex-1 basis-60 text-xs leading-5 text-slate-500">
        {aviso ?? 'Solo se puede eliminar si nunca se ha usado. Si ya tiene turnos, citas o profesionales, desactívalo.'}
      </p>
      <Button type="button" variant="ghost" size="sm" className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setConfirmando(true)}>
        <Trash size={16} aria-hidden="true" />
        Eliminar servicio
      </Button>
      <ConfirmModal
        open={confirmando}
        onClose={() => setConfirmando(false)}
        onConfirm={() => void eliminar()}
        loading={eliminando}
        title={`Eliminar ${servicio.nombre}`}
        description="Se borra y no se puede deshacer. Si el servicio ya generó turnos no se puede borrar: desactívalo y así deja de usarse sin perder su historial."
        confirmLabel="Eliminar"
        danger
      />
    </div>
  )
}
