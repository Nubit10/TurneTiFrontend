'use client'

/**
 * "Fondo de la sala" (SPEC-22 y SPEC-30): el de fabrica, liso, o una imagen o
 * un video de la galeria del negocio. Elegir edita una copia; la guarda la
 * barra "Guardar cambios" de la Cartelera con `PUT /api/settings/board`.
 *
 * Subir y borrar de la galeria NO esperan a "Guardar": van solos al Backend
 * (`/api/media`). Borrar el que esta de fondo lo devuelve al de fabrica en el
 * servidor; aqui se relee la cartelera (`alQuitarseElFondo`).
 */
import { useEffect, useRef, useState } from 'react'
import { CheckCircle, FilmStrip, Image as IconoImagen, Trash, UploadSimple, Warning } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { Skeleton } from '@/components/ui/Loader'
import { Pestanas } from '@/components/ui/Pestanas'
import { toast } from '@/components/ui/toast'
import { mensajeDeError } from '@/lib/api/cliente'
import { MAXIMO_URL_DEL_FONDO } from '@/lib/cartelera/backend'
import {
  ACEPTA,
  duracionLegible,
  marcarEnUso,
  problemaDelArchivo,
  tipoDelArchivo,
  type ElementoDeGaleria,
  type TipoDeElemento,
} from '@/lib/galeria/backend'
import { FONDO_POR_DEFECTO, SIN_FONDO, esFotoDeGaleria, esVideoDeGaleria, posterDelVideo } from '@/lib/turnos/fondo-pantalla'
import { cn } from '@/lib/ui'
import { useGaleria } from './useGaleria'

type Opcion = 'fabrica' | 'liso' | 'galeria'

export function opcionDelFondoDeLaCartelera(fondo: string): Opcion {
  if (fondo === '') return 'fabrica'
  if (fondo === SIN_FONDO) return 'liso'
  return 'galeria'
}

/** Lo que impide guardar el fondo, o null. */
export function problemaDelFondo(fondo: string): string | null {
  if (opcionDelFondoDeLaCartelera(fondo) !== 'galeria') return null
  const url = fondo.trim()
  if (!url) return 'Elige una imagen o un video de la galería.'
  if (url.length > MAXIMO_URL_DEL_FONDO) return `La dirección es demasiado larga (máximo ${MAXIMO_URL_DEL_FONDO} letras).`
  if (!esFotoDeGaleria(url) && !esVideoDeGaleria(url)) return 'El fondo guardado no es de la galería: elige otro.'
  return null
}

export function resumenDelFondo(fondo: string): string {
  const opcion = opcionDelFondoDeLaCartelera(fondo)
  if (opcion === 'fabrica') return 'El de fábrica'
  if (opcion === 'liso') return 'Fondo liso, sin imagen'
  return esVideoDeGaleria(fondo.trim()) ? 'Un video de la galería' : 'Una imagen de la galería'
}

const OPCIONES: { id: Opcion; titulo: string; detalle: string }[] = [
  { id: 'fabrica', titulo: 'Fondo de fábrica', detalle: 'La foto que trae el sistema.' },
  { id: 'liso', titulo: 'Liso', detalle: 'Color institucional, sin imagen.' },
  { id: 'galeria', titulo: 'De la galería', detalle: 'Una imagen o un video subido aquí.' },
]

const SIN_SUBIDA = 'La subida de imágenes no está configurada en el servidor.'

const PESTANAS = [
  { id: 'imagen', etiqueta: 'Imágenes', icono: IconoImagen },
  { id: 'video', etiqueta: 'Videos', icono: FilmStrip },
] as const

type Props = {
  fondo: string
  /** El que esta guardado: lleva la marca "En uso". */
  fondoGuardado: string
  alCambiar: (fondo: string) => void
  /** Se borro el elemento que estaba de fondo: el servidor volvio al de fabrica. */
  alQuitarseElFondo: () => void
}

