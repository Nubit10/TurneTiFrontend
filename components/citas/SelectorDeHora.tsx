'use client'

/**
 * Selector de hora del alta de cita.
 *
 * Reemplaza al `<input type="time">` nativo: en Windows mostraba
 * "--:-- -----" y columnas de a. m./p. m., y el operador dudaba si agendaba
 * por la mañana o por la noche. Aqui se toca la hora, luego el minuto (cada
 * `pasoDeMinutos`, la duracion de la consulta de Ajustes) y, si hace falta, se
 * afina con -1/+1. Tambien se puede escribir.
 *
 * Se escribe en 24 h ("14:12", lo que espera el servidor), pero los botones y
 * la hora elegida se leen en 12 h ("2:12 p. m."), que es como se dice en
 * Colombia.
 *
 * Solo pinta: las reglas (normalizar, bordes de la jornada, ocupados) viven en
 * `lib/citas/selector-de-hora.ts`, y el aviso de error lo da el formulario.
 */

import { useState } from 'react'
import { Minus, Plus } from '@phosphor-icons/react'
import { cn } from '@/lib/ui'
import { ROTULO_DE_CAMPO } from '@/components/ui/estilos'
import { aMinutos, horaEn12, horaEnPuntoEn12 } from '@/lib/turnos/tiempo'
import {
  elegirHoraDelDia,
  estaEnLaJornada,
  estaOcupada,
  horaDelValor,
  horaResaltada,
  horasQueQuedan,
  minutosDeLaHora,
  minutosQueQuedan,
  moverMinutos,
  horaCompletaEscrita,
  normalizarHoraEscrita,
  type JornadaDelSelector,
} from '@/lib/citas/selector-de-hora'

export type SelectorDeHoraProps = {
  /** "HH:MM", '' sin elegir, o lo escrito tal cual si no era una hora (para que el formulario avise). */
  valor: string
  onCambio: (hora: string) => void
  jornada: JornadaDelSelector
  /** Minutos que el doctor ya tiene tomados ese dia. */
  ocupadas: ReadonlySet<string>
  /** Franjas libres que se ofrecen como atajo. */
  sugeridas?: readonly string[]
  /** Hora actual si se mira HOY: las anteriores se atenuan, pero se pueden elegir (paciente que llega tarde). */
  minimo?: string
  /**
   * Con `minimo`, las horas y los minutos ya pasados no se muestran en vez de
   * atenuarse. Escribir a mano una hora pasada sigue valiendo.
   */
  ocultarPasadas?: boolean
  /** Cada cuantos minutos va la rejilla: la duracion de la consulta de Ajustes. Sin el, de 5 en 5. */
  pasoDeMinutos?: number
  /** Id del campo escrito, para enlazarlo desde fuera. */
  id?: string
  /** Id del aviso de error que describe al campo. */
  descritoPor?: string
  invalido?: boolean
  etiqueta?: string
}

export function SelectorDeHora({ etiqueta = 'Hora de la cita', ...props }: SelectorDeHoraProps) {
  const { valor, onCambio, jornada, ocupadas, minimo } = props
  const desde = props.ocultarPasadas ? minimo : undefined
  const recorte = { desde, paso: props.pasoDeMinutos }
  const horaVisible = horaResaltada(valor, jornada, recorte)
  const minutos = horaVisible === null ? [] : minutosQueQuedan(minutosDeLaHora(horaVisible, jornada, props.pasoDeMinutos), desde)
  const estado = { valor, ocupadas, minimo, onCambio }

  // `min-w-0`: un fieldset toma por defecto el ancho minimo de su contenido,
  // y la rejilla de minutos con el campo grande ensanchaban el modal.
  return (
    <fieldset className="w-full min-w-0" aria-describedby={props.descritoPor}>
      <legend className={ROTULO_DE_CAMPO}>{etiqueta}</legend>
      <div className="space-y-4">
        <HoraEscrita {...props} />
        {props.sugeridas?.length ? <Grupo titulo="Sugeridas" horas={props.sugeridas} {...estado} /> : null}
        <ChipsDeHoras horas={horasQueQuedan(jornada, recorte)} jornada={jornada} valor={valor} onCambio={onCambio} />
        {minutos.length ? <Grupo titulo="Minutos" horas={minutos} rejilla {...estado} /> : null}
      </div>
    </fieldset>
  )
}

