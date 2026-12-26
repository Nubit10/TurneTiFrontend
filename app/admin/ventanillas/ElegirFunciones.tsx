'use client'

/**
 * Qué hace la ventanilla (SPEC-75): se marcan las funciones que ya existen, y si
 * falta una se crea aquí mismo, de un toque o escribiéndola. No es obligatorio.
 */
import { useState } from 'react'
import { Check, Plus } from '@phosphor-icons/react'
import { Entrada } from '@/components/admin/Campos'
import { Button } from '@/components/ui/Button'
import { ROTULO_DE_CAMPO } from '@/components/ui/estilos'
import { MAXIMO_DEL_NOMBRE_DE_FUNCION, funcionLlamada, problemaDeLaFuncion, sugeridasQueFaltan } from '@/lib/admisiones/funciones'
import { mensajeDeError } from '@/lib/api/cliente'
import { cn } from '@/lib/ui'
import type { CatalogoDeFunciones } from './useFunciones'

const CHIP = 'inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-left text-sm font-semibold outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-violet-500/40 disabled:opacity-50'

export default function ElegirFunciones({ catalogo, valor, onChange }: { catalogo: CatalogoDeFunciones; valor: string[]; onChange: (ids: string[]) => void }) {
  const [nueva, setNueva] = useState('')
  const [creando, setCreando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const lista = catalogo.lista ?? []

  async function agregar(nombre: string) {
    if (creando) return
    // La que ya existe se marca; no se crea dos veces.
    const existente = funcionLlamada(nombre, lista)
    if (existente) {
      if (!valor.includes(existente.id)) onChange([...valor, existente.id])
      setNueva('')
      setError(null)
      return
    }
    const problema = problemaDeLaFuncion(nombre, lista)
    if (problema) return setError(problema)
    setCreando(true)
    setError(null)
    try {
      const creada = await catalogo.crear(nombre)
      onChange([...valor, creada.id])
      setNueva('')
    } catch (falla) {
      setError(mensajeDeError(falla) ?? 'No se pudo crear la función.')
    } finally {
      setCreando(false)
    }
  }

  if (catalogo.lista === null) {
    return catalogo.error ? <p className="text-sm text-slate-600">No se pudieron cargar las funciones: {catalogo.error}</p> : null
  }

  return (
    <fieldset className="min-w-0">
      <legend className={ROTULO_DE_CAMPO}>¿Para qué es esta ventanilla?</legend>
      <div className="flex flex-wrap gap-2">
        {lista.map((f) => {
          const marcada = valor.includes(f.id)
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={marcada}
              onClick={() => onChange(marcada ? valor.filter((id) => id !== f.id) : [...valor, f.id])}
              className={cn(CHIP, marcada ? 'border-violet-700 bg-violet-600 text-white hover:bg-violet-700' : 'border-slate-300 bg-white text-slate-700 hover:border-violet-400 hover:bg-violet-50')}
            >
              {marcada ? <Check size={15} weight="bold" className="shrink-0" aria-hidden /> : null}
              <span className="min-w-0 break-words">{f.nombre}</span>
            </button>
          )
        })}
        {sugeridasQueFaltan(lista).map((nombre) => (
          <button key={nombre} type="button" disabled={creando} onClick={() => void agregar(nombre)} className={cn(CHIP, 'border-dashed border-slate-300 bg-white font-medium text-slate-600 hover:border-violet-400 hover:bg-violet-50')}>
            <Plus size={14} weight="bold" className="shrink-0" aria-hidden />
            {nombre}
          </button>
        ))}
      </div>
      <div className="mt-2.5 flex gap-2">
        <Entrada
          aria-label="Otra función"
          placeholder="Escribe otra función"
          value={nueva}
          maxLength={MAXIMO_DEL_NOMBRE_DE_FUNCION}
          onChange={(e) => {
            setNueva(e.target.value)
            setError(null)
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            // Enter agrega la funcion, no guarda la ventanilla.
            e.preventDefault()
            if (nueva.trim()) void agregar(nueva)
          }}
        />
        <Button type="button" variant="secondary" onClick={() => void agregar(nueva)} loading={creando} disabled={!nueva.trim()}>
          Agregar
        </Button>
      </div>
      {error ? (
        <p role="alert" className="mt-1.5 text-sm font-medium text-red-600">
          {error}
        </p>
      ) : (
        <p className="mt-1.5 text-xs leading-5 text-slate-500">Opcional. El portero la ve al elegir la ventanilla, y cada ventanilla llama solo a los suyos.</p>
      )}
    </fieldset>
  )
}
