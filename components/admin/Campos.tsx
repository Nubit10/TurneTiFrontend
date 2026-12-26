'use client'

/** Campos de formulario compartidos por los modulos de administracion. */

import { useState } from 'react'
import { CampoFecha, CampoHora, CampoNumero } from '@/components/ui/campos-de-fecha'
import { EntradaDeBusqueda } from '@/components/ui/campo-de-busqueda'
import { CONTROL, ROTULO_DE_CAMPO } from '@/components/ui/estilos'
import { SeleccionPropia, type SeleccionPropiaProps } from '@/components/ui/select'
import { cn } from '@/lib/utils'

type EtiquetaProps = {
  etiqueta: string
  ayuda?: string
  /** Lo que esta mal en este campo, en vez de la ayuda. */
  error?: string
  className?: string
  children: React.ReactNode
}


export function Campo({ etiqueta, ayuda, error, className, children }: EtiquetaProps) {
  return (
    <label className={cn('block', className)}>
      <span className={ROTULO_DE_CAMPO}>{etiqueta}</span>
      {children}
      {error ? (
        <span role="alert" className="mt-1.5 block text-xs font-medium leading-5 text-red-700">
          {error}
        </span>
      ) : ayuda ? (
        <span className="mt-1.5 block text-xs leading-5 text-slate-500">{ayuda}</span>
      ) : null}
    </label>
  )
}

// `ComponentProps<'input'>` y no solo los atributos: en React 19 `ref` es una
// prop mas, y asi un formulario puede pasar el foco de un campo al siguiente.
//
// Fecha, hora y numero NO usan el control del navegador: salen por los campos
// propios de `components/ui/campos-de-fecha`, con el mismo `value` y el mismo
// `onChange` (`e.target.value`), asi quien llama no cambia nada.
export function Entrada({ className, ...props }: React.ComponentProps<'input'>) {
  if (props.type === 'date') return <CampoFecha className={className} {...props} />
  if (props.type === 'time') return <CampoHora className={className} {...props} />
  if (props.type === 'number') return <CampoNumero className={className} {...props} />
  // Buscador con la X de la casa (la del navegador se esconde en globals.css).
  if (props.type === 'search') return <EntradaDeBusqueda className={className} {...props} />
  return <input className={cn(CONTROL, className)} {...props} />
}

/**
 * El selector de la casa. Se usa como un `<select>` (mismos `<option>`, mismo
 * `onChange`), pero la lista es propia: ver `components/ui/select`.
 */
export function Seleccion(props: SeleccionPropiaProps) {
  return <SeleccionPropia {...props} />
}

/** Interruptor accesible para activar o desactivar registros. */
export function Interruptor({
  activo,
  onChange,
  etiqueta,
  disabled,
}: {
  activo: boolean
  /** Si devuelve una promesa, el interruptor queda bloqueado hasta que termine. */
  onChange: (valor: boolean) => void | Promise<void>
  etiqueta: string
  disabled?: boolean
}) {
  // Bloqueado mientras se guarda: sin esto, un doble clic mandaba dos
  // peticiones (y dos avisos) antes de que llegara la primera respuesta.
  const [guardando, setGuardando] = useState(false)

  async function alternar() {
    if (guardando) return
    setGuardando(true)
    try {
      await onChange(!activo)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      aria-busy={guardando}
      // Mientras guarda se bloquea con `aria-disabled` y no con `disabled`: un
      // boton deshabilitado suelta el foco, y quien usa teclado volvia al
      // principio de la pagina tras cada cambio. El doble clic lo frena
      // `alternar`.
      aria-disabled={guardando || undefined}
      disabled={disabled}
      onClick={() => void alternar()}
      className={cn(
        'relative h-6 w-11 shrink-0 rounded-full outline-none transition-colors duration-200 focus-visible:ring-[3px] focus-visible:ring-brand-500/25 disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:opacity-50',
        activo ? 'bg-brand-600' : 'bg-slate-200 hover:bg-slate-300',
      )}
    >
      <span
        className={cn(
          'absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgba(15,23,42,0.25)] transition-transform duration-200',
          activo ? 'translate-x-5' : 'translate-x-0',
        )}
      />
    </button>
  )
}

/** Un interruptor de ficha con su titulo y una linea de ayuda, en su recuadro. */
export function InterruptorConAyuda({
  titulo,
  ayuda,
  ...interruptor
}: { titulo: string; ayuda: React.ReactNode } & React.ComponentProps<typeof Interruptor>) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-3.5">
      <div>
        <p className="text-sm font-medium text-slate-900">{titulo}</p>
        <p className="text-xs text-slate-500">{ayuda}</p>
      </div>
      <Interruptor {...interruptor} />
    </div>
  )
}

/**
 * Tabla en carga: la misma cabecera con filas grises que laten.
 *
 * Se dibuja con las columnas reales para que la fila no salte de ancho cuando
 * llegan los datos.
 */
export function TablaSkeleton({ columnas, filas = 6 }: { columnas: string[]; filas?: number }) {
  // Anchos variados: una tabla de barras identicas no se lee como una tabla.
  const anchos = ['w-24', 'w-36', 'w-28', 'w-20', 'w-32', 'w-16']

  return (
    <div aria-busy="true" aria-label="Cargando información">
      <Tabla columnas={columnas}>
        {Array.from({ length: filas }).map((_, fila) => (
          <tr key={fila}>
            {columnas.map((_columna, columna) => (
              <td key={columna} className="px-4 py-3.5">
                <span
                  className={cn(
                    'block h-4 animate-pulse rounded-md bg-slate-200/80',
                    anchos[(fila + columna) % anchos.length],
                  )}
                />
              </td>
            ))}
          </tr>
        ))}
      </Tabla>
    </div>
  )
}

/** Tabla con scroll horizontal y cabecera consistente. */
/**
 * Cuando empezar a mostrar cada fila como una tarjeta, segun cuantas columnas
 * tenga la tabla (ver `.tabla-adaptable` en globals.css). Con mas columnas,
 * antes: una tabla de ocho no cabe en el ancho donde una de cuatro si.
 */
function anchoParaApilar(columnas: number): 'angosta' | 'media' | 'ancha' {
  if (columnas <= 4) return 'angosta'
  if (columnas <= 6) return 'media'
  return 'ancha'
}

/**
 * La tabla de administracion. Se ve COMPLETA en cualquier pantalla, sin
 * barra de desplazamiento lateral: en una ancha, las celdas parten el texto y
 * se aprietan; cuando ya no caben, cada fila pasa a ser una tarjeta con la
 * etiqueta de cada dato a la izquierda. Las etiquetas salen de `columnas`
 * (variables CSS), asi ninguna tabla tiene que repetirlas en sus celdas.
 */
export function Tabla({ columnas, children }: { columnas: string[]; children: React.ReactNode }) {
  const etiquetas = Object.fromEntries(
    columnas.map((columna, i) => [`--etiqueta-${i + 1}`, JSON.stringify(columna)]),
  ) as React.CSSProperties
  return (
    <div className="tabla-adaptable" data-apilar={anchoParaApilar(columnas.length)} style={etiquetas}>
      <table className="w-full text-left text-sm">
        {/* Cabecera en una franja gris palida, rotulos en versalitas: se
            separa de los datos sin una linea gruesa, como en un informe. */}
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/70">
            {columnas.map((columna) => (
              <th
                key={columna}
                className="h-10 px-4 text-xs font-medium text-slate-500"
              >
                {columna}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 [&>tr:hover]:bg-slate-50/70 [&>tr]:transition-colors [&>tr]:duration-150">
          {children}
        </tbody>
      </table>
    </div>
  )
}
