'use client'

/**
 * La cola sin red del consultorio (SPEC-20): "Atendido" / "No se presentó"
 * que no pudieron salir se guardan en `localStorage` (solo turno, tipo
 * y hora; nunca nombre ni documento) y se reenvian solos, en orden,
 * cada 10 s y al volver la red. "Siguiente" manda lo que siga en la cola
 * como `pendingCloses` para que el administrador se entere si no entra.
 *
 * La logica (orden, reintentos, duenio de la cola) es la de
 * `lib/consultorio/cola-sin-red.ts`; aqui solo se conecta al navegador.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from '@/components/ui/toast'
import { pedir } from '@/lib/api/cliente'
import { rutaDelTicket } from '@/lib/contratos/consultorio-del-medico'
import type { CierrePendienteDelMedico } from '@/lib/contratos/cierres-sin-registrar'
import { pendingClosesParaElBackend } from '@/lib/consultorio/cierres-sin-registrar'
import {
  actualizarCola,
  almacenEnMemoria,
  avisoDeDescartados,
  clasificarFallo,
  encolarCierre,
  leerCola,
  reporteDePendientes,
  vaciarAlmacen,
  type AlmacenDeTexto,
  type CierrePendiente,
  type DuenioDeCola,
  type GestorDeCandados,
  type TipoCierre,
} from '@/lib/consultorio/cola-sin-red'

const MS_ENTRE_REINTENTOS = 10_000

function almacenDelNavegador(): AlmacenDeTexto {
  try {
    const prueba = '__turnos_prueba__'
    window.localStorage.setItem(prueba, '1')
    window.localStorage.removeItem(prueba)
    return window.localStorage
  } catch {
    return almacenEnMemoria()
  }
}

function candados(): GestorDeCandados | undefined {
  return typeof navigator !== 'undefined' && 'locks' in navigator ? (navigator.locks as unknown as GestorDeCandados) : undefined
}

/** Un cierre que se manda una vez; si falla por red o por el servidor, se encola. */
export interface CierreDelMedico {
  turnoId: string
  tipo: TipoCierre
  /** Solo para los avisos: se queda en memoria, no se guarda en el equipo. */
  nombre: string
}

const nombresDe = (cierres: CierrePendiente[], conocidos: ReadonlyMap<string, string>) =>
  cierres.flatMap(({ turnoId }) => conocidos.get(turnoId) ?? [])

export const accionDelCierre = (tipo: TipoCierre) => (tipo === 'atendido' ? 'attended' : 'absent')

export function useColaSinRed(profesionalId: string | null, alResolver: () => void, alCerrarSesion: () => void) {
  const almacen = useMemo(() => (typeof window === 'undefined' ? almacenEnMemoria() : almacenDelNavegador()), [])
  const duenio = useMemo<DuenioDeCola | null>(
    () => (profesionalId ? { mundo: 'real', profesionalId, sesion: 'pin-del-medico' } : null),
    [profesionalId],
  )
  const [pendientes, setPendientes] = useState(0)
  const vaciando = useRef(false)
  /** turnoId -> nombre, mientras la pagina este abierta. */
  const nombres = useRef(new Map<string, string>())
  const avisos = useRef({ alResolver, alCerrarSesion })
  useEffect(() => {
    avisos.current = { alResolver, alCerrarSesion }
  })

  // Al conocer al medico: cierres de otro medico en este equipo no se reenvian, se avisa.
  useEffect(() => {
    if (!duenio) return
    const { cola, descartados } = leerCola(almacen, duenio)
    if (descartados.length > 0) {
      actualizarCola(almacen, duenio, (actual) => actual)
      const { titulo, detalle } = avisoDeDescartados(descartados, 'otra-sesion')
      toast.warning(titulo, detalle)
    }
    setPendientes(cola.cierres.length)
  }, [almacen, duenio])

  const vaciar = useCallback(async () => {
    if (!duenio || vaciando.current) return
    vaciando.current = true
    try {
      const resultado = await vaciarAlmacen({
        almacen,
        duenio,
        candados: candados(),
        enviar: async (cierre: CierrePendiente) => {
          try {
            await pedir(rutaDelTicket(cierre.turnoId, accionDelCierre(cierre.tipo)), { method: 'POST', body: '{}', sinRedirigirAlLogin: true })
            return 'enviado'
          } catch (falla) {
            return clasificarFallo(falla)
          }
        },
      })
      setPendientes(resultado.cola.cierres.length)
      const enviados = resultado.resueltos.length - resultado.rechazados.length - resultado.descartadosPorSesion.length
      if (enviados > 0) {
        toast.success(enviados === 1 ? 'Se envió el cierre guardado sin red' : `Se enviaron ${enviados} cierres guardados sin red`)
      }
      if (resultado.rechazados.length > 0) {
        const conocidos = nombresDe(resultado.rechazados, nombres.current)
        toast.warning('Un cierre guardado no se aceptó', conocidos.length > 0 ? `Revisa a ${conocidos.join(', ')}.` : 'Revisa tu lista de pacientes de hoy.')
      }
      if (resultado.resueltos.length > 0) avisos.current.alResolver()
      if (resultado.descartadosPorSesion.length > 0) {
        const { titulo, detalle } = avisoDeDescartados(
          resultado.descartadosPorSesion,
          'sesion-cerrada',
          nombresDe(resultado.descartadosPorSesion, nombres.current),
        )
        toast.warning(titulo, detalle)
        avisos.current.alCerrarSesion()
      }
    } finally {
      vaciando.current = false
    }
  }, [almacen, duenio])

  useEffect(() => {
    if (!duenio) return
    void vaciar()
    const id = setInterval(() => void vaciar(), MS_ENTRE_REINTENTOS)
    const alVolverLaRed = () => void vaciar()
    window.addEventListener('online', alVolverLaRed)
    return () => {
      clearInterval(id)
      window.removeEventListener('online', alVolverLaRed)
    }
  }, [duenio, vaciar])

  /** Guarda el cierre para reenviarlo solo. Devuelve false si aun no se sabe que medico es. */
  const encolar = useCallback(
    ({ turnoId, tipo, nombre }: CierreDelMedico): boolean => {
      if (!duenio) return false
      nombres.current.set(turnoId, nombre)
      const cola = actualizarCola(almacen, duenio, (actual) =>
        encolarCierre(actual, { turnoId, tipo, encoladoEn: new Date().toISOString() }),
      )
      setPendientes(cola.cierres.length)
      return true
    },
    [almacen, duenio],
  )

  /** Lo que "Siguiente" manda como `pendingCloses` (o `undefined` para omitir el campo). */
  const pendingCloses = useCallback((): CierrePendienteDelMedico[] | undefined => {
    if (!duenio) return undefined
    return pendingClosesParaElBackend(reporteDePendientes(leerCola(almacen, duenio).cola))
  }, [almacen, duenio])

  return { pendientes, encolar, pendingCloses }
}
