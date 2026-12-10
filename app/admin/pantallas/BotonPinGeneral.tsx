'use client'

/**
 * "Usar el PIN general" en un grupo: el numero que hoy usan los televisores
 * pasa a ser el PIN de este grupo. Pide confirmacion, porque cambia a donde
 * entran los televisores nuevos; los ya vinculados no cambian.
 */
import { useState } from 'react'
import { Key } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { rutaDelPinGeneralAlGrupo } from '@/lib/contratos/grupos-de-televisores'
import { confirmacionDeCederPin } from '@/lib/pantallas/grupos/panel'

interface Props {
  grupo: { id: string; nombre: string; pin: string | null }
  /** El numero del PIN general que todavia muestra todo. */
  pin: string
  deshabilitado: boolean
  alCeder: () => Promise<void>
}

export default function BotonPinGeneral({ grupo, pin, deshabilitado, alCeder }: Props) {
  const [confirmando, setConfirmando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const { titulo, descripcion } = confirmacionDeCederPin(pin, grupo)

  async function ceder() {
    setEnviando(true)
    try {
      await pedir(rutaDelPinGeneralAlGrupo(grupo.id), { method: 'POST' })
      toast.info(`El PIN ${pin} ahora es de ${grupo.nombre}`, 'Los televisores ya vinculados no cambiaron.')
      setConfirmando(false)
      await alCeder()
    } catch (error) {
      toast.error('No se pudo pasar el PIN general al grupo', mensajeDeError(error))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <>
      <Button variant="secondary" disabled={deshabilitado || enviando} onClick={() => setConfirmando(true)}>
        <Key size={16} weight="bold" />
        Usar el PIN general ({pin})
      </Button>
      <ConfirmModal
        open={confirmando}
        onClose={() => setConfirmando(false)}
        onConfirm={() => void ceder()}
        loading={enviando}
        title={titulo}
        description={descripcion}
        confirmLabel="Usar este PIN"
      />
    </>
  )
}
