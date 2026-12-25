'use client'

/** El estado del soporte tecnico en la pantalla (SPEC-66). */
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { ErrorApi, mensajeDeError } from '@/lib/api/cliente'
import { marcarLeido, pedirResumen, pedirTicket, pedirTickets } from '@/lib/api/soporte'
import type { BaseDeSoporte, DetalleDelTicket, ListaDeTicketsDeSoporte, ResumenDeSoporte } from '@/lib/contratos/soporte'
import { alCambiarElSoporte, alLlegarSenalDeSoporte, avisarSoporteCambiado } from '@/lib/soporte/aviso'

/**
 * Sin canal en vivo (la mayoria de las pantallas del administrador no lo
 * abren), se pregunta cada minuto. Solo con un ticket abierto y la pestaña a la
 * vista: sin tickets no hay nada que esperar.
 */
const MS_ENTRE_PREGUNTAS = 60_000

const aLaVista = () => document.visibilityState === 'visible'

/** El numero del boton «Soporte». `base: null`: esta cuenta no lo tiene. */
export function useResumenDeSoporte(base: BaseDeSoporte | null, alCrecer: (sinLeer: number) => void): ResumenDeSoporte | null {
  const [resumen, setResumen] = useState<ResumenDeSoporte | null>(null)
  const anterior = useRef<number | null>(null)
  const alCrecerRef = useRef(alCrecer)
  useEffect(() => {
    alCrecerRef.current = alCrecer
  })

  useEffect(() => {
    if (!base) return
    let vigente = true
    let abiertos = 0
    const leer = async () => {
      try {
        const leido = await pedirResumen(base)
        if (!vigente) return
        abiertos = leido.open
        if (anterior.current !== null && leido.unread > anterior.current) alCrecerRef.current(leido.unread)
        anterior.current = leido.unread
        setResumen(leido)
      } catch {
        // Sin el numero, el boton «Soporte» sigue sirviendo.
      }
    }
    const alVolver = () => {
      if (aLaVista()) void leer()
    }
    void leer()
    const reloj = setInterval(() => {
      if (abiertos > 0 && aLaVista()) void leer()
    }, MS_ENTRE_PREGUNTAS)
    const soltar = alCambiarElSoporte(() => void leer())
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      vigente = false
      clearInterval(reloj)
      soltar()
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [base])

  return resumen
}

export interface ListaEnPantalla {
  lista: ListaDeTicketsDeSoporte | null
  error: string | null
  recargar: () => void
}

/** La lista, siempre la del ultimo filtro, y al dia con cada aviso. */
export function useTickets(base: BaseDeSoporte, filtros: Record<string, string | number>): ListaEnPantalla {
  const [estado, setEstado] = useState<{ clave: string; lista: ListaDeTicketsDeSoporte | null; error: string | null }>({ clave: '', lista: null, error: null })
  const clave = JSON.stringify(filtros)
  const vuelta = useRef(0)

  const leer = useCallback(async () => {
    const mia = ++vuelta.current
    try {
      const lista = await pedirTickets(base, JSON.parse(clave) as Record<string, string | number>)
      if (mia === vuelta.current) setEstado({ clave, lista, error: null })
    } catch (falla) {
      if (mia !== vuelta.current) return
      setEstado((previo) => ({ clave, lista: previo.clave === clave ? previo.lista : null, error: mensajeDeError(falla) ?? 'Vuelve a intentarlo en un momento.' }))
    }
  }, [base, clave])

  useEffect(() => {
    void leer()
    const soltar = alCambiarElSoporte(() => void leer())
    const reloj = setInterval(() => aLaVista() && void leer(), MS_ENTRE_PREGUNTAS)
    return () => {
      vuelta.current += 1
      soltar()
      clearInterval(reloj)
    }
  }, [leer])

  // Mientras llega lo de otro filtro se deja la lista de antes: no parpadea.
  return { lista: estado.lista, error: estado.error, recargar: () => void leer() }
}

export interface TicketEnPantalla {
  detalle: DetalleDelTicket | null
  error: string | null
  recargar: () => void
  /** Lo que devolvio una accion ya es lo ultimo: no hace falta releer. */
  poner: (detalle: DetalleDelTicket) => void
}

export function useTicket(base: BaseDeSoporte, id: string): TicketEnPantalla {
  const [detalle, setDetalle] = useState<DetalleDelTicket | null>(null)
  const [error, setError] = useState<string | null>(null)
  const vuelta = useRef(0)

  const leido = useCallback(
    (nuevo: DetalleDelTicket) => {
      if (!nuevo.ticket.unread || !aLaVista()) return
      void marcarLeido(base, id)
        .then(() => avisarSoporteCambiado({ ticketId: id, cambio: 'read' }))
        .catch(() => {})
    },
    [base, id],
  )

  const leer = useCallback(async () => {
    const mia = ++vuelta.current
    try {
      const nuevo = await pedirTicket(base, id)
      if (mia !== vuelta.current) return
      setDetalle(nuevo)
      setError(null)
      leido(nuevo)
    } catch (falla) {
      if (mia !== vuelta.current) return
      setError(falla instanceof ErrorApi && falla.status === 404 ? 'Este ticket no existe o no es de tu cuenta.' : (mensajeDeError(falla) ?? 'Vuelve a intentarlo en un momento.'))
    }
  }, [base, id, leido])

  useEffect(() => {
    void leer()
    const soltar = alCambiarElSoporte((aviso) => {
      if (aviso.cambio !== 'read' && (aviso.ticketId === null || aviso.ticketId === id)) void leer()
    })
    const soltarSenal = alLlegarSenalDeSoporte((senal) => {
      if (senal.tipo !== 'presencia') return
      setDetalle((previo) => (previo?.other.person === senal.persona ? { ...previo, other: { ...previo.other, online: senal.enLinea } } : previo))
    })
    const alVolver = () => aLaVista() && void leer()
    const reloj = setInterval(alVolver, MS_ENTRE_PREGUNTAS)
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      vuelta.current += 1
      soltar()
      soltarSenal()
      clearInterval(reloj)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [leer, id])

  const poner = useCallback((nuevo: DetalleDelTicket) => {
    vuelta.current += 1
    setDetalle(nuevo)
    setError(null)
  }, [])

  return { detalle, error, recargar: () => void leer(), poner }
}

/** Quien escribe avisa cada tres segundos: el doble sin avisos es que paro. */
const MS_ESCRIBIENDO = 6_000

/** Los tickets en que el otro lado escribe ahora. `alLlegar`: el cambio que trae su mensaje. */
export function useEscribiendo(alLlegar: 'asked' | 'answered'): ReadonlySet<string> {
  const [tickets, setTickets] = useState<ReadonlySet<string>>(new Set())
  useEffect(() => {
    const relojes = new Map<string, ReturnType<typeof setTimeout>>()
    const dejar = (id: string) => {
      clearTimeout(relojes.get(id))
      if (relojes.delete(id)) setTickets(new Set(relojes.keys()))
    }
    const soltarSenal = alLlegarSenalDeSoporte((senal) => {
      if (senal.tipo !== 'escribiendo') return
      const { ticketId } = senal
      const yaEstaba = relojes.has(ticketId)
      clearTimeout(relojes.get(ticketId))
      relojes.set(
        ticketId,
        setTimeout(() => dejar(ticketId), MS_ESCRIBIENDO),
      )
      if (!yaEstaba) setTickets(new Set(relojes.keys()))
    })
    const soltar = alCambiarElSoporte(({ ticketId, cambio }) => {
      if (ticketId && (cambio === alLlegar || cambio === 'closed')) dejar(ticketId)
    })
    return () => {
      soltarSenal()
      soltar()
      relojes.forEach((reloj) => clearTimeout(reloj))
    }
  }, [alLlegar])
  return tickets
}

/** La hora de ahora, al minuto: «hoy», «ayer», «mañana» no se quedan viejos. */
export function useAhora(): Date {
  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => {
    const reloj = setInterval(() => setAhora(new Date()), 60_000)
    return () => clearInterval(reloj)
  }, [])
  return ahora
}

/** Cuanto hay por encima de la bandeja: con eso ocupa el alto que queda, sea cual sea el marco. */
export function useAltoQueQueda(caja: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const elemento = caja.current
    if (!elemento) return
    const medir = () => elemento.style.setProperty('--soporte-arriba', `${Math.round(elemento.getBoundingClientRect().top + window.scrollY)}px`)
    medir()
    const vigia = new ResizeObserver(medir)
    vigia.observe(document.body)
    return () => vigia.disconnect()
  }, [caja])
}