function Rotulo({ children }: { children: React.ReactNode }) {
  return (
    <p className={ROTULO_DE_CAMPO} aria-hidden>
      {children}
    </p>
  )
}

/** La hora grande, que tambien se escribe, con el ajuste fino de un minuto a los lados. */
function HoraEscrita({ valor, onCambio, jornada, id, descritoPor, invalido }: SelectorDeHoraProps) {
  // Lo que se esta escribiendo se guarda aparte y se entrega al salir, con
  // Enter o en cuanto la hora esta completa: normalizar en cada tecla
  // convertiria "10" en "10:00" a medio camino.
  const [borrador, setBorrador] = useState<string | null>(null)

  /** "11:40" ya es una hora: sin entregarla aqui, el boton seguia apagado hasta tocar otro sitio. */
  function escribir(texto: string) {
    setBorrador(texto)
    const completa = horaCompletaEscrita(texto)
    if (completa) onCambio(completa)
  }

  function confirmar() {
    if (borrador === null) return
    onCambio(normalizarHoraEscrita(borrador) ?? borrador.trim())
    setBorrador(null)
  }

  return (
    <div>
      <div className="flex w-full min-w-0 items-center gap-2">
        <BotonDeMinuto etiqueta="Un minuto antes" onClick={() => onCambio(moverMinutos(valor, -1, jornada))}>
          <Minus size={18} weight="bold" aria-hidden />
        </BotonDeMinuto>
        <input
          id={id}
          type="text"
          // "decimal" trae el punto en el teclado del movil ("10.07" vale); el
          // numerico puro no deja escribir separador.
          inputMode="decimal"
          autoComplete="off"
          // Sin `size` el campo pide ~20 caracteres de ancho en text-3xl y se sale del modal.
          size={5}
          placeholder="HH:MM"
          aria-label="Hora de la cita, en formato de 24 horas"
          aria-invalid={invalido || undefined}
          aria-describedby={descritoPor}
          value={borrador ?? valor}
          onChange={(e) => escribir(e.target.value)}
          onBlur={confirmar}
          onKeyDown={(e) => {
            // Enter dentro del formulario lo enviaria con la hora aun sin normalizar.
            if (e.key !== 'Enter') return
            e.preventDefault()
            confirmar()
          }}
          className="h-12 w-full min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-2 text-center text-2xl font-bold sm:text-3xl tabular-nums tracking-wide text-slate-900 outline-none transition placeholder:text-slate-300 focus:border-brand-500 focus:ring-4 focus:ring-brand-100 aria-[invalid=true]:border-rose-400"
        />
        <BotonDeMinuto etiqueta="Un minuto después" onClick={() => onCambio(moverMinutos(valor, 1, jornada))}>
          <Plus size={18} weight="bold" aria-hidden />
        </BotonDeMinuto>
      </div>
      <HoraElegidaEn12 valor={valor} />
    </div>
  )
}

/** Lo escrito en 24 h, leido como se dice: "14:12" -> "2:12 p. m.". */
function HoraElegidaEn12({ valor }: { valor: string }) {
  const esHora = Number.isFinite(aMinutos(valor))
  return (
    <p aria-live="polite" className="mt-1.5 min-h-5 text-center text-sm font-semibold text-brand-900">
      {esHora ? horaEn12(valor) : null}
    </p>
  )
}

function BotonDeMinuto({ etiqueta, onClick, children }: { etiqueta: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      onClick={onClick}
      className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-brand-900 transition hover:border-brand-300 hover:bg-brand-50"
    >
      {children}
    </button>
  )
}

function ChipsDeHoras({ horas, jornada, valor, onCambio }: Pick<SelectorDeHoraProps, 'jornada' | 'valor' | 'onCambio'> & { horas: readonly number[] }) {
  if (!horas.length) return null

  return (
    <div role="group" aria-label="Hora">
      <Rotulo>Hora</Rotulo>
      <div className={cn('grid gap-2', columnasDeHoras(horas.length))}>
        {horas.map((hora) => (
          <Chip
            key={hora}
            texto={horaEnPuntoEn12(hora)}
            etiqueta={horaEnPuntoEn12(hora)}
            // La hora del valor, no la resaltada: con las pasadas ocultas, una
            // hora pasada escrita a mano resalta la primera que queda sin elegirla.
            elegido={estaEnLaJornada(valor, jornada) && hora === horaDelValor(valor)}
            onClick={() => onCambio(elegirHoraDelDia(hora, valor, jornada))}
          />
        ))}
      </div>
    </div>
  )
}

