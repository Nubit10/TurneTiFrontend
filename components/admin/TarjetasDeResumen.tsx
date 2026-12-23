/**
 * Las cuatro tarjetas de la cabecera de los catalogos del dia: Profesionales,
 * Consultorios y Servicios.
 *
 * Son la misma pieza en las tres pantallas y por eso viven aqui: si cada una
 * copiara las suyas, el dia que cambie un rotulo o un color cambiaria solo en
 * una. Lo unico que dice cada pantalla es de que cuenta el total y que pasa
 * con los inactivos, que no es lo mismo para un doctor que para un consultorio.
 */

import { CalendarCheck, CalendarX, Prohibit, UsersThree } from '@phosphor-icons/react/dist/ssr'
import type { Icon } from '@phosphor-icons/react'
import { TarjetaIndicador, TONOS_INDICADOR } from '@/components/ui/TarjetaIndicador'
import type { ResumenCatalogo } from '@/lib/turnos/resumen-catalogo'

export type DetallesDeResumen = {
  /** Que se cuenta en el total, p. ej. "Consultorios registrados". */
  total: string
  /** Que significa estar inactivo en ese catalogo. */
  inactivos: string
}

export function TarjetasDeResumen({
  resumen,
  detalles,
  iconoTotal = UsersThree,
}: {
  resumen: ResumenCatalogo
  detalles: DetallesDeResumen
  iconoTotal?: Icon
}) {
  return (
    <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <TarjetaIndicador
        icono={iconoTotal}
        etiqueta="Total"
        valor={resumen.total}
        detalle={detalles.total}
        tono={TONOS_INDICADOR.acento}
      />
      <TarjetaIndicador
        icono={CalendarCheck}
        etiqueta="Con agenda"
        valor={resumen.conAgenda}
        detalle="Con citas hoy"
        tono={TONOS_INDICADOR.verde}
      />
      <TarjetaIndicador
        icono={CalendarX}
        etiqueta="Sin agenda"
        valor={resumen.sinAgenda}
        detalle="Activos, sin citas hoy"
        tono={TONOS_INDICADOR.ambar}
      />
      <TarjetaIndicador
        icono={Prohibit}
        etiqueta="Inactivos"
        valor={resumen.inactivos}
        detalle={detalles.inactivos}
        tono={TONOS_INDICADOR.rojo}
      />
    </div>
  )
}
