'use client'

/** Lo que comparten el marco con menu lateral (`AppShell`) y el que no lo tiene (`MarcoOperativo`). */
import { useEffect, useState } from 'react'
import { CalendarBlank, Clock } from '@phosphor-icons/react'
import { logoutAction } from '@/app/actions/auth'
import { bloqueoDeDesplazamiento } from '@/lib/ui/bloqueo-de-desplazamiento'

export function esActiva(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** La seccion abierta: la mas larga que contiene la ruta. */
export function rutaActivaDe(pathname: string, items: readonly { href: string }[]): string | undefined {
  return items
    .map((item) => item.href)
    .filter((href) => esActiva(pathname, href))
    .sort((a, b) => b.length - a.length)[0]
}

/**
 * Fecha y hora de la jornada, en la hora de Colombia. Solo se pinta en el
 * navegador: la del servidor no coincidiria con la del cliente al hidratar.
 */
export function FechaYHora() {
  const [ahora, setAhora] = useState<Date | null>(null)
  useEffect(() => {
    setAhora(new Date())
    const id = setInterval(() => setAhora(new Date()), 30_000)
    return () => clearInterval(id)
  }, [])
  if (!ahora) return null

  const fecha = new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Bogota',
  }).format(ahora)
  const hora = new Intl.DateTimeFormat('es-CO', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/Bogota',
  }).format(ahora)

  // Texto gris y sin iconos de color: es contexto, no una accion.
  return (
    <div className="flex items-center gap-4 text-[13px] text-slate-500">
      <span className="flex items-center gap-1.5">
        <CalendarBlank size={15} className="text-slate-400" aria-hidden="true" />
        <span className="sr-only">Hoy,</span>
        <span className="font-medium first-letter:uppercase">{fecha}</span>
      </span>
      <span aria-hidden="true" className="h-4 w-px bg-slate-200" />
      <span className="flex items-center gap-1.5">
        <Clock size={15} className="text-slate-400" aria-hidden="true" />
        <span className="font-medium tabular-nums text-slate-700">{hora}</span>
      </span>
    </div>
  )
}

/**
 * Red de seguridad del desplazamiento: al cambiar de pantalla o al volver a la
 * app (PWA traida del segundo plano, boton atras del navegador) la pagina no
 * puede quedar trabada por un bloqueo que ninguna ventana abierta reclama.
 */
export function useRedDeSeguridadDelDesplazamiento(pathname: string) {
  useEffect(() => {
    bloqueoDeDesplazamiento.limpiarSiQuedoTrabado()
  }, [pathname])

  useEffect(() => {
    const limpiar = () => bloqueoDeDesplazamiento.limpiarSiQuedoTrabado()
    window.addEventListener('pageshow', limpiar)
    document.addEventListener('visibilitychange', limpiar)
    return () => {
      window.removeEventListener('pageshow', limpiar)
      document.removeEventListener('visibilitychange', limpiar)
    }
  }, [])
}

export function useCerrarSesion() {
  const [cerrandoSesion, setCerrandoSesion] = useState(false)

  async function cerrarSesion() {
    if (cerrandoSesion) return

    setCerrandoSesion(true)
    try {
      await logoutAction()
    } catch (error) {
      console.error('No se pudo cerrar la sesión.', error)
      setCerrandoSesion(false)
    }
  }

  return { cerrandoSesion, cerrarSesion }
}
