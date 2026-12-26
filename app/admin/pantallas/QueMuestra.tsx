'use client'

/**
 * Qué muestra un televisor (SPEC-73): una sola lista con dos grupos,
 * Consultorios y Ventanillas, que se marcan uno por uno o todos a la vez, estén
 * en la sala que estén. Es la misma al vincularlo y al configurarlo.
 *
 * Puede quedar vacía: se avisa, pero no impide guardar.
 */
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Headset, Stethoscope, WarningCircle, type Icon } from '@phosphor-icons/react'
import { Entrada } from '@/components/admin/Campos'
import { Casilla } from '@/components/ui/casilla'
import { cambiarLugares, type LugarQueLlama } from '@/lib/pantallas/que-muestra'
import { SECCION_MODULOS_DE_ADMISIONES } from '@/lib/permissions/rutas'
import { numeroDelNombre } from '@/lib/turnos/nombre-consultorio'
import { cn } from '@/lib/ui'

/** Desde este número de lugares sale el buscador. */
const CON_BUSCADOR = 8

const sinTildes = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es')

interface Props {
  lugares: readonly LugarQueLlama[]
  /** Lo marcado. */
  valor: readonly string[]
  onChange: (lugarIds: string[]) => void
  /** Los que ningún televisor muestra: llevan una marca para encontrarlos. */
  sinTelevisor: ReadonlySet<string>
}

export default function QueMuestra({ lugares, valor, onChange, sinTelevisor }: Props) {
  const [busqueda, setBusqueda] = useState('')
  const marcados = useMemo(() => new Set(valor), [valor])
  const buscado = busqueda.trim()
  const filtrados = useMemo(() => {
    const q = sinTildes(buscado)
    return q ? lugares.filter((l) => sinTildes(`${l.nombre} ${l.numero ?? ''} ${l.servicio ?? ''} ${l.sala ?? ''}`).includes(q)) : lugares
  }, [lugares, buscado])

  const cambiar = (ids: readonly string[], marcar: boolean) => onChange(cambiarLugares(valor, ids, marcar, lugares))
  const grupo = (esVentanilla: boolean) => ({
    todos: lugares.filter((l) => l.esVentanilla === esVentanilla),
    visibles: filtrados.filter((l) => l.esVentanilla === esVentanilla),
  })
  const comunes = { marcados, cambiar, sinTelevisor, buscando: buscado !== '' }

  return (
    <div className="space-y-4">
      {valor.length === 0 ? (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-5 text-amber-900">
          <WarningCircle size={18} weight="fill" className="mt-px shrink-0 text-amber-600" aria-hidden />
          Sin nada marcado, este televisor no muestra ningún llamado.
        </p>
      ) : null}
      {lugares.length >= CON_BUSCADOR ? (
        <Entrada type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por nombre, número, servicio o sala" aria-label="Buscar consultorio o ventanilla" />
      ) : null}
      {buscado && filtrados.length === 0 ? <p className="text-sm text-tinta-suave">Ningún consultorio ni ventanilla coincide con «{buscado}».</p> : null}
      <Grupo titulo="Consultorios" cuales="todos" Icono={Stethoscope} {...grupo(false)} {...comunes} vacio="Todavía no hay consultorios." crear={{ texto: 'Crear consultorio', href: '/admin/modulos' }} />
      <Grupo titulo="Ventanillas" cuales="todas" Icono={Headset} {...grupo(true)} {...comunes} vacio="Todavía no hay ventanillas." crear={{ texto: 'Crear ventanilla', href: SECCION_MODULOS_DE_ADMISIONES }} />
    </div>
  )
}

function Grupo({
  titulo,
  cuales,
  Icono,
  todos,
  visibles,
  marcados,
  cambiar,
  sinTelevisor,
  buscando,
  vacio,
  crear,
}: {
  titulo: string
  /** «Marcar todos» o «Marcar todas». */
  cuales: 'todos' | 'todas'
  Icono: Icon
  todos: readonly LugarQueLlama[]
  visibles: readonly LugarQueLlama[]
  marcados: ReadonlySet<string>
  cambiar: (ids: readonly string[], marcar: boolean) => void
  sinTelevisor: ReadonlySet<string>
  buscando: boolean
  vacio: string
  crear: { texto: string; href: string }
}) {
  if (buscando && visibles.length === 0) return null
  const cuantos = todos.filter((l) => marcados.has(l.id)).length
  const estanTodos = visibles.length > 0 && visibles.every((l) => marcados.has(l.id))
  return (
    <section aria-label={titulo} className="overflow-hidden rounded-xl border border-borde bg-white">
      <div className="flex min-h-12 items-center gap-2 border-b border-borde bg-canvas py-1.5 pl-4 pr-2">
        <Icono size={18} className="shrink-0 text-slate-500" aria-hidden />
        <h4 className="min-w-0 flex-1 text-sm font-semibold text-tinta">
          {titulo}
          {todos.length ? (
            <span className="ml-1.5 font-normal tabular-nums text-tinta-suave">
              {cuantos} de {todos.length}
            </span>
          ) : null}
        </h4>
        {todos.length ? (
          <button
            type="button"
            onClick={() => cambiar(visibles.map((l) => l.id), !estanTodos)}
            className="min-h-9 shrink-0 rounded-lg px-3 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            {estanTodos ? `Quitar ${cuales}` : `Marcar ${cuales}`}
          </button>
        ) : null}
      </div>
      {todos.length === 0 ? (
        <p className="px-4 py-3 text-sm text-tinta-suave">
          {vacio}{' '}
          <Link href={crear.href} className="font-semibold text-brand-700 hover:underline">
            {crear.texto}
          </Link>
        </p>
      ) : (
        <ul className="grid gap-2 p-3 sm:grid-cols-2">
          {visibles.map((l) => (
            <li key={l.id}>
              <Lugar lugar={l} marcado={marcados.has(l.id)} suelto={sinTelevisor.has(l.id)} onChange={(marcar) => cambiar([l.id], marcar)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Lugar({ lugar, marcado, suelto, onChange }: { lugar: LugarQueLlama; marcado: boolean; suelto: boolean; onChange: (marcar: boolean) => void }) {
  const detalle = [
    lugar.esVentanilla ? lugar.sala : lugar.servicio,
    lugar.numero !== null && numeroDelNombre(lugar.nombre) !== lugar.numero ? `N.º ${lugar.numero}` : null,
    lugar.activo ? null : 'Inactivo',
  ].filter(Boolean)
  return (
    <label className="flex h-full min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 transition-colors hover:border-slate-300 hover:bg-slate-50 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
      <Casilla checked={marcado} onChange={(e) => onChange(e.target.checked)} aria-label={lugar.nombre} />
      <span className="min-w-0 flex-1">
        <span className={cn('block break-words text-sm font-medium leading-5', lugar.activo ? 'text-tinta' : 'text-slate-500')}>{lugar.nombre}</span>
        {detalle.length ? <span className="block break-words text-xs leading-4 text-tinta-suave">{detalle.join(' · ')}</span> : null}
      </span>
      {suelto && !marcado ? <span className="shrink-0 rounded-md bg-amber-50 px-1.5 py-0.5 text-xs font-semibold text-amber-800">Sin televisor</span> : null}
    </label>
  )
}
