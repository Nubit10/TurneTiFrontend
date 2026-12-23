'use client'

/**
 * El catalogo de un servicio que se asigna a los medicos: programas (PYM,
 * Cronicos...) o especialidades (Pediatria, Ginecologia...). Crearlos,
 * renombrarlos, activarlos o desactivarlos y borrarlos. Lo desactivado deja de
 * ofrecerse a los medicos y quien ya lo tenia lo conserva guardado. Borrar
 * solo se puede si nadie lo usa: si no, el servidor dice por que.
 *
 * Aqui solo se arma el catalogo; se asigna en la ficha de Profesionales. Lo
 * que cambia entre uno y otro son los textos y la ruta (`TextosDelCatalogo`).
 * Cada uno se pinta en su pestaña del modal del servicio (`ModalDelServicio`).
 *
 * Prueba de usabilidad (11-dic-2026, SPEC-07 T-07.8): agregar con Enter y con
 * sugerencias de un clic; el repetido se avisa al escribir (sin tildes ni
 * mayusculas) y no con la burbuja del navegador; los desactivados van aparte.
 */

import { useState } from 'react'
import { Check, CheckCircle, Info, PencilSimple, Plus, Sparkle, Trash, WarningCircle, X } from '@phosphor-icons/react/dist/ssr'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { Button } from '@/components/ui/Button'
import { toast } from '@/components/ui/toast'
import { Interruptor } from '@/components/admin/Campos'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import { cuerpoDeCambiosDelElemento, cuerpoNuevoElemento } from '@/lib/catalogo-del-medico/backend'
import type { ElementoDelCatalogo } from '@/lib/catalogo-del-medico/elemento'
import { LARGO_MAXIMO, problemaDelNombre, sugerenciasDisponibles } from '@/lib/catalogo-del-medico/nombres'
import type { Servicio } from '@/lib/turnos/types'
import { cn } from '@/lib/utils'

export interface TextosDelCatalogo {
  /** La ruta del catalogo: POST aqui, PATCH y DELETE en `${ruta}/${id}`. */
  ruta: string
  titulo: string
  /** "programa", "especialidad": para frases como "Agregar programa". */
  singular: string
  /** Que es, en una linea. */
  descripcion: string
  ejemplo: string
  sugerencias: readonly string[]
  vacio: string
  creado: string
  noCreado: string
  eliminado: string
  noEliminado: string
  renombrado: string
  activado: string
  desactivado: string
  noGuardado: string
  avisoDeBorrado: string
  /** Color de las iniciales: azul para programas, violeta para especialidades. */
  tono: 'azul' | 'violeta'
}

interface Props {
  servicio: Servicio
  elementos: ElementoDelCatalogo[]
  textos: TextosDelCatalogo
  /** Sin la seccion `services` del Backend: la lista se ve, sin botones. */
  puedeEditar: boolean
  /** Lo que le quedo de antes a un servicio por orden de llegada: solo la lista, sin agregar. */
  soloQuitar?: boolean
  /** Tras cada cambio: vuelve a pedir el catalogo. */
  alCambiar: () => Promise<void>
}

const TONOS = {
  azul: 'bg-brand-50 text-brand-700 ring-brand-100',
  violeta: 'bg-violet-50 text-violet-700 ring-violet-100',
}

function iniciales(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/).filter((p) => p.length > 2 || p === p.toUpperCase())
  const base = palabras.length ? palabras : nombre.trim().split(/\s+/)
  const letras = base.length === 1 ? base[0].slice(0, 2) : base[0][0] + base[1][0]
  return letras.toUpperCase()
}

