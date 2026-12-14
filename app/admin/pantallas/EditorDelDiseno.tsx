'use client'

/**
 * Pestaña "Diseño" del editor del televisor (SPEC-34, rediseñada en SPEC-35).
 *
 * El lienzo 16:9 ES la pantalla, con su vista previa real (filas de turnos, la
 * foto del video y de las imagenes). Se trabaja directo sobre el:
 *   - arrastrar una seccion la mueve (con dedo tambien);
 *   - sus 8 asas (esquinas y lados) la agrandan o achican; contra una vecina,
 *     la vecina cede ese borde si le queda su minimo (`cambiarEmpujando`);
 *   - tocarla la selecciona y abajo sale su barra: cuanto ocupa en palabras y
 *     "Ocultar"; las ocultas salen como "+ Video" / "+ Imágenes" y, sin hueco,
 *     parten a la mas grande (`mostrarHaciendoEspacio`);
 *   - teclado: flechas mueven, Mayús + flechas cambian el tamaño, Supr oculta.
 * Sin campos X/Y. Las plantillas rapidas cambian todo de un toque (la de
 * fabrica es una de ellas). Se guarda con "Guardar cambios" del pie.
 *
 * SPEC-38: arriba, un interruptor por parte (Turnos tambien se puede apagar:
 * el televisor queda "de publicidad", con su aviso) y "Mostrar encabezado".
 * La ultima parte visible no se apaga. Plantillas en dos grupos: Turnos y
 * Publicidad.
 */
import { useRef, useState, type KeyboardEvent, type PointerEvent as EventoDePuntero } from 'react'
import { EyeSlash, HandPointing, Info, Megaphone } from '@phosphor-icons/react'
import { Interruptor } from '@/components/admin/Campos'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/ui'
import {
  ASAS_DE_TAMANO,
  AVISO_DE_PUBLICIDAD,
  CUADROS,
  MENSAJE_SIN_SECCIONES,
  MINIMO,
  NOMBRE_DE_SECCION,
  PLANTILLAS,
  SECCIONES,
  aplicarPlantilla,
  cambiarEmpujando,
  cambiarVisible,
  esDePublicidad,
  intentarCambio,
  mismosDisenos,
  mostrarHaciendoEspacio,
  problemasDelDiseno,
  regionArrastrada,
  sePuedeEsconder,
  tamanoEnPalabras,
  type Asa,
  type ClaveDeSeccion,
  type DisenoDelTelevisor,
  type Plantilla,
} from '@/lib/pantallas/diseno-del-televisor'
import { COLOR_DE_SECCION, ContenidoDeSeccion, ICONO_DE_SECCION, PantallaEnMiniatura, posicionDe, type MuestrasDelContenido } from './TelevisorDibujado'

interface Arrastre {
  clave: ClaveDeSeccion
  asa: Asa
  inicioX: number
  inicioY: number
  inicial: DisenoDelTelevisor
  cuadroAncho: number
  cuadroAlto: number
}

interface Props {
  borrador: DisenoDelTelevisor
  alCambiar: (diseno: DisenoDelTelevisor) => void
  /** La primera foto del video y de las imagenes, para la vista previa. */
  muestras: MuestrasDelContenido
}

const CURSOR: Record<Exclude<Asa, 'mover'>, string> = {
  n: 'cursor-ns-resize',
  s: 'cursor-ns-resize',
  e: 'cursor-ew-resize',
  o: 'cursor-ew-resize',
  ne: 'cursor-nesw-resize',
  so: 'cursor-nesw-resize',
  no: 'cursor-nwse-resize',
  se: 'cursor-nwse-resize',
}

/** Donde va cada asa sobre el borde de la seccion. */
const LUGAR: Record<Exclude<Asa, 'mover'>, string> = {
  n: 'left-1/2 top-0 -translate-x-1/2 -translate-y-1/2',
  s: 'left-1/2 bottom-0 -translate-x-1/2 translate-y-1/2',
  e: 'right-0 top-1/2 translate-x-1/2 -translate-y-1/2',
  o: 'left-0 top-1/2 -translate-x-1/2 -translate-y-1/2',
  ne: 'right-0 top-0 translate-x-1/2 -translate-y-1/2',
  no: 'left-0 top-0 -translate-x-1/2 -translate-y-1/2',
  se: 'right-0 bottom-0 translate-x-1/2 translate-y-1/2',
  so: 'left-0 bottom-0 -translate-x-1/2 translate-y-1/2',
}

const FLECHAS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

