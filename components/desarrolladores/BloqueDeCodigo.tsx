'use client'

/**
 * Un bloque de codigo con resaltado sencillo (cadenas, comentarios, numeros y
 * palabras clave) y "Copiar". Sin `dangerouslySetInnerHTML`: el texto se
 * parte en `<span>`.
 */
import type { ReactNode } from 'react'
import { BotonCopiar } from '@/components/integraciones/BotonCopiar'
import { cn } from '@/lib/ui'

const PALABRAS = new Set([
  'const', 'let', 'await', 'async', 'function', 'return', 'if', 'else', 'import', 'from', 'export', 'new', 'do', 'while', 'for', 'of', 'in',
  'def', 'with', 'as', 'try', 'except', 'raise', 'break', 'True', 'False', 'None', 'null', 'true', 'false', 'undefined', 'curl', 'elif', 'not', 'or', 'and',
])

const FICHA = /("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\/\/[^\n]*|#[^\n!{]*$)|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_]+\b)/gm

function resaltar(codigo: string) {
  const piezas: React.ReactNode[] = []
  let ultimo = 0
  let i = 0
  for (const m of codigo.matchAll(FICHA)) {
    const inicio = m.index ?? 0
    if (inicio > ultimo) piezas.push(codigo.slice(ultimo, inicio))
    const [todo, cadena, comentario, numero, palabra] = m
    if (cadena) {
      const esClave = /^\s*:/.test(codigo.slice(inicio + todo.length))
      piezas.push(<span key={i++} className={esClave ? 'text-sky-300' : 'text-emerald-300'}>{todo}</span>)
    } else if (comentario) piezas.push(<span key={i++} className="italic text-slate-500">{todo}</span>)
    else if (numero) piezas.push(<span key={i++} className="text-amber-300">{todo}</span>)
    else if (palabra && PALABRAS.has(palabra)) piezas.push(<span key={i++} className="text-fuchsia-300">{todo}</span>)
    else piezas.push(todo)
    ultimo = inicio + todo.length
  }
  if (ultimo < codigo.length) piezas.push(codigo.slice(ultimo))
  return piezas
}

/**
 * `pestanas` va en la cabecera en lugar del titulo (por ejemplo, REST /
 * Webhook / WebSocket de un comando).
 */
export function BloqueDeCodigo({
  codigo,
  titulo,
  className,
  pestanas,
  alto = 'max-h-[460px]',
}: {
  codigo: string
  titulo?: ReactNode
  className?: string
  pestanas?: ReactNode
  alto?: string
}) {
  return (
    <div className={cn('overflow-hidden rounded-xl border border-slate-800 bg-[#0d1424] shadow-[0_1px_2px_rgba(0,0,0,0.08)]', className)}>
      <div className="flex min-h-10 items-center justify-between gap-3 border-b border-white/[0.08] bg-white/[0.03] pl-3 pr-1.5">
        {pestanas ?? <span className="truncate text-xs font-medium text-slate-400">{titulo ?? ''}</span>}
        <BotonCopiar texto={codigo} oscuro className="h-7 border-transparent bg-transparent" />
      </div>
      <pre className={cn('custom-scrollbar overflow-auto p-4 text-[12.5px] leading-[1.7] text-slate-200', alto)}>
        <code className="font-mono">{resaltar(codigo)}</code>
      </pre>
    </div>
  )
}

/** Pestañas pequeñas para la cabecera de un bloque de codigo. */
export function PestanasDelCodigo<T extends string>({
  opciones,
  valor,
  alCambiar,
  etiqueta,
}: {
  opciones: ReadonlyArray<{ id: T; texto: string; apagada?: string }>
  valor: T
  alCambiar: (v: T) => void
  etiqueta: string
}) {
  return (
    <div role="tablist" aria-label={etiqueta} className="flex min-w-0 gap-0.5 overflow-x-auto py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={valor === o.id}
          disabled={Boolean(o.apagada)}
          title={o.apagada}
          onClick={() => alCambiar(o.id)}
          className={cn(
            'whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35',
            valor === o.id ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200',
          )}
        >
          {o.texto}
        </button>
      ))}
    </div>
  )
}
