'use client'

/**
 * Cartelera o PIN, segun el televisor este vinculado (SPEC-23).
 *
 * Se arranca SIEMPRE por la cartelera: si el televisor ya esta vinculado (el
 * caso de todos los dias), pinta los turnos sin pasar por ninguna portada. La
 * foto sale de `/api/screens/board` y el canal de `/api/screens/stream`; el
 * token del televisor lo pone `proxy.ts` desde su cookie.
 *
 * Vuelve al PIN si el servidor no lo reconoce (401: nunca se vinculo, o lo
 * desvincularon) o si el canal avisa `screen.unlinked`. Entonces se borra la
 * cookie (`DELETE /api/screens/link`). Cualquier otro fallo (red, 5xx, canal
 * lleno) NO lo desvincula: sigue con la ultima cartelera y reintenta.
 */
import { useCallback, useState } from 'react'
import PantallaEnVivo from '@/app/pantalla/PantallaEnVivo'
import { leerFotoDelBackend } from '@/app/pantalla/leer-foto'
import { RUTA_CANAL_DEL_TELEVISOR, RUTA_FOTO_DEL_TELEVISOR, RUTA_VINCULAR_TELEVISOR, rutaAudioDelTelevisor } from '@/lib/contratos/televisores'
import { ContextoFuenteDelLogo, olvidarLogoLeido, type FuenteDelLogo } from '@/components/brand/useLogoDelNegocio'
import IngresoConPin from './IngresoConPin'

/** La cartelera del televisor pinta el logo de `GET /api/screens/brand` (SPEC-29). */
const LOGO_DEL_TELEVISOR: FuenteDelLogo = { tipo: 'televisor' }

type Fase = 'cartelera' | 'pin'

export default function TvCliente({ codigoPorDefecto }: { codigoPorDefecto: string }) {
  const [fase, setFase] = useState<Fase>('cartelera')
  const pedirPin = useCallback(() => {
    void fetch(RUTA_VINCULAR_TELEVISOR, { method: 'DELETE', credentials: 'same-origin' }).catch(() => {})
    setFase('pin')
  }, [])
  const alVincular = useCallback(() => {
    // Recien vinculado (quiza a otro negocio): el logo se vuelve a pedir con el token nuevo.
    olvidarLogoLeido()
    setFase('cartelera')
  }, [])

  if (fase === 'pin') return <IngresoConPin codigoPorDefecto={codigoPorDefecto} alVincular={alVincular} />

  return (
    <ContextoFuenteDelLogo.Provider value={LOGO_DEL_TELEVISOR}>
    <PantallaEnVivo
      rutaEstado={RUTA_FOTO_DEL_TELEVISOR}
      rutaCanal={RUTA_CANAL_DEL_TELEVISOR}
      leerFoto={leerFotoDelBackend}
      canalDelBackend
      alQuedarSinSesion={pedirPin}
      recordarSinRed
      rutaDelAudio={rutaAudioDelTelevisor}
    />
    </ContextoFuenteDelLogo.Provider>
  )
}