export default function EditorDelDiseno({ borrador, alCambiar, muestras }: Props) {
  const cuadricula = useRef<HTMLDivElement>(null)
  const [arrastre, setArrastre] = useState<Arrastre | null>(null)
  const [elegida, setElegida] = useState<ClaveDeSeccion | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const problemas = problemasDelDiseno(borrador)
  const conProblema = new Set(problemas.flatMap((p) => p.secciones))
  const publicidad = esDePublicidad(borrador)
  const seleccion = elegida && borrador[elegida].visible ? elegida : null

  function empezar(evento: EventoDePuntero<HTMLElement>, clave: ClaveDeSeccion, asa: Asa) {
    if (!cuadricula.current || evento.button !== 0) return
    evento.preventDefault()
    evento.stopPropagation()
    setElegida(clave)
    setAviso(null)
    const caja = cuadricula.current.getBoundingClientRect()
    evento.currentTarget.setPointerCapture(evento.pointerId)
    setArrastre({ clave, asa, inicioX: evento.clientX, inicioY: evento.clientY, inicial: borrador, cuadroAncho: caja.width / CUADROS, cuadroAlto: caja.height / CUADROS })
  }

  function mover(evento: EventoDePuntero<HTMLElement>) {
    if (!arrastre) return
    const dx = Math.round((evento.clientX - arrastre.inicioX) / arrastre.cuadroAncho)
    const dy = Math.round((evento.clientY - arrastre.inicioY) / arrastre.cuadroAlto)
    if (dx === 0 && dy === 0) {
      if (borrador !== arrastre.inicial) alCambiar(arrastre.inicial)
      return
    }
    const { clave, asa, inicial } = arrastre
    const region = regionArrastrada(inicial[clave], asa, dx, dy, MINIMO[clave])
    const siguiente = asa === 'mover' ? intentarCambio(inicial, clave, region) : cambiarEmpujando(inicial, clave, region)
    // Si no cabe, se queda donde estaba la ultima vez que cupo.
    if (siguiente !== inicial && !mismosDisenos(siguiente, borrador)) alCambiar(siguiente)
  }

  function teclado(evento: KeyboardEvent<HTMLElement>, clave: ClaveDeSeccion) {
    if (evento.key === 'Escape') {
      setElegida(null)
      return
    }
    if (evento.key === 'Delete' || evento.key === 'Backspace') {
      evento.preventDefault()
      ocultar(clave)
      return
    }
    const flecha = FLECHAS[evento.key]
    if (!flecha) return
    evento.preventDefault()
    setElegida(clave)
    const [dx, dy] = flecha
    const siguiente = evento.shiftKey
      ? cambiarEmpujando(borrador, clave, regionArrastrada(borrador[clave], 'se', dx, dy, MINIMO[clave]))
      : intentarCambio(borrador, clave, regionArrastrada(borrador[clave], 'mover', dx, dy))
    if (siguiente !== borrador) alCambiar(siguiente)
  }

  function ocultar(clave: ClaveDeSeccion) {
    if (!sePuedeEsconder(borrador, clave)) {
      setAviso(MENSAJE_SIN_SECCIONES)
      return
    }
    setAviso(null)
    const siguiente = cambiarVisible(borrador, clave, false)
    if (siguiente) alCambiar(siguiente)
    setElegida(null)
  }

  function mostrar(clave: ClaveDeSeccion) {
    const siguiente = mostrarHaciendoEspacio(borrador, clave)
    if (!siguiente) {
      setAviso('No hay espacio libre: achica otra sección primero.')
      return
    }
    setAviso(null)
    alCambiar(siguiente)
    setElegida(clave)
  }

  function elegirPlantilla(plantilla: Plantilla) {
    setAviso(null)
    setElegida(null)
    alCambiar(aplicarPlantilla(borrador, plantilla))
  }

  const plantillasDe = (grupo: 'turnos' | 'publicidad') => PLANTILLAS.filter((p) => p.grupo === grupo)

  return (
    <div className="space-y-4">
      {/* Que partes se ven y el encabezado. */}
      <div className="mx-auto max-w-[540px] space-y-2">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Partes de la pantalla">
          {SECCIONES.map((k) => {
            const Icono = ICONO_DE_SECCION[k]
            const visible = borrador[k].visible
            return (
              <label
                key={k}
                className={cn(
                  'flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-1.5 text-sm font-semibold transition-colors',
                  visible ? cn('border-transparent', COLOR_DE_SECCION[k].suave, COLOR_DE_SECCION[k].texto) : 'border-borde bg-superficie text-tinta-suave',
                )}
              >
                <Icono size={16} weight={visible ? 'fill' : 'regular'} aria-hidden />
                {NOMBRE_DE_SECCION[k]}
                <Interruptor etiqueta={`Mostrar ${NOMBRE_DE_SECCION[k].toLowerCase()}`} activo={visible} onChange={(v) => (v ? mostrar(k) : ocultar(k))} />
              </label>
            )
          })}
          <span className="flex-1" />
          <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-borde bg-superficie px-2.5 py-1.5 text-sm font-semibold text-tinta">
            Mostrar encabezado
            <Interruptor
              etiqueta="Mostrar encabezado (logo, nombre y reloj)"
              activo={borrador.encabezado}
              onChange={(v) => alCambiar({ ...borrador, encabezado: v })}
            />
          </label>
        </div>
        {aviso ? (
          <p role="alert" className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {aviso}
          </p>
        ) : null}
        {publicidad ? (
          <div role="note" className="flex gap-2.5 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2.5 text-sm text-violet-950">
            <Megaphone size={18} weight="fill" aria-hidden className="mt-0.5 shrink-0 text-violet-600" />
            <p className="leading-5">
              <span className="font-semibold">Pantalla de publicidad.</span> {AVISO_DE_PUBLICIDAD}
            </p>
          </div>
        ) : null}
      </div>

      {/* El lienzo: el televisor con su encabezado fijo y la cuadricula debajo.
          Su ancho deja ver lienzo, barra y plantillas sin bajar en un portátil. */}
      <div className="mx-auto max-w-[540px]">
        <div className="rounded-[18px] bg-gradient-to-b from-slate-600 to-slate-800 p-2 shadow-[0_18px_40px_-18px_rgba(15,23,42,0.5)]">
          <div className="flex aspect-video flex-col overflow-hidden rounded-[11px] bg-gradient-to-br from-sky-50 via-white to-blue-100">
            {borrador.encabezado ? (
              <div aria-hidden className="flex h-[9%] shrink-0 items-center gap-2 px-3 text-[11px] font-semibold text-slate-600">
                <span className="h-4 w-4 rounded-full bg-brand-600" />
                <span className="truncate">Nombre del negocio</span>
                <span className="ml-auto font-mono">10:30</span>
              </div>
            ) : null}
            <div
              ref={cuadricula}
              className="relative min-h-0 flex-1 touch-none select-none"
              onPointerDown={(e) => {
                if (e.target === e.currentTarget) setElegida(null)
              }}
            >
              {arrastre ? <LineasDeLaCuadricula /> : null}
              {SECCIONES.filter((k) => borrador[k].visible).map((k) => {
                const Icono = ICONO_DE_SECCION[k]
                const activa = seleccion === k
                return (
                  <div key={k} className="absolute p-[3px]" style={posicionDe(borrador[k])}>
                    <div
                      role="button"
                      tabIndex={0}
                      aria-pressed={activa}
                      aria-label={`${NOMBRE_DE_SECCION[k]}. ${tamanoEnPalabras(borrador[k])}. Arrastra para moverla; flechas para mover y Mayús más flechas para cambiar el tamaño.`}
                      onPointerDown={(e) => empezar(e, k, 'mover')}
                      onPointerMove={mover}
                      onPointerUp={() => setArrastre(null)}
                      onPointerCancel={() => setArrastre(null)}
                      onFocus={() => setElegida(k)}
                      onKeyDown={(e) => teclado(e, k)}
                      className={cn(
                        'relative h-full w-full cursor-move rounded-lg shadow-sm outline-none transition-shadow',
                        activa ? cn('ring-[3px]', COLOR_DE_SECCION[k].anillo) : 'ring-1 ring-slate-300/80 hover:ring-2 hover:ring-slate-400',
                        conProblema.has(k) && 'ring-[3px] ring-red-500',
                        arrastre?.clave === k && 'shadow-xl',
                      )}
                    >
                      <div className="h-full w-full overflow-hidden rounded-lg">
                        <ContenidoDeSeccion clave={k} region={borrador[k]} muestra={k === 'video' ? muestras.video : k === 'imagenes' ? muestras.imagen : null} detallado />
                      </div>
                      <span className={cn('pointer-events-none absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-bold text-white shadow', COLOR_DE_SECCION[k].acento)}>
                        <Icono weight="fill" size={12} aria-hidden /> {NOMBRE_DE_SECCION[k]}
                      </span>
                      {activa
                        ? ASAS_DE_TAMANO.map((asa) => (
                            <span
                              key={asa}
                              aria-hidden
                              onPointerDown={(e) => empezar(e, k, asa)}
                              onPointerMove={mover}
                              onPointerUp={() => setArrastre(null)}
                              onPointerCancel={() => setArrastre(null)}
                              className={cn('absolute z-10 grid h-6 w-6 place-items-center', LUGAR[asa], CURSOR[asa])}
                            >
                              <span className={cn('h-3 w-3 rounded-[3px] border-2 border-white shadow', COLOR_DE_SECCION[k].acento)} />
                            </span>
                          ))
                        : null}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* La barra de la seleccion: que es, cuanto ocupa y que se puede hacer. */}
      <div className="mx-auto flex min-h-12 max-w-[540px] items-center gap-3 rounded-xl border border-borde bg-superficie px-3 py-2">
        {seleccion ? (
          <>
            <span className={cn('inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-bold', COLOR_DE_SECCION[seleccion].suave, COLOR_DE_SECCION[seleccion].texto)}>
              {NOMBRE_DE_SECCION[seleccion]}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm text-tinta-suave" title={tamanoEnPalabras(borrador[seleccion])}>{tamanoEnPalabras(borrador[seleccion])}</span>
            {sePuedeEsconder(borrador, seleccion) ? (
              <Button size="sm" variant="secondary" className="shrink-0" onClick={() => ocultar(seleccion)}>
                <EyeSlash size={16} /> Ocultar {NOMBRE_DE_SECCION[seleccion].toLowerCase()}
              </Button>
            ) : (
              <span className="inline-flex shrink-0 items-center gap-1 text-xs text-tinta-suave">
                <Info size={14} aria-hidden /> Es la única parte que se ve.
              </span>
            )}
          </>
        ) : (
          <span className="inline-flex min-w-0 flex-1 items-center gap-2 truncate text-sm text-tinta-suave">
            <HandPointing size={18} aria-hidden /> Toca una parte para elegirla.
          </span>
        )}
      </div>

      {problemas.length ? (
        <ul role="alert" className="space-y-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {problemas.map((p) => (
            <li key={p.mensaje}>{p.mensaje}</li>
          ))}
        </ul>
      ) : null}

      <div className="space-y-3">
        <p className="text-[13px] font-semibold text-tinta">
          Plantillas rápidas <span className="font-normal text-tinta-suave">· un toque y queda armado</span>
        </p>
        <GrupoDePlantillas titulo="Con turnos" plantillas={plantillasDe('turnos')} borrador={borrador} muestras={muestras} alElegir={elegirPlantilla} />
        <GrupoDePlantillas titulo="Publicidad" icono plantillas={plantillasDe('publicidad')} borrador={borrador} muestras={muestras} alElegir={elegirPlantilla} />
      </div>
    </div>
  )
}

