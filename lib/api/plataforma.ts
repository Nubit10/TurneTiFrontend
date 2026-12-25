/** Las lecturas del panel del dueño y de «Mis sedes» (SPEC-67, SPEC-68). */
import { useCallback, useEffect, useRef, useState } from 'react'
import { esCancelacion, mensajeDeError, pedir } from '@/lib/api/cliente'
import { RUTA_MI_PLAN, type MiPlan } from '@/lib/contratos/plataforma'
import { CLAVE_DE_LA_SEDE } from '@/lib/plataforma/mis-sedes'

/**
 * Una lectura con su error y su «volver a leer». Al cambiar la ruta conserva lo
 * anterior hasta que llega lo nuevo: escribir en un buscador no vacia la tabla.
 */
export function useLectura<T>(ruta: string | null) {
  const [datos, setDatos] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [leyendo, setLeyendo] = useState(true)
  const turno = useRef(0)

  const releer = useCallback(async () => {
    if (!ruta) return
    const mio = ++turno.current
    setLeyendo(true)
    try {
      const leido = await pedir<T>(ruta)
      if (mio !== turno.current) return
      setDatos(leido)
      setError(null)
    } catch (falla) {
      if (mio !== turno.current || esCancelacion(falla)) return
      setError(mensajeDeError(falla) ?? 'Intenta de nuevo en un momento.')
    } finally {
      if (mio === turno.current) setLeyendo(false)
    }
  }, [ruta])

  useEffect(() => {
    void releer()
    const alSalir = turno
    return () => {
      alSalir.current++
    }
  }, [releer])

  return { datos, setDatos, error, leyendo, releer }
}

const MS_RELECTURA_DEL_PLAN = 60 * 60_000
/** Cada pantalla arma su marco: sin recordarlo, el plan desapareceria un instante en cada una. */
let planLeido: { cuenta: string; plan: MiPlan } | null = null

/** El plan de la institucion para el marco del panel, al entrar y cada hora; `cuenta` en `null` no lo pide (SPEC-72). */
export function useMiPlan(cuenta: string | null): MiPlan | null {
  const [plan, setPlan] = useState<MiPlan | null>(null)

  useEffect(() => {
    if (!cuenta) return
    let vigente = true
    if (planLeido?.cuenta === cuenta) setPlan(planLeido.plan)
    const leer = async () => {
      try {
        const leido = await pedir<MiPlan>(RUTA_MI_PLAN, { sinRedirigirAlLogin: true })
        if (!vigente) return
        planLeido = { cuenta, plan: leido }
        setPlan(leido)
      } catch {
        // Sin Backend no hay nada que decir: el marco sigue sin el plan.
      }
    }
    void leer()
    const id = setInterval(() => void leer(), MS_RELECTURA_DEL_PLAN)
    return () => {
      vigente = false
      clearInterval(id)
    }
  }, [cuenta])

  return plan
}

export const enviar = <T>(ruta: string, method: 'POST' | 'PATCH' | 'PUT', cuerpo?: unknown) =>
  pedir<T>(ruta, { method, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) })

/** Carga completa y no `router.push`: el logo, el menu, los permisos y el canal en vivo son los de la otra sede. */
function abrirLaSede() {
  window.location.href = new URL('/admin/turnos', window.location.origin).toString()
}

/** La sesion ya paso a otra sede: esta pestaña la abre y las demas de este navegador se enteran. */
export function abrirLaOtraSede(sedeId: string) {
  localStorage.setItem(CLAVE_DE_LA_SEDE, `${sedeId}|${Date.now()}`)
  abrirLaSede()
}

/**
 * El dueño cambio de sede en otra pestaña (SPEC-68). Las dos comparten la
 * sesion: esta seguiria mostrando una sede y guardando en la otra.
 */
export function useCambioDeSede(esDueno: boolean) {
  useEffect(() => {
    if (!esDueno) return
    const alCambiar = (e: StorageEvent) => {
      if (e.key === CLAVE_DE_LA_SEDE && e.newValue) abrirLaSede()
    }
    window.addEventListener('storage', alCambiar)
    return () => window.removeEventListener('storage', alCambiar)
  }, [esDueno])
}

/** `?a=1&b=2` sin lo que va vacio. */
export function consulta(valores: Record<string, string | number | boolean | null | undefined>): string {
  const limpios = Object.entries(valores).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false)
  return limpios.length ? `?${new URLSearchParams(limpios.map(([k, v]) => [k, String(v)]))}` : ''
}
