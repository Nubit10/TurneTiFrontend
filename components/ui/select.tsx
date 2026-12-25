'use client'

/**
 * Selector propio (patron shadcn/ui sobre Radix Select): la lista se dibuja
 * con el estilo del sistema en vez de la del navegador, que en Windows sale
 * gris y sin relacion con el resto de la pantalla. Teclado completo (flechas,
 * Inicio/Fin, escribir para saltar), lector de pantalla y foco de vuelta al
 * cerrar los pone Radix.
 *
 * `SeleccionPropia` es el reemplazo directo de un `<select>`: recibe los
 * mismos `<option>` como hijos y avisa con el mismo `onChange` (`e.target.value`),
 * asi ninguna pantalla cambia su logica.
 */
import { Children, Fragment, isValidElement } from 'react'
import { Select as SelectPrimitive } from 'radix-ui'
import { CaretDown, CaretUp, Check } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import { CONTROL, FLOTANTE } from './estilos'

export const Select = SelectPrimitive.Root
export const SelectGroup = SelectPrimitive.Group
export const SelectValue = SelectPrimitive.Value

type Tamano = 'md' | 'sm'

const ALTO: Record<Tamano, string> = {
  md: '',
  sm: 'h-8 rounded-md px-2.5 text-xs',
}

export function SelectTrigger({
  className,
  children,
  tamano = 'md',
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Trigger> & { tamano?: Tamano }) {
  return (
    <SelectPrimitive.Trigger
      data-campo
      className={cn(
        CONTROL,
        'group inline-flex items-center justify-between gap-2 text-left data-[placeholder]:font-normal data-[placeholder]:text-slate-400 data-[state=open]:border-brand-500 data-[state=open]:ring-[3px] data-[state=open]:ring-brand-500/15',
        ALTO[tamano],
        className,
      )}
      {...props}
    >
      <span className="min-w-0 flex-1 truncate">{children}</span>
      <SelectPrimitive.Icon asChild>
        <CaretDown
          size={tamano === 'sm' ? 12 : 14}
          weight="bold"
          className="shrink-0 text-slate-400 transition-transform duration-150 group-data-[state=open]:rotate-180"
        />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  )
}

export function SelectContent({ className, children, ...props }: React.ComponentProps<typeof SelectPrimitive.Content>) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        position="popper"
        sideOffset={6}
        className={cn(
          FLOTANTE,
          'relative max-h-[min(20rem,var(--radix-select-content-available-height))] min-w-[max(8rem,var(--radix-select-trigger-width))] max-w-[min(28rem,calc(100vw-1.5rem))] overflow-hidden',
          className,
        )}
        {...props}
      >
        <SelectPrimitive.ScrollUpButton className="flex h-6 cursor-default items-center justify-center text-slate-400">
          <CaretUp size={12} weight="bold" />
        </SelectPrimitive.ScrollUpButton>
        <SelectPrimitive.Viewport className="p-1">{children}</SelectPrimitive.Viewport>
        <SelectPrimitive.ScrollDownButton className="flex h-6 cursor-default items-center justify-center text-slate-400">
          <CaretDown size={12} weight="bold" />
        </SelectPrimitive.ScrollDownButton>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  )
}

export function SelectLabel({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.Label>) {
  return <SelectPrimitive.Label className={cn('px-2.5 pb-1 pt-2 text-xs font-medium text-slate-500', className)} {...props} />
}

export function SelectItem({ className, children, ...props }: React.ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      className={cn(
        'relative flex min-h-9 w-full cursor-pointer select-none items-center rounded-md py-2 pl-2.5 pr-8 text-sm font-medium text-slate-700 outline-none transition-colors duration-100',
        'data-[highlighted]:bg-slate-100 data-[highlighted]:text-slate-900 data-[state=checked]:text-slate-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-45',
        className,
      )}
      {...props}
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <span className="absolute right-2.5 grid h-4 w-4 place-items-center">
        <SelectPrimitive.ItemIndicator>
          <Check size={14} weight="bold" className="text-brand-600" />
        </SelectPrimitive.ItemIndicator>
      </span>
    </SelectPrimitive.Item>
  )
}

/* ------------------------------------------------------------------------ */
/* Reemplazo directo de <select>                                             */
/* ------------------------------------------------------------------------ */

