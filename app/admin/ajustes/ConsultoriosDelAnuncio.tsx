'use client'

/**
 * Ajustes → Sonido y voz → Consultorios (SPEC-59): como se dice el lugar al que
 * va el paciente. Una vista a la vez:
 *
 * - Frase general: se elige de un toque o se escribe otra.
 * - Por servicio y Por consultorio: la lista dice que se anuncia en cada uno; al
 *   tocar uno se abre SU editor en el mismo sitio, y a la derecha se ve y se oye
 *   el anuncio en ese lugar (`alAbrir`).
 *
 * Lo que queda igual que la frase de siempre no se guarda como personalizado.
 */
import { useState, type ReactNode } from 'react'
import { ArrowCounterClockwise, ArrowLeft, CaretRight, Play, Plus, Stop } from '@phosphor-icons/react'
import { Entrada } from '@/components/admin/Campos'
import { Button } from '@/components/ui/Button'
import { normalizarTexto } from '@/lib/turnos/columnas-cartelera'
import { cn } from '@/lib/ui'
import { FRASE_DE_PARTIDA, LARGO_MAXIMO_DE_FRASE, LARGO_MAXIMO_DEL_CONSULTORIO, type AjustesDeVoz } from '@/lib/voz/backend'
import {
  FRASES_HECHAS,
  conElNumero,
  esElMismoLugar,
  fraseDelServicio,
  fraseGeneral,
  lugarDicho,
  partirFrase,
  unirFrase,
  type LugarDelAnuncio,
} from '@/lib/voz/frase-del-consultorio'
import { FraseConNumero } from './FraseConNumero'
import { OpcionesDeAjuste, Segmentos } from './OpcionesDeAjuste'
import { BloqueDeApartado, ListaConDesplazamiento, NotaDeApartado } from './PanelPorApartados'
import type { CatalogoDeLaVoz, ConsultorioDeLaVoz, ServicioDeLaVoz } from './useVozDelLlamado'

/** Desde aqui sale el buscador. */
const MUCHOS = 8
/** El numero de los ejemplos, el mismo del anuncio de ejemplo. */
const NUMERO_DE_EJEMPLO = 3

type Vista = 'general' | LugarDelAnuncio['de']
const DETALLE_DE_LA_VISTA: Record<Vista, string> = {
  general: 'Esta frase se usa en todos. Cada consultorio dice su propio número.',
  servicio: 'Personaliza solo los servicios que se anuncian diferente.',
  consultorio: 'Personaliza solo los consultorios que se anuncian diferente.',
}

interface ConsultoriosDelAnuncioProps {
  ajustes: AjustesDeVoz
  cambiar: (cambios: Partial<AjustesDeVoz>) => void
  catalogo: CatalogoDeLaVoz
  /** El que se esta editando; la vista previa lo dice en ese lugar. */
  abierto: LugarDelAnuncio | null
  alAbrir: (lugar: LugarDelAnuncio | null) => void
  /** Tras un cambio: que se oiga. `escribiendo`: esperar a que termine de teclear. */
  alOir: (lugar: LugarDelAnuncio | null, escribiendo: boolean) => void
  /** El boton de cada fila: reproducir, o detener si es el que suena. */
  alReproducir: (lugar: LugarDelAnuncio) => void
  sonando: LugarDelAnuncio | null
}

