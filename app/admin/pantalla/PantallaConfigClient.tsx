'use client'

import { Slider } from '@/components/ui/slider'
/**
 * La pantalla de la sala y el volumen del llamado (requerimiento secciones 6.1
 * y 11). Se usa en dos lugares con el MISMO componente: la pestana "Sala de
 * espera" de la ventana de pantallas de Ajustes (administrador) y la ruta
 * `/admin/pantalla`, que queda para el operador al que se le dio esta seccion
 * sin Ajustes (solo volumen; el fondo se lo descarta el servidor).
 *
 * Lo que se configura de vez en cuando —si suena el llamado, la entrada de los
 * medicos y los horarios— esta en "Ajustes" (`app/admin/ajustes`), que es solo
 * del administrador. Las dos guardan la MISMA configuracion, con su marca de
 * version: si alguien cambia una mientras otro tiene abierta la otra, el
 * segundo en guardar recibe el aviso de que cambio, en vez de pisarla.
 */

import { useEffect, useState } from 'react'
import { ArrowSquareOut, MonitorPlay, SpeakerHigh } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { Campo } from '@/components/admin/Campos'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { sonarCampana } from '@/lib/turnos/anuncio'
import { nombreDeSeccion } from '@/lib/permissions/nombres-secciones'
import type { ConfiguracionGuardada } from '@/lib/turnos/types'
import ElegirFondo from './ElegirFondo'

type Props = {
  /** Solo quien entra a Ajustes; a los demas el servidor les descarta el fondo. */
  puedeCambiarFondo: boolean
  /** Para que Ajustes adopte la version nueva y su siguiente guardado no choque con esta. */
  alGuardar?: (configuracion: ConfiguracionGuardada) => void
}

export default function PantallaConfigClient({ puedeCambiarFondo, alGuardar }: Props) {
  const [configuracion, setConfiguracion] = useState<ConfiguracionGuardada | null>(null)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    pedir<{ configuracion: ConfiguracionGuardada }>('/api/turnos/configuracion')
      .then((data) => setConfiguracion(data.configuracion))
      .catch((error) => toast.error('No se pudo cargar la configuracion', mensajeDeError(error)))
  }, [])

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault()
    if (!configuracion) return

    setGuardando(true)
    try {
      // El volumen, el fondo y la version: es lo unico que se cambia aqui (el
      // fondo solo lo guarda el administrador; ver `cambiosPermitidos`). La
      // respuesta trae la configuracion con su marca nueva y se adopta, para que
      // el siguiente guardado no parezca el de una version vieja.
      const guardada = await pedir<{ configuracion: ConfiguracionGuardada }>('/api/turnos/configuracion', {
        method: 'PUT',
        body: JSON.stringify({
          actualizadoEn: configuracion.actualizadoEn,
          volumen: configuracion.volumen,
          ...(puedeCambiarFondo ? { fondoPantalla: configuracion.fondoPantalla } : {}),
        }),
      })
      setConfiguracion(guardada.configuracion)
      alGuardar?.(guardada.configuracion)
      toast.success('Configuracion guardada', 'La pantalla toma los cambios en su proximo llamado.')
    } catch (error) {
      toast.error('No se pudo guardar', mensajeDeError(error))
    } finally {
      setGuardando(false)
    }
  }

  if (!configuracion) {
    return (
      <div className="grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start" aria-busy="true" aria-label="Cargando configuracion">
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
            Los televisores de la sala usan la app Turnos TV, que abre esta direccion y se vincula con el PIN de
            {nombreDeSeccion('/admin/pantallas', configuracion.nombresSecciones)} (en{' '}
            {nombreDeSeccion('/admin/ajustes', configuracion.nombresSecciones)}). Aqui puedes ver la misma cartelera en otra pestana, con tu sesion: sin sesion no
            muestra nada, porque lleva nombres de pacientes.
          </p>
          <p className="rounded-xl bg-slate-100 px-4 py-3 font-mono text-sm text-slate-700">/tv</p>
          <Link href="/pantalla" target="_blank" rel="noopener">
            <Button variant="secondary" size="sm">
              <MonitorPlay size={17} weight="bold" />
              Abrir en otra pestana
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
                El sonido del llamado esta apagado. Se enciende en{' '}
                <Link href="/admin/ajustes" className="font-semibold underline">
                  Ajustes
                </Link>
                .
              </p>
            )}
            <Campo etiqueta={`Volumen (${Math.round(configuracion.volumen * 100)}%)`}>
              <Slider
                min={0}
                max={100}
                paso={5}
                valor={Math.round(configuracion.volumen * 100)}
                alCambiar={(valor) => {
                  const volumen = valor / 100
                  setConfiguracion((previa) => (previa ? { ...previa, volumen } : previa))
                }}
                disabled={!configuracion.audioActivo}
                aria-label="Volumen del llamado"
              />
            </Campo>
            <div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => sonarCampana(configuracion.volumen)}
                disabled={!configuracion.audioActivo}
              >
                <SpeakerHigh size={17} weight="bold" />
                Probar sonido
              </Button>
            </div>
          </CardContent>
        </Card>

        {puedeCambiarFondo ? (
          <div className="mt-6">
            <ElegirFondo
              valor={configuracion.fondoPantalla}
              alCambiar={(fondoPantalla) =>
                setConfiguracion((previa) => (previa ? { ...previa, fondoPantalla } : previa))
              }
            />
          </div>
        ) : null}

        <div className="mt-5 flex justify-end">
          <Button type="submit" loading={guardando}>
            Guardar configuracion
          </Button>
        </div>
      </form>
    </div>
  )
}