export default function PanelFondoDeLaCartelera({ fondo, fondoGuardado, alCambiar, alQuitarseElFondo }: Props) {
  const opcion = opcionDelFondoDeLaCartelera(fondo)
  const elegido = fondo.trim()
  const { galeria, error, recargar, subir, borrar } = useGaleria()
  const [pestana, setPestana] = useState<TipoDeElemento>(() => (esVideoDeGaleria(fondoGuardado) ? 'video' : 'imagen'))
  const [avance, setAvance] = useState<number | null>(null)
  const [aBorrar, setABorrar] = useState<ElementoDeGaleria | null>(null)
  const [borrando, setBorrando] = useState(false)
  const entrada = useRef<HTMLInputElement>(null)
  const subiendo = avance !== null

  // A mitad de una subida no se sale de la pagina sin preguntar.
  useEffect(() => {
    if (!subiendo) return
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [subiendo])

  function elegirOpcion(id: Opcion) {
    if (id === opcion) return
    if (id === 'fabrica') alCambiar('')
    else if (id === 'liso') alCambiar(SIN_FONDO)
    // De la galeria: el primero de la pestana abierta, si hay; si no, un espacio hasta elegir.
    else alCambiar(galeria?.elementos.find((e) => e.tipo === pestana)?.url ?? ' ')
  }

  async function alElegirArchivo(archivo: File | undefined) {
    if (entrada.current) entrada.current.value = ''
    if (!archivo || !galeria || subiendo) return
    const tipo = tipoDelArchivo(archivo)
    const segundos = tipo === 'video' ? await duracionDelVideo(archivo) : null
    const problema = problemaDelArchivo(archivo, galeria, segundos)
    if (problema) {
      toast.error('No se puede subir ese archivo', problema)
      return
    }
    setAvance(0)
    try {
      const nuevo = await subir(archivo, setAvance)
      setPestana(nuevo.tipo)
      toast.success(nuevo.tipo === 'video' ? 'Video subido' : 'Imagen subida', 'Pulsa "Poner de fondo" y guarda para verla en los televisores.')
    } catch (fallo) {
      toast.error('No se pudo subir el archivo', mensajeDeError(fallo))
    } finally {
      setAvance(null)
    }
  }

  async function confirmarBorrado() {
    if (!aBorrar) return
    const borrado = aBorrar
    const estabaDeFondo = borrado.url === fondoGuardado.trim()
    setBorrando(true)
    try {
      await borrar(borrado.id)
      setABorrar(null)
      if (elegido === borrado.url) alCambiar('')
      if (estabaDeFondo) {
        alQuitarseElFondo()
        toast.info('Borrado', 'Los televisores vuelven al fondo de fábrica.')
      } else {
        toast.success('Borrado de la galería')
      }
    } catch (fallo) {
      toast.error('No se pudo borrar', mensajeDeError(fallo))
      void recargar()
    } finally {
      setBorrando(false)
    }
  }

  const elementos = galeria ? marcarEnUso(galeria.elementos, fondoGuardado) : []
  const deLaPestana = elementos.filter((e) => e.tipo === pestana)
  const tope = galeria ? (pestana === 'imagen' ? galeria.limites.imagenes : galeria.limites.videos) : 0
  const puedeSubir = Boolean(galeria?.configurada) && !subiendo
  const problema = problemaDelFondo(fondo)

  return (
    <div className="space-y-5">
      <div role="radiogroup" aria-label="Fondo de la cartelera" className="grid gap-3 sm:grid-cols-3">
        {OPCIONES.map(({ id, titulo, detalle }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={opcion === id}
            onClick={() => elegirOpcion(id)}
            className={cn(
              'rounded-xl border px-4 py-3 text-left transition-colors',
              opcion === id ? 'border-primario bg-brand-50 ring-1 ring-primario' : 'border-borde bg-superficie hover:bg-slate-50',
            )}
          >
            <span className="block text-sm font-semibold text-tinta">{titulo}</span>
            <span className="mt-0.5 block text-xs text-slate-500">{detalle}</span>
          </button>
        ))}
      </div>

      <VistaPrevia fondo={fondo} />
      {opcion === 'galeria' && problema ? <Aviso>{problema}</Aviso> : null}

      <div className="space-y-4 rounded-xl border border-borde p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Pestanas
            idBase="galeria"
            etiqueta="Galería del negocio"
            pestanas={PESTANAS.map((p) => ({ ...p, contador: galeria ? elementos.filter((e) => e.tipo === p.id).length : null }))}
            activa={pestana}
            alCambiar={setPestana}
          />
          <input
            ref={entrada}
            type="file"
            accept={ACEPTA[pestana]}
            className="hidden"
            onChange={(e) => void alElegirArchivo(e.target.files?.[0])}
          />
          <Button
            size="sm"
            onClick={() => entrada.current?.click()}
            disabled={!puedeSubir}
            loading={subiendo}
            title={galeria && !galeria.configurada ? SIN_SUBIDA : undefined}
          >
            {subiendo ? null : <UploadSimple size={16} weight="bold" />}
            {pestana === 'imagen' ? 'Subir imagen' : 'Subir video'}
          </Button>
        </div>

        {galeria && !galeria.configurada ? <Aviso>{SIN_SUBIDA}</Aviso> : null}
        {error ? <Aviso>{error}</Aviso> : null}
        {subiendo ? <BarraDeAvance fraccion={avance} /> : null}

        {galeria ? (
          <p className="text-xs text-slate-500">
            {pestana === 'imagen'
              ? `PNG, JPG o WEBP hasta ${Math.round(galeria.limites.bytesImagen / 1048576)} MB. ${deLaPestana.length} de ${tope}.`
              : `MP4, WEBM o MOV hasta ${Math.round(galeria.limites.bytesVideo / 1048576)} MB y ${Math.round(galeria.limites.segundosVideo / 60)} minutos. Se ve sin sonido y en bucle. ${deLaPestana.length} de ${tope}.`}
          </p>
        ) : null}

        {!galeria && !error ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="aspect-video w-full rounded-lg" />
            ))}
          </div>
        ) : galeria && !deLaPestana.length ? (
          <p className="rounded-lg bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
            {pestana === 'imagen' ? 'Aún no hay imágenes.' : 'Aún no hay videos.'}
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {deLaPestana.map((elemento) => (
              <Miniatura
                key={elemento.id}
                elemento={elemento}
                elegido={elegido === elemento.url}
                alPonerDeFondo={() => alCambiar(elemento.url)}
                alBorrar={() => setABorrar(elemento)}
              />
            ))}
          </ul>
        )}
      </div>

      <ConfirmModal
        open={aBorrar !== null}
        onClose={() => (borrando ? undefined : setABorrar(null))}
        onConfirm={() => void confirmarBorrado()}
        loading={borrando}
        danger
        title={aBorrar?.tipo === 'video' ? '¿Borrar este video?' : '¿Borrar esta imagen?'}
        description={
          aBorrar && aBorrar.url === fondoGuardado.trim()
            ? 'Es el fondo de la sala; volverá el de fábrica.'
            : 'Se quita de la galería. No se puede deshacer.'
        }
        confirmLabel="Borrar"
      />
    </div>
  )
}

