'use client'

import { Slider } from '@/components/ui/slider'
/**
 * La pantalla de la sala y el volumen del llamado (requerimiento secciones 6.1
 * y 11). Se usa en dos lugares con el MISMO componente: la pestana "Sala de
 * espera" de la ventana de pantallas de Ajustes (administrador) y la ruta
 * `/admin/pantalla`, que queda para el operador al que se le dio esta seccion
 * sin Ajustes (solo volumen: el Backend ignora los demas campos de quien
 * solo tiene la seccion `display`).
 *
 * Lo que se configura de vez en cuando —si suena el llamado, la entrada de los
 * medicos y los horarios— esta en "Ajustes" (`app/admin/ajustes`), que es solo
 * del administrador. Las dos guardan la MISMA configuracion, con su marca de
 * version: si alguien cambia una mientras otro tiene abierta la otra, el
 * segundo en guardar recibe el aviso de que cambio, en vez de pisarla.
 */

import { useState } from 'react'
import { ArrowSquareOut, MonitorPlay, SpeakerHigh } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { Campo } from '@/components/admin/Campos'
import { mensajeDeError } from '@/lib/api/cliente'
import { sonarCampana } from '@/lib/turnos/anuncio'
import { nombreDeSeccion } from '@/lib/permissions/nombres-secciones'
import type { AjustesDelNegocio } from '@/lib/ajustes-del-negocio/backend'
import { useAjustesDelNegocio } from '@/app/admin/ajustes/useAjustesDelNegocio'

type Props = {
  /** Solo quien entra a Ajustes: se le dice donde se elige el fondo (SPEC-22). */
  puedeCambiarFondo: boolean
  /** Para que Ajustes adopte la version nueva y su siguiente guardado no choque con esta. */
  alGuardar?: (configuracion: AjustesDelNegocio) => void
}

export default function PantallaConfigClient({ puedeCambiarFondo, alGuardar }: Props) {
  // Ajustes del negocio en el Backend (`/api/settings`); aqui solo se cambia el volumen.
  const { ajustes: configuracion, guardar: guardarEnElBackend } = useAjustesDelNegocio()
  /** El volumen elegido y aun sin guardar; `null` = el guardado. */
  const [volumenElegido, setVolumenElegido] = useState<number | null>(null)
  const [guardando, setGuardando] = useState(false)
  const volumen = volumenElegido ?? configuracion?.volumen ?? 1

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault()
    if (!configuracion) return

    setGuardando(true)
    try {
      // Solo `{ version, volume }`: es lo unico que puede cambiar quien tiene
      // la seccion `display`. La respuesta trae la version nueva y se adopta.
      const resultado = await guardarEnElBackend({ volumen })
      setVolumenElegido(null)
      if (resultado === 'conflicto') return
      alGuardar?.(resultado)
      toast.success('Volumen guardado', 'La pantalla toma el cambio en su próximo llamado.')
    } catch (error) {
      toast.error('No se pudo guardar', mensajeDeError(error))
    } finally {
      setGuardando(false)
    }
  }

  if (!configuracion) {
    return (
      <div className="grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start" aria-busy="true" aria-label="Cargando configuración">
        {[1, 2].map((campos, tarjeta) => (
          <Card key={tarjeta} padded={false}>
            <CardHeader>
              <Skeleton className="h-5 w-40" />
            </CardHeader>
            <CardContent className="space-y-4">
              {Array.from({ length: campos }).map((_, campo) => (
                <div key={campo}>
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="mt-2 h-11 w-full" />
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  return (
    // Dos columnas en pantallas anchas: lo que se configura a la izquierda y,
    // fijo a la derecha, como abrir la cartelera. En el celular, una debajo de
    // la otra y en el mismo orden de siempre.
    <div className="grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <Card padded={false} className="lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1">
        <CardHeader>
          <div>
            <CardTitle>Abrir la pantalla</CardTitle>
            <CardDescription>La cartelera de la sala de espera</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm leading-6 text-slate-600">
            Los televisores de la sala abren esta dirección y muestran un código; un administrador lo escribe en{' '}
            {nombreDeSeccion('/admin/pantallas', configuracion.nombresSecciones)} (en{' '}
            {nombreDeSeccion('/admin/ajustes', configuracion.nombresSecciones)}). Aquí puedes ver la misma cartelera en otra pestaña, con tu sesión: sin sesión no
            muestra nada, porque lleva nombres de pacientes.
          </p>
          <p className="rounded-xl bg-slate-100 px-4 py-3 font-mono text-sm text-slate-700">/tv</p>
          <Link href="/pantalla" target="_blank" rel="noopener">
            <Button variant="secondary" size="sm">
              <MonitorPlay size={17} weight="bold" />
              Abrir en otra pestaña
              <ArrowSquareOut size={15} />
            </Button>
          </Link>
        </CardContent>
      </Card>

      <form onSubmit={guardar} className="lg:col-start-1 lg:row-start-1">
        <Card padded={false}>
          <CardHeader>
            <div>
              <CardTitle>Volumen del llamado</CardTitle>
              <CardDescription>Que tan fuerte suena la campanita en el televisor</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {configuracion.audioActivo ? null : (
              <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
                El sonido del llamado está apagado. Se enciende en{' '}
                <Link href="/admin/ajustes" className="font-semibold underline">
                  Ajustes
                </Link>
                .
              </p>
            )}
            <Campo etiqueta={`Volumen (${Math.round(volumen * 100)}%)`}>
              <Slider
                min={0}
                max={100}
                paso={5}
                valor={Math.round(volumen * 100)}
                alCambiar={(valor) => setVolumenElegido(valor / 100)}
                disabled={!configuracion.audioActivo}
                aria-label="Volumen del llamado"
              />
            </Campo>
            <div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => sonarCampana(volumen)}
                disabled={!configuracion.audioActivo}
              >
                <SpeakerHigh size={17} weight="bold" />
                Probar sonido
              </Button>
            </div>
          </CardContent>
        </Card>

        {puedeCambiarFondo ? (
          <p className="mt-6 rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">
            El fondo de la pantalla se elige en Ajustes, en «Fondo de la cartelera».
          </p>
        ) : null}

        <div className="mt-5 flex justify-end">
          <Button type="submit" loading={guardando}>
            Guardar volumen
          </Button>
        </div>
      </form>
    </div>
  )
}
