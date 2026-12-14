'use client'

/** "Copiar" que dice "Copiado" un momento. Lo usan la ventana de secretos y la guia para desarrolladores. */
import { useEffect, useState } from 'react'
import { Check, Copy } from '@phosphor-icons/react'
import { cn } from '@/lib/ui'

export function BotonCopiar({ texto, etiqueta = 'Copiar', className, oscuro = false }: { texto: string; etiqueta?: string; className?: string; oscuro?: boolean }) {
  const [copiado, setCopiado] = useState(false)
  const [fallo, setFallo] = useState(false)

  useEffect(() => {
    if (!copiado && !fallo) return
    const t = setTimeout(() => {
      setCopiado(false)
      setFallo(false)
    }, 1800)
    return () => clearTimeout(t)
  }, [copiado, fallo])

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(true)
    } catch {
      setFallo(true)
    }
  }

  return (
    <button
      type="button"
      onClick={() => void copiar()}
      aria-live="polite"
      className={cn(
        'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2',
        oscuro
          ? 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10 focus-visible:ring-white/40'
          : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus-visible:ring-brand-500/30',
        className,
      )}
    >
      {copiado ? <Check size={14} weight="bold" aria-hidden /> : <Copy size={14} aria-hidden />}
      {copiado ? 'Copiado' : fallo ? 'Selecciónalo y cópialo' : etiqueta}
    </button>
  )
}
