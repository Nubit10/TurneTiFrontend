'use client'

/**
 * Ajustes > Voz del llamado: como se dice cada consultorio. Un numero solo va
 * en la frase del ala; un texto se dice tal cual ("consultorio ruta materna").
 * Solo cambia la voz: el TV sigue mostrando el numero. Las reglas viven en
 * `lib/turnos/ajustes-de-voz.ts` y `voz-del-llamado.ts`.
 */
import { useCallback, useEffect, useState } from 'react'
import { DoorOpen } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Loader'
import SeccionPlegable from '@/components/ui/SeccionPlegable'
import { Entrada } from '@/components/admin/Campos'
import { pedir } from '@/lib/api/cliente'
import {
  conConsultorioDicho,
  consultoriosParaLaVoz,
  destinoDeHoy,
  vistaPreviaDelConsultorio,
  type ConsultorioParaLaVoz,
} from '@/lib/turnos/ajustes-de-voz'
import { LARGO_MAXIMO_DEL_CONSULTORIO_DICHO, type VozDelLlamado } from '@/lib/turnos/voz-del-llamado'
import type { Modulo, Servicio } from '@/lib/turnos/types'
import { BotonEscuchar } from './BotonEscuchar'
import { ejemploDelConsultorio } from './escuchar-voz'

type Carga = { estado: 'cargando' } | { estado: 'error' } | { estado: 'listo'; consultorios: ConsultorioParaLaVoz[] }

async function pedirConsultorios(): Promise<ConsultorioParaLaVoz[]> {
  const [{ servicios }, { modulos }] = await Promise.all([
    pedir<{ servicios: Servicio[] }>('/api/turnos/servicios'),
    pedir<{ modulos: Modulo[] }>('/api/turnos/modulos'),
  ])
  return consultoriosParaLaVoz(modulos, servicios)
}

function useConsultoriosParaLaVoz() {
  const [carga, setCarga] = useState<Carga>({ estado: 'cargando' })
  const cargar = useCallback(() => {
    setCarga({ estado: 'cargando' })
    pedirConsultorios().then(
      (consultorios) => setCarga({ estado: 'listo', consultorios }),
      () => setCarga({ estado: 'error' }),
    )
  }, [])
  useEffect(cargar, [cargar])
  return { carga, reintentar: cargar }
}

type ConsultoriosDichosProps = { voz: VozDelLlamado; cambiar: (voz: VozDelLlamado) => void }

export function ConsultoriosDichos({ voz, cambiar }: ConsultoriosDichosProps) {
  const { carga, reintentar } = useConsultoriosParaLaVoz()
  const configurados = Object.keys(voz.consultorioDicho ?? {}).length
  return (
    <SeccionPlegable
      titulo="Cómo se dice cada consultorio"
      detalle={configurados ? `${configurados} con texto propio` : 'Lo que escribas se dice tal cual, por ejemplo «consultorio ruta materna». Vacío, como siempre.'}
    >
      <ContenidoDeLaCarga carga={carga} reintentar={reintentar} voz={voz} cambiar={cambiar} />
    </SeccionPlegable>
  )
}

function ContenidoDeLaCarga({ carga, reintentar, ...props }: ConsultoriosDichosProps & { carga: Carga; reintentar: () => void }) {
  if (carga.estado === 'cargando') return <ListaCargando />
  if (carga.estado === 'error') return <ErrorAlCargar reintentar={reintentar} />
  if (carga.consultorios.length === 0) {
    return <EmptyState icon={DoorOpen} title="No hay consultorios activos" description="Cuando haya consultorios activos, aquí se elige cómo se dice cada uno." />
  }
  return <ListaDeConsultorios consultorios={carga.consultorios} {...props} />
}

function ListaCargando() {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Cargando consultorios">
      <Skeleton className="h-14" />
      <Skeleton className="h-14" />
      <Skeleton className="h-14" />
    </div>
  )
}

function ErrorAlCargar({ reintentar }: { reintentar: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
      <p className="text-sm text-slate-700">No se pudieron cargar los consultorios. Revisa la conexión e intenta de nuevo.</p>
      <Button variant="secondary" size="sm" onClick={reintentar}>
        Reintentar
      </Button>
    </div>
  )
}

function ListaDeConsultorios({ consultorios, voz, cambiar }: ConsultoriosDichosProps & { consultorios: ConsultorioParaLaVoz[] }) {
  return (
    <div className="space-y-3">
      <p className="text-xs leading-5 text-slate-500">
        Lo que escribas es lo que se dice después del nombre. Un número solo («7») suena «consultorio número 7»; un texto se dice
        tal cual: «consultorio ruta materna». Vacío, como siempre. Solo cambia la voz; el TV no cambia. Hasta {LARGO_MAXIMO_DEL_CONSULTORIO_DICHO} caracteres.
      </p>
      <ul className="space-y-2">
        {consultorios.map((consultorio) => (
          <FilaDelConsultorio key={consultorio.moduloId} consultorio={consultorio} voz={voz} cambiar={cambiar} />
        ))}
      </ul>
    </div>
  )
}

function FilaDelConsultorio({ consultorio, voz, cambiar }: ConsultoriosDichosProps & { consultorio: ConsultorioParaLaVoz }) {
  const idCampo = `consultorio-dicho-${consultorio.moduloId}`
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
      <div className="min-w-[10rem] flex-1">
        <p className="text-sm font-semibold text-slate-800">{consultorio.rotulo}</p>
        <p className="text-xs text-slate-500">{consultorio.detalle}</p>
      </div>
      <div className="min-w-[12rem] flex-[2]">
        <label htmlFor={idCampo} className="mb-1 block text-xs font-medium text-slate-600">
          Se dice
        </label>
        <Entrada
          id={idCampo}
          type="text"
          value={voz.consultorioDicho?.[consultorio.moduloId] ?? ''}
          maxLength={LARGO_MAXIMO_DEL_CONSULTORIO_DICHO}
          placeholder={destinoDeHoy(voz, consultorio)}
          onChange={(e) => cambiar(conConsultorioDicho(voz, consultorio.moduloId, e.target.value))}
        />
      </div>
      <BotonEscuchar voz={voz} ejemplo={ejemploDelConsultorio(voz, consultorio)} nombre={`${consultorio.rotulo} (${consultorio.detalle})`} />
      {/* La frase entera a la vista: se puede revisar sin la voz del servidor instalada (en local, por ejemplo). */}
      <p className="w-full text-xs text-slate-500">
        <span className="font-medium">Se oirá: </span>«{vistaPreviaDelConsultorio(voz, consultorio)}»
      </p>
    </li>
  )
}
