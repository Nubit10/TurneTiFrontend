'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { alNegarseUnPermiso } from '@/lib/permissions/aviso-de-permisos'

/** Un `focus` y un `visibilitychange` llegan juntos, y varias lecturas pueden negarse a la vez. */
const ESPERA_ENTRE_LECTURAS_MS = 5_000

/**
 * Pone al dia el menu de una pantalla que ya estaba abierta cuando el
 * administrador cambio los permisos: al volver a ella, o cuando el Backend
 * niega algo. `refresh` conserva lo escrito; si la pantalla ya no es suya,
 * `RoleShell` lleva a la primera que si lo es.
 */
export default function PermisosAlDia() {
  const router = useRouter()

  useEffect(() => {
    let ultima = 0
    function releer() {
      if (document.visibilityState !== 'visible' || Date.now() - ultima < ESPERA_ENTRE_LECTURAS_MS) return
      ultima = Date.now()
      router.refresh()
    }
    window.addEventListener('focus', releer)
    document.addEventListener('visibilitychange', releer)
    const dejarDeEscuchar = alNegarseUnPermiso(releer)
    return () => {
      window.removeEventListener('focus', releer)
      document.removeEventListener('visibilitychange', releer)
      dejarDeEscuchar()
    }
  }, [router])

  return null
}