export function ConsultoriosDelAnuncio(props: ConsultoriosDelAnuncioProps) {
  const { ajustes, catalogo, abierto, alAbrir } = props
  const [vista, setVista] = useState<Vista>('general')
  const conCuenta = (titulo: string, registro: Record<string, string>) => {
    const cuantos = Object.values(registro).filter((valor) => valor.trim()).length
    return cuantos ? `${titulo} (${cuantos})` : titulo
  }
  const servicio = abierto?.de === 'servicio' ? catalogo.servicios.find(({ id }) => id === abierto.id) : undefined
  const consultorio = abierto?.de === 'consultorio' ? catalogo.consultorios.find(({ id }) => id === abierto.id) : undefined
  return (
    <BloqueDeApartado titulo="¿Cómo se dice el consultorio?" detalle={DETALLE_DE_LA_VISTA[vista]}>
      <Segmentos
        etiqueta="A cuáles se aplica"
        className="mb-4"
        elegida={vista}
        alElegir={(nueva) => {
          setVista(nueva)
          alAbrir(null)
        }}
        opciones={[
          { id: 'general', titulo: 'Frase general' },
          { id: 'servicio', titulo: conCuenta('Por servicio', ajustes.frasePorServicio) },
          { id: 'consultorio', titulo: conCuenta('Por consultorio', ajustes.consultorioDicho) },
        ]}
      />
      {vista === 'general' ? (
        <FraseGeneral {...props} />
      ) : servicio ? (
        <EditorDelServicio key={servicio.id} {...props} servicio={servicio} />
      ) : consultorio ? (
        <EditorDelConsultorio key={consultorio.id} {...props} consultorio={consultorio} />
      ) : vista === 'servicio' ? (
        <ListaDeLugares
          key="servicio"
          {...props}
          de="servicio"
          personalizados={ajustes.frasePorServicio}
          elementos={catalogo.servicios.map(({ id, nombre }) => ({ id, nombre, dicho: conElNumero(fraseDelServicio(ajustes, id), NUMERO_DE_EJEMPLO) }))}
        />
      ) : (
        <ListaDeLugares
          key="consultorio"
          {...props}
          de="consultorio"
          personalizados={ajustes.consultorioDicho}
          elementos={catalogo.consultorios.map((uno) => ({ id: uno.id, nombre: uno.rotulo, servicio: uno.servicio, dicho: uno.esVentanilla ? null : lugarDicho(ajustes, uno) }))}
        />
      )}
    </BloqueDeApartado>
  )
}

// --- Frase general -----------------------------------------------------------------------

function FraseGeneral({ ajustes, cambiar, alOir }: ConsultoriosDelAnuncioProps) {
  const actual = fraseGeneral(ajustes)
  const hecha = FRASES_HECHAS.find((frase) => frase === actual)
  const [escribiendo, setEscribiendo] = useState(!hecha)
  const elegida = escribiendo || !hecha ? 'otra' : hecha
  const poner = (fraseDelConsultorio: string, tecleando: boolean) => {
    cambiar({ fraseDelConsultorio })
    alOir(null, tecleando)
  }
  return (
    <>
      <OpcionesDeAjuste
        etiqueta="Frase general"
        elegida={elegida}
        alElegir={(id) => {
          setEscribiendo(id === 'otra')
          if (id !== 'otra') poner(id, false)
        }}
        opciones={[...FRASES_HECHAS.map((frase) => ({ id: frase as string, titulo: `«${mayuscula(conElNumero(frase, NUMERO_DE_EJEMPLO))}»` })), { id: 'otra', titulo: 'Otra frase', detalle: 'Escríbela a tu manera' }]}
      />
      {elegida === 'otra' ? (
        <div className="mt-4">
          <FraseConNumero etiqueta="Frase general" inicial={actual} siQuedaVacia={conElNumero(FRASE_DE_PARTIDA, NUMERO_DE_EJEMPLO)} largo={LARGO_MAXIMO_DE_FRASE} autoFocus={escribiendo && Boolean(hecha)} alCambiar={(frase) => poner(frase, true)} />
          {partirFrase(actual).conNumero ? null : <NotaDeApartado className="mt-3">Sin el número, el paciente no sabrá a qué consultorio ir.</NotaDeApartado>}
        </div>
      ) : null}
    </>
  )
}

const mayuscula = (texto: string) => texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1)

// --- La lista ------------------------------------------------------------------------------

interface ListaDeLugaresProps extends ConsultoriosDelAnuncioProps {
  de: LugarDelAnuncio['de']
  personalizados: Record<string, string>
  /** `dicho`: lo que se anuncia; `null` si no se sabe. */
  elementos: { id: string; nombre: string; servicio?: string | null; dicho: string | null }[]
}

