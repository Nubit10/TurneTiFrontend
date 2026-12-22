'use client'

/**
 * "Fondo de la sala": el de fabrica o liso. La guarda la barra "Guardar
 * cambios" de la Cartelera con `PUT /api/settings/board`.
 *
 * Las fotos y los videos NO se eligen aqui (SPEC-50): se suben y se eligen en
 * un solo lugar, el editor de cada televisor (Televisores → un televisor →
 * Videos e imágenes). Un fondo de la galeria guardado de antes se sigue viendo
 * hasta que se cambie; ya no se puede poner otro.
 */
import Link from 'next/link'
import { Warning } from '@phosphor-icons/react/dist/ssr'
import { MAXIMO_URL_DEL_FONDO } from '@/lib/cartelera/backend'
import { direccionDeSeccion } from '@/lib/ajustes/secciones'
import { FONDO_POR_DEFECTO, SIN_FONDO, esFotoDeGaleria, esVideoDeGaleria, posterDelVideo } from '@/lib/turnos/fondo-pantalla'
import { cn } from '@/lib/ui'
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
  if (url.length > MAXIMO_URL_DEL_FONDO) return `La dirección es demasiado larga (máximo ${MAXIMO_URL_DEL_FONDO} letras).`
  if (!esFotoDeGaleria(url) && !esVideoDeGaleria(url)) return 'El fondo guardado ya no sirve: elige el de fábrica o el liso.'
  return null
}

export function resumenDelFondo(fondo: string): string {
  const opcion = opcionDelFondoDeLaCartelera(fondo)
  if (opcion === 'fabrica') return 'El de fábrica'
  if (opcion === 'liso') return 'Fondo liso, sin imagen'
  return esVideoDeGaleria(fondo.trim()) ? 'Un video de la galería' : 'Una imagen de la galería'
}

const OPCIONES = [
  { id: 'fabrica', fondo: '', titulo: 'Fondo de fábrica', detalle: 'La foto que trae el sistema.' },
  { id: 'liso', fondo: SIN_FONDO, titulo: 'Liso', detalle: 'Color institucional, sin imagen.' },
] as const

type Props = {
  fondo: string
  alCambiar: (fondo: string) => void
}

export default function PanelFondoDeLaCartelera({ fondo, alCambiar }: Props) {
  const opcion = opcionDelFondoDeLaCartelera(fondo)
  const problema = problemaDelFondo(fondo)

  return (
    <div className="space-y-5">
      <div role="radiogroup" aria-label="Fondo de la cartelera" className="grid gap-3 sm:grid-cols-2">
        {OPCIONES.map(({ id, fondo: elDeLaOpcion, titulo, detalle }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={opcion === id}
            onClick={() => alCambiar(elDeLaOpcion)}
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

      {opcion === 'galeria' ? (
        <Aviso>{problema ?? 'Hoy el fondo es una foto o un video de antes. Se sigue viendo hasta que elijas el de fábrica o el liso.'}</Aviso>
      ) : null}

      <VistaPrevia fondo={fondo} />

      <p className="text-sm text-slate-600">
        Las fotos y los videos se suben y se eligen en cada televisor.{' '}
        <Link href={direccionDeSeccion('sala', 'televisores')} className="font-semibold text-brand-700 underline-offset-2 hover:underline">
          Ir a Televisores
        </Link>
      </p>
    </div>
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
