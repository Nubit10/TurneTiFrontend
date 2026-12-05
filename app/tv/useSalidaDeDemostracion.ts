'use client'

/**
 * La sesion de DEMOSTRACION del televisor no sobrevive a que la pagina se vaya.
 *
 * Con el boton de la franja, al salir de la app (ATRAS dos veces) o al mandarla
 * al fondo (la app deja de verse y la pagina pasa a oculta), se cierra en el
 * servidor y el televisor vuelve al PIN. Recargar o reabrir la app ya la pierde
 * sola: el token solo vive en la memoria de la pagina.
 */
import { useCallback, useEffect } from 'react'

const RUTA_SALIR = '/api/pantallas/demostracion/salir'

/** Avisa al servidor sin esperar: `keepalive` deja salir la peticion aunque la pagina se cierre. */
function cerrarEnElServidor(sesion: string) {
  void fetch(RUTA_SALIR, {
    method: 'POST',
    keepalive: true,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sesion }),
  }).catch(() => {})
}

/** Devuelve como salir de la demostracion; sin sesion no hace nada. */
export function useSalidaDeDemostracion(sesion: string | null, alSalir: () => void): () => void {
  // Si se dispara dos veces (al ocultarse y al cerrarse), el segundo aviso
  // solo recibe un 401: la sesion ya estaba cerrada.
  const salir = useCallback(() => {
    if (!sesion) return
    cerrarEnElServidor(sesion)
    alSalir()
  }, [sesion, alSalir])

  useEffect(() => {
    if (!sesion) return
    const alOcultarse = () => {
      if (document.visibilityState === 'hidden') salir()
    }
    document.addEventListener('visibilitychange', alOcultarse)
    window.addEventListener('pagehide', salir)
    return () => {
      document.removeEventListener('visibilitychange', alOcultarse)
      window.removeEventListener('pagehide', salir)
    }
  }, [sesion, salir])

  return salir
}
