'use client'

/**
 * Las sedes de quien administra varias, una sola lectura para el menu y para la
 * pagina de «Inicio», y abrir una de ellas sin volver a ingresar (SPEC-79).
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { entrarASede } from '@/app/actions/auth'
import { toast } from '@/components/ui/toast'
import { abrirLaOtraSede, useLectura } from '@/lib/api/plataforma'
import { RUTA_MIS_SEDES, type MiSede, type MisSedes } from '@/lib/contratos/plataforma'

const MS_RELECTURA = 30_000

export function useSedesDeLaCuenta(activo: boolean) {
  const { datos, error, releer } = useLectura<MisSedes>(activo ? RUTA_MIS_SEDES : null)
  /** La que se esta abriendo: mientras tanto, las demas no responden. */
  const [abriendo, setAbriendo] = useState<string | null>(null)
  const enCurso = useRef(false)
  /** Que pantalla de la sede se abre; sin decirlo, Turnos en curso. */
  const rutaAlAbrir = useRef<((sedeId: string) => string) | null>(null)
  const elegirPara = useCallback((ruta: ((sedeId: string) => string) | null) => {
    rutaAlAbrir.current = ruta
  }, [])

  useEffect(() => {
    if (!activo) return
    const leer = () => {
      if (document.visibilityState === 'visible') void releer()
    }
    const id = setInterval(leer, MS_RELECTURA)
    document.addEventListener('visibilitychange', leer)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', leer)
    }
  }, [activo, releer])

  async function abrir(sede: Pick<MiSede, 'id' | 'name'>) {
    if (enCurso.current) return
    enCurso.current = true
    setAbriendo(sede.id)
    const problema = await entrarASede(sede.id).catch(() => 'Revisa tu conexión e intenta de nuevo.')
    if (problema === null) return abrirLaOtraSede(sede.id, rutaAlAbrir.current?.(sede.id))
    enCurso.current = false
    setAbriendo(null)
    toast.error(`No se pudo abrir ${sede.name}`, problema)
    void releer()
  }

  return { datos, error, releer, abriendo, abrir, elegirPara }
}

export type SedesDeLaCuenta = ReturnType<typeof useSedesDeLaCuenta>

/** Lo pone el marco (`AppShell`) en las pantallas de toda la institucion. */
export const ContextoDeSedes = createContext<SedesDeLaCuenta | null>(null)

export const useSedesDelMarco = () => useContext(ContextoDeSedes)
