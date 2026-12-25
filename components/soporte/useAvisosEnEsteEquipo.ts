'use client'

/** Activar, probar y quitar los avisos de este equipo (SPEC-66). */
import { useCallback, useEffect, useState } from 'react'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { RUTA_AVISOS, RUTA_EQUIPOS_CON_AVISOS, RUTA_PROBAR_AVISOS, type EstadoDeLosAvisos } from '@/lib/contratos/soporte'
import { esIphoneOIpad, llaveEnBytes, nombreDelEquipo, sePuedeAvisar, type SePuedeAvisar } from '@/lib/soporte/avisos-del-equipo'

function esteEquipo(): SePuedeAvisar {
  const conPermiso = 'Notification' in window
  return sePuedeAvisar({
    seguro: window.isSecureContext,
    conServiceWorker: 'serviceWorker' in navigator,
    conPush: 'PushManager' in window && conPermiso,
    esIphone: esIphoneOIpad(navigator.userAgent, navigator.maxTouchPoints),
    instalada: window.matchMedia('(display-mode: standalone)').matches,
    permiso: conPermiso ? Notification.permission : null,
  })
}

async function suscripcionActual(): Promise<PushSubscription | null> {
  if (!('serviceWorker' in navigator)) return null
  const registro = await navigator.serviceWorker.getRegistration()
  return (await registro?.pushManager?.getSubscription()) ?? null
}

export interface AvisosDelEquipo {
  /** `null`: todavia no se sabe. */
  puede: SePuedeAvisar | null
  estado: EstadoDeLosAvisos | null
  /** El id de este equipo en la lista; `null` si no tiene avisos. */
  esteId: string | null
  ocupado: boolean
  error: string | null
  activar: () => Promise<boolean>
  quitar: (id: string) => Promise<boolean>
  probar: () => Promise<number>
}

export function useAvisosEnEsteEquipo(): AvisosDelEquipo {
  const [puede, setPuede] = useState<SePuedeAvisar | null>(null)
  const [estado, setEstado] = useState<EstadoDeLosAvisos | null>(null)
  const [direccion, setDireccion] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let vigente = true
    Promise.all([pedir<EstadoDeLosAvisos>(RUTA_AVISOS), suscripcionActual().catch(() => null)])
      .then(([leido, suscripcion]) => {
        if (!vigente) return
        setPuede(esteEquipo())
        setEstado(leido)
        setDireccion(suscripcion?.endpoint ?? null)
      })
      .catch((falla: unknown) => vigente && setError(mensajeDeError(falla) ?? null))
    return () => {
      vigente = false
    }
  }, [])

  const conError = useCallback(async <T,>(hacer: () => Promise<T>, siFalla: T): Promise<T> => {
    setOcupado(true)
    setError(null)
    try {
      return await hacer()
    } catch (falla) {
      setError(mensajeDeError(falla) ?? 'No se pudo. Vuelve a intentarlo.')
      return siFalla
    } finally {
      setPuede(esteEquipo())
      setOcupado(false)
    }
  }, [])

  const activar = () =>
    conError(async () => {
      // El permiso se pide por el toque del boton: el navegador no lo deja de otra forma.
      if ((await Notification.requestPermission()) !== 'granted') return false
      const llave = estado?.publicKey ?? (await pedir<EstadoDeLosAvisos>(RUTA_AVISOS)).publicKey
      const registro = await navigator.serviceWorker.register('/sw.js')
      await navigator.serviceWorker.ready
      const opciones = { userVisibleOnly: true, applicationServerKey: llaveEnBytes(llave) }
      let suscripcion: PushSubscription
      try {
        suscripcion = await registro.pushManager.subscribe(opciones)
      } catch {
        // Quedo una suscripcion con otra llave: se cambia por una nueva.
        await (await registro.pushManager.getSubscription())?.unsubscribe()
        suscripcion = await registro.pushManager.subscribe(opciones)
      }
      const { endpoint, keys } = suscripcion.toJSON()
      const nuevo = await pedir<EstadoDeLosAvisos>(RUTA_EQUIPOS_CON_AVISOS, {
        method: 'POST',
        body: JSON.stringify({ endpoint, keys, device: nombreDelEquipo(navigator.userAgent), site: window.location.origin }),
      })
      setEstado(nuevo)
      setDireccion(suscripcion.endpoint)
      return true
    }, false)

  const esteId = estado?.devices.find((equipo) => equipo.endpoint === direccion)?.id ?? null

  const quitar = (id: string) =>
    conError(async () => {
      await pedir(`${RUTA_EQUIPOS_CON_AVISOS}/${id}`, { method: 'DELETE' })
      if (id === esteId) {
        await (await suscripcionActual())?.unsubscribe()
        setDireccion(null)
      }
      setEstado((previo) => previo && { ...previo, devices: previo.devices.filter((equipo) => equipo.id !== id) })
      return true
    }, false)

  const probar = () =>
    conError(async () => {
      const { sent } = await pedir<{ sent: number }>(RUTA_PROBAR_AVISOS, { method: 'POST' })
      // Trae la hora del aviso, y quita de la lista los equipos que ya no existen.
      setEstado(await pedir<EstadoDeLosAvisos>(RUTA_AVISOS))
      return sent
    }, 0)

  return { puede, estado, esteId, ocupado, error, activar, quitar, probar }
}