function Miniatura({
  elemento,
  elegido,
  alPonerDeFondo,
  alBorrar,
}: {
  elemento: ElementoDeGaleria
  elegido: boolean
  alPonerDeFondo: () => void
  alBorrar: () => void
}) {
  const [rota, setRota] = useState(false)
  const imagen = elemento.miniatura ?? (elemento.tipo === 'video' ? posterDelVideo(elemento.url) : elemento.url)
  return (
    <li
      className={cn(
        'overflow-hidden rounded-lg border bg-superficie',
        elegido ? 'border-primario ring-1 ring-primario' : 'border-borde',
      )}
    >
      <div className="relative aspect-video bg-slate-100">
        {rota ? (
          <span className="grid h-full place-items-center text-slate-400">
            {elemento.tipo === 'video' ? <FilmStrip size={28} aria-hidden /> : <IconoImagen size={28} aria-hidden />}
          </span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- miniatura de Cloudinary
          <img src={imagen} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setRota(true)} />
        )}
        {elemento.tipo === 'video' && elemento.duracion !== null ? (
          <span className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-medium text-white">
            {duracionLegible(elemento.duracion)}
          </span>
        ) : null}
        {elemento.enUso || elegido ? (
          <span
            className={cn(
              'absolute left-1.5 top-1.5 flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold',
              elemento.enUso ? 'bg-emerald-600 text-white' : 'bg-white text-brand-700 ring-1 ring-brand-200',
            )}
          >
            <CheckCircle size={12} weight="fill" aria-hidden />
            {elemento.enUso ? (elegido ? 'En uso' : 'En uso (cambia al guardar)') : 'Elegido, sin guardar'}
          </span>
        ) : null}
      </div>
      <div className="space-y-2 p-2">
        <p className="truncate text-xs text-slate-600" title={elemento.nombre}>
          {elemento.nombre || (elemento.tipo === 'video' ? 'Video' : 'Imagen')}
        </p>
        <div className="flex gap-1.5">
          <Button size="sm" variant={elegido ? 'secondary' : 'primary'} className="flex-1" onClick={alPonerDeFondo} disabled={elegido}>
            {elegido ? 'De fondo' : 'Poner de fondo'}
          </Button>
          <Button size="iconSm" variant="ghost" onClick={alBorrar} aria-label={`Borrar ${elemento.nombre || 'elemento'}`} title="Borrar">
            <Trash size={16} />
          </Button>
        </div>
      </div>
    </li>
  )
}

