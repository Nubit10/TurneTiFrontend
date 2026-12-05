'use client'

/**
 * Barra de filtros de un catalogo del dia: un buscador y la lista "Servicio",
 * con "Limpiar filtros" solo mientras algo filtra.
 *
 * Es la misma barra de Profesionales (mismas clases, iconos y textos fijos),
 * para que Consultorios se vea y se use igual. Va como franja inferior de la
 * tarjeta de "Hoy", como alli.
 *
 * Cada filtro con el ancho de lo que dice: un desplegable que no deja leer la
 * opcion que tiene puesta no informa de nada. El ancho va en el contenedor y
 * no en el campo, porque las clases base de `Seleccion` traen `w-full`.
 */
import { Broom, Faders, MagnifyingGlass } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { Entrada, Seleccion } from '@/components/admin/Campos'

export interface OpcionDeLaBarra {
  valor: string
  nombre: string
}

interface Props {
  /** Rotulo visible sobre el buscador, p. ej. "Consultorio". */
  etiqueta: string
  placeholder: string
  /** Nombre accesible del buscador, p. ej. "Buscar consultorio". */
  descripcionBusqueda: string
  busqueda: string
  alBuscar: (texto: string) => void
  servicioId: string
  alElegirServicio: (servicioId: string) => void
  servicios: readonly OpcionDeLaBarra[]
  filtrando: boolean
  alLimpiar: () => void
}

export function BarraDeFiltros(props: Props) {
  return (
    <div className="flex flex-wrap items-end gap-3 border-t border-slate-100 bg-slate-50/70 px-4 py-3.5 md:px-5">
      <label className="block min-w-[15rem] flex-1">
        <span className="mb-1.5 block text-[13px] font-medium text-slate-700">{props.etiqueta}</span>
        <span className="relative block">
          <MagnifyingGlass
            size={17}
            weight="bold"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <Entrada
            value={props.busqueda}
            onChange={(e) => props.alBuscar(e.target.value)}
            placeholder={props.placeholder}
            aria-label={props.descripcionBusqueda}
            className="pl-9"
          />
        </span>
      </label>

      <label className="block w-full sm:w-[16.5rem]">
        <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Servicio</span>
        <span className="relative block">
          <Faders
            size={17}
            weight="bold"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <Seleccion
            value={props.servicioId}
            onChange={(e) => props.alElegirServicio(e.target.value)}
            aria-label="Servicio"
            className="pl-9"
          >
            <option value="">Todos los servicios</option>
            {props.servicios.map((servicio) => (
              <option key={servicio.valor} value={servicio.valor}>
                {servicio.nombre}
              </option>
            ))}
          </Seleccion>
        </span>
      </label>

      {props.filtrando ? (
        <Button variant="ghost" onClick={props.alLimpiar}>
          <Broom size={16} weight="bold" className="text-slate-500" />
          Limpiar filtros
        </Button>
      ) : null}
    </div>
  )
}