interface Opcion {
  valor: string
  etiqueta: React.ReactNode
  deshabilitada: boolean
}

/** Radix no admite una opcion con valor vacio: por dentro se le pone este nombre. */
const VACIO = '__sin_valor__'

function textoDe(nodo: React.ReactNode): string {
  if (nodo === null || nodo === undefined || typeof nodo === 'boolean') return ''
  if (typeof nodo === 'string' || typeof nodo === 'number') return String(nodo)
  if (Array.isArray(nodo)) return nodo.map(textoDe).join('')
  if (isValidElement<{ children?: React.ReactNode }>(nodo)) return textoDe(nodo.props.children)
  return ''
}

/** Al escribir con la lista abierta, «cor» encuentra «Córdoba»: casi nadie pone la tilde. */
const paraBuscar = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '')

type PropsDeOpcion = { value?: string | number; disabled?: boolean; children?: React.ReactNode }

/** Los `<option>` de los hijos, tambien dentro de fragmentos, listas y `<optgroup>`. */
export function opcionesDe(hijos: React.ReactNode): Opcion[] {
  const opciones: Opcion[] = []
  Children.forEach(hijos, (hijo) => {
    if (!isValidElement<PropsDeOpcion>(hijo)) return
    if (hijo.type === Fragment || hijo.type === 'optgroup') {
      opciones.push(...opcionesDe(hijo.props.children))
      return
    }
    if (hijo.type !== 'option') return
    const { value, disabled, children } = hijo.props
    opciones.push({ valor: String(value ?? textoDe(children)), etiqueta: children, deshabilitada: Boolean(disabled) })
  })
  return opciones
}

export type SeleccionPropiaProps = React.SelectHTMLAttributes<HTMLSelectElement> & {
  /** `sm` para barras apretadas (la paginacion); `md` es el alto de formulario. */
  tamano?: Tamano
  /** Clases de la lista emergente. */
  claseDeLaLista?: string
}

export function SeleccionPropia({
  className,
  children,
  value,
  defaultValue,
  onChange,
  disabled,
  required,
  name,
  id,
  title,
  tamano = 'md',
  claseDeLaLista,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
}: SeleccionPropiaProps) {
  const todas = opcionesDe(children)
  // `<option value="" disabled>`: el texto de "elige uno", no una opcion.
  const marcador = todas.find((opcion) => opcion.valor === '' && opcion.deshabilitada)
  const opciones = todas.filter((opcion) => opcion !== marcador)
  const hayVacia = opciones.some((opcion) => opcion.valor === '')

  const aRadix = (valor: string) => (valor === '' && hayVacia ? VACIO : valor)
  const controlado = value !== undefined
  const actual = controlado ? String(value ?? '') : undefined
  const elegida = controlado ? opciones.find((opcion) => opcion.valor === actual) : undefined

  function avisar(valorDeRadix: string) {
    const valor = valorDeRadix === VACIO ? '' : valorDeRadix
    const destino = { value: valor, name: name ?? '' }
    onChange?.({ target: destino, currentTarget: destino } as unknown as React.ChangeEvent<HTMLSelectElement>)
  }

  return (
    <SelectPrimitive.Root
      value={actual === undefined ? undefined : aRadix(actual)}
      defaultValue={defaultValue === undefined ? undefined : aRadix(String(defaultValue))}
      onValueChange={avisar}
      disabled={disabled}
      required={required}
      name={name}
    >
      <SelectTrigger
        id={id}
        title={title}
        tamano={tamano}
        className={className}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
      >
        <SelectPrimitive.Value placeholder={marcador ? marcador.etiqueta : 'Selecciona'}>
          {elegida ? elegida.etiqueta : undefined}
        </SelectPrimitive.Value>
      </SelectTrigger>
      <SelectContent className={claseDeLaLista}>
        {opciones.map((opcion) => (
          <SelectItem key={opcion.valor} value={aRadix(opcion.valor)} disabled={opcion.deshabilitada} textValue={paraBuscar(textoDe(opcion.etiqueta))}>
            {opcion.etiqueta}
          </SelectItem>
        ))}
      </SelectContent>
    </SelectPrimitive.Root>
  )
}
