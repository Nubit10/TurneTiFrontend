'use client'

/**
 * Los equipos bloqueados AHORA y su desbloqueo (SPEC-20), para la pagina
 * "Equipos bloqueados" y el aviso del panel: una sola forma de leer y de
 * desbloquear.
 *
 * - `GET /blocked-devices` al abrir, cada 20 s y al volver a la pestana.
 * - Un reloj de 1 s quita la tarjeta que vence, sin esperar la relectura.
 * - Desbloquear: 200 la quita; 404 (ya no existia) tambien, con el mensaje
 *   del Backend; 400 relee.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from '@/components/ui/toast'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import { MS_RELECTURA_BLOQUEOS, useRelecturaPeriodica } from '@/lib/hooks'
import { RUTA_EQUIPOS_BLOQUEADOS, rutaDelDesbloqueo, type BloqueoDeEquipo } from '@/lib/contratos/seguridad'
import { bloqueosDesdeBackend, bloqueosVigentes } from '@/lib/seguridad/equipos-bloqueados'

export const SIN_ACCESO = 'No tienes acceso'

/** La hora de ahora, al segundo: mueve las cuentas regresivas. */
export function useAhora(ms = 1000): number {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return ahora
}

interface Opciones {
  /** Avisa con un toast cada bloqueo nuevo (el aviso del panel). */
  avisarNuevos?: boolean
  /** Callar los errores de lectura (el aviso del panel no se llena de errores). */
  silencioso?: boolean
}

export function useBloqueosActivos({ avisarNuevos = false, silencioso = false }: Opciones = {}) {
  const [bloqueos, setBloqueos] = useState<BloqueoDeEquipo[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const ahora = useAhora()
  const vistos = useRef<Set<string> | null>(null)

  const leer = useCallback(async () => {
    try {
      const leidos = bloqueosDesdeBackend(await pedir<unknown>(RUTA_EQUIPOS_BLOQUEADOS))
      const antes = vistos.current
      if (avisarNuevos && antes && leidos.some((b) => !antes.has(b.id))) {
        toast.warning('Equipo bloqueado por PIN equivocados', 'Revísalo en el aviso de arriba.')
      }
      vistos.current = new Set(leidos.map((b) => b.id))
      setBloqueos(leidos)
      setError(null)
    } catch (falla) {
      const mensaje = falla instanceof ErrorApi && falla.status === 403 ? SIN_ACCESO : (mensajeDeError(falla) ?? 'No se pudieron leer los equipos bloqueados.')
      setError(mensaje)
      setBloqueos((antes) => antes ?? [])
      if (!silencioso && !(falla instanceof ErrorApi && falla.status === 403)) toast.error('No se pudieron cargar los equipos bloqueados', mensaje)
    }
  }, [avisarNuevos, silencioso])

  useRelecturaPeriodica(leer, MS_RELECTURA_BLOQUEOS)

  const quitar = (id: string) => setBloqueos((actuales) => actuales?.filter((b) => b.id !== id) ?? null)

  /** Devuelve true si la tarjeta salio (desbloqueado o ya no existia). */
  const desbloquear = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        await pedir(rutaDelDesbloqueo(id), { method: 'POST' })
        quitar(id)
        toast.success('Equipo desbloqueado', 'Ya puede volver a escribir el PIN.')
        return true
      } catch (falla) {
        if (falla instanceof ErrorApi && falla.status === 404) {
          quitar(id)
          toast.info(falla.message)
          return true
        }
        if (falla instanceof ErrorApi && falla.status === 403) toast.error(SIN_ACCESO)
        else toast.error('No se pudo desbloquear', mensajeDeError(falla))
        void leer()
        return false
      }
    },
    [leer],
  )

  return { bloqueos: bloqueos === null ? null : bloqueosVigentes(bloqueos, ahora), ahora, error, desbloquear, recargar: leer }
}
