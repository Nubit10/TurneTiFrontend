'use client'

/**
 * Si suena un llamado (campana o voz) en este televisor, para que el VIDEO de
 * la sala baje el volumen al 20 % mientras tanto (SPEC-34).
 *
 * Dos fuentes: cada llamado abre una ventana corta (la campana no avisa al
 * terminar) y cada locucion de la voz cuenta mientras dura. Sin React: la voz
 * y la pantalla solo avisan; el video se suscribe con `useLlamadoSonando`.
 */
import { useEffect, useState } from 'react'

let locuciones = 0
let ventanaHasta = 0
let temporizador: ReturnType<typeof setTimeout> | null = null
const oyentes = new Set<(sonando: boolean) => void>()

const sonando = () => locuciones > 0 || Date.now() < ventanaHasta

function avisar() {
  const ahora = sonando()
  for (const oyente of oyentes) oyente(ahora)
}

/** Un llamado acaba de llegar: cuenta como sonando `ms` (la campana y la espera de la voz). */
export function avisarLlamadoSonando(ms = 6000) {
  ventanaHasta = Math.max(ventanaHasta, Date.now() + ms)
  if (temporizador) clearTimeout(temporizador)
  temporizador = setTimeout(() => {
    temporizador = null
    avisar()
  }, ventanaHasta - Date.now() + 10)
  avisar()
}

/** Envuelve una locucion: cuenta como sonando hasta que termina (bien o mal). */
export async function mientrasSuena<T>(locucion: () => Promise<T>): Promise<T> {
  locuciones++
  avisar()
  try {
    return await locucion()
  } finally {
    locuciones = Math.max(0, locuciones - 1)
    avisar()
  }
}

export function useLlamadoSonando(): boolean {
  const [valor, setValor] = useState(false)
  useEffect(() => {
    oyentes.add(setValor)
    setValor(sonando())
    return () => {
      oyentes.delete(setValor)
    }
  }, [])
  return valor
}
