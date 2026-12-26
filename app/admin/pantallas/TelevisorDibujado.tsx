'use client'

/**
 * Un televisor dibujado como televisor (SPEC-34, rediseñado en SPEC-35): un
 * marco con bisel fino y patita, y dentro una vista previa CLARA de lo que
 * muestra: el encabezado, filas de turnos de ejemplo y la primera foto o el
 * primer video de su contenido. Nada de rectangulos negros.
 *
 * Debajo, en la tarjeta: nombre, estado ("En línea", "Sin conexión",
 * "Sin televisor vinculado") y, si aun no esta vinculado, el codigo de
 * vinculacion a la vista para escribirlo en el televisor.
 */
import { useEffect, useState } from 'react'
import { ImageSquare, Key, ListNumbers, Megaphone, PencilSimple, Play } from '@phosphor-icons/react'
import { imagenDelElemento } from '@/components/galeria/subida'
import { ESTILO_DEL_MEDIO, MedioCompleto } from '@/app/pantalla/MedioCompleto'
import { cn } from '@/lib/ui'
import type { ElementoDeGaleria } from '@/lib/galeria/backend'
import {
  CUADROS,
  SECCIONES,
  TEXTO_DEL_ESTADO,
  estadoDelAparato,
  haceCuanto,
  resumenDelDiseno,
  type ClaveDeSeccion,
  type ContenidoDelTelevisor,
  type DisenoDelTelevisor,
  type Region,
} from '@/lib/pantallas/diseno-del-televisor'
import { textoDeAparatos, type TelevisorDelPiso } from '@/lib/pantallas/salas-del-backend'

/** El color con que se reconoce cada seccion (borde, etiqueta y asas del editor). */
export const COLOR_DE_SECCION: Record<ClaveDeSeccion, { acento: string; suave: string; texto: string; anillo: string }> = {
  turnos: {
    acento: 'bg-sky-600',
    suave: 'bg-sky-50',
    texto: 'text-sky-800',
    anillo: 'ring-sky-500',
  },
  video: {
    acento: 'bg-violet-600',
    suave: 'bg-violet-50',
    texto: 'text-violet-800',
    anillo: 'ring-violet-500',
  },
  imagenes: {
    acento: 'bg-emerald-600',
    suave: 'bg-emerald-50',
    texto: 'text-emerald-800',
    anillo: 'ring-emerald-500',
  },
}

export const ICONO_DE_SECCION: Record<ClaveDeSeccion, typeof Play> = {
  turnos: ListNumbers,
  video: Play,
  imagenes: ImageSquare,
}

/** La primera foto del video y de las imagenes que mostrara el televisor. */
export interface MuestrasDelContenido {
  video: string | null
  imagen: string | null
}

/** Las miniaturas que tocan segun el contenido (todos = la primera de la galeria). */
export function muestrasDe(contenido: ContenidoDelTelevisor, galeria: readonly ElementoDeGaleria[] | null): MuestrasDelContenido {
  const primera = (ids: string[] | null, tipo: 'video' | 'imagen') => {
    if (!galeria) return null
    const deTipo = galeria.filter((e) => e.tipo === tipo)
    const elemento = ids === null ? deTipo[0] : ids.map((id) => deTipo.find((e) => e.id === id)).find(Boolean)
    return elemento ? imagenDelElemento(elemento) : null
  }
  return {
    video: primera(contenido.videoIds, 'video'),
    imagen: primera(contenido.imagenIds, 'imagen'),
  }
}

export const pct = (n: number) => `${(n / CUADROS) * 100}%`

/** Donde va una seccion dentro de la cuadricula, en porcentajes. */
export const posicionDe = (r: Pick<Region, 'x' | 'y' | 'w' | 'h'>) => ({
  left: pct(r.x),
  top: pct(r.y),
  width: pct(r.w),
  height: pct(r.h),
})

