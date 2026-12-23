'use client'

/**
 * Las tarjetas de «¿A dónde va?» (SPEC-47): una por médico, en su consultorio.
 * Un toque envía, sin preguntar. Las que no se pueden usar van al final, en
 * gris y con el motivo.
 *
 * Se ven dos filas de tarjetas y el resto con scroll, para que los botones de
 * abajo no se pierdan; encima, el buscador por número de consultorio o médico
 * (SPEC-55).
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { CircleNotch, Stethoscope } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Loader'
import { Entrada } from '@/components/admin/Campos'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { useUltimaPeticion } from '@/lib/hooks'
import { cn } from '@/lib/ui'
import { RUTA_DESTINOS_DE_ADMISION } from '@/lib/contratos/admisiones'
import { DESTINOS_SIN_BUSCADOR, destinosDesdeBackend, filtrarDestinos, type DestinoParaEnviar } from '@/lib/admisiones/backend'
import estilos from './destinos.module.css'

/** Varios avisos seguidos del canal hacen una sola relectura. */
const MS_AGRUPAR_DESTINOS = 2000

/** Las filas de tarjetas que se ven sin bajar. */
const FILAS_A_LA_VISTA = 2

export interface Destinos {
  /** null = todavía no cargan. */
  lista: DestinoParaEnviar[] | null
  error: string | null
  recargar: () => void
  /** Para los avisos del canal: relee una vez a los 2 s. */
  recargarPronto: () => void
}

export function useDestinosParaEnviar(): Destinos {
  const [lista, setLista] = useState<DestinoParaEnviar[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const peticiones = useUltimaPeticion()
  const reloj = useRef<number | null>(null)

  const recargar = useCallback(async () => {
    const peticion = peticiones.iniciar()
    try {
      const cuerpo = await pedir<unknown>(RUTA_DESTINOS_DE_ADMISION, { signal: peticion.signal })
      if (!peticion.esVigente()) return
      setLista(destinosDesdeBackend(cuerpo))
      setError(null)
    } catch (e) {
      if (peticion.esVigente()) setError(mensajeDeError(e) ?? 'No hubo respuesta del servidor.')
    }
  }, [peticiones])

  const recargarPronto = useCallback(() => {
    reloj.current ??= window.setTimeout(() => {
      reloj.current = null
      void recargar()
    }, MS_AGRUPAR_DESTINOS)
  }, [recargar])

  useEffect(() => {
    void recargar()
    return () => {
      if (reloj.current !== null) window.clearTimeout(reloj.current)
      reloj.current = null
    }
  }, [recargar])

  return { lista, error, recargar: () => void recargar(), recargarPronto }
}

/**
 * El alto que deja ver `FILAS_A_LA_VISTA` filas enteras de una rejilla, o
 * `undefined` si cabe toda. Se mide porque el alto de cada fila depende de lo
 * largos que sean los nombres y del ancho de la pantalla. Al buscar, la
 * lista vuelve arriba.
 */
function useAltoDeLasFilas(tarjetas: readonly unknown[], buscado: string) {
  const rejilla = useRef<HTMLUListElement>(null)
  const [alto, setAlto] = useState<number>()

  useLayoutEffect(() => {
    const ul = rejilla.current
    if (!ul) return
    const medir = () => {
      const hijas = [...ul.children] as HTMLElement[]
      const filas = [...new Set(hijas.map((h) => h.offsetTop))].sort((a, b) => a - b)
      if (filas.length <= FILAS_A_LA_VISTA) return setAlto(undefined)
      const ultima = filas[FILAS_A_LA_VISTA - 1]
      const fin = Math.max(...hijas.filter((h) => h.offsetTop === ultima).map((h) => h.offsetTop + h.offsetHeight))
      const { paddingTop, paddingBottom } = getComputedStyle(ul)
      setAlto(Math.ceil(fin - filas[0] + parseFloat(paddingTop) + parseFloat(paddingBottom)))
    }
    medir()
    const vigia = new ResizeObserver(medir)
    vigia.observe(ul)
    for (const hija of ul.children) vigia.observe(hija)
    return () => vigia.disconnect()
  }, [tarjetas])

  useEffect(() => {
    if (rejilla.current) rejilla.current.scrollTop = 0
  }, [buscado])

  return { rejilla, alto }
}

const NINGUNO: DestinoParaEnviar[] = []

export default function DestinosParaEnviar({
  destinos,
  enviandoA,
  deshabilitado = false,
  actual = null,
  onElegir,
}: {
  destinos: Destinos
  /** `clave` de la tarjeta que se está enviando. */
  enviandoA: string | null
  deshabilitado?: boolean
  /** `clave` del destino que ya tiene (al cambiarlo). */
  actual?: string | null
  onElegir: (destino: DestinoParaEnviar) => void
}) {
  const [buscado, setBuscado] = useState('')
  const { lista, error, recargar } = destinos
  const visibles = useMemo(() => (lista ? filtrarDestinos(lista, buscado) : NINGUNO), [lista, buscado])
  const { rejilla, alto } = useAltoDeLasFilas(visibles, buscado)

  if (lista === null) {
    if (!error) return <Skeleton className="h-28 rounded-xl" />
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <span>No se pudieron cargar los consultorios: {error}</span>
        <Button type="button" size="sm" variant="secondary" onClick={recargar} className="min-h-11">
          Intentar de nuevo
        </Button>
      </div>
    )
  }

  if (lista.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-4 text-sm text-slate-600">
        No tienes consultorios asignados. Pídeselo al administrador.
      </p>
    )
  }

  return (
    <div className="space-y-3">
      {lista.length > DESTINOS_SIN_BUSCADOR ? (
        <Entrada
          type="search"
          value={buscado}
          onChange={(e) => setBuscado(e.target.value)}
          placeholder="N.º de consultorio o médico"
          aria-label="Buscar por número de consultorio o médico"
        />
      ) : null}
      {visibles.length === 0 ? <p className="text-sm text-slate-600">Ningún consultorio ni médico coincide con «{buscado}».</p> : null}
      <ul ref={rejilla} className={estilos.tarjetas} style={{ maxHeight: alto }}>
        {visibles.map((d) => (
          <li key={d.clave}>
            <Tarjeta destino={d} enviando={enviandoA === d.clave} actual={actual === d.clave} deshabilitado={deshabilitado || enviandoA !== null} onElegir={() => onElegir(d)} />
          </li>
        ))}
      </ul>
      {alto === undefined ? null : <p className="text-sm text-slate-600">{visibles.length} en total. Baja en la lista para ver los demás.</p>}
    </div>
  )
}

