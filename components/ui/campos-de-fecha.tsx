'use client'

/**
 * Fecha, hora y numero PROPIOS, reemplazos directos de `<input type="date">`,
 * `type="time"` y `type="number"`: mismo `value` ("AAAA-MM-DD", "HH:MM") y
 * mismo `onChange` (`e.target.value`). En Windows los nativos salen con el
 * calendario y el reloj del sistema, que no se parecen a nada de la pantalla.
 *
 * Solo pintan y entregan el valor: que fecha vale lo decide quien los usa
 * con `min` y `max`, igual que antes.
 */
import { useEffect, useRef, useState } from 'react'
import { CalendarBlank, Clock, Minus, Plus } from '@phosphor-icons/react'
import { aHora, aMinutos, horaEn12 } from '@/lib/turnos/tiempo'
import { cn } from '@/lib/utils'
import { Calendar } from './calendar'
import { CONTROL } from './estilos'
import { Popover, PopoverContent, PopoverTrigger } from './popover'

type PropsDeEntrada = React.ComponentProps<'input'>

/** Avisa como lo haria el campo nativo: `e.target.value`. */
function avisar(onChange: PropsDeEntrada['onChange'], valor: string, nombre?: string) {
  const destino = { value: valor, name: nombre ?? '' }
  onChange?.({ target: destino, currentTarget: destino } as unknown as React.ChangeEvent<HTMLInputElement>)
}

const DISPARADOR =
  'inline-flex items-center gap-2 text-left data-[state=open]:border-brand-500 data-[state=open]:ring-[3px] data-[state=open]:ring-brand-500/15'

/* ----------------------------------------------------------------- fecha */

/** "2026-11-12" -> fecha LOCAL de ese dia (sin el corrimiento de zona de `new Date(texto)`). */
function aFecha(dia: unknown): Date | undefined {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dia ?? ''))
  if (!partes) return undefined
  return new Date(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]))
}