function ListaDeLugares({ de, personalizados, elementos, alAbrir, alReproducir, sonando }: ListaDeLugaresProps) {
  const [busqueda, setBusqueda] = useState('')
  const esPropio = (id: string) => Boolean(personalizados[id]?.trim())
  const buscado = normalizarTexto(busqueda)
  const visibles = elementos
    .filter(({ nombre, servicio }) => !buscado || normalizarTexto(`${nombre} ${servicio ?? ''}`).includes(buscado))
    // Los personalizados, primero.
    .sort((a, b) => Number(esPropio(b.id)) - Number(esPropio(a.id)))
  return (
    <>
      {elementos.length > MUCHOS ? (
        <div className="mb-3">
          <Entrada type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder={`Buscar un ${de}`} aria-label={`Buscar un ${de}`} />
        </div>
      ) : null}
      {visibles.length === 0 ? <p className="text-sm text-tinta-suave">{elementos.length ? 'No hay resultados.' : `No hay ningún ${de} activo.`}</p> : null}
      {visibles.length ? (
        <ListaConDesplazamiento>
          {visibles.map(({ id, nombre, servicio, dicho }) => {
            const lugar: LugarDelAnuncio = { de, id }
            const suena = esElMismoLugar(sonando, lugar)
            return (
              <li key={id} className={cn('flex items-center gap-1 transition-colors hover:bg-slate-50', suena && 'bg-brand-50')}>
                <button
                  type="button"
                  onClick={() => alReproducir(lugar)}
                  aria-label={`${suena ? 'Detener' : 'Reproducir'} ${nombre}`}
                  title={suena ? 'Detener' : 'Reproducir'}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-brand-700 outline-none transition-colors hover:bg-brand-100 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
                >
                  {suena ? <Stop size={16} weight="fill" /> : <Play size={16} weight="fill" />}
                </button>
                <button
                  type="button"
                  onClick={() => alAbrir(lugar)}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-tinta">{nombre}</span>
                    <span className="block text-xs leading-4 text-tinta-suave">{[servicio, dicho ? `«${dicho}»` : null].filter(Boolean).join(' · ')}</span>
                  </span>
                  {esPropio(id) ? <Personalizado /> : null}
                  <CaretRight size={15} weight="bold" aria-hidden className="shrink-0 text-slate-400" />
                </button>
              </li>
            )
          })}
        </ListaConDesplazamiento>
      ) : null}
    </>
  )
}

function Personalizado() {
  return <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">Personalizado</span>
}

// --- El editor de uno ------------------------------------------------------------------------

interface MarcoDelEditorProps {
  volver: string
  alVolver: () => void
  nombre: string
  detalle?: string | null
  /** Quitar lo personalizado; `null` si no lo hay. */
  alQuitar: (() => void) | null
  children: ReactNode
}

function MarcoDelEditor({ volver, alVolver, nombre, detalle, alQuitar, children }: MarcoDelEditorProps) {
  return (
    <div>
      <button type="button" onClick={alVolver} className="-ml-1.5 inline-flex h-8 items-center gap-1.5 rounded-lg px-1.5 text-[13px] font-medium text-brand-700 outline-none transition-colors hover:bg-brand-50 focus-visible:ring-2 focus-visible:ring-brand-500">
        <ArrowLeft size={14} weight="bold" aria-hidden />
        {volver}
      </button>
      <div className="mb-3 mt-2 flex min-h-8 items-center justify-between gap-3">
        <h4 className="min-w-0 text-base font-semibold tracking-[-0.01em] text-tinta">
          {nombre}
          {detalle ? <span className="ml-2 text-[13px] font-normal tracking-normal text-tinta-suave">{detalle}</span> : null}
        </h4>
        {alQuitar ? <Personalizado /> : null}
      </div>
      {children}
      {alQuitar ? (
        <Button type="button" size="sm" variant="ghost" onClick={alQuitar} className="-ml-2 mt-4">
          <ArrowCounterClockwise size={15} weight="bold" />
          Quitar la personalización
        </Button>
      ) : null}
    </div>
  )
}

