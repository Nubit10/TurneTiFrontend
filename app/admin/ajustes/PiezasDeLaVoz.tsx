'use client'

/**
 * Piezas de la ventana "Voz del llamado" (SPEC-26): que se dice y en que
 * orden, la frase de cada servicio y como se dice cada consultorio. Solo
 * pintan; las reglas viven en `lib/voz/backend.ts`.
 */
import { ArrowDown, ArrowUp, Play, Plus, X } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { Entrada } from '@/components/admin/Campos'
import {
  LARGO_MAXIMO_DE_FRASE,
  LARGO_MAXIMO_DEL_CONSULTORIO,
  NOMBRE_DE_LA_PIEZA,
  moverPieza,
  piezasQueFaltan,
  quitarPieza,
  type PiezaDeVoz,
} from '@/lib/voz/backend'
import type { ElementoDeLaVoz } from './useVozDelLlamado'

const BOTON_CHICO =
  'grid h-9 w-9 place-items-center rounded-lg text-tinta-suave hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primario'

export function ListaDePiezas({ piezas, opciones, alCambiar }: { piezas: PiezaDeVoz[]; opciones: PiezaDeVoz[]; alCambiar: (piezas: PiezaDeVoz[]) => void }) {
  const faltan = piezasQueFaltan(piezas, opciones)
  return (
    <div className="space-y-3">
      <ol className="space-y-2">
        {piezas.map((pieza, indice) => (
          <li key={pieza} className="flex items-center gap-2 rounded-xl border border-borde bg-superficie px-3 py-1.5">
            <span className="w-6 text-sm font-semibold text-tinta-suave">{indice + 1}.</span>
            <span className="flex-1 text-sm font-semibold text-tinta">{NOMBRE_DE_LA_PIEZA[pieza]}</span>
            <button type="button" className={BOTON_CHICO} disabled={indice === 0} onClick={() => alCambiar(moverPieza(piezas, indice, -1))} aria-label={`Subir ${NOMBRE_DE_LA_PIEZA[pieza]}`}>
              <ArrowUp size={16} weight="bold" />
            </button>
            <button
              type="button"
              className={BOTON_CHICO}
              disabled={indice === piezas.length - 1}
              onClick={() => alCambiar(moverPieza(piezas, indice, 1))}
              aria-label={`Bajar ${NOMBRE_DE_LA_PIEZA[pieza]}`}
            >
              <ArrowDown size={16} weight="bold" />
            </button>
            <button
              type="button"
              className={BOTON_CHICO}
              disabled={piezas.length <= 1}
              onClick={() => alCambiar(quitarPieza(piezas, pieza))}
              aria-label={`Quitar ${NOMBRE_DE_LA_PIEZA[pieza]}`}
            >
              <X size={16} weight="bold" />
            </button>
          </li>
        ))}
      </ol>
      {faltan.length ? (
        <div className="flex flex-wrap gap-2">
          {faltan.map((pieza) => (
            <button
              key={pieza}
              type="button"
              onClick={() => alCambiar([...piezas, pieza])}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-dashed border-borde px-3 text-sm font-semibold text-tinta-suave hover:border-primario hover:text-primario"
            >
              <Plus size={14} weight="bold" />
              {NOMBRE_DE_LA_PIEZA[pieza]}
            </button>
          ))}
        </div>
      ) : null}
      <p className="text-xs leading-5 text-tinta-suave">
        Si falta el nombre se dice el turno; si el médico no tiene un solo programa (o especialidad), se dice el servicio.
      </p>
    </div>
  )
}

interface TablaDeTextosProps {
  elementos: ElementoDeLaVoz[]
  valores: Record<string, string>
  vistas: Record<string, string>
  maximo: number
  marcador: string
  etiqueta: (nombre: string) => string
  alCambiar: (valores: Record<string, string>) => void
  /** "Escuchar" por fila (SPEC-28): solo en los consultorios. */
  escuchar?: { alEscuchar: (elemento: ElementoDeLaVoz) => void; escuchando: string | null }
}

/** Un campo opcional por servicio o consultorio, con lo que se diria al lado. */
function TablaDeTextos({ elementos, valores, vistas, maximo, marcador, etiqueta, alCambiar, escuchar }: TablaDeTextosProps) {
  if (elementos.length === 0) return <p className="text-sm text-tinta-suave">No hay ninguno activo.</p>
  return (
    <ul className="divide-y divide-borde rounded-xl border border-borde">
      {elementos.map((elemento) => (
        <li key={elemento.id} className="grid gap-2 px-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:items-center">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-tinta">{elemento.nombre}</p>
            {vistas[elemento.id] ? <p className="truncate text-xs text-tinta-suave">Se dice: «{vistas[elemento.id]}»</p> : null}
          </div>
          <div className="flex items-center gap-2">
            <Entrada
              value={valores[elemento.id] ?? ''}
              maxLength={maximo}
              placeholder={marcador}
              aria-label={etiqueta(elemento.nombre)}
              onChange={(e) => alCambiar({ ...valores, [elemento.id]: e.target.value })}
              className="h-9"
            />
            {escuchar ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => escuchar.alEscuchar(elemento)}
                loading={escuchar.escuchando === elemento.id}
                disabled={escuchar.escuchando !== null && escuchar.escuchando !== elemento.id}
                aria-label={`Escuchar cómo se dice ${elemento.nombre}`}
              >
                <Play size={16} weight="fill" />
              </Button>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  )
}

export function FrasesPorServicio(props: { servicios: ElementoDeLaVoz[]; valores: Record<string, string>; vistas: Record<string, string>; alCambiar: (valores: Record<string, string>) => void }) {
  return (
    <TablaDeTextos
      elementos={props.servicios}
      valores={props.valores}
      vistas={props.vistas}
      maximo={LARGO_MAXIMO_DE_FRASE}
      marcador="La general"
      etiqueta={(nombre) => `Frase del consultorio para ${nombre}`}
      alCambiar={props.alCambiar}
    />
  )
}

export function ConsultoriosDichos(props: {
  consultorios: ElementoDeLaVoz[]
  valores: Record<string, string>
  vistas: Record<string, string>
  alCambiar: (valores: Record<string, string>) => void
  alEscuchar: (consultorio: ElementoDeLaVoz) => void
  escuchando: string | null
}) {
  return (
    <TablaDeTextos
      escuchar={{ alEscuchar: props.alEscuchar, escuchando: props.escuchando }}
      elementos={props.consultorios}
      valores={props.valores}
      vistas={props.vistas}
      maximo={LARGO_MAXIMO_DEL_CONSULTORIO}
      marcador="Su número"
      etiqueta={(nombre) => `Cómo se dice ${nombre}`}
      alCambiar={props.alCambiar}
    />
  )
}
