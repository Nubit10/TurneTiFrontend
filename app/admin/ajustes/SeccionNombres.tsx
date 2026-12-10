'use client'

/**
 * Seccion "Nombres del sistema" de Ajustes (SPEC-27): como se llama cada
 * seccion en el menu y en los titulos. Solo el texto; los permisos no
 * cambian. Guarda en `PUT /api/settings` con la `version`.
 */
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { toast } from '@/components/ui/toast'
import { mensajeDeError } from '@/lib/api/cliente'
import { problemaDeNombres, type NombresSecciones } from '@/lib/permissions/nombres-secciones'
import type { ConfiguracionSistema } from '@/lib/turnos/types'
import type { AjustesDelNegocio } from '@/lib/ajustes-del-negocio/backend'
import type { ResultadoDeGuardar } from './useAjustesDelNegocio'
import EditorNombres from './EditorNombres'
import { TarjetaDeAjuste } from './piezas'

type Props = {
  ajustes: AjustesDelNegocio
  guardar: (cambios: Partial<ConfiguracionSistema>) => Promise<ResultadoDeGuardar>
}

export default function SeccionNombres({ ajustes, guardar }: Props) {
  const [borrador, setBorrador] = useState<NombresSecciones>(ajustes.nombresSecciones)
  const [guardando, setGuardando] = useState(false)
  const router = useRouter()
  const cambiado = JSON.stringify(borrador) !== JSON.stringify(ajustes.nombresSecciones)
  const problema = problemaDeNombres(borrador)

  async function alGuardar() {
    setGuardando(true)
    try {
      const resultado = await guardar({ nombresSecciones: borrador })
      if (resultado === 'conflicto') return
      setBorrador(resultado.nombresSecciones)
      // El menu y el titulo los dibuja el servidor: se le pide que los rehaga ya.
      router.refresh()
      toast.success('Nombres guardados', 'El menú y los títulos ya usan los nombres nuevos.')
    } catch (error) {
      toast.error('No se pudo guardar', mensajeDeError(error))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <TarjetaDeAjuste
      titulo="Nombres de las secciones"
      className="max-w-3xl"
      pie={
        <>
          {problema && cambiado ? <p className="mr-auto text-sm font-medium text-amber-800">{problema}</p> : null}
          <Button variant="secondary" onClick={() => setBorrador(ajustes.nombresSecciones)} disabled={guardando || !cambiado}>
            Descartar
          </Button>
          <Button onClick={() => void alGuardar()} loading={guardando} disabled={!cambiado || problema !== null}>
            Guardar
          </Button>
        </>
      }
    >
      <EditorNombres nombres={borrador} onChange={setBorrador} />
    </TarjetaDeAjuste>
  )
}