function VistaPrevia({ fondo }: { fondo: string }) {
  const opcion = opcionDelFondoDeLaCartelera(fondo)
  const url = fondo.trim()
  const clase = 'aspect-video w-full overflow-hidden rounded-xl border border-borde bg-[var(--turnos-bg)]'
  if (opcion === 'galeria' && esVideoDeGaleria(url)) {
    return (
      <div className={clase}>
        <video
          key={url}
          src={url}
          poster={posterDelVideo(url)}
          autoPlay
          muted
          loop
          playsInline
          aria-label="Vista previa del fondo"
          className="h-full w-full object-cover"
        />
      </div>
    )
  }
  const imagen = opcion === 'fabrica' ? FONDO_POR_DEFECTO : opcion === 'galeria' && esFotoDeGaleria(url) ? url : null
  return (
    <div
      className={cn(clase, 'bg-cover bg-center')}
      style={imagen ? { backgroundImage: `url("${imagen}")` } : undefined}
      aria-label="Vista previa del fondo"
      role="img"
    />
  )
}

function BarraDeAvance({ fraccion }: { fraccion: number | null }) {
  const porcentaje = Math.round((fraccion ?? 0) * 100)
  const procesando = porcentaje >= 100
  return (
    <div className="space-y-1.5" role="status" aria-live="polite">
      <div className="flex justify-between text-xs text-slate-600">
        <span>{procesando ? 'Procesando en el servidor… no cierres esta página.' : 'Subiendo… no cierres esta página.'}</span>
        <span>{porcentaje} %</span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={porcentaje}
        aria-label="Avance de la subida"
      >
        <div className={cn('h-full bg-brand-600 transition-[width]', procesando && 'animate-pulse')} style={{ width: `${porcentaje}%` }} />
      </div>
    </div>
  )
}

function Aviso({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
      <Warning size={20} weight="fill" className="mt-0.5 shrink-0 text-amber-600" />
      <span className="min-w-0 flex-1">{children}</span>
    </div>
  )
}

/** Cuanto dura el video, si el navegador lo puede leer en 5 s; si no, `null` (lo revisa el servidor). */
function duracionDelVideo(archivo: File): Promise<number | null> {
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
