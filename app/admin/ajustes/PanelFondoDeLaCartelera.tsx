'use client'

/**
 * "Fondo de la sala" (SPEC-22 y SPEC-30): el de fabrica, liso, o una imagen o
 * un video de la galeria del negocio. Elegir edita una copia; la guarda la
 * barra "Guardar cambios" de la Cartelera con `PUT /api/settings/board`.
 *
 * Aqui solo se ELIGE (SPEC-35): subir y borrar fotos y videos se hace en el
 * editor de cada televisor (Televisores → un televisor → Contenido), donde se
 * usan. Por eso este panel ya no es un modulo de carga aparte.
 */
import { useState } from 'react'
import Link from 'next/link'
import { CheckCircle, FilmStrip, Image as IconoImagen, Warning } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Loader'
import { Pestanas } from '@/components/ui/Pestanas'
import { MAXIMO_URL_DEL_FONDO } from '@/lib/cartelera/backend'
import { direccionDeSeccion } from '@/lib/ajustes/secciones'
import { duracionLegible, marcarEnUso, type ElementoDeGaleria, type TipoDeElemento } from '@/lib/galeria/backend'
import { FONDO_POR_DEFECTO, SIN_FONDO, esFotoDeGaleria, esVideoDeGaleria, posterDelVideo } from '@/lib/turnos/fondo-pantalla'
import { cn } from '@/lib/ui'
import { useGaleria } from '@/components/galeria/useGaleria'
import { ESTILO_DEL_MEDIO, MedioCompleto } from '@/app/pantalla/MedioCompleto'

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
  {
    id: 'fabrica',
    titulo: 'Fondo de fábrica',
    detalle: 'La foto que trae el sistema.',
  },
  { id: 'liso', titulo: 'Liso', detalle: 'Color institucional, sin imagen.' },
  {
    id: 'galeria',
    titulo: 'De la galería',
    detalle: 'Una foto o un video ya subido.',
  },
]

const DONDE_SE_SUBE = direccionDeSeccion('sala', 'televisores')

const PESTANAS = [
  { id: 'imagen', etiqueta: 'Imágenes', icono: IconoImagen },
  { id: 'video', etiqueta: 'Videos', icono: FilmStrip },
] as const

type Props = {
  fondo: string
  /** El que esta guardado: lleva la marca "En uso". */
  fondoGuardado: string
  alCambiar: (fondo: string) => void
  /** Ya no se usa aqui (se borra desde los televisores); se conserva para no cambiar a quien lo llama. */
  alQuitarseElFondo?: () => void
}

export default function PanelFondoDeLaCartelera({ fondo, fondoGuardado, alCambiar }: Props) {
  const opcion = opcionDelFondoDeLaCartelera(fondo)
  const elegido = fondo.trim()
  const { galeria, error } = useGaleria()
  const [pestana, setPestana] = useState<TipoDeElemento>(() => (esVideoDeGaleria(fondoGuardado) ? 'video' : 'imagen'))
  function elegirOpcion(id: Opcion) {
    if (id === opcion) return
    if (id === 'fabrica') alCambiar('')
    else if (id === 'liso') alCambiar(SIN_FONDO)
    // De la galeria: el primero de la pestana abierta, si hay; si no, un espacio hasta elegir.
    else alCambiar(galeria?.elementos.find((e) => e.tipo === pestana)?.url ?? ' ')
  }

  const elementos = galeria ? marcarEnUso(galeria.elementos, fondoGuardado) : []
  const deLaPestana = elementos.filter((e) => e.tipo === pestana)
  const tope = galeria ? (pestana === 'imagen' ? galeria.limites.imagenes : galeria.limites.videos) : 0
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
            pestanas={PESTANAS.map((p) => ({
              ...p,
              contador: galeria ? elementos.filter((e) => e.tipo === p.id).length : null,
            }))}
            activa={pestana}
            alCambiar={setPestana}
          />
          <Link href={DONDE_SE_SUBE} className="text-sm font-semibold text-brand-700 underline-offset-2 hover:underline">
            Subir fotos o videos (en cada televisor)
          </Link>
        </div>

        {error ? <Aviso>{error}</Aviso> : null}

        {galeria ? (
          <p className="text-xs text-slate-500">
            {pestana === 'imagen' ? `${deLaPestana.length} de ${tope} imágenes en la galería.` : `${deLaPestana.length} de ${tope} videos en la galería. De fondo se ve sin sonido y en bucle.`}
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
            {pestana === 'imagen' ? 'Aún no hay imágenes. Súbelas desde el Contenido de un televisor.' : 'Aún no hay videos. Súbelos desde el Contenido de un televisor.'}
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {deLaPestana.map((elemento) => (
              <Miniatura key={elemento.id} elemento={elemento} elegido={elegido === elemento.url} alPonerDeFondo={() => alCambiar(elemento.url)} />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function Miniatura({ elemento, elegido, alPonerDeFondo }: { elemento: ElementoDeGaleria; elegido: boolean; alPonerDeFondo: () => void }) {
  const [rota, setRota] = useState(false)
  const imagen = elemento.miniatura ?? (elemento.tipo === 'video' ? posterDelVideo(elemento.url) : elemento.url)
  return (
    <li className={cn('overflow-hidden rounded-lg border bg-superficie', elegido ? 'border-primario ring-1 ring-primario' : 'border-borde')}>
      <div className="relative aspect-video bg-slate-100">
        {rota ? (
          <span className="grid h-full place-items-center text-slate-400">{elemento.tipo === 'video' ? <FilmStrip size={28} aria-hidden /> : <IconoImagen size={28} aria-hidden />}</span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- miniatura de Cloudinary
          <img src={imagen} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setRota(true)} />
        )}
        {elemento.tipo === 'video' && elemento.duracion !== null ? (
          <span className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-medium text-white">{duracionLegible(elemento.duracion)}</span>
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
        </div>
      </div>
    </li>
  )
}

function VistaPrevia({ fondo }: { fondo: string }) {
  const opcion = opcionDelFondoDeLaCartelera(fondo)
  const url = fondo.trim()
  const clase = 'aspect-video w-full overflow-hidden rounded-xl border border-borde bg-[var(--turnos-bg)]'
  // Lo de la galeria, llenando el recuadro como en el televisor.
  if (opcion === 'galeria' && esVideoDeGaleria(url)) {
    return (
      <div className={clase}>
        <MedioCompleto>
          <video key={url} src={url} poster={posterDelVideo(url)} autoPlay muted loop playsInline aria-label="Vista previa del fondo" style={ESTILO_DEL_MEDIO} />
        </MedioCompleto>
      </div>
    )
  }
  if (opcion === 'galeria' && esFotoDeGaleria(url)) {
    return (
      <div className={clase}>
        <MedioCompleto>
          {/* eslint-disable-next-line @next/next/no-img-element -- imagen de la galeria (Cloudinary) */}
          <img src={url} alt="Vista previa del fondo" style={ESTILO_DEL_MEDIO} />
        </MedioCompleto>
      </div>
    )
  }
  const imagen = opcion === 'fabrica' ? FONDO_POR_DEFECTO : null
  return <div className={cn(clase, 'bg-cover bg-center')} style={imagen ? { backgroundImage: `url("${imagen}")` } : undefined} aria-label="Vista previa del fondo" role="img" />
}

function Aviso({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
      <Warning size={20} weight="fill" className="mt-0.5 shrink-0 text-amber-600" />
      <span className="min-w-0 flex-1">{children}</span>
    </div>
  )
}
