'use client'

/**
 * Aviso al administrador: el conector que trae la agenda (SPEC-42) falló 3
 * veces seguidas o se detuvo. Va en el marco del panel para que se vea en
 * cualquier pantalla; en Integraciones no, que ya lo muestra con detalle.
 *
 * Lee `GET /api/integration-connector` al entrar y cada 5 min con la pestaña a
 * la vista (sin abrir otro canal en vivo en cada pantalla).
 */
import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { CalendarX } from '@phosphor-icons/react'
import FranjaDeAviso from '@/components/ui/FranjaDeAviso'
import { pedir } from '@/lib/api/cliente'
import { RUTA_DEL_CONECTOR, type Conector } from '@/lib/contratos/conector-de-agenda'
import { necesitaAviso } from '@/lib/integraciones/conector'

const MS_RELECTURA = 5 * 60_000

export default function AvisoDelConector() {
  const ruta = usePathname()
  const router = useRouter()
  const [conector, setConector] = useState<Conector | null>(null)
  const enIntegraciones = ruta?.startsWith('/admin/integraciones') === true

  useEffect(() => {
    if (enIntegraciones) return
    let vigente = true
    const leer = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const r = await pedir<{ connector: Conector | null }>(RUTA_DEL_CONECTOR, { sinRedirigirAlLogin: true })
        if (vigente) setConector(r.connector ?? null)
      } catch {
        // Sin Backend o sin la ruta: no hay nada que avisar.
      }
    }
    void leer()
    const id = setInterval(() => void leer(), MS_RELECTURA)
    document.addEventListener('visibilitychange', leer)
    return () => {
      vigente = false
      clearInterval(id)
      document.removeEventListener('visibilitychange', leer)
    }
  }, [enIntegraciones])

  if (enIntegraciones || !conector || !necesitaAviso(conector)) return null
  const detenida = conector.state.lastStatus === 'stopped'
  return (
    <FranjaDeAviso
      className="mb-5"
      icono={CalendarX}
      campana
      titulo={detenida ? 'Se detuvo la agenda que llega de su sistema' : `La agenda de su sistema no llega (${conector.state.consecutiveFailures} fallos seguidos)`}
      descripcion={
        detenida
          ? `La respuesta borraría más de la mitad de las citas del día: no se cambió nada. ${conector.state.lastError ?? ''}`.trim()
          : `Las citas nuevas no entran solas. ${conector.state.lastError ?? ''}`.trim()
      }
      accion={{ texto: 'Revisar', onClick: () => router.push('/admin/integraciones?parte=agenda') }}
    />
  )
}