/** Lo que se ve dentro de una seccion: filas de turnos, la foto del video o de las imagenes. */
export function ContenidoDeSeccion({ clave, region, muestra, detallado = false }: { clave: ClaveDeSeccion; region: Pick<Region, 'h'>; muestra: string | null; detallado?: boolean }) {
  if (clave === 'turnos') {
    const filas = Math.max(2, Math.min(detallado ? 6 : 4, Math.round(region.h / 2.2)))
    if (detallado) {
      const ejemplos = ['Ana Torres', 'Luis Pérez', 'María Gómez', 'José Díaz', 'Sofía Parra', 'Juan Mora']
      return (
        <div aria-hidden className="flex h-full w-full flex-col gap-[3%] bg-white/95 px-[4%] pb-[4%] pt-9">
          <p className="truncate text-[11px] font-bold uppercase tracking-wide text-sky-900">Turnos en atención</p>
          {ejemplos.slice(0, filas).map((nombre, i) => (
            <div key={nombre} className={cn('flex min-h-0 flex-1 items-center gap-3 overflow-hidden rounded-md px-[3%]', i === 0 ? 'bg-sky-100' : 'bg-slate-50')}>
              <span className="shrink-0 rounded bg-sky-600 px-2 py-0.5 text-[11px] font-bold text-white">Cons. {i + 2}</span>
              <span className="truncate text-[11px] font-semibold text-slate-700">{nombre}</span>
            </div>
          ))}
        </div>
      )
    }
    return (
      <div aria-hidden className="flex h-full w-full flex-col gap-[6%] bg-white/95 p-[5%]">
        <div className="h-[9%] min-h-[3px] w-1/2 rounded-full bg-sky-200" />
        {Array.from({ length: filas }, (_, i) => (
          <div key={i} className={cn('flex min-h-0 flex-1 items-center gap-[6%] rounded-[3px] px-[4%]', i === 0 ? 'bg-sky-100' : 'bg-slate-50')}>
            <span className="h-[70%] w-[24%] rounded-[2px] bg-sky-600" />
            <span className="h-[28%] flex-1 rounded-full bg-slate-200" />
          </div>
        ))}
      </div>
    )
  }
  const Icono = ICONO_DE_SECCION[clave]
  const fondo = clave === 'video' ? 'from-violet-100 to-violet-200' : 'from-emerald-100 to-emerald-200'
  return (
    <div aria-hidden className={cn('relative grid h-full w-full place-items-center overflow-hidden rounded-[inherit] bg-gradient-to-br', fondo)}>
      {muestra ? (
        // Llena la seccion, como en el televisor.
        <MedioCompleto style={{ position: 'absolute', inset: 0 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- miniatura de la galeria (Cloudinary) */}
          <img src={muestra} alt="" style={ESTILO_DEL_MEDIO} />
        </MedioCompleto>
      ) : null}
      <span className={cn('relative grid place-items-center rounded-full bg-white/90 shadow-sm', detallado ? 'h-10 w-10' : 'h-[34%] max-h-7 w-auto aspect-square')}>
        <Icono weight="fill" className={cn('h-1/2 w-1/2', COLOR_DE_SECCION[clave].texto)} />
      </span>
    </div>
  )
}

/** La pantalla en pequeño: encabezado con logo y hora (si se ve), y las secciones visibles con su contenido. */
export function PantallaEnMiniatura({ diseno, muestras }: { diseno: DisenoDelTelevisor; muestras: MuestrasDelContenido }) {
  return (
    <div className="flex h-full w-full flex-col bg-gradient-to-br from-sky-50 via-white to-blue-100">
      {diseno.encabezado ? (
        <div aria-hidden className="flex h-[10%] shrink-0 items-center gap-[2%] px-[3%]">
          <span className="aspect-square h-[55%] rounded-full bg-brand-600" />
          <span className="h-[28%] w-[22%] rounded-full bg-slate-300" />
          <span className="ml-auto h-[28%] w-[10%] rounded-full bg-slate-300" />
        </div>
      ) : null}
      <div className="relative min-h-0 flex-1">
        {SECCIONES.filter((k) => diseno[k].visible).map((k) => (
          <div key={k} className="absolute p-[1%]" style={posicionDe(diseno[k])}>
            <div className="h-full w-full overflow-hidden rounded-[4px] shadow-[0_1px_2px_rgba(15,23,42,0.12)]">
              <ContenidoDeSeccion clave={k} region={diseno[k]} muestra={k === 'video' ? muestras.video : k === 'imagenes' ? muestras.imagen : null} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/** "Publicidad": televisor sin Turnos (SPEC-38). */
export function EtiquetaDePublicidad() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-violet-100 px-1.5 py-0.5 text-[11px] font-bold text-violet-800">
      <Megaphone size={12} weight="fill" aria-hidden /> Publicidad
    </span>
  )
}

/** El marco: bisel fino gris oscuro, pantalla 16:9 y patita. */
export function MarcoDeTelevisor({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('w-full', className)}>
      <div className="rounded-[12px] bg-gradient-to-b from-slate-600 to-slate-800 p-[5px] shadow-[0_10px_22px_-10px_rgba(15,23,42,0.45)]">
        <div className="relative aspect-video overflow-hidden rounded-[7px] bg-white">{children}</div>
      </div>
      <div aria-hidden className="mx-auto h-2 w-[12%] bg-gradient-to-b from-slate-500 to-slate-300" />
      <div aria-hidden className="mx-auto h-1.5 w-[36%] rounded-full bg-slate-300" />
    </div>
  )
}

interface PropsDeTarjeta {
  televisor: TelevisorDelPiso
  /** Los chips de las salas que muestra (SPEC-75); van en las esquinas de arriba. */
  chips?: React.ReactNode
  /** Le están por soltar una sala encima. */
  aviso?: string | null
  muestras: MuestrasDelContenido
  alAbrir: () => void
  alVincularAparato?: () => void
}

/** El televisor en la lista de su piso. */
export default function TarjetaDelTelevisor({ televisor, chips, aviso, muestras, alAbrir, alVincularAparato }: PropsDeTarjeta) {
  return (
    <div className="group flex h-full w-full flex-col gap-2.5 rounded-2xl border border-borde bg-superficie p-3 shadow-sm transition hover:border-slate-300 hover:shadow-md">
      {/* Montados sobre el borde de arriba: medio chip queda por fuera de la tarjeta. */}
      {chips ? <div className="-mx-5 -mt-6 flex flex-wrap items-start justify-between gap-1">{chips}</div> : null}
      <button
        type="button"
        onClick={alAbrir}
        aria-label={`Editar ${televisor.nombre}`}
        className="rounded-[14px] bg-canvas px-3 pt-3 outline-none transition focus-visible:ring-[3px] focus-visible:ring-brand-500/40"
      >
        <MarcoDeTelevisor>
          <PantallaEnMiniatura diseno={televisor.diseno} muestras={muestras} />
        </MarcoDeTelevisor>
      </button>
      <div className="min-w-0 px-0.5">
        <button type="button" onClick={alAbrir} className="flex w-full items-center justify-between gap-2 text-left">
          <span className="min-w-0 break-words text-sm font-bold text-tinta group-hover:text-brand-700">{televisor.nombre}</span>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold text-brand-700 opacity-70 transition group-hover:bg-brand-50 group-hover:opacity-100">
            <PencilSimple size={13} weight="bold" aria-hidden /> Configurar
          </span>
        </button>
        <span className="flex flex-wrap items-center gap-x-2">
          <EstadoDelTelevisor televisor={televisor} />
          {televisor.aparatos.length ? <span className="text-xs text-tinta-suave">{textoDeAparatos(televisor)}</span> : null}
        </span>
        {televisor.publicidad ? (
          <p className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-tinta-suave">
            <EtiquetaDePublicidad />
            <span className="truncate">Sin turnos · {resumenDelDiseno(televisor.diseno)}</span>
          </p>
        ) : televisor.salaIds.length ? null : (
          <p className="mt-0.5 text-xs font-medium text-amber-800">No muestra ninguna sala</p>
        )}
        {aviso ? <p className="mt-1 text-xs font-semibold text-violet-800">{aviso}</p> : null}
      </div>
      {!televisor.vinculado && alVincularAparato ? (
        <button
          type="button"
          onClick={alVincularAparato}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-800 hover:bg-brand-100"
        >
          <Key size={14} weight="bold" aria-hidden /> Vincular dispositivo
        </button>
      ) : null}
    </div>
  )
}

/** La hora, renovada cada minuto, para "visto hace X min". */
function useAhoraCadaMinuto(): number | null {
  const [ahora, setAhora] = useState<number | null>(null)
  useEffect(() => {
    setAhora(Date.now())
    const id = setInterval(() => setAhora(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [])
  return ahora
}

export function EstadoDelTelevisor({ televisor }: { televisor: Pick<TelevisorDelPiso, 'vinculado' | 'enLinea' | 'ultimaConexion'> }) {
  const estado = estadoDelAparato(televisor)
  const ahora = useAhoraCadaMinuto()
  const visto = estado === 'sin-conexion' && ahora !== null ? haceCuanto(televisor.ultimaConexion, ahora) : null
  const estilos = {
    'en-linea': { texto: 'text-emerald-700', punto: 'bg-emerald-500' },
    'sin-conexion': {
      texto: 'text-slate-500',
      punto: 'border-2 border-slate-400',
    },
    'sin-aparato': {
      texto: 'text-amber-700',
      punto: 'border-2 border-dashed border-amber-500',
    },
  }[estado]
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold', estilos.texto)}>
      <span aria-hidden className={cn('h-2 w-2 shrink-0 rounded-full', estilos.punto)} />
      {TEXTO_DEL_ESTADO[estado]}
      {visto ? ` · visto ${visto}` : ''}
    </span>
  )
}
