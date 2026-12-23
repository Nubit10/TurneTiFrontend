'use client'

/**
 * Cartelera o codigo de vinculacion, segun el televisor este vinculado
 * (SPEC-23; desde SPEC-40, el codigo de 6 digitos con QR).
 *
 * Se arranca SIEMPRE por la cartelera: si el televisor ya esta vinculado (el
 * caso de todos los dias), pinta los turnos sin pasar por ninguna portada. La
 * foto sale de `/api/screens/board` y el canal de `/api/screens/stream`; el
 * token del televisor lo pone `proxy.ts` desde su cookie.
 *
 * Vuelve al codigo si el servidor no lo reconoce (401: nunca se vinculo, o lo
 * desvincularon) o si el canal avisa `screen.unlinked`. Entonces se borra la
 * cookie (`DELETE /api/screens/link`). Cualquier otro fallo (red, 5xx, canal
 * lleno) NO lo desvincula: sigue con la ultima cartelera y reintenta.
 */
import { useCallback, useEffect, useState } from 'react'
import PantallaEnVivo from '@/app/pantalla/PantallaEnVivo'
import { leerFotoDelTelevisor } from '@/app/pantalla/leer-foto'
import { RUTA_CANAL_DEL_TELEVISOR, RUTA_FOTO_DEL_TELEVISOR, RUTA_VINCULAR_TELEVISOR, rutaAudioDelTelevisor } from '@/lib/contratos/televisores'
import { ContextoFuenteDelLogo, olvidarLogoLeido, type FuenteDelLogo } from '@/components/brand/useLogoDelNegocio'
import type { TelevisorRecienVinculado } from '@/lib/pantallas/vinculacion'
import { useTelevisorFijo } from './useTelevisorFijo'
import VinculacionConCodigo, { CargandoLaCartelera } from './VinculacionConCodigo'

/**
 * Recien vinculado, la carga ("Conectado como…") se ve este tiempo y luego se
 * desvanece en `MS_DESVANECER`. La cartelera ya se esta armando debajo.
 */
const MS_CARGANDO = 2800
const MS_DESVANECER = 500

/** La cartelera del televisor pinta el logo de `GET /api/screens/brand` (SPEC-29). */
const LOGO_DEL_TELEVISOR: FuenteDelLogo = { tipo: 'televisor' }

type Fase = 'cartelera' | 'codigo'

export default function TvCliente() {
  useTelevisorFijo()
  const [fase, setFase] = useState<Fase>('cartelera')
  const pedirCodigo = useCallback(() => {
    void fetch(RUTA_VINCULAR_TELEVISOR, { method: 'DELETE', credentials: 'same-origin' }).catch(() => {})
    setFase('codigo')
  }, [])
  const [recienVinculado, setRecienVinculado] = useState<TelevisorRecienVinculado | null>(null)
  const [saliendo, setSaliendo] = useState(false)
  const alVincular = useCallback((televisor: TelevisorRecienVinculado) => {
    // Recien vinculado (quiza a otro negocio): el logo se vuelve a pedir con el token nuevo.
    olvidarLogoLeido()
    setRecienVinculado(televisor)
    setSaliendo(false)
    setFase('cartelera')
  }, [])

  useEffect(() => {
    if (!recienVinculado) return
    const desvanecer = setTimeout(() => setSaliendo(true), MS_CARGANDO)
    const quitar = setTimeout(() => setRecienVinculado(null), MS_CARGANDO + MS_DESVANECER)
    return () => {
      clearTimeout(desvanecer)
      clearTimeout(quitar)
    }
  }, [recienVinculado])

  if (fase === 'codigo') return <VinculacionConCodigo alVincular={alVincular} />

  return (
    <ContextoFuenteDelLogo.Provider value={LOGO_DEL_TELEVISOR}>
    <PantallaEnVivo
      rutaEstado={RUTA_FOTO_DEL_TELEVISOR}
      rutaCanal={RUTA_CANAL_DEL_TELEVISOR}
      leerFoto={leerFotoDelTelevisor}
      canalDelBackend
      alQuedarSinSesion={pedirCodigo}
      recordarSinRed
      rutaDelAudio={rutaAudioDelTelevisor}
    />
    {recienVinculado ? <CargandoLaCartelera televisor={recienVinculado} saliendo={saliendo} duracion={MS_CARGANDO} /> : null}
    </ContextoFuenteDelLogo.Provider>
  )
}