function Tarjeta({ destino: d, enviando, actual, deshabilitado, onElegir }: { destino: DestinoParaEnviar; enviando: boolean; actual: boolean; deshabilitado: boolean; onElegir: () => void }) {
  const apagada = !d.disponible || actual
  const detalle = [d.servicio, d.lugar].filter(Boolean).join(' · ')
  return (
    <button
      type="button"
      disabled={apagada || deshabilitado}
      aria-busy={enviando || undefined}
      onClick={onElegir}
      className={cn(
        estilos.tarjeta,
        'border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
        apagada ? 'cursor-not-allowed border-slate-200 bg-slate-50' : 'border-slate-200 bg-white hover:border-brand-500 hover:bg-brand-50',
        enviando && 'border-brand-500 bg-brand-50',
      )}
    >
      <span className="flex w-full items-start justify-between gap-2">
        <span className={cn('flex min-w-0 items-center gap-2 text-base font-bold', apagada ? 'text-slate-500' : 'text-brand-800')}>
          <Stethoscope size={18} weight="bold" className="shrink-0" aria-hidden="true" />
          <span className={estilos.texto}>{d.consultorio}</span>
        </span>
        {enviando ? (
          <CircleNotch size={18} weight="bold" className="shrink-0 animate-spin text-brand-600" aria-label="Enviando" />
        ) : d.disponible && d.medicoId ? (
          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{d.esperando === 0 ? 'Sin fila' : `${d.esperando} en fila`}</span>
        ) : null}
      </span>
      <span className={cn('text-[15px] font-semibold', estilos.texto, apagada ? 'text-slate-500' : 'text-tinta')}>{d.medico ?? 'Sin médico hoy'}</span>
      {detalle ? <span className={cn('text-xs text-slate-500', estilos.texto)}>{detalle}</span> : null}
      {d.disponible && d.horario ? <span className="text-xs text-slate-500">Atiende de {d.horario}</span> : null}
      {actual ? <span className="text-xs font-semibold text-slate-600">Ya está en esta fila</span> : null}
      {!d.disponible ? <span className="text-xs font-semibold text-slate-600">{d.motivo}</span> : !d.entroHoy ? <span className="text-xs font-semibold text-amber-700">No ha entrado hoy</span> : null}
    </button>
  )
}