function EditorDelServicio({ ajustes, cambiar, catalogo, alAbrir, alOir, servicio }: ConsultoriosDelAnuncioProps & { servicio: ServicioDeLaVoz }) {
  const general = fraseGeneral(ajustes)
  const propia = ajustes.frasePorServicio[servicio.id]?.trim() ?? ''
  /** Cambia con cada boton: el campo empieza de nuevo con esa frase. */
  const [vuelta, setVuelta] = useState(0)
  const frase = propia || general
  const partes = partirFrase(frase)
  const suNombre = servicio.nombre.toLocaleLowerCase('es')
  const conSuNombre = unirFrase({ ...partes, despues: `, ${suNombre}` })
  const cuantos = catalogo.consultorios.filter((uno) => uno.servicioId === servicio.id).length
  const poner = (nueva: string, tecleando: boolean) => {
    cambiar({ frasePorServicio: { ...ajustes.frasePorServicio, [servicio.id]: nueva === general ? '' : nueva } })
    if (!tecleando) setVuelta((n) => n + 1)
    alOir({ de: 'servicio', id: servicio.id }, tecleando)
  }
  return (
    <MarcoDelEditor volver="Todos los servicios" alVolver={() => alAbrir(null)} nombre={servicio.nombre} alQuitar={propia ? () => poner('', false) : null}>
      <FraseConNumero key={vuelta} etiqueta={`Frase de ${servicio.nombre}`} inicial={frase} siQuedaVacia={conElNumero(general, NUMERO_DE_EJEMPLO)} largo={LARGO_MAXIMO_DE_FRASE} autoFocus alCambiar={(nueva) => poner(nueva, true)} />
      {partes.despues === '' && !normalizarTexto(frase).includes(normalizarTexto(suNombre)) && conSuNombre.length <= LARGO_MAXIMO_DE_FRASE ? (
        <button
          type="button"
          onClick={() => poner(conSuNombre, false)}
          className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-borde bg-white px-3 py-1.5 text-left text-[13px] font-medium text-slate-700 outline-none transition-colors hover:border-brand-500 hover:text-brand-700 focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <Plus size={13} weight="bold" aria-hidden className="shrink-0" />
          Agregar «{suNombre}»
        </button>
      ) : null}
      {!partes.conNumero && cuantos > 1 ? <NotaDeApartado className="mt-3">Este servicio tiene {cuantos} consultorios: sin el número, el paciente no sabrá a cuál ir.</NotaDeApartado> : null}
    </MarcoDelEditor>
  )
}

function EditorDelConsultorio({ ajustes, cambiar, alAbrir, alOir, consultorio }: ConsultoriosDelAnuncioProps & { consultorio: ConsultorioDeLaVoz }) {
  const propio = ajustes.consultorioDicho[consultorio.id] ?? ''
  /** Un numero solo no es un nombre: el Backend lo dice dentro de la frase. */
  const esNumero = /^\d+$/.test(propio.trim())
  const [modo, setModo] = useState<'nombre' | 'numero'>(esNumero ? 'numero' : 'nombre')
  const poner = (nuevo: string, tecleando: boolean) => {
    cambiar({ consultorioDicho: { ...ajustes.consultorioDicho, [consultorio.id]: nuevo } })
    alOir({ de: 'consultorio', id: consultorio.id }, tecleando)
  }
  const conNumero = conElNumero(fraseDelServicio(ajustes, consultorio.servicioId), esNumero ? propio.trim() : (consultorio.numero ?? NUMERO_DE_EJEMPLO))
  return (
    <MarcoDelEditor volver="Todos los consultorios" alVolver={() => alAbrir(null)} nombre={consultorio.rotulo} detalle={consultorio.servicio} alQuitar={propio.trim() ? () => poner('', false) : null}>
      <OpcionesDeAjuste
        etiqueta="Cómo se dice este consultorio"
        elegida={modo}
        alElegir={(nuevo) => {
          setModo(nuevo)
          if (propio.trim()) poner('', false)
        }}
        opciones={[
          { id: 'nombre', titulo: 'Con un nombre', detalle: 'Por ejemplo, «sala rosa»' },
          { id: 'numero', titulo: 'Con otro número', detalle: 'Si el de la puerta es distinto' },
        ]}
      />
      <div className="mt-3">
        <Entrada
          key={modo}
          autoFocus
          value={propio}
          maxLength={modo === 'numero' ? 3 : LARGO_MAXIMO_DEL_CONSULTORIO}
          inputMode={modo === 'numero' ? 'numeric' : 'text'}
          placeholder={modo === 'numero' ? 'Escribe el número' : 'Escribe el nombre'}
          aria-label={modo === 'numero' ? `Número que se dice de ${consultorio.rotulo}` : `Nombre que se dice de ${consultorio.rotulo}`}
          onChange={(e) => poner(modo === 'numero' ? e.target.value.replace(/\D/g, '') : e.target.value, true)}
        />
        <p className="mt-2 text-xs leading-5 text-tinta-suave">{modo === 'numero' || esNumero ? `Se dice «${conNumero}».` : 'Se dice solo el nombre, sin el número.'}</p>
      </div>
    </MarcoDelEditor>
  )
}
