/**
 * Tarjeta de cifra para las cabeceras de los tableros.
 *
 * La cifra es lo mas grande porque es lo unico que se mira desde lejos; la
 * etiqueta va arriba en gris y la aclaracion debajo, tambien en gris,
 * para quien se detiene a leerla. El color va en el chip del icono y en una
 * linea fina al pie: senala la tarjeta sin convertirla en un bloque de color.
 *
 * Vive aqui y no dentro de una pantalla porque la usan varios tableros
 * (turnos en curso, profesionales) y son la misma pieza: si se copia, el dia
 * que cambie el tamano de la cifra cambiara solo en una de ellas.
 */

import type { Icon } from '@phosphor-icons/react'
import { Card } from './Card'

export type TonoIndicador = {
  /** Linea de acento al pie de la tarjeta, en color pleno. */
  barra: string
  /** Chip del icono: fondo palido con el glifo en el tono fuerte. */
  disco: string
  /** Color del detalle cuando hay que llamar la atencion. */
  texto: string
}

/** Los tonos que se repiten en los tableros, para no reescribirlos en cada uno. */
export const TONOS_INDICADOR = {
  // Colores semanticos de Turnetix — Medical Blue (principal / fondo / borde).
  acento: { barra: 'bg-brand-600', disco: 'bg-brand-50 text-brand-600 ring-brand-200', texto: 'text-brand-700' },
  verde: { barra: 'bg-green-600', disco: 'bg-green-50 text-green-700 ring-green-200', texto: 'text-green-700' },
  ambar: { barra: 'bg-amber-500', disco: 'bg-amber-50 text-amber-700 ring-amber-200', texto: 'text-amber-700' },
  rojo: { barra: 'bg-red-600', disco: 'bg-red-50 text-red-600 ring-red-200', texto: 'text-red-600' },
  pizarra: { barra: 'bg-slate-400', disco: 'bg-slate-100 text-slate-600 ring-slate-200', texto: 'text-slate-600' },
} satisfies Record<string, TonoIndicador>

/*
 * EL COLOR VIVE EN EL CHIP DEL ICONO; LA CIFRA, SIEMPRE EN TINTA OSCURA.
 *
 * Con cada tarjeta pintando su etiqueta o su disco en color pleno, la fila de
 * cuatro se leia como cuatro piezas sueltas. Asi se lee como un bloque: el
 * rotulo arriba en gris, el icono en su chip palido a la derecha, la cifra
 * grande y el detalle debajo. Una linea fina al pie deja el tono de reojo.
 */
export function TarjetaIndicador({
  icono: Icono,
  etiqueta,
  valor,
  detalle,
  tono,
}: {
  icono: Icon
  etiqueta: string
  /** Una cifra, o "—" cuando no hay dato (no es 0). */
  valor: number | string
  detalle: string
  tono: TonoIndicador
}) {
  // Al estilo Terram con Medical Blue: rotulo pequeño en gris, la cifra
  // grande en tinta y el icono en un chip suave del tono de la tarjeta.
  return (
    <Card padded={false} className="transition-colors hover:border-slate-300">
      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs leading-4 sm:truncate font-medium text-slate-600">{etiqueta}</p>
            <p data-cifras className="mt-2 text-[28px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-slate-900 sm:text-[30px]">
              {valor}
            </p>
          </div>
          <span className={`grid size-9 shrink-0 place-items-center rounded-xl ring-1 ${tono.disco}`} aria-hidden="true">
            <Icono size={18} weight="duotone" />
          </span>
        </div>
        <p className="mt-3 flex min-w-0 items-center gap-1.5 text-xs text-slate-500">
          <span className={`size-1.5 shrink-0 rounded-full ${tono.barra}`} aria-hidden="true" />
          <span className="min-w-0 leading-4 sm:truncate">{detalle}</span>
        </p>
      </div>
    </Card>
  )
}
