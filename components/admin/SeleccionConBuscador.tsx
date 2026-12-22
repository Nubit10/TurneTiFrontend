'use client'

/**
 * Un selector en el que se escribe para buscar: con cuarenta medicos, un
 * `<select>` obliga a recorrer la lista entera para encontrar uno.
 *
 * Sigue el patron combobox de WAI-ARIA (lista emergente, `aria-activedescendant`):
 * el foco se queda en el campo y las flechas mueven la opcion resaltada.
 * La busqueda y el orden viven en `lib/opciones-con-buscador`.
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { CaretDown, Check, X } from '@phosphor-icons/react/dist/ssr'
import { opcionesQueCoinciden, type OpcionConBuscador } from '@/lib/opciones-con-buscador'
import { cn } from '@/lib/ui'

// El mismo aspecto que `Entrada`/`Seleccion` de ./Campos.
const ESTILO_CAMPO =
  'h-11 w-full truncate rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 outline-none transition placeholder:font-medium placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-100'

type Props = {
  etiqueta: string
  /** '' = la primera opcion, "todos". */
  valor: string
  opciones: ReadonlyArray<OpcionConBuscador>
  /** "Todos los medicos": la opcion que quita el filtro. */
  textoTodos: string
  /** Lo que se lee en el campo vacio mientras se busca. */
  textoDeBusqueda: string
  alElegir: (valor: string) => void
}

type Referencias = {
  contenedor: React.RefObject<HTMLDivElement | null>
  campo: React.RefObject<HTMLInputElement | null>
}

type Combobox = ReturnType<typeof useCombobox>

export function SeleccionConBuscador(props: Props) {
  const contenedor = useRef<HTMLDivElement>(null)
  const campo = useRef<HTMLInputElement>(null)
  const combo = useCombobox(props, { contenedor, campo })
  return (
    <div ref={contenedor} className="relative">
      <label htmlFor={combo.ids.campo} className="mb-1.5 block text-[13px] font-medium leading-5 text-slate-700">
        {props.etiqueta}
      </label>
      <div className="relative">
        <input
          ref={campo}
          id={combo.ids.campo}
          type="text"
          role="combobox"
          aria-expanded={combo.abierto}
          aria-controls={combo.ids.lista}
          aria-autocomplete="list"
          aria-activedescendant={combo.idResaltada}
          autoComplete="off"
          spellCheck={false}
          placeholder={props.textoDeBusqueda}
          title={combo.abierto ? undefined : combo.textoDelCampo}
          value={combo.textoDelCampo}
          onChange={(e) => combo.escribir(e.target.value)}
          onClick={combo.abrir}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={combo.alTeclear}
          className={cn(ESTILO_CAMPO, 'pr-16')}
        />
        <AccionesDelCampo combo={combo} hayFiltro={props.valor !== ''} etiqueta={props.etiqueta} />
      </div>
      <ListaDeOpciones combo={combo} props={props} />
    </div>
  )
}

function AccionesDelCampo({ combo, hayFiltro, etiqueta }: { combo: Combobox; hayFiltro: boolean; etiqueta: string }) {
  return (
    <div className="absolute inset-y-0 right-1 flex items-center gap-0.5">
      {hayFiltro ? (
        <button
          type="button"
          onClick={combo.limpiar}
          aria-label={`Quitar el filtro de ${etiqueta.toLowerCase()}`}
          className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
        >
          <X size={16} weight="bold" />
        </button>
      ) : null}
      <CaretDown size={16} weight="bold" aria-hidden className="pointer-events-none mr-2 text-slate-500" />
    </div>
  )
}

/**
 * Puede ser mas ancha que el campo: los nombres completos de los medicos no
 * caben en una columna de filtros, y cortarlos los volvia indistinguibles.
 */
function ListaDeOpciones({ combo, props }: { combo: Combobox; props: Props }) {
  return (
    <div
      hidden={!combo.abierto}
      // Sin esto, el clic en la lista le quita el foco al campo antes de elegir.
      onMouseDown={(e) => e.preventDefault()}
      className={cn(
        'absolute z-30 mt-1 w-max min-w-full max-w-[min(30rem,calc(100vw-2.5rem))] overflow-hidden rounded-xl border border-slate-200 bg-white',
        combo.haciaLaIzquierda ? 'right-0' : 'left-0',
      )}
    >
      {combo.visibles.length === 0 ? (
        <p role="status" className="px-3 py-3 text-sm font-medium text-slate-500">
          Nadie coincide con la búsqueda.
        </p>
      ) : null}
      {/* Alto maximo con scroll propio: en el celular la lista no tapa la pantalla entera. */}
      <ul id={combo.ids.lista} role="listbox" aria-label={props.etiqueta} className="max-h-64 overflow-y-auto overscroll-contain">
        {combo.visibles.map((opcion, i) => (
          <li
            key={opcion.valor || 'todos'}
            id={combo.ids.opcion(i)}
            role="option"
            aria-selected={opcion.valor === props.valor}
            title={opcion.texto}
            onClick={() => combo.elegir(opcion)}
            onMouseMove={() => combo.resaltar(i)}
            className={cn(
              'flex cursor-pointer items-center justify-between gap-3 px-3 py-3 text-sm font-semibold text-slate-900 sm:py-2.5',
              i === combo.resaltada && 'bg-brand-50',
            )}
          >
            <span className="min-w-0 truncate">{opcion.texto}</span>
            {opcion.valor === props.valor ? <Check size={16} weight="bold" aria-hidden className="shrink-0 text-brand-600" /> : null}
          </li>
        ))}
      </ul>
    </div>
  )
}

