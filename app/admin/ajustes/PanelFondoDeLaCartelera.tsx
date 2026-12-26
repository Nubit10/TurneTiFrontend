'use client'

/**
 * "Fondo" de la cartelera: el de fabrica o liso, cada uno con su imagen; como
 * queda se ve al lado, en la vista previa (SPEC-59). Lo guarda la barra "Guardar
 * cambios" de la Cartelera con `PUT /api/settings/board`.
 *
 * Las fotos y los videos NO se eligen aqui (SPEC-50): se suben y se eligen en
 * un solo lugar, el editor de cada televisor (Televisores → un televisor →
 * Videos e imágenes). Un fondo de la galeria guardado de antes se sigue viendo
 * hasta que se cambie; ya no se puede poner otro.
 */
import Link from 'next/link'
import { MAXIMO_URL_DEL_FONDO } from '@/lib/cartelera/backend'
import { direccionDeSeccion } from '@/lib/ajustes/secciones'
import { SIN_FONDO, esFotoDeGaleria, esVideoDeGaleria } from '@/lib/turnos/fondo-pantalla'
import { CONTENIDO_DE_FABRICA } from '@/app/pantalla/MarcoCartelera'
import { FONDO_DE_LA_SALA } from '@/app/pantalla/colores-cartelera'
import { OpcionesDeAjuste } from './OpcionesDeAjuste'
import { BloqueDeApartado, NotaDeApartado } from './PanelPorApartados'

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
  if (!esFotoDeGaleria(url) && !esVideoDeGaleria(url)) return 'El fondo guardado ya no está disponible. Elige otra opción.'
  return null
}

export function resumenDelFondo(fondo: string): string {
  const opcion = opcionDelFondoDeLaCartelera(fondo)
  if (opcion === 'fabrica') return 'Imagen predeterminada'
  if (opcion === 'liso') return 'Sin imagen'
  return esVideoDeGaleria(fondo.trim()) ? 'Un video de la galería' : 'Una imagen de la galería'
}

type Props = {
  fondo: string
  alCambiar: (fondo: string) => void
}

/** Una pantalla chica: los turnos a la izquierda y lo que va al lado. */
function Muestra({ imagen }: { imagen?: string }) {
  return (
    <span aria-hidden className="flex aspect-[2/1] w-full gap-1.5 overflow-hidden rounded-lg p-2" style={{ backgroundColor: FONDO_DE_LA_SALA }}>
      <span className="flex flex-[1.6] flex-col gap-1.5 rounded-md bg-white p-1.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className="flex-1 rounded-sm bg-brand-100" />
        ))}
      </span>
      {imagen ? <span className="flex-1 rounded-md bg-cover" style={{ backgroundImage: `url("${imagen}")`, backgroundPosition: '38% top' }} /> : null}
    </span>
  )
}

export default function PanelFondoDeLaCartelera({ fondo, alCambiar }: Props) {
  const opcion = opcionDelFondoDeLaCartelera(fondo)
  return (
    <BloqueDeApartado titulo="¿Qué se muestra junto a los turnos?" detalle="Se aplica a los televisores sin fotos ni videos propios.">
      <div className="space-y-4">
        <OpcionesDeAjuste
          etiqueta="Fondo de la cartelera"
          elegida={opcion === 'galeria' ? null : opcion}
          alElegir={(id) => alCambiar(id === 'liso' ? SIN_FONDO : '')}
          opciones={[
            { id: 'fabrica', titulo: 'Imagen predeterminada', detalle: 'La que incluye el sistema', muestra: <Muestra imagen={CONTENIDO_DE_FABRICA} /> },
            { id: 'liso', titulo: 'Sin imagen', detalle: 'Los turnos ocupan todo el ancho', muestra: <Muestra /> },
          ]}
        />
        {opcion === 'galeria' ? (
          <NotaDeApartado>{problemaDelFondo(fondo) ?? 'Hoy se muestra una foto o un video guardado antes. Seguirá así hasta que elijas otra opción.'}</NotaDeApartado>
        ) : null}
        <p className="text-[13px] leading-5 text-tinta-suave">
          ¿Quieres mostrar tus fotos o videos? Se eligen en cada televisor.{' '}
          <Link href={direccionDeSeccion('sala', 'televisores')} className="whitespace-nowrap font-medium text-brand-700 underline-offset-2 hover:underline">
            Ir a Salas y televisores
          </Link>
        </p>
      </div>
    </BloqueDeApartado>
  )
}
