'use client'

/**
 * Cartelera o PIN, segun el televisor este vinculado.
 *
 * Se arranca SIEMPRE por la cartelera: si el televisor ya tiene su sesion (el
 * caso de todos los dias), pinta los turnos sin pasar por ninguna portada. Solo
 * si el servidor no lo reconoce —nunca se vinculo, o lo desvincularon— se
 * muestra la entrada del PIN.
 *
 * Con un PIN de DEMOSTRACION la cartelera es la del hospital de demostracion, y
 * la sesion vive solo en este estado: al recargar o reabrir la app se pierde y
 * se arranca otra vez por la cartelera real, que sin cookie pide el PIN.
 *
 * Con la SESION de la cuenta de demostracion abierta en este navegador, el
 * servidor sirve la cartelera de demostracion por las mismas rutas, sin PIN (y
 * gana a la cookie de un televisor real; ver `sesionDeTelevisor`). La foto
 * llega marcada como demostracion: la franja sale y no se guarda para sin red.
 */
import { useCallback, useState } from 'react'
import PantallaEnVivo from '@/app/pantalla/PantallaEnVivo'
import { rutasDelTelevisor } from '@/lib/pantallas/forma'
import IngresoConPin from './IngresoConPin'
import { useSalidaDeDemostracion } from './useSalidaDeDemostracion'

type Fase = { tipo: 'cartelera' } | { tipo: 'pin' } | { tipo: 'demostracion'; sesion: string }

export default function TvCliente() {
  const [fase, setFase] = useState<Fase>({ tipo: 'cartelera' })
  const pedirPin = useCallback(() => setFase({ tipo: 'pin' }), [])
  const alIngresar = useCallback(
    (sesion: string | null) => setFase(sesion ? { tipo: 'demostracion', sesion } : { tipo: 'cartelera' }),
    [],
  )
  const sesionDemostracion = fase.tipo === 'demostracion' ? fase.sesion : null
  const salirDeDemostracion = useSalidaDeDemostracion(sesionDemostracion, pedirPin)

  if (fase.tipo === 'pin') return <IngresoConPin alIngresar={alIngresar} />

  const rutas = rutasDelTelevisor(sesionDemostracion)
  return (
    <PantallaEnVivo
      key={rutas.canal}
      rutaEstado={rutas.estado}
      cabecerasEstado={rutas.cabecerasEstado}
      rutaCanal={rutas.canal}
      alQuedarSinSesion={pedirPin}
      alSalirDeDemostracion={sesionDemostracion ? salirDeDemostracion : undefined}
      // Solo la sala real guarda su cartelera para arrancar sin red: nunca la demostracion.
      recordarSinRed={!sesionDemostracion}
    />
  )
}