function useCombobox({ valor, opciones, textoTodos, alElegir }: Props, { contenedor, campo }: Referencias) {
  const ids = useIdsDelCombobox()
  const [abierto, setAbierto] = useState(false)
  const [consulta, setConsulta] = useState('')
  const [resaltada, setResaltada] = useState(0)
  const [haciaLaIzquierda, setHaciaLaIzquierda] = useState(false)
  const visibles = useOpcionesVisibles(opciones, consulta, textoTodos)

  const cerrar = () => setAbierto(false)
  // Al abrir, el campo queda vacio para escribir; la lista arranca completa.
  const abrir = () => {
    if (abierto) return
    setConsulta('')
    setHaciaLaIzquierda(estaEnLaMitadDerecha(contenedor.current))
    setResaltada(Math.max(0, [{ valor: '' }, ...opciones].findIndex((o) => o.valor === valor)))
    setAbierto(true)
  }
  const elegir = (opcion: OpcionConBuscador) => {
    alElegir(opcion.valor)
    cerrar()
  }
  const escribir = (texto: string) => {
    if (!abierto) setHaciaLaIzquierda(estaEnLaMitadDerecha(contenedor.current))
    setConsulta(texto)
    setResaltada(0)
    setAbierto(true)
  }
  const limpiar = () => {
    alElegir('')
    cerrar()
    campo.current?.focus()
  }
  const mover = (paso: number) => setResaltada((i) => Math.min(Math.max(i + paso, 0), visibles.length - 1))
  const opcionResaltada = abierto ? visibles[resaltada] : undefined
  const elegirResaltada = () => {
    if (opcionResaltada) elegir(opcionResaltada)
  }
  const alTeclear = useTeclado({ abierto, abrir, cerrar, mover, elegirResaltada })

  useCerrarAlTocarFuera(contenedor, abierto, cerrar)
  useMantenerVisible(abierto ? ids.opcion(resaltada) : null)

  return {
    ids,
    abierto,
    haciaLaIzquierda,
    visibles,
    resaltada,
    idResaltada: opcionResaltada ? ids.opcion(resaltada) : undefined,
    textoDelCampo: abierto ? consulta : (opciones.find((o) => o.valor === valor)?.texto ?? textoTodos),
    abrir,
    elegir,
    escribir,
    limpiar,
    resaltar: setResaltada,
    alTeclear,
  }
}

/**
 * La lista es mas ancha que el campo: si el campo esta a la derecha, crece
 * hacia la izquierda para no salirse de la pantalla.
 */
function estaEnLaMitadDerecha(elemento: HTMLElement | null): boolean {
  return !!elemento && elemento.getBoundingClientRect().left > window.innerWidth / 2
}

type Acciones = {
  abierto: boolean
  abrir: () => void
  cerrar: () => void
  mover: (paso: number) => void
  /** Con la lista vacia no hay resaltada y no elige nada. */
  elegirResaltada: () => void
}

function useTeclado({ abierto, abrir, cerrar, mover, elegirResaltada }: Acciones) {
  const flecha = (paso: number) => (e: React.KeyboardEvent) => {
    e.preventDefault()
    if (abierto) mover(paso)
    else abrir()
  }
  const teclas: Record<string, (e: React.KeyboardEvent) => void> = {
    ArrowDown: flecha(1),
    ArrowUp: flecha(-1),
    // Enter elige la primera que coincide: escribir "millan" y Enter basta.
    Enter: (e) => {
      if (!abierto) return
      e.preventDefault()
      elegirResaltada()
    },
    Escape: (e) => {
      if (!abierto) return
      e.preventDefault()
      cerrar()
    },
    Tab: cerrar,
  }
  return (e: React.KeyboardEvent) => teclas[e.key]?.(e)
}

function useIdsDelCombobox() {
  const base = useId()
  return { campo: `${base}-campo`, lista: `${base}-lista`, opcion: (i: number) => `${base}-opcion-${i}` }
}

/** Sin texto, "todos" va primero; al escribir solo quedan los que coinciden. */
function useOpcionesVisibles(opciones: ReadonlyArray<OpcionConBuscador>, consulta: string, textoTodos: string) {
  return useMemo(() => {
    if (consulta.trim()) return opcionesQueCoinciden(opciones, consulta)
    return [{ valor: '', texto: textoTodos, nombre: textoTodos }, ...opciones]
  }, [opciones, consulta, textoTodos])
}

function useCerrarAlTocarFuera(contenedor: Referencias['contenedor'], abierto: boolean, cerrar: () => void) {
  const alCerrar = useRef(cerrar)
  useEffect(() => {
    alCerrar.current = cerrar
  })
  useEffect(() => {
    if (!abierto) return
    const alTocar = (e: PointerEvent) => {
      if (e.target instanceof Node && !contenedor.current?.contains(e.target)) alCerrar.current()
    }
    document.addEventListener('pointerdown', alTocar)
    return () => document.removeEventListener('pointerdown', alTocar)
  }, [abierto, contenedor])
}

/** Al bajar con las flechas, la opcion resaltada no se esconde bajo el scroll. */
function useMantenerVisible(idOpcion: string | null) {
  useEffect(() => {
    if (idOpcion) document.getElementById(idOpcion)?.scrollIntoView({ block: 'nearest' })
  }, [idOpcion])
}