function GrupoDePlantillas({
  titulo,
  icono = false,
  plantillas,
  borrador,
  muestras,
  alElegir,
}: {
  titulo: string
  icono?: boolean
  plantillas: readonly Plantilla[]
  borrador: DisenoDelTelevisor
  muestras: MuestrasDelContenido
  alElegir: (plantilla: Plantilla) => void
}) {
  return (
    <div role="group" aria-label={`Plantillas: ${titulo}`}>
      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-tinta-suave">
        {icono ? <Megaphone size={13} weight="fill" aria-hidden /> : null}
        {titulo}
      </p>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {plantillas.map((plantilla) => {
          const aplicada = aplicarPlantilla(borrador, plantilla)
          const igual = mismosDisenos(aplicada, borrador)
          return (
            <button
              key={plantilla.id}
              type="button"
              aria-pressed={igual}
              onClick={() => alElegir(plantilla)}
              className={cn(
                'rounded-xl border-2 p-1.5 text-left text-xs font-semibold text-slate-700 transition-colors',
                igual ? 'border-brand-600 bg-brand-50/60' : 'border-slate-200 hover:border-brand-300 hover:bg-brand-50/40',
              )}
            >
              <span className="mb-1.5 block aspect-video overflow-hidden rounded-md ring-1 ring-slate-200">
                <PantallaEnMiniatura diseno={aplicada} muestras={muestras} />
              </span>
              {plantilla.nombre}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function LineasDeLaCuadricula() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{
        backgroundImage: 'linear-gradient(to right, rgba(37,99,235,.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(37,99,235,.14) 1px, transparent 1px)',
        backgroundSize: `calc(100% / ${CUADROS}) calc(100% / ${CUADROS})`,
      }}
    />
  )
}
