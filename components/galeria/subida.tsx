'use client'

/**
 * Subir fotos y videos a la galeria del negocio desde donde se usan (SPEC-35:
 * el editor de cada televisor). Varios archivos a la vez, uno tras otro, con
 * su avance; cada uno se revisa antes (formato, peso, duracion, cupo) y los
 * que no sirven se dicen sin frenar a los demas.
 */
import { useEffect, useState } from 'react'
import { toast } from '@/components/ui/toast'
import { mensajeDeError } from '@/lib/api/cliente'
import { problemaDelArchivo, type ElementoDeGaleria, type Galeria } from '@/lib/galeria/backend'
import { posterDelVideo } from '@/lib/turnos/fondo-pantalla'
import { cn } from '@/lib/ui'

/** La imagen para mostrar un elemento: su miniatura, el primer cuadro del video o la imagen. */
export function imagenDelElemento(e: ElementoDeGaleria): string {
  return e.miniatura ?? (e.tipo === 'video' ? posterDelVideo(e.url) : e.url)
}

export interface Subida {
  /** 0–1 del archivo en curso; null = nada subiendo. */
  avance: number | null
  /** "2 de 3", con varios. */
  cual: string | null
}

type Subir = (archivo: File, alAvanzar: (fraccion: number) => void) => Promise<ElementoDeGaleria>

/** Sube los archivos en orden; devuelve los que quedaron en la galeria. */
export function useSubidaALaGaleria(galeria: Galeria | null, subir: Subir) {
  const [subida, setSubida] = useState<Subida>({ avance: null, cual: null })
  const subiendo = subida.avance !== null

  // A mitad de una subida no se sale de la pagina sin preguntar.
  useEffect(() => {
    if (!subiendo) return
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [subiendo])

  async function subirArchivos(archivos: File[]): Promise<ElementoDeGaleria[]> {
    if (!galeria || subiendo || archivos.length === 0) return []
    const subidos: ElementoDeGaleria[] = []
    let elementos = galeria.elementos
    for (const [i, archivo] of archivos.entries()) {
      const segundos = archivo.type.startsWith('video/') ? await duracionDelVideo(archivo) : null
      const problema = problemaDelArchivo(archivo, { limites: galeria.limites, elementos }, segundos)
      if (problema) {
        toast.error(`No se puede subir «${archivo.name}»`, problema)
        continue
      }
      setSubida({ avance: 0, cual: archivos.length > 1 ? `${i + 1} de ${archivos.length}` : null })
      try {
        const nuevo = await subir(archivo, (fraccion) => setSubida((s) => ({ ...s, avance: fraccion })))
        subidos.push(nuevo)
        elementos = [nuevo, ...elementos]
      } catch (fallo) {
        toast.error(`No se pudo subir «${archivo.name}»`, mensajeDeError(fallo))
      }
    }
    setSubida({ avance: null, cual: null })
    if (subidos.length) toast.success(subidos.length === 1 ? 'Archivo subido' : `${subidos.length} archivos subidos`, 'Ya está en la galería y en este televisor. Guarda los cambios para verlo en la pantalla.')
    return subidos
  }

  return { subida, subiendo, subirArchivos }
}

export function BarraDeAvance({ subida }: { subida: Subida }) {
  if (subida.avance === null) return null
  const porcentaje = Math.round(subida.avance * 100)
  const procesando = porcentaje >= 100
  return (
    <div className="space-y-1.5" role="status" aria-live="polite">
      <div className="flex justify-between text-xs text-slate-600">
        <span>
          {procesando ? 'Procesando en el servidor…' : 'Subiendo…'}
          {subida.cual ? ` (${subida.cual})` : ''} No cierres esta página.
        </span>
        <span>{porcentaje} %</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={porcentaje} aria-label="Avance de la subida">
        <div className={cn('h-full bg-brand-600 transition-[width]', procesando && 'animate-pulse')} style={{ width: `${porcentaje}%` }} />
      </div>
    </div>
  )
}

/** Cuanto dura el video, si el navegador lo puede leer en 5 s; si no, `null` (lo revisa el servidor). */
export function duracionDelVideo(archivo: File): Promise<number | null> {
  return new Promise((resolver) => {
    const url = URL.createObjectURL(archivo)
    const video = document.createElement('video')
    const terminar = (segundos: number | null) => {
      clearTimeout(reloj)
      URL.revokeObjectURL(url)
      resolver(segundos)
    }
    const reloj = setTimeout(() => terminar(null), 5000)
    video.preload = 'metadata'
    video.onloadedmetadata = () => terminar(Number.isFinite(video.duration) ? video.duration : null)
    video.onerror = () => terminar(null)
    video.src = url
  })
}