export default function CatalogoDelServicio({ servicio, elementos, textos, puedeEditar, soloQuitar = false, alCambiar }: Props) {
  const propios = elementos.filter((e) => e.servicioId === servicio.id)
  const activos = propios.filter((e) => e.activo)
  const inactivos = propios.filter((e) => !e.activo)

  if (soloQuitar && propios.length === 0) return null

  return (
    <div className="space-y-4">
      {soloQuitar ? null : (
        <p className="flex items-start gap-2 text-xs leading-5 text-slate-500">
          <Info size={15} weight="fill" className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
          <span>
            {textos.descripcion} Se asignan a cada médico en <strong className="font-semibold text-slate-600">Profesionales</strong>.
          </span>
        </p>
      )}
      {puedeEditar && !soloQuitar ? <Agregar servicio={servicio} propios={propios} textos={textos} alCambiar={alCambiar} /> : null}

      {propios.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-6 py-5 text-center">
          <p className="text-sm font-medium text-tinta">{textos.vacio}</p>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            {puedeEditar ? 'Es opcional. Escribe el nombre arriba o toca una sugerencia.' : 'Pide a un administrador que los agregue.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {activos.length > 0 ? (
            <ul aria-label={`${textos.titulo} que se ofrecen`} className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-borde bg-white">
              {activos.map((elemento) => (
                <Fila key={elemento.id} elemento={elemento} propios={propios} textos={textos} puedeEditar={puedeEditar} soloQuitar={soloQuitar} alCambiar={alCambiar} />
              ))}
            </ul>
          ) : null}
          {inactivos.length > 0 ? (
            <div>
              <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-[0.06em] text-slate-400">
                Desactivados · {inactivos.length}
                <span className="ml-1.5 font-normal normal-case tracking-normal">no se ofrecen a los médicos</span>
              </p>
              <ul aria-label={`${textos.titulo} desactivados`} className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-borde bg-slate-50/60">
                {inactivos.map((elemento) => (
                  <Fila key={elemento.id} elemento={elemento} propios={propios} textos={textos} puedeEditar={puedeEditar} soloQuitar={soloQuitar} alCambiar={alCambiar} />
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Agregar
// ---------------------------------------------------------------------------

function Agregar({
  servicio,
  propios,
  textos,
  alCambiar,
}: {
  servicio: Servicio
  propios: ElementoDelCatalogo[]
  textos: TextosDelCatalogo
  alCambiar: () => Promise<void>
}) {
  const [nombre, setNombre] = useState('')
  const [intentado, setIntentado] = useState(false)
  /** El nombre que se esta creando (campo o sugerencia). */
  const [creando, setCreando] = useState<string | null>(null)
  const problema = nombre.trim() ? problemaDelNombre(nombre, propios) : null
  const sugerencias = sugerenciasDisponibles(textos.sugerencias, propios)
  const mostrarProblema = problema !== null && (intentado || problema.startsWith('Ya existe'))

  async function crear(valor: string, desdeElCampo: boolean) {
    if (creando) return
    const error = problemaDelNombre(valor, propios)
    if (error) {
      if (desdeElCampo) setIntentado(true)
      return
    }
    const limpio = valor.replace(/\s+/g, ' ').trim()
    setCreando(limpio)
    try {
      await pedir(textos.ruta, { method: 'POST', body: JSON.stringify(cuerpoNuevoElemento(limpio, servicio.id)) })
      toast.success(textos.creado, limpio)
      if (desdeElCampo) {
        setNombre('')
        setIntentado(false)
      }
      await alCambiar()
    } catch (e) {
      toast.error(textos.noCreado, mensajeDeError(e))
    } finally {
      setCreando(null)
    }
  }

  const idAyuda = `ayuda-nuevo-${textos.singular}`

  return (
    <div className="rounded-xl border border-borde bg-white p-3.5">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          void crear(nombre, true)
        }}
        className="flex gap-2"
      >
        <label className="sr-only" htmlFor={`nuevo-${textos.singular}`}>
          Agregar {textos.singular}
        </label>
        <div className="relative min-w-0 flex-1">
          <Plus size={16} weight="bold" aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            id={`nuevo-${textos.singular}`}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder={`Agregar ${textos.singular}, por ejemplo ${textos.ejemplo}`}
            maxLength={LARGO_MAXIMO}
            autoComplete="off"
            aria-invalid={mostrarProblema || undefined}
            aria-describedby={mostrarProblema ? idAyuda : undefined}
            className={cn(
              'h-11 w-full rounded-lg border bg-white pl-9 pr-3 text-sm text-tinta outline-none transition-[border-color,box-shadow] placeholder:text-slate-400',
              mostrarProblema
                ? 'border-amber-300 focus:border-amber-400 focus:ring-[3px] focus:ring-amber-200/60'
                : 'border-slate-200 focus:border-brand-500 focus:ring-[3px] focus:ring-brand-500/15',
            )}
          />
        </div>
        <Button type="submit" className="h-11 shrink-0" loading={creando !== null && creando === nombre.replace(/\s+/g, ' ').trim()} disabled={!nombre.trim() || creando !== null || Boolean(problema?.startsWith('Ya existe'))}>
          Agregar
        </Button>
      </form>
      {mostrarProblema ? (
        <p id={idAyuda} className="mt-2 flex items-center gap-1.5 text-xs font-medium text-amber-800">
          <WarningCircle size={14} weight="fill" className="text-amber-500" aria-hidden="true" />
          {problema}
        </p>
      ) : null}

      {sugerencias.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-0.5 inline-flex items-center gap-1 text-xs font-medium text-slate-500">
            <Sparkle size={13} weight="fill" className="text-amber-400" aria-hidden="true" />
            Sugerencias:
          </span>
          {sugerencias.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => void crear(s, false)}
              disabled={creando !== null}
              aria-label={`Agregar ${s}`}
              className="inline-flex h-7 items-center gap-1 rounded-full border border-dashed border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-600 transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {creando === s ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" /> : <Plus size={11} weight="bold" aria-hidden="true" />}
              {s}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Una fila
// ---------------------------------------------------------------------------

function Fila({
  elemento,
  propios,
  textos,
  puedeEditar,
  soloQuitar,
  alCambiar,
}: {
  elemento: ElementoDelCatalogo
  propios: ElementoDelCatalogo[]
  textos: TextosDelCatalogo
  puedeEditar: boolean
  soloQuitar: boolean
  alCambiar: () => Promise<void>
}) {
  const [nombre, setNombre] = useState<string | null>(null)
  /** El 400 del Backend al borrar: se muestra y se ofrece desactivar. */
  const [noSeBorro, setNoSeBorro] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const [borrando, setBorrando] = useState(false)

  async function eliminar() {
    setBorrando(true)
    try {
      await pedir(`${textos.ruta}/${elemento.id}`, { method: 'DELETE' })
      toast.success(textos.eliminado, elemento.nombre)
      setConfirmando(false)
      await alCambiar()
    } catch (error) {
      if (error instanceof ErrorApi && error.status === 400) {
        setConfirmando(false)
        setNoSeBorro(error.message)
      } else {
        toast.error(textos.noEliminado, mensajeDeError(error))
      }
    } finally {
      setBorrando(false)
    }
  }

  async function cambiar(cambios: { nombre?: string; activo?: boolean }, aviso: string) {
    try {
      await pedir(`${textos.ruta}/${elemento.id}`, { method: 'PATCH', body: JSON.stringify(cuerpoDeCambiosDelElemento(cambios)) })
      toast.info(aviso, cambios.nombre?.trim() ?? elemento.nombre)
      await alCambiar()
      return true
    } catch (error) {
      toast.error(textos.noGuardado, mensajeDeError(error))
      return false
    }
  }

  const problema = nombre !== null ? problemaDelNombre(nombre, propios, elemento.id) : null

  async function renombrar(evento: React.FormEvent) {
    evento.preventDefault()
    if (nombre === null || problema) return
    if (nombre.trim() === elemento.nombre) {
      setNombre(null)
      return
    }
    setGuardando(true)
    if (await cambiar({ nombre }, textos.renombrado)) setNombre(null)
    setGuardando(false)
  }

  const avatar = (
    <span
      aria-hidden="true"
      className={cn(
        'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold ring-1 ring-inset',
        elemento.activo ? TONOS[textos.tono] : 'bg-slate-100 text-slate-400 ring-slate-200',
      )}
    >
      {iniciales(elemento.nombre)}
    </span>
  )

  if (nombre !== null) {
    return (
      <li className="bg-brand-50/40 px-3 py-2.5">
        <form noValidate onSubmit={renombrar} className="flex items-center gap-2.5">
          {avatar}
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                // Que el Escape cancele el renombrado y no cierre la ventana (Modal mira `defaultPrevented`).
                e.preventDefault()
                setNombre(null)
              }
            }}
            aria-label={`Nuevo nombre de ${elemento.nombre}`}
            aria-invalid={problema !== null || undefined}
            maxLength={LARGO_MAXIMO}
            autoFocus
            className={cn(
              'h-9 min-w-0 flex-1 rounded-lg border bg-white px-3 text-sm font-medium text-tinta outline-none focus:ring-[3px]',
              problema ? 'border-amber-300 focus:ring-amber-200/60' : 'border-brand-300 focus:ring-brand-500/15',
            )}
          />
          <button
            type="submit"
            disabled={guardando || problema !== null}
            aria-label="Guardar nombre"
            title="Guardar (Enter)"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {guardando ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden="true" /> : <Check size={16} weight="bold" />}
          </button>
          <button
            type="button"
            onClick={() => setNombre(null)}
            aria-label="Cancelar"
            title="Cancelar (Esc)"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X size={16} weight="bold" />
          </button>
        </form>
        {problema ? (
          <p className="ml-[2.875rem] mt-1.5 text-xs font-medium text-amber-800" role="alert">
            {problema}
          </p>
        ) : null}
      </li>
    )
  }

  return (
    <li className="group px-3 py-2.5">
      <div className="flex items-center gap-3">
        {avatar}
        <div className="min-w-0 flex-1">
          <p className={cn('truncate text-sm font-semibold', elemento.activo ? 'text-tinta' : 'text-slate-500')}>{elemento.nombre}</p>
          <p className="flex items-center gap-1 text-xs text-slate-500">
            {soloQuitar ? (
              `${textos.singular.charAt(0).toUpperCase()}${textos.singular.slice(1)} sin uso en un servicio por orden de llegada`
            ) : elemento.activo ? (
              <>
                <CheckCircle size={12} weight="fill" className="text-emerald-500" aria-hidden="true" />
                Se ofrece a los médicos
              </>
            ) : (
              'Desactivado: quien ya lo tiene lo conserva'
            )}
          </p>
        </div>
        {puedeEditar ? (
          <div className="flex shrink-0 items-center gap-1">
            {soloQuitar ? null : (
              <button
                type="button"
                onClick={() => setNombre(elemento.nombre)}
                aria-label={`Renombrar ${elemento.nombre}`}
                title="Renombrar"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
              >
                <PencilSimple size={16} />
              </button>
            )}
            <button
              type="button"
              onClick={() => setConfirmando(true)}
              aria-label={`Eliminar ${elemento.nombre}`}
              title="Eliminar"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40"
            >
              <Trash size={16} />
            </button>
            {soloQuitar ? null : (
              <span className="ml-1.5 border-l border-slate-100 pl-2.5">
                <Interruptor
                  activo={elemento.activo}
                  onChange={async (valor) => {
                    await cambiar({ activo: valor }, valor ? textos.activado : textos.desactivado)
                  }}
                  etiqueta={elemento.activo ? `Desactivar ${elemento.nombre}` : `Activar ${elemento.nombre}`}
                />
              </span>
            )}
          </div>
        ) : null}
      </div>
      {noSeBorro ? (
        <div role="alert" className="ml-12 mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <span className="min-w-0 flex-1 basis-48 font-semibold">{noSeBorro}</span>
          {elemento.activo ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                if (await cambiar({ activo: false }, textos.desactivado)) setNoSeBorro(null)
              }}
            >
              Desactivar en su lugar
            </Button>
          ) : null}
          <Button size="sm" variant="ghost" onClick={() => setNoSeBorro(null)}>
            Cerrar
          </Button>
        </div>
      ) : null}
      <ConfirmModal
        open={confirmando}
        onClose={() => setConfirmando(false)}
        onConfirm={eliminar}
        loading={borrando}
        title={`Eliminar ${elemento.nombre}`}
        description={textos.avisoDeBorrado}
        confirmLabel="Eliminar"
        danger
      />
    </li>
  )
}
