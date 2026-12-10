'use client'

/**
 * El buscador de la casa: un `<input type="search">` con la X PROPIA.
 *
 * La X del navegador se esconde en `globals.css`: en Chrome era una cruz azul
 * diminuta (un blanco de 9 px dificil de atinar), en Firefox no salia y en
 * cada navegador se veia distinta. Esta es un boton de verdad, gris como el
 * resto de iconos, con un area de toque de 28 px y su `aria-label`.
 *
 * Lleva su lupa a la izquierda: todo buscador la tiene, y asi nadie la
 * vuelve a pintar por fuera (pintada fuera, la caja con `relative` la tapaba).
 *
 * Se usa igual que un `<input>`: mismo `value`, mismo `onChange`. Al tocar la
 * X se escribe '' en el campo por el mismo camino que una tecla (el setter
 * nativo y un evento `input`), asi React llama al `onChange` de siempre con
 * `e.target.value === ''` y quien lo usa no tiene que saber que existe la X.
 * Escape tambien borra, como en el buscador nativo; con el campo vacio,
 * Escape sigue su camino (por ejemplo, cierra la ventana).
 */
import { useRef, useState } from 'react'
import { MagnifyingGlass, X } from '@phosphor-icons/react/dist/ssr'
import { CONTROL } from '@/components/ui/estilos'
import { cn } from '@/lib/utils'

/** Escribe `valor` en el campo como si se hubiera tecleado: React ve un `onChange`. */
function escribirEnElCampo(campo: HTMLInputElement, valor: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(campo, valor)
  campo.dispatchEvent(new Event('input', { bubbles: true }))
}

export function EntradaDeBusqueda({ className, ref, onKeyDown, onChange, ...props }: React.ComponentProps<'input'>) {
  const campoRef = useRef<HTMLInputElement | null>(null)
  // Sin `value` (campo no controlado) se lleva aqui si tiene texto.
  const [tieneTexto, setTieneTexto] = useState(() => String(props.defaultValue ?? '') !== '')
  const conTexto = props.value !== undefined ? String(props.value) !== '' : tieneTexto
  const mostrarX = conTexto && !props.disabled && !props.readOnly

  function unirRef(campo: HTMLInputElement | null) {
    campoRef.current = campo
    if (typeof ref === 'function') ref(campo)
    else if (ref) ref.current = campo
  }

  function borrar() {
    const campo = campoRef.current
    if (!campo) return
    escribirEnElCampo(campo, '')
    campo.focus()
  }

  return (
    <span className="relative block">
      <MagnifyingGlass
        size={17}
        weight="bold"
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 z-[1] -translate-y-1/2 text-slate-400"
      />
      <input
        {...props}
        ref={unirRef}
        type="search"
        onChange={(evento) => {
          setTieneTexto(evento.target.value !== '')
          onChange?.(evento)
        }}
        onKeyDown={(evento) => {
          if (evento.key === 'Escape' && conTexto) {
            evento.preventDefault()
            evento.stopPropagation()
            borrar()
          }
          onKeyDown?.(evento)
        }}
        className={cn(CONTROL, 'pl-9', mostrarX && 'pr-9', className)}
      />
      {mostrarX ? (
        <button
          type="button"
          onClick={borrar}
          aria-label="Borrar la búsqueda"
          title="Borrar la búsqueda"
          className="absolute right-1.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-slate-400 transition-colors duration-[var(--suave)] ease-[var(--curva)] hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 active:scale-95"
        >
          <X size={14} weight="bold" aria-hidden="true" />
        </button>
      ) : null}
    </span>
  )
}