// Literales completos para que Tailwind los genere. Columnas iguales: cada
// chip de hora mide lo mismo que uno de minuto.
const COLUMNAS_DE_HORAS = ['grid-cols-1', 'grid-cols-2', 'grid-cols-3', 'grid-cols-4', 'grid-cols-5', 'grid-cols-6']

function columnasDeHoras(cuantas: number): string {
  return COLUMNAS_DE_HORAS[Math.min(cuantas, COLUMNAS_DE_HORAS.length) - 1]
}

type GrupoProps = Pick<SelectorDeHoraProps, 'valor' | 'ocupadas' | 'minimo' | 'onCambio'> & {
  titulo: string
  horas: readonly string[]
  /** Rejilla fija de 6 columnas: los minutos quedan alineados como en un reloj. */
  rejilla?: boolean
}

/** Chips de horas completas ("10:05"): sirve para los minutos y para las sugeridas. */
function Grupo({ titulo, horas, rejilla, valor, ocupadas, minimo, onCambio }: GrupoProps) {
  return (
    <div role="group" aria-label={titulo}>
      <Rotulo>{titulo}</Rotulo>
      {/* Las sugeridas van en una sola fila con scroll propio: muchas no deben alargar el modal. */}
      <div className={cn(rejilla ? 'grid grid-cols-4 gap-2 min-[340px]:grid-cols-6' : '-mx-1 flex gap-2 overflow-x-auto px-1 py-1')}>
        {horas.map((hora) => (
          <Chip
            key={hora}
            texto={rejilla ? hora.slice(3) : horaEn12(hora)}
            etiqueta={horaEn12(hora)}
            elegido={hora === valor}
            ocupado={estaOcupada(hora, ocupadas)}
            pasado={!!minimo && hora < minimo}
            enFila={!rejilla}
            onClick={() => onCambio(hora)}
          />
        ))}
      </div>
    </div>
  )
}

type ChipProps = {
  texto: string
  etiqueta: string
  elegido: boolean
  ocupado?: boolean
  pasado?: boolean
  /** En la fila de sugeridas el chip mide lo que su texto; en la rejilla, la columna. */
  enFila?: boolean
  onClick: () => void
}

// Un solo juego de clases por estado: `cn` no fusiona utilidades, y dos
// colores de borde a la vez dejarian el resultado al orden del CSS generado.
function estiloDelChip({ elegido, ocupado, pasado }: Pick<ChipProps, 'elegido' | 'ocupado' | 'pasado'>): string {
  if (ocupado) return 'cursor-not-allowed border-slate-200 bg-slate-50 font-medium text-slate-500 line-through decoration-slate-400'
  if (elegido) return 'border-brand-500 bg-brand-50 font-semibold text-brand-900'
  if (pasado) return 'border-slate-200 bg-white font-medium text-slate-500 hover:border-brand-300 hover:bg-brand-50'
  return 'border-slate-200 bg-white font-semibold text-slate-800 hover:border-brand-300 hover:bg-brand-50'
}

function avisoDelChip({ etiqueta, ocupado, pasado }: Pick<ChipProps, 'etiqueta' | 'ocupado' | 'pasado'>): string | undefined {
  if (ocupado) return 'Ya hay un paciente a esa hora'
  if (pasado) return 'Esa hora ya pasó hoy'
  return undefined
}

function Chip({ texto, etiqueta, elegido, ocupado, pasado, enFila, onClick }: ChipProps) {
  const aviso = avisoDelChip({ etiqueta, ocupado, pasado })
  return (
    <button
      type="button"
      aria-pressed={elegido}
      // `aria-disabled` y no `disabled`: el ocupado sigue enfocable y con su
      // explicacion; un boton deshabilitado no se alcanza con teclado ni
      // muestra el motivo al pasar el raton en todos los navegadores.
      aria-disabled={ocupado || undefined}
      aria-label={aviso ? `${etiqueta}. ${aviso}` : etiqueta}
      title={aviso}
      onClick={() => {
        if (!ocupado) onClick()
      }}
      className={cn(
        // "7 a. m." no se parte en dos lineas dentro del chip.
        'h-10 whitespace-nowrap rounded-lg border text-sm tabular-nums transition',
        enFila ? 'shrink-0 px-3' : 'w-full min-w-0 px-0',
        estiloDelChip({ elegido, ocupado, pasado }),
      )}
    >
      {texto}
    </button>
  )
}
