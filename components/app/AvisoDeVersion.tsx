'use client'

/**
 * "Hay una actualizacion del sistema." (ver `lib/version/reglas-version.ts`).
 *
 * Pregunta la version al reabrir el canal en vivo (tras subir una version el
 * servidor se reinicia y todas las pantallas reconectan), al volver al primer
 * plano y al volver la red. Sin sondeo periodico: todo el hospital sale por
 * una sola IP. Cada pantalla espera unos segundos al azar antes de preguntar,
 * para que las ~20 que reconectan juntas no lleguen en la misma rafaga.
 *
 * Televisor: se recarga solo cuando lleva un rato sin anunciar un llamado.
 * Consultorio y demas funcionarios: franja con "Actualizar", y se recarga solo
 * en cuanto la pantalla queda quieta (`sePuedeRecargarSola`). Revisarlo es
 * local, en el navegador: no le pregunta nada al servidor.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { pedir } from '@/lib/api/cliente'
import { VERSION_DEL_SISTEMA } from '@/lib/version/version-del-sistema'
import {
  debeRecargarElTelevisor,
  hayVersionNueva,
  MS_QUIETUD_DEL_TELEVISOR,
  sePuedeRecargarSola,
  textoDelAviso,
  tipoDePantalla,
  type TipoDePantalla,
} from '@/lib/version/reglas-version'
import { leerEstadoDeLaPantalla, mirarLaPantalla } from '@/lib/version/estado-de-la-pantalla'
import { alAbrirseElCanal, alCambiarLaAtencion, hayPacienteEnAtencion, hayPeticionEnCurso, msDesdeElUltimoAnuncio } from '@/lib/version/actividad'

const respuestaSchema = z.object({ version: z.string() })
const MS_DISPERSION = 5_000
const MS_REVISAR_QUIETUD = 2_000

async function versionDelServidor(): Promise<string | null> {
  try {
    const leida = respuestaSchema.safeParse(await pedir<unknown>('/api/version', { cache: 'no-store', sinRedirigirAlLogin: true }))
    return leida.success ? leida.data.version : null
  } catch {
    return null
  }
}

function recargarCuandoEsteQuieto() {
  if (debeRecargarElTelevisor({ hayNueva: true, msDesdeElUltimoAnuncio: msDesdeElUltimoAnuncio(), peticionEnCurso: hayPeticionEnCurso() })) {
    window.location.reload()
    return
  }
  window.setTimeout(recargarCuandoEsteQuieto, MS_QUIETUD_DEL_TELEVISOR)
}

/** Recarga la pantalla del funcionario apenas este quieta; mientras, la franja. */
function useRecargaAlQuedarQuieta(tipo: TipoDePantalla, hayNueva: boolean) {
  useEffect(() => (tipo === 'televisor' ? undefined : mirarLaPantalla()), [tipo])
  useEffect(() => {
    if (!hayNueva || tipo === 'televisor') return
    const revision = window.setInterval(() => {
      if (sePuedeRecargarSola(tipo, leerEstadoDeLaPantalla())) window.location.reload()
    }, MS_REVISAR_QUIETUD)
    return () => window.clearInterval(revision)
  }, [tipo, hayNueva])
}

/** Escucha los momentos de preguntar y avisa (una vez) si hay version nueva. */
function useVersionNueva(alHaberNueva: () => void) {
  const avisado = useRef(false)
  const comprobar = useCallback(() => {
    if (avisado.current || !VERSION_DEL_SISTEMA) return
    window.setTimeout(async () => {
      if (avisado.current || !hayVersionNueva(VERSION_DEL_SISTEMA, await versionDelServidor())) return
      avisado.current = true
      alHaberNueva()
    }, Math.random() * MS_DISPERSION)
  }, [alHaberNueva])

  useEffect(() => {
    const alVolver = () => document.visibilityState === 'visible' && comprobar()
    const soltarCanal = alAbrirseElCanal(comprobar)
    document.addEventListener('visibilitychange', alVolver)
    window.addEventListener('online', comprobar)
    return () => {
      soltarCanal()
      document.removeEventListener('visibilitychange', alVolver)
      window.removeEventListener('online', comprobar)
    }
  }, [comprobar])
}

export default function AvisoDeVersion() {
  const tipo = tipoDePantalla(usePathname() ?? '')
  const esTelevisor = tipo === 'televisor'
  const [hayNueva, setHayNueva] = useState(false)
  const [conPaciente, setConPaciente] = useState(false)
  const alHaberNueva = useCallback(() => (esTelevisor ? recargarCuandoEsteQuieto() : setHayNueva(true)), [esTelevisor])
  useVersionNueva(alHaberNueva)
  useRecargaAlQuedarQuieta(tipo, hayNueva)
  useEffect(() => alCambiarLaAtencion(() => setConPaciente(hayPacienteEnAtencion())), [])

  if (!hayNueva || esTelevisor) return null
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-[60] flex flex-wrap items-center justify-center gap-3 bg-brand-900 px-4 py-2 text-sm font-semibold text-white">
      <span>{textoDelAviso({ conPacienteEnAtencion: conPaciente || hayPacienteEnAtencion() })}</span>
      <Button size="sm" variant="secondary" onClick={() => window.location.reload()}>
        Actualizar
      </Button>
    </div>
  )
}
