'use client'

/** Fotos, videos y archivos por enviar (SPEC-66): elegir, soltar o pegar. */
import { useEffect, useRef, useState } from 'react'
import { FilePdf, FileText, FilmStrip, Paperclip, X } from '@phosphor-icons/react'
import { toast } from '@/components/ui/toast'
import type { LimitesDeSoporte } from '@/lib/contratos/soporte'
import { ARCHIVOS_ACEPTADOS, claseDelArchivo, revisarAdjuntos, tamanoDe } from '@/lib/soporte/textos'
import { cn } from '@/lib/utils'

export interface Adjunto {
  id: string
  file: File
  /** Solo las fotos: lo que se ve antes de enviar. */
  vista: string | null
}

const soltarVistas = (adjuntos: readonly Adjunto[]) => adjuntos.forEach(({ vista }) => vista && URL.revokeObjectURL(vista))

export function useAdjuntos(limites: Pick<LimitesDeSoporte, 'fileBytes' | 'filesPerTicket'>, yaEnviados: number) {
  const [adjuntos, setAdjuntos] = useState<Adjunto[]>([])
  const ultimos = useRef(adjuntos)
  useEffect(() => {
    ultimos.current = adjuntos
  })
  useEffect(() => () => soltarVistas(ultimos.current), [])

  function agregar(archivos: Iterable<File>) {
    const { aceptados, aviso } = revisarAdjuntos([...archivos], adjuntos.length, yaEnviados, limites)
    if (aviso) toast.warning('No se agregó', aviso)
    if (!aceptados.length) return
    setAdjuntos([
      ...adjuntos,
      ...aceptados.map((file) => ({ id: crypto.randomUUID(), file, vista: claseDelArchivo(file.type) === 'image' ? URL.createObjectURL(file) : null })),
    ])
  }

  function quitar(id: string) {
    soltarVistas(adjuntos.filter((a) => a.id === id))
    setAdjuntos(adjuntos.filter((a) => a.id !== id))
  }

  /** Tras enviar: se quedan los que no salieron. */
  function dejar(pendientes: readonly File[]) {
    const quedan = adjuntos.filter((a) => pendientes.includes(a.file))
    soltarVistas(adjuntos.filter((a) => !quedan.includes(a)))
    setAdjuntos(quedan)
  }

  return { adjuntos, agregar, quitar, dejar }
}

/** Pegar una captura en el texto la adjunta. */
export function archivosPegados(evento: React.ClipboardEvent): File[] {
  const archivos = [...evento.clipboardData.files]
  if (archivos.length) evento.preventDefault()
  return archivos
}

export function BotonDeAdjuntar({ alElegir, disabled, children, className }: { alElegir: (archivos: File[]) => void; disabled?: boolean; children?: React.ReactNode; className?: string }) {
  const campo = useRef<HTMLInputElement>(null)
  return (
    <>
      <button
        type="button"
        onClick={() => campo.current?.click()}
        disabled={disabled}
        aria-label="Adjuntar fotos, videos o archivos"
        title="Adjuntar fotos, videos o archivos"
        className={cn(
          'inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-lg text-sm font-medium text-tinta-suave transition-colors hover:bg-canvas hover:text-tinta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
      >
        <Paperclip size={20} aria-hidden="true" />
        {children}
      </button>
      <input
        ref={campo}
        type="file"
        multiple
        hidden
        accept={ARCHIVOS_ACEPTADOS}
        onChange={(evento) => {
          alElegir([...(evento.target.files ?? [])])
          evento.target.value = ''
        }}
      />
    </>
  )
}

const iconoDe = (file: File) => {
  if (file.type.startsWith('video/')) return FilmStrip
  return file.type === 'application/pdf' ? FilePdf : FileText
}

export function AdjuntosPorEnviar({ adjuntos, alQuitar, disabled }: { adjuntos: readonly Adjunto[]; alQuitar: (id: string) => void; disabled?: boolean }) {
  if (!adjuntos.length) return null
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Archivos por enviar">
      {adjuntos.map(({ id, file, vista }) => {
        const Icono = iconoDe(file)
        return (
          <li key={id} className="flex h-12 max-w-full items-center gap-2 rounded-lg border border-borde bg-superficie pl-1.5 pr-1">
            {vista ? (
              // eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:), next/image no la optimiza
              <img src={vista} alt="" className="h-9 w-9 shrink-0 rounded-md object-cover" />
            ) : (
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-primario-suave text-brand-700">
                <Icono size={18} aria-hidden="true" />
              </span>
            )}
            <span className="min-w-0">
              <span className="block max-w-[10rem] truncate text-[13px] font-medium text-tinta">{file.name}</span>
              <span className="block text-xs text-tinta-suave">{tamanoDe(file.size)}</span>
            </span>
            <button
              type="button"
              onClick={() => alQuitar(id)}
              disabled={disabled}
              aria-label={`Quitar ${file.name}`}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-tinta-suave transition-colors hover:bg-canvas hover:text-tinta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-40"
            >
              <X size={14} weight="bold" aria-hidden="true" />
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Cuanto va de la subida; solo se ve con archivos. */
export function AvanceDeSubida({ fraccion }: { fraccion: number | null }) {
  if (fraccion === null) return null
  const porcentaje = Math.round(fraccion * 100)
  return (
    <div className="flex items-center gap-3 text-xs text-tinta-suave" role="status">
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
        <span className="block h-full rounded-full bg-primario transition-[width] duration-200" style={{ width: `${porcentaje}%` }} />
      </span>
      <span className="tabular-nums">{porcentaje < 100 ? `Subiendo ${porcentaje} %` : 'Guardando…'}</span>
    </div>
  )
}