function aDia(fecha: Date): string {
  const dos = (n: number) => String(n).padStart(2, '0')
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`
}

const FECHA_LEIDA = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })

export function CampoFecha({ value, onChange, min, max, disabled, className, id, name, placeholder = 'Elige una fecha', ...aria }: PropsDeEntrada) {
  const [abierto, setAbierto] = useState(false)
  const elegida = aFecha(value)
  const desde = aFecha(min)
  const hasta = aFecha(max)
  const hoy = new Date()
  const hoyVale = (!desde || aDia(hoy) >= aDia(desde)) && (!hasta || aDia(hoy) <= aDia(hasta))

  function elegir(fecha: Date) {
    avisar(onChange, aDia(fecha), name)
    setAbierto(false)
  }

  return (
    <Popover open={abierto} onOpenChange={setAbierto}>
      <PopoverTrigger
        id={id}
        type="button"
        data-campo
        disabled={disabled}
        aria-label={aria['aria-label']}
        aria-describedby={aria['aria-describedby']}
        aria-invalid={aria['aria-invalid']}
        className={cn(CONTROL, DISPARADOR, className)}
      >
        <CalendarBlank size={16} className="shrink-0 text-slate-400" />
        <span className={cn('min-w-0 flex-1 truncate tabular-nums', !elegida && 'font-normal text-slate-400')}>
          {elegida ? FECHA_LEIDA.format(elegida) : placeholder}
        </span>
      </PopoverTrigger>
      <PopoverContent>
        <Calendar
          mode="single"
          required
          selected={elegida}
          defaultMonth={elegida ?? hasta ?? hoy}
          onSelect={elegir}
          disabled={[...(desde ? [{ before: desde }] : []), ...(hasta ? [{ after: hasta }] : [])]}
          autoFocus
        />
        {hoyVale ? (
          <div className="mt-2 flex justify-end border-t border-slate-100 pt-2">
            <button
              type="button"
              onClick={() => elegir(hoy)}
              className="h-8 rounded-md px-2.5 text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-50"
            >
              Hoy
            </button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}

/* ------------------------------------------------------------------ hora */

const HORAS_DEL_RELOJ = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
const MINUTOS = Array.from({ length: 60 }, (_, i) => i)

type PartesDeHora = { hora: number; minuto: number; tarde: boolean }

function partesDe(valor: unknown): PartesDeHora | null {
  const minutos = aMinutos(String(valor ?? ''))
  if (!Number.isFinite(minutos)) return null
  const horas = Math.floor(minutos / 60)
  return { hora: horas % 12 === 0 ? 12 : horas % 12, minuto: minutos % 60, tarde: horas >= 12 }
}

function deVuelta({ hora, minuto, tarde }: PartesDeHora): string {
  return aHora(((hora % 12) + (tarde ? 12 : 0)) * 60 + minuto)
}

export function CampoHora({ value, onChange, disabled, className, id, name, placeholder = 'Elige una hora', ...aria }: PropsDeEntrada) {
  const partes = partesDe(value)
  const actual = partes ?? { hora: 12, minuto: 0, tarde: false }
  const cambiar = (cambio: Partial<PartesDeHora>) => avisar(onChange, deVuelta({ ...actual, ...cambio }), name)

  return (
    <Popover>
      <PopoverTrigger
        id={id}
        type="button"
        data-campo
        disabled={disabled}
        aria-label={aria['aria-label']}
        aria-describedby={aria['aria-describedby']}
        aria-invalid={aria['aria-invalid']}
        className={cn(CONTROL, DISPARADOR, className)}
      >
        <Clock size={16} className="shrink-0 text-slate-400" />
        <span className={cn('min-w-0 flex-1 truncate tabular-nums', !partes && 'font-normal text-slate-400')}>
          {partes ? horaEn12(String(value)) : placeholder}
        </span>
      </PopoverTrigger>
      <PopoverContent className="p-2">
        <div className="flex gap-1">
          <Columna etiqueta="Hora" valores={HORAS_DEL_RELOJ} elegido={partes?.hora} alElegir={(hora) => cambiar({ hora })} />
          <Columna
            etiqueta="Minuto"
            valores={MINUTOS}
            elegido={partes?.minuto}
            alElegir={(minuto) => cambiar({ minuto })}
            texto={(minuto) => String(minuto).padStart(2, '0')}
          />
          <div role="group" aria-label="Mañana o tarde" className="flex flex-col gap-1 pl-1">
            <Meridiano elegido={partes ? !partes.tarde : false} onClick={() => cambiar({ tarde: false })}>
              a. m.
            </Meridiano>
            <Meridiano elegido={partes ? partes.tarde : false} onClick={() => cambiar({ tarde: true })}>
              p. m.
            </Meridiano>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

const CELDA =
  'grid h-8 w-12 shrink-0 place-items-center rounded-md text-sm font-medium tabular-nums text-slate-700 outline-none transition-colors hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-brand-500/40'
const CELDA_ELEGIDA = 'bg-brand-600 font-semibold text-white hover:bg-brand-600'

type PropsDeColumna = {
  etiqueta: string
  valores: number[]
  elegido: number | undefined
  alElegir: (valor: number) => void
  texto?: (valor: number) => string
}

function Columna({ etiqueta, valores, elegido, alElegir, texto = String }: PropsDeColumna) {
  const lista = useRef<HTMLDivElement>(null)
  // Al abrir, el valor elegido queda a la vista sin tener que buscarlo.
  useEffect(() => {
    lista.current?.querySelector('[data-elegido="true"]')?.scrollIntoView({ block: 'center' })
  }, [])

  return (
    <div
      ref={lista}
      role="listbox"
      aria-label={etiqueta}
      className="custom-scrollbar flex max-h-52 flex-col gap-0.5 overflow-y-auto overscroll-contain pr-1"
    >
      {valores.map((valor) => (
        <button
          key={valor}
          type="button"
          role="option"
          aria-selected={valor === elegido}
          data-elegido={valor === elegido}
          onClick={() => alElegir(valor)}
          className={cn(CELDA, valor === elegido && CELDA_ELEGIDA)}
        >
          {texto(valor)}
        </button>
      ))}
    </div>
  )
}

function Meridiano({ elegido, onClick, children }: { elegido: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={elegido} onClick={onClick} className={cn(CELDA, 'w-14', elegido && CELDA_ELEGIDA)}>
      {children}
    </button>
  )
}

/* ---------------------------------------------------------------- numero */

const BOTON_DE_PASO =
  'grid h-7 w-7 place-items-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:pointer-events-none disabled:opacity-40'

/**
 * El campo sigue siendo `type="number"` (mismo teclado, mismos `min`, `max` y
 * `step`); las flechas del navegador se cambian por dos botones propios.
 */
export function CampoNumero({ className, disabled, ref, ...props }: PropsDeEntrada) {
  const interno = useRef<HTMLInputElement | null>(null)

  function paso(direccion: 1 | -1) {
    const campo = interno.current
    if (!campo) return
    if (direccion === 1) campo.stepUp()
    else campo.stepDown()
    // React se entera por el evento, como si se hubiera escrito.
    campo.dispatchEvent(new Event('input', { bubbles: true }))
  }

  return (
    <div className={cn('relative', className)}>
      <input
        ref={(nodo) => {
          interno.current = nodo
          if (typeof ref === 'function') ref(nodo)
          else if (ref) ref.current = nodo
        }}
        type="number"
        disabled={disabled}
        className={cn(
          CONTROL,
          'pr-[4.25rem] tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
        )}
        {...props}
      />
      <div className="absolute inset-y-0 right-1.5 flex items-center gap-0.5">
        <button type="button" tabIndex={-1} aria-label="Restar" disabled={disabled} onClick={() => paso(-1)} className={BOTON_DE_PASO}>
          <Minus size={13} weight="bold" />
        </button>
        <button type="button" tabIndex={-1} aria-label="Sumar" disabled={disabled} onClick={() => paso(1)} className={BOTON_DE_PASO}>
          <Plus size={13} weight="bold" />
        </button>
      </div>
    </div>
  )
}
