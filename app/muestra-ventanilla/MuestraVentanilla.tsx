'use client'

import { useEffect, useState } from 'react'
import VentanillaClient from '@/app/operador/turnos-por-servicio/VentanillaClient'
import { instalarBackendDePrueba } from '@/components/modo-prueba/backend-de-prueba'

/** Fila de mentira de "Facturación": vive en memoria, se reinicia al recargar. */
const SERVICIO = { id: 'srv-fac', name: 'Facturación' }
const VENTANILLA = { id: 'ven-1', name: 'Ventanilla 1', number: 1 }

interface Turno {
  id: string
  patientName: string | null
  waitingMinutes: number
  timesCalled: number
  calledAt: string | null
}

/** Con uno largo y uno viejo sin nombre, para ver como caben. */
const NOMBRES = ['Juan Carlos Pérez Gómez', 'María Fernanda de la Hoz Montesdeoca', 'Luis Díaz', null, 'Rosa Elena Quintero']
let consecutivo = 8
let fila: Turno[] = [3, 4, 5, 6, 7].map((n, i) => ({
  id: `t-${n}`,
  patientName: NOMBRES[i],
  waitingMinutes: [31, 18, 12, 6, 2][i],
  timesCalled: 0,
  calledAt: null,
}))
let abierto: Turno | null = { id: 't-2', patientName: 'Ana María Pérez', waitingMinutes: 14, timesCalled: 1, calledAt: new Date(Date.now() - 3 * 60_000).toISOString() }

function json(cuerpo: unknown, status = 200) {
  return new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } })
}

function escritorio() {
  return { service: SERVICIO, office: VENTANILLA, waiting: fila, open: abierto }
}

function instalarVentanillaDePrueba() {
  const w = window as unknown as { __ventanillaDePrueba?: boolean }
  if (w.__ventanillaDePrueba) return
  w.__ventanillaDePrueba = true
  // Entrega un turno nuevo cada 25 s para ver la fila moverse.
  window.setInterval(() => {
    fila.forEach((t) => (t.waitingMinutes += 1))
    if (fila.length < 8) fila = [...fila, { id: `t-${consecutivo++}`, patientName: 'Pedro Martínez', waitingMinutes: 0, timesCalled: 0, calledAt: null }]
  }, 25_000)
  const anterior = window.fetch.bind(window)
  window.fetch = async (entrada, init) => {
    const url = new URL(typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url, window.location.origin)
    const ruta = url.pathname
    if (!ruta.startsWith('/api/counter')) return anterior(entrada, init)
    await new Promise((r) => setTimeout(r, 250))
    if (ruta === '/api/counter/options') return json([{ ...SERVICIO, waiting: fila.length, offices: [VENTANILLA] }])
    if (ruta === '/api/counter') return json(escritorio())
    if (ruta === '/api/counter/next') {
      const cerrado = abierto
      const siguiente = fila[0]
      if (!siguiente && !cerrado) return json({ message: 'No hay pacientes en espera.' }, 404)
      fila = fila.slice(1)
      abierto = siguiente ? { ...siguiente, timesCalled: 1, calledAt: new Date().toISOString() } : null
      return json({ ticket: abierto, closed: cerrado })
    }
    const m = ruta.match(/^\/api\/counter\/tickets\/([^/]+)\/(repeat|attended|absent)$/)
    if (m && abierto) {
      if (m[2] === 'repeat') {
        abierto = { ...abierto, timesCalled: abierto.timesCalled + 1, calledAt: new Date().toISOString() }
        return json({ ticket: abierto, alreadyApplied: false })
      }
      const cerrado = abierto
      abierto = null
      return json({ ticket: cerrado, alreadyApplied: false })
    }
    return json({ message: 'Ruta de prueba desconocida.' }, 404)
  }
}

// Antes que nada: el cascaron del panel tambien pide `/api/*` al montarse.
if (typeof window !== 'undefined') {
  instalarBackendDePrueba()
  instalarVentanillaDePrueba()
}

/** La Ventanilla con una fila simulada (se instala antes de montarla). */
export default function MuestraVentanilla() {
  const [listo, setListo] = useState(false)
  useEffect(() => {
    instalarBackendDePrueba()
    instalarVentanillaDePrueba()
    setListo(true)
  }, [])
  if (!listo) return null
  return <VentanillaClient />
}
