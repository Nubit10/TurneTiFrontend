'use client'

/**
 * El grupo de UN televisor, en su fila de la lista. Cambiarlo no le reescribe
 * el PIN ni lo desconecta: empieza a mostrar lo del grupo nuevo en vivo. "Sin
 * grupo" muestra todo, como el PIN general.
 *
 * Elegir en la lista solo PROPONE el cambio: con el teclado, las flechas sobre
 * la lista cerrada cambian la opcion sin querer, y eso cambiaria una sala en
 * vivo. Se envia al confirmar; al cancelar, la lista vuelve a lo que tenia.
 */
import { useState } from 'react'
import { Seleccion } from '@/components/admin/Campos'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { rutaDelGrupoDelTelevisor } from '@/lib/contratos/grupos-de-televisores'
import { confirmacionDeCambioDeGrupo, opcionesDeGrupo, type OpcionDeGrupo } from '@/lib/pantallas/grupos/panel'
import type { GrupoDelPanel } from './useGruposDeTelevisores'

interface Props {
  televisor: { id: string; nombre: string }
  grupos: GrupoDelPanel[]
  grupoActualId: string | null
  alCambiar: () => Promise<void>
}

export default function SelectorDeGrupo({ televisor, grupos, grupoActualId, alCambiar }: Props) {
  const [enviando, setEnviando] = useState(false)
  const [propuesta, setPropuesta] = useState<OpcionDeGrupo | null>(null)
  const opciones = opcionesDeGrupo(grupos, grupoActualId)
  const confirmacion = propuesta ? confirmacionDeCambioDeGrupo(televisor.nombre, propuesta) : null

  function proponer(valor: string) {
    const elegida = opciones.find((opcion) => opcion.valor === valor)
    if (elegida && valor !== (grupoActualId ?? '')) setPropuesta(elegida)
  }

  async function confirmar() {
    if (!propuesta) return
    setEnviando(true)
    try {
      await pedir(rutaDelGrupoDelTelevisor(televisor.id), { method: 'PUT', body: JSON.stringify({ grupoId: propuesta.valor || null }) })
      toast.info('Grupo del televisor cambiado', `${televisor.nombre}: ${propuesta.etiqueta}`)
      setPropuesta(null)
      await alCambiar()
    } catch (error) {
      toast.error('No se pudo cambiar el grupo del televisor', mensajeDeError(error))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <>
      <Seleccion
        value={propuesta?.valor ?? grupoActualId ?? ''}
        disabled={enviando}
        aria-busy={enviando}
        onChange={(e) => proponer(e.target.value)}
        aria-label={`Grupo de ${televisor.nombre}`}
        className="h-9 min-w-[12rem]"
      >
        {opciones.map((opcion) => (
          <option key={opcion.valor} value={opcion.valor}>
            {opcion.etiqueta}
          </option>
        ))}
      </Seleccion>
      <ConfirmModal
        open={confirmacion !== null}
        onClose={() => setPropuesta(null)}
        onConfirm={() => void confirmar()}
        loading={enviando}
        title={confirmacion?.titulo ?? ''}
        description={confirmacion?.descripcion}
        confirmLabel="Cambiar grupo"
      />
    </>
  )
}
