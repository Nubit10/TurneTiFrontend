'use client'

/**
 * El editor de UN televisor (SPEC-34, rediseñado en SPEC-35).
 *
 * A la izquierda, fijo: el televisor en pequeño con su vista previa clara y su
 * estado, y el menú por grupos (Pantalla: Diseño, Videos e imágenes; Turnos:
 * Qué muestra; Televisor: Nombre y piso, Dispositivos), cada parte con su resumen. A la derecha, la parte elegida con su título; la
 * ventana no cambia de alto al pasar de una a otra. En el celular el menú va
 * arriba en fila.
 *
 * UN SOLO "Guardar cambios" en el pie para todas las pestañas: un
 * `PATCH /screens/:id` con lo cambiado de General y Qué muestra, y un
 * `PUT /screens/:id/display` con diseño y contenido. Las pestañas con cambios
 * llevan •. Lo poco usado ("Aplicar diseño y contenido a todo el piso") va en
 * el menu "Más" del pie, no apilado.
 *
 * Si el televisor cambia en otro lugar y aqui no hay nada sin guardar, se toma
 * lo nuevo; con cambios sin guardar se avisa "[Recargar]". Al cerrar con
 * cambios sin guardar, se pregunta.
 */
import { useCallback, useState } from 'react'
import { ArrowsOut, DotsThree, Gear, Layout, LinkBreak, LinkSimple, Megaphone, Monitor, PlayCircle, Stack, Television, WarningCircle } from '@phosphor-icons/react'
import Modal from '@/components/ui/Modal'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { Button } from '@/components/ui/Button'
import { Campo, Entrada, Seleccion } from '@/components/admin/Campos'
import SelectorDePiso from '@/components/salas/SelectorDePiso'
import { idDePanel, idDePestana, useTecladoDePestanas, type Pestana } from '@/components/ui/Pestanas'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { toast } from '@/components/ui/toast'
import type { useGaleria } from '@/components/galeria/useGaleria'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { MAXIMO_DE_APARATOS, RUTA_DISENO_DEL_PISO, rutaDelDisenoDelTelevisor, rutaDelTelevisor, rutaParaDesconectar } from '@/lib/contratos/salas'
import {
  MAXIMO_NOMBRE_DEL_TELEVISOR,
  contenidoCopiadoDe,
  copiarDiseno,
  errorDelNombreDelTelevisor,
  esDePublicidad,
  mismosContenidos,
  mismosDisenos,
  problemaDelContenido,
  problemasDelDiseno,
  resumenDelContenido,
  resumenDelDiseno,
  type ContenidoDelTelevisor,
  type DisenoDelTelevisor,
} from '@/lib/pantallas/diseno-del-televisor'
import { nombreDelPiso, pisoYSala, pisosEnUso } from '@/lib/pantallas/pisos'
import { errorDeLasSalas, loQueMuestraEnPalabras, salasDeEntrada, salasDelPiso } from '@/lib/pantallas/que-muestra'
import {
  contenidoHaciaElBackend,
  disenoHaciaElBackend,
  textoDeAparatos,
  televisorRespondido,
  type Sala,
  type TelevisorDelPiso,
} from '@/lib/pantallas/salas-del-backend'
import { cn } from '@/lib/ui'
import AparatosDelTelevisor from './AparatosDelTelevisor'
import EditorDelDiseno from './EditorDelDiseno'
import QueMuestra from './QueMuestra'
import SelectorDeContenido from './SelectorDeContenido'
import { EstadoDelTelevisor, EtiquetaDePublicidad, MarcoDeTelevisor, PantallaEnMiniatura, muestrasDe } from './TelevisorDibujado'
import VistaPreviaEnElTelevisor from './VistaPreviaEnElTelevisor'
import { pantallaDeVistaPrevia } from '@/lib/pantallas/vista-previa'

type IdDePestana = 'general' | 'muestra' | 'diseno' | 'contenido' | 'aparatos'

interface InfoDePestana extends Pestana<IdDePestana> {
  titulo: string
  descripcion: string
}

/** El menú del editor, por grupos: del más usado al menos usado dentro de cada uno. */
const GRUPOS: readonly { nombre: string; pestanas: readonly InfoDePestana[] }[] = [
  {
    nombre: 'Pantalla',
    pestanas: [
      { id: 'diseno', etiqueta: 'Diseño', icono: Layout, titulo: 'Diseño de la pantalla', descripcion: 'Arrastra cada parte para moverla y tira de sus bordes para cambiar el tamaño.' },
      { id: 'contenido', etiqueta: 'Videos e imágenes', icono: PlayCircle, titulo: 'Videos e imágenes', descripcion: 'Lo que pasa en las partes de video e imágenes. Sube los archivos desde aquí.' },
    ],
  },
  {
    nombre: 'Turnos',
    pestanas: [
      { id: 'muestra', etiqueta: 'Qué muestra', icono: Monitor, titulo: 'Qué muestra', descripcion: 'Marca las salas de espera de su piso. Salen los llamados de sus consultorios y ventanillas.' },
    ],
  },
  {
    nombre: 'Televisor',
    pestanas: [
      { id: 'general', etiqueta: 'Nombre y piso', icono: Gear, titulo: 'Nombre y piso', descripcion: 'Cómo se llama este televisor y en qué piso está.' },
      { id: 'aparatos', etiqueta: 'Dispositivos', icono: LinkSimple, titulo: 'Dispositivos', descripcion: 'Los televisores físicos que muestran esta configuración (hasta 3). Todos muestran la misma información.' },
    ],
  },
]

const PESTANAS: readonly InfoDePestana[] = GRUPOS.flatMap((g) => g.pestanas)
const NOMBRE_DE_PESTANA = Object.fromEntries(PESTANAS.map((p) => [p.id, p.etiqueta])) as Record<IdDePestana, string>

interface Borradores {
  nombre: string
  piso: number
  /** Las salas de su piso que muestra. */
  salaIds: string[]
  diseno: DisenoDelTelevisor
  contenido: ContenidoDelTelevisor
}

const borradoresDe = (t: TelevisorDelPiso): Borradores => ({
  nombre: t.nombre,
  piso: t.piso,
  salaIds: [...t.salaIds],
  diseno: copiarDiseno(t.diseno),
  contenido: { ...t.contenido },
})

/** Sin el orden: marcar y desmarcar no cuenta como cambio. */
const firmaDeMuestra = (salaIds: readonly string[]) => JSON.stringify([...salaIds].sort())

/** Que pestañas tienen cambios sin guardar. */
function pestanasSucias(b: Borradores, t: TelevisorDelPiso): Set<IdDePestana> {
  const base = borradoresDe(t)
  const sucias = new Set<IdDePestana>()
  if (b.nombre.trim() !== base.nombre || b.piso !== base.piso) sucias.add('general')
  if (firmaDeMuestra(b.salaIds) !== firmaDeMuestra(base.salaIds)) sucias.add('muestra')
  if (!mismosDisenos(b.diseno, base.diseno)) sucias.add('diseno')
  if (!mismosContenidos(b.contenido, base.contenido)) sucias.add('contenido')
  return sucias
}

/** Lo que impide guardar, por pestaña. */
function problemasPorPestana(b: Borradores, hayEnElPiso: boolean): Partial<Record<IdDePestana, string>> {
  const problemas: Partial<Record<IdDePestana, string>> = {}
  const nombre = errorDelNombreDelTelevisor(b.nombre)
  if (nombre) problemas.general = nombre
  const muestra = errorDeLasSalas(b.salaIds, esDePublicidad(b.diseno), hayEnElPiso)
  if (muestra) problemas.muestra = muestra
  const diseno = problemasDelDiseno(b.diseno)[0]
  if (diseno) problemas.diseno = diseno.mensaje
  const contenido = problemaDelContenido(b.contenido)
  if (contenido) problemas.contenido = contenido
  return problemas
}

/** El televisor como quedaria con los borradores de esas pestañas (si el servidor no lo devuelve). */
function conBorradores(t: TelevisorDelPiso, b: Borradores, pestanas: Set<IdDePestana>): TelevisorDelPiso {
  return {
    ...t,
    ...(pestanas.has('general') ? { nombre: b.nombre.trim(), piso: b.piso } : {}),
    ...(pestanas.has('muestra') ? { salaIds: [...b.salaIds] } : {}),
    ...(pestanas.has('diseno') ? { diseno: copiarDiseno(b.diseno), publicidad: esDePublicidad(b.diseno) } : {}),
    ...(pestanas.has('contenido') ? { contenido: { ...b.contenido } } : {}),
  }
}

/**
 * Lo que se compara para saber si el televisor cambio en otro lugar. Sin lo
 * vivo (aparatos, conexion, PIN): eso se lee siempre de lo recibido y no
 * pisa los borradores.
 */
const firmaDelTelevisor = (t: TelevisorDelPiso) => {
  const { aparatos: _a, aparatosConectados: _c, vinculado: _v, enLinea: _e, ultimaConexion: _u, pin: _p, ...resto } = t
  return JSON.stringify(resto)
}

interface Props {
  televisor: TelevisorDelPiso
  salas: Sala[]
  /** Todos los del negocio, para copiar de otro y saber cuántos hay en su piso. */
  televisores: TelevisorDelPiso[]
  /** La parte con la que abre; por defecto, Diseño. */
  abrirEn?: IdDePestana
  codigoDelNegocio: string
  galeria: ReturnType<typeof useGaleria>
  onClose: () => void
  /** Tras guardar algo: relee las salas. */
  recargar: () => Promise<void>
}

export default function EditorDelTelevisor({
  televisor: recibido,
  salas,
  televisores,
  abrirEn = 'diseno',
  codigoDelNegocio,
  galeria,
  onClose,
  recargar,
}: Props) {
  const [pestana, setPestana] = useState<IdDePestana>(abrirEn)
  // `base` = lo guardado que conoce el editor; los borradores se comparan con el.
  const [base, setBase] = useState(recibido)
  const [borradores, setBorradores] = useState(() => borradoresDe(recibido))
  const [visto, setVisto] = useState(() => firmaDelTelevisor(recibido))
  const [cambioExterno, setCambioExterno] = useState(false)
  const [preguntarAlCerrar, setPreguntarAlCerrar] = useState(false)
  const [confirmarPiso, setConfirmarPiso] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [verEnGrande, setVerEnGrande] = useState(false)
  const [desvincularTodos, setDesvincularTodos] = useState(false)
  const sucias = pestanasSucias(borradores, base)
  // Encender Turnos en uno de publicidad exige una sala, aunque «Qué muestra» no se haya tocado.
  const problemas = Object.fromEntries(
    Object.entries(problemasPorPestana(borradores, salasDelPiso(salas, borradores.piso).length > 0)).filter(
      ([p]) => sucias.has(p as IdDePestana) || (p === 'muestra' && (sucias.has('diseno') || sucias.has('general'))),
    ),
  ) as Partial<Record<IdDePestana, string>>
  const conProblema = Object.keys(problemas) as IdDePestana[]

  // El televisor cambio fuera del editor (relectura de las salas).
  const firma = firmaDelTelevisor(recibido)
  if (firma !== visto) {
    setVisto(firma)
    if (sucias.size === 0) {
      setBase(recibido)
      setBorradores(borradoresDe(recibido))
    } else if (firma !== firmaDelTelevisor(base)) {
      setCambioExterno(true)
    }
  }

  // Lo vivo (aparatos, conexion, PIN) siempre de lo recibido; lo demas, de `base`.
  const vivo: TelevisorDelPiso = {
    ...base,
    aparatos: recibido.aparatos,
    aparatosConectados: recibido.aparatosConectados,
    vinculado: recibido.vinculado,
    enLinea: recibido.enLinea,
    ultimaConexion: recibido.ultimaConexion,
    pin: recibido.pin,
  }
  /** Donde quedaria con lo que se esta editando: "Piso 1, Laboratorio y Consulta externa". */
  const nombresDeSusSalas = borradores.salaIds.length ? loQueMuestraEnPalabras(borradores.salaIds, salas) : ''
  const enUso = pisosEnUso(salas, televisores)
  const elementos = galeria.galeria?.elementos ?? null
  // Con Turnos apagado en el borrador ya se ve como de publicidad (SPEC-38).
  const publicidad = esDePublicidad(borradores.diseno)
  const todosLosTelevisores = televisores.map((t) => (t.id === base.id ? conBorradores(base, borradores, sucias) : t))

  /** Toma lo guardado: esas pestañas quedan limpias; las demas conservan su borrador. */
  function adoptar(t: TelevisorDelPiso, guardadas: Set<IdDePestana>) {
    const nuevos = borradoresDe(t)
    setBase(t)
    setVisto(firmaDelTelevisor(t))
    setBorradores((actuales) => ({
      nombre: guardadas.has('general') ? nuevos.nombre : actuales.nombre,
      piso: guardadas.has('general') ? nuevos.piso : actuales.piso,
      salaIds: guardadas.has('muestra') ? nuevos.salaIds : actuales.salaIds,
      diseno: guardadas.has('diseno') ? nuevos.diseno : actuales.diseno,
      contenido: guardadas.has('contenido') ? nuevos.contenido : actuales.contenido,
    }))
  }

  async function guardarTodo(): Promise<boolean> {
    if (sucias.size === 0 || conProblema.length) return false
    setGuardando(true)
    let actual = base
    const cambiaDePiso = borradores.piso !== base.piso

    async function guardarLosDatos() {
      const datos = new Set<IdDePestana>([...sucias].filter((p) => p === 'general' || p === 'muestra'))
      // Sus salas son de su piso: al cambiarlo van juntas.
      if (cambiaDePiso) datos.add('muestra')
      if (datos.size) {
        const cuerpo: Record<string, unknown> = {}
        if (datos.has('general')) {
          if (borradores.nombre.trim() !== base.nombre) cuerpo.name = borradores.nombre.trim()
          if (cambiaDePiso) cuerpo.floor = borradores.piso
        }
        if (datos.has('muestra')) cuerpo.roomIds = borradores.salaIds
        const respuesta = await pedir<unknown>(rutaDelTelevisor(base.id), { method: 'PATCH', body: JSON.stringify(cuerpo) })
        actual = televisorRespondido(respuesta).televisor ?? conBorradores(actual, borradores, datos)
        adoptar(actual, datos)
      }
    }

    async function guardarLaPantalla() {
      const pantalla = new Set([...sucias].filter((p) => p === 'diseno' || p === 'contenido'))
      if (pantalla.size) {
        const cuerpo = {
          ...(pantalla.has('diseno') ? { layout: disenoHaciaElBackend(borradores.diseno) } : {}),
          ...(pantalla.has('contenido') ? { media: contenidoHaciaElBackend(borradores.contenido) } : {}),
        }
        const respuesta = await pedir<unknown>(rutaDelDisenoDelTelevisor(base.id), { method: 'PUT', body: JSON.stringify(cuerpo) })
        actual = televisorRespondido(respuesta).televisor ?? conBorradores(actual, borradores, pantalla)
        adoptar(actual, pantalla)
      }
    }

    try {
      // El servidor solo acepta un televisor sin salas si ya es de publicidad, y encender Turnos si ya tiene salas.
      const pasos = publicidad && borradores.salaIds.length === 0 ? [guardarLaPantalla, guardarLosDatos] : [guardarLosDatos, guardarLaPantalla]
      for (const paso of pasos) await paso()
      toast.success('Cambios guardados', `${actual.nombre}: el televisor los muestra enseguida.`)
      return true
    } catch (error) {
      toast.error('No se pudo guardar', mensajeDeError(error))
      return false
    } finally {
      setGuardando(false)
      void recargar()
    }
  }

  async function aplicarAlPiso() {
    setGuardando(true)
    try {
      await pedir<unknown>(RUTA_DISENO_DEL_PISO, {
        method: 'PUT',
        body: JSON.stringify({ floor: base.piso, layout: disenoHaciaElBackend(borradores.diseno), media: contenidoHaciaElBackend(borradores.contenido) }),
      })
      adoptar(conBorradores(base, borradores, new Set(['diseno', 'contenido'])), new Set(['diseno', 'contenido']))
      toast.success('Aplicado a todo el piso', `Los televisores del ${nombreDelPiso(base.piso)} quedaron con este diseño y contenido.`)
      await recargar()
    } catch (error) {
      toast.error('No se pudo aplicar al piso', mensajeDeError(error))
    } finally {
      setGuardando(false)
    }
  }

  async function desvincularLosAparatos() {
    try {
      await pedir<unknown>(rutaParaDesconectar(base.id), { method: 'POST' })
      toast.info('Dispositivos desvinculados', `Los dispositivos de ${base.nombre} vuelven a mostrar su código de vinculación. La configuración se conserva.`)
    } catch (error) {
      toast.error('No se pudo desvincular', mensajeDeError(error))
    } finally {
      await recargar()
    }
  }

  const cerrarVistaPrevia = useCallback(() => setVerEnGrande(false), [])

  function cerrar() {
    if (sucias.size > 0) setPreguntarAlCerrar(true)
    else onClose()
  }

  const queMuestra = loQueMuestraEnPalabras(borradores.salaIds, salas)
  const muestras = muestrasDe(borradores.contenido, elementos)
  const enElPiso = televisores.filter((t) => t.piso === base.piso).length
  const encontrada = PESTANAS.find((p) => p.id === pestana) ?? PESTANAS[0]
  const info = encontrada.id === 'aparatos' ? { ...encontrada, titulo: `Dispositivos (${vivo.aparatos.length}/${MAXIMO_DE_APARATOS})` } : encontrada
  const pistas: Record<IdDePestana, string> = {
    general: borradores.nombre.trim() ? nombreDelPiso(borradores.piso) : 'Falta el nombre',
    aparatos: vivo.aparatos.length ? textoDeAparatos(vivo) : 'Falta vincular',
    muestra: publicidad ? 'Sin turnos (publicidad)' : borradores.salaIds.length > 1 ? `${borradores.salaIds.length} salas de espera` : queMuestra,
    diseno: resumenDelDiseno(borradores.diseno),
    contenido: resumenDelContenido(borradores.contenido, borradores.diseno),
  }
  // Lo que muestra solo se copia de uno del mismo piso: sus salas son de ahi.
  const otrosTelevisores = televisores.filter((t) => t.id !== base.id && (pestana !== 'muestra' || (t.piso === borradores.piso && !t.publicidad)))

  return (
    <Modal
      open
      onClose={cerrar}
      size="3xl"
      cuerpo="lleno"
      title={borradores.nombre.trim() || base.nombre}
      description={pisoYSala(borradores.piso, nombresDeSusSalas) ?? undefined}
      headerIcon={
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
          <Television size={20} weight="bold" />
        </span>
      }
      headerAction={publicidad ? <EtiquetaDePublicidad /> : undefined}
      footer={
        <PieDelEditor
          sucias={sucias}
          problema={conProblema.length ? `${NOMBRE_DE_PESTANA[conProblema[0]]}: ${problemas[conProblema[0]]}` : null}
          guardando={guardando}
          enElPiso={enElPiso}
          hayAparatos={vivo.aparatos.length > 0}
          alDesvincularTodos={() => setDesvincularTodos(true)}
          alGuardar={() => void guardarTodo()}
          alDescartar={() => setBorradores(borradoresDe(base))}
          alAplicarAlPiso={() => setConfirmarPiso(true)}
        />
      }
    >
      <div className="grid min-h-0 grid-cols-1 lg:h-[min(700px,calc(90vh-160px))] lg:grid-cols-[272px_minmax(0,1fr)]">
        <aside className="custom-scrollbar flex min-h-0 min-w-0 flex-col gap-4 border-b border-borde bg-canvas px-4 py-4 lg:overflow-y-auto lg:border-b-0 lg:border-r">
          <div className="hidden rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-borde lg:block">
            <button
              type="button"
              onClick={() => setVerEnGrande(true)}
              aria-label="Ver en pantalla completa"
              className="group/vista relative block w-full rounded-[14px] outline-none focus-visible:ring-[3px] focus-visible:ring-brand-500/40"
            >
              <MarcoDeTelevisor>
                <PantallaEnMiniatura diseno={borradores.diseno} muestras={muestras} />
              </MarcoDeTelevisor>
              <span className="pointer-events-none absolute inset-x-0 top-[38%] mx-auto flex w-fit items-center gap-1.5 rounded-full bg-slate-900/80 px-3 py-1 text-xs font-semibold text-white opacity-0 shadow transition group-hover/vista:opacity-100 group-focus-visible/vista:opacity-100">
                <ArrowsOut size={14} weight="bold" aria-hidden /> Ver en grande
              </span>
            </button>
            <Button size="sm" variant="secondary" className="mt-2.5 w-full" onClick={() => setVerEnGrande(true)}>
              <ArrowsOut size={16} weight="bold" aria-hidden /> Ver en pantalla completa
            </Button>
            <div className="mt-2.5 space-y-1 border-t border-borde pt-2 text-[13px]">
              <EstadoDelTelevisor televisor={vivo} />
              {vivo.aparatos.length ? <p className="text-xs text-tinta-suave">{textoDeAparatos(vivo)}</p> : null}
              {!vivo.vinculado ? (
                <button
                  type="button"
                  onClick={() => setPestana('aparatos')}
                  className="mt-1 flex w-full items-center justify-between gap-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-left text-xs font-semibold text-amber-900 ring-1 ring-amber-200 transition hover:bg-amber-100"
                >
                  Sin dispositivo: vincúlalo con su código
                  <span aria-hidden>→</span>
                </button>
              ) : null}
            </div>
          </div>
          <MenuDelEditor activa={pestana} alCambiar={setPestana} pistas={pistas} sucias={sucias} problemas={problemas} />
        </aside>

        <div className="flex min-h-0 min-w-0 flex-col">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-borde px-6 py-4">
            <div className="min-w-0 flex-1 basis-72">
              <h3 className="text-base font-bold text-tinta">{info.titulo}</h3>
              <p className="mt-0.5 text-[13px] leading-5 text-tinta-suave">{info.descripcion}</p>
            </div>
            {(pestana === 'muestra' || pestana === 'contenido' || pestana === 'diseno') && otrosTelevisores.length ? (
              <CopiarDeOtroTelevisor
                otros={otrosTelevisores}
                alElegir={(elegido) => {
                  if (pestana === 'muestra') {
                    setBorradores((b) => ({ ...b, salaIds: [...elegido.salaIds] }))
                    toast.info('Copiado', `Lo que muestra ${elegido.nombre}. Revísalo y pulsa «Guardar cambios».`)
                  } else if (pestana === 'contenido') {
                    setBorradores((b) => ({ ...b, contenido: contenidoCopiadoDe(elegido.contenido) }))
                    toast.info('Copiado', `Los videos e imágenes de ${elegido.nombre}. Puedes cambiarlos aquí sin tocar el otro televisor.`)
                  } else {
                    setBorradores((b) => ({ ...b, diseno: copiarDiseno(elegido.diseno) }))
                    toast.info('Copiado', `El diseño de ${elegido.nombre}. Pulsa «Guardar cambios» para usarlo.`)
                  }
                }}
              />
            ) : null}
          </div>

          <div
            role="tabpanel"
            id={idDePanel('televisor', pestana)}
            aria-labelledby={idDePestana('televisor', pestana)}
            className="custom-scrollbar min-h-0 flex-1 px-6 py-5 lg:overflow-y-auto"
          >
            {cambioExterno ? (
              <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                Este televisor cambió en otro lugar.
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setBase(recibido)
                    setBorradores(borradoresDe(recibido))
                    setCambioExterno(false)
                  }}
                >
                  Recargar
                </Button>
              </div>
            ) : null}

            {pestana === 'general' ? <PestanaGeneral borradores={borradores} setBorradores={setBorradores} salas={salas} base={base} enUso={enUso} problema={problemas.general ?? null} /> : null}

            {publicidad && pestana === 'muestra' ? (
              <AvisoSinTurnos alIrAlDiseno={() => setPestana('diseno')} />
            ) : null}

            {pestana === 'muestra' ? (
              <fieldset disabled={publicidad} className={cn('min-w-0', publicidad && 'pointer-events-none select-none opacity-50')} aria-hidden={publicidad || undefined}>
                <QueMuestra
                  salas={salas}
                  piso={borradores.piso}
                  valor={borradores.salaIds}
                  onChange={(salaIds) => setBorradores((b) => ({ ...b, salaIds }))}
                  publicidad={publicidad}
                  alCrearSala={recargar}
                />
              </fieldset>
            ) : null}

            {pestana === 'diseno' ? <EditorDelDiseno borrador={borradores.diseno} alCambiar={(diseno) => setBorradores((b) => ({ ...b, diseno }))} muestras={muestras} /> : null}

            {pestana === 'contenido' ? (
              <SelectorDeContenido
                televisorId={base.id}
                borrador={borradores.contenido}
                alCambiar={(contenido) => setBorradores((b) => ({ ...b, contenido }))}
                galeria={galeria}
                televisores={todosLosTelevisores}
                videoEscondido={!borradores.diseno.video.visible}
                imagenesEscondidas={!borradores.diseno.imagenes.visible}
                publicidad={publicidad}
                alIrAlDiseno={() => setPestana('diseno')}
              />
            ) : null}

            {pestana === 'aparatos' ? (
              <AparatosDelTelevisor
                televisor={vivo}
                publicidad={publicidad}
                lugar={pisoYSala(base.piso, base.salaIds.length ? loQueMuestraEnPalabras(base.salaIds, salas) : null) ?? ''}
                codigoDelNegocio={codigoDelNegocio}
                recargar={recargar}
                alBorrar={() => {
                  void recargar()
                  onClose()
                }}
              />
            ) : null}
          </div>
        </div>
      </div>

      {verEnGrande ? (
        <VistaPreviaEnElTelevisor
          pantalla={pantallaDeVistaPrevia(
            { id: base.id, nombre: borradores.nombre.trim() || base.nombre, sala: nombresDeSusSalas, piso: borradores.piso },
            borradores.diseno,
            borradores.contenido,
            elementos,
          )}
          onClose={cerrarVistaPrevia}
        />
      ) : null}
      <ConfirmModal
        open={preguntarAlCerrar}
        onClose={() => setPreguntarAlCerrar(false)}
        onConfirm={() => {
          setPreguntarAlCerrar(false)
          onClose()
        }}
        title="¿Salir sin guardar?"
        description={`Hay cambios sin guardar en: ${[...sucias].map((p) => NOMBRE_DE_PESTANA[p]).join(', ')}. Si sales, se pierden.`}
        confirmLabel="Salir sin guardar"
        cancelLabel="Seguir editando"
        danger
      />
      <ConfirmModal
        open={confirmarPiso}
        onClose={() => setConfirmarPiso(false)}
        onConfirm={() => {
          setConfirmarPiso(false)
          void aplicarAlPiso()
        }}
        title="Aplicar a todo el piso"
        description={`Los ${enElPiso} televisores del ${nombreDelPiso(base.piso)} quedarán con el diseño y el contenido de este (también se guardan aquí). Lo que muestra cada uno y su nombre no cambian.`}
        confirmLabel="Aplicar a todo el piso"
      />
      <ConfirmModal
        open={desvincularTodos}
        onClose={() => setDesvincularTodos(false)}
        onConfirm={() => {
          setDesvincularTodos(false)
          void desvincularLosAparatos()
        }}
        title="Desvincular todos los dispositivos"
        description={`Los ${vivo.aparatos.length} dispositivos de «${base.nombre}» dejan de mostrar los turnos y vuelven a mostrar su código de vinculación. El televisor y su configuración se conservan.`}
        confirmLabel="Desvincular todos"
        danger
      />
    </Modal>
  )
}

/** El pie: que falta guardar, el menu "Más", Descartar y Guardar cambios, en una fila. */
function PieDelEditor({
  sucias,
  problema,
  guardando,
  enElPiso,
  hayAparatos,
  alDesvincularTodos,
  alGuardar,
  alDescartar,
  alAplicarAlPiso,
}: {
  sucias: Set<IdDePestana>
  problema: string | null
  guardando: boolean
  enElPiso: number
  hayAparatos: boolean
  alDesvincularTodos: () => void
  alGuardar: () => void
  alDescartar: () => void
  alAplicarAlPiso: () => void
}) {
  const hayCambios = sucias.size > 0
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className={cn('min-w-0 flex-1 basis-56 text-sm', problema ? 'text-red-600' : hayCambios ? 'text-amber-800' : 'text-tinta-suave')} role={problema ? 'alert' : undefined}>
        {problema ?? (hayCambios ? `Sin guardar: ${[...sucias].map((p) => NOMBRE_DE_PESTANA[p]).join(', ')}.` : 'Todo está guardado.')}
      </p>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="ghost" className="!min-h-10 !flex-none" aria-label="Más acciones">
            <DotsThree size={20} weight="bold" /> Más
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72 p-1">
          <button
            type="button"
            onClick={alAplicarAlPiso}
            disabled={enElPiso < 2 || Boolean(problema)}
            className="flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 disabled:opacity-40"
          >
            <Stack size={18} className="mt-0.5 shrink-0" />
            <span>
              Aplicar diseño y contenido a todo el piso
              <span className="block text-xs text-tinta-suave">{enElPiso < 2 ? 'Es el único televisor del piso.' : `A los ${enElPiso} televisores del piso.`}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={alDesvincularTodos}
            disabled={!hayAparatos}
            className="flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 disabled:opacity-40"
          >
            <LinkBreak size={18} className="mt-0.5 shrink-0" />
            <span>
              Desvincular todos
              <span className="block text-xs text-tinta-suave">{hayAparatos ? 'Todos sus dispositivos vuelven a mostrar su código.' : 'No tiene dispositivos vinculados.'}</span>
            </span>
          </button>
        </PopoverContent>
      </Popover>
      <Button variant="secondary" className="!min-h-10 !flex-none" onClick={alDescartar} disabled={!hayCambios || guardando}>
        Descartar cambios
      </Button>
      <Button className="!min-h-10 !flex-none px-5" onClick={alGuardar} loading={guardando} disabled={!hayCambios || Boolean(problema)}>
        Guardar cambios
      </Button>
    </div>
  )
}

type SetBorradores = React.Dispatch<React.SetStateAction<Borradores>>

function PestanaGeneral({
  borradores,
  setBorradores,
  salas,
  base,
  enUso,
  problema,
}: {
  borradores: Borradores
  setBorradores: SetBorradores
  salas: Sala[]
  base: TelevisorDelPiso
  enUso: readonly number[]
  problema: string | null
}) {
  /** Las salas son del piso: al cambiarlo se eligen las de alla; al volver, las que tenia. */
  const cambiarPiso = (piso: number) => setBorradores((b) => ({ ...b, piso, salaIds: piso === base.piso ? [...base.salaIds] : salasDeEntrada(salasDelPiso(salas, piso)) }))
  return (
    <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
      <Campo etiqueta="Nombre del televisor" ayuda="Así sale en el televisor y en esta lista.">
        <Entrada value={borradores.nombre} maxLength={MAXIMO_NOMBRE_DEL_TELEVISOR} onChange={(e) => setBorradores((b) => ({ ...b, nombre: e.target.value }))} />
      </Campo>
      <SelectorDePiso valor={borradores.piso} onChange={cambiarPiso} enUso={enUso} ayuda="Muestra salas de espera de este piso." />
      {borradores.piso !== base.piso ? (
        <p role="status" className="text-sm leading-6 text-slate-600 sm:col-span-2">
          En el {nombreDelPiso(borradores.piso)} mostrará: <strong className="font-semibold text-tinta">{loQueMuestraEnPalabras(borradores.salaIds, salas)}</strong>. Se cambia en «Qué muestra».
        </p>
      ) : null}
      {problema ? <p className="text-sm text-red-600 sm:col-span-2">{problema}</p> : null}
    </div>
  )
}

/** El menú lateral (arriba y en fila en el celular): cada parte con su resumen y si tiene cambios o un problema. */
function MenuDelEditor({
  activa,
  alCambiar,
  pistas,
  sucias,
  problemas,
}: {
  activa: IdDePestana
  alCambiar: (id: IdDePestana) => void
  pistas: Record<IdDePestana, string>
  sucias: Set<IdDePestana>
  problemas: Partial<Record<IdDePestana, string>>
}) {
  const { alTeclear, registrar } = useTecladoDePestanas(
    PESTANAS.map((p) => p.id),
    alCambiar,
    true,
  )
  let indice = 0
  return (
    <div role="tablist" aria-label="Partes del televisor" aria-orientation="vertical" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:block lg:space-y-3 lg:overflow-visible lg:pb-0">
      {GRUPOS.map((grupo) => (
        <div key={grupo.nombre} className="flex gap-1 lg:block lg:space-y-1">
          <p className="hidden px-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400 lg:block">{grupo.nombre}</p>
          {grupo.pestanas.map((p) => {
            const i = indice++
            const elegida = p.id === activa
            const problema = problemas[p.id]
            const Icono = p.icono
            return (
              <button
                key={p.id}
                ref={registrar(i)}
                type="button"
                role="tab"
                id={idDePestana('televisor', p.id)}
                aria-controls={idDePanel('televisor', p.id)}
                aria-selected={elegida}
                tabIndex={elegida ? 0 : -1}
                onClick={() => alCambiar(p.id)}
                onKeyDown={(e) => alTeclear(e, i)}
                className={cn(
                  'flex shrink-0 items-center gap-3 rounded-xl px-2.5 py-1.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 lg:w-full',
                  elegida ? 'bg-white shadow-sm ring-1 ring-borde' : 'hover:bg-white/70',
                )}
              >
                <span
                  className={cn(
                    'grid h-8 w-8 shrink-0 place-items-center rounded-lg transition',
                    elegida ? 'bg-brand-600 text-white' : 'bg-white text-slate-500 ring-1 ring-borde',
                  )}
                >
                  <Icono size={18} weight={elegida ? 'fill' : 'regular'} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn('block whitespace-nowrap text-sm font-semibold', elegida ? 'text-tinta' : 'text-slate-700')}>{p.etiqueta}</span>
                  <span className="hidden break-words text-xs text-tinta-suave lg:block">
                    {pistas[p.id]}
                  </span>
                </span>
                {problema ? (
                  <WarningCircle size={18} weight="fill" className="shrink-0 text-red-500" aria-label="Tiene un problema" />
                ) : sucias.has(p.id) ? (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" aria-label="Sin guardar" />
                ) : null}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}

/** "Copiar de otro televisor": arriba a la derecha de la parte, sin estorbar. */
function CopiarDeOtroTelevisor({ otros, alElegir }: { otros: readonly TelevisorDelPiso[]; alElegir: (t: TelevisorDelPiso) => void }) {
  return (
    <div className="w-full sm:w-64">
      <Seleccion
        aria-label="Copiar de otro televisor"
        value=""
        onChange={(e) => {
          const elegido = otros.find((t) => t.id === e.target.value)
          if (elegido) alElegir(elegido)
        }}
      >
        <option value="">Copiar de otro televisor…</option>
        {otros.map((t) => (
          <option key={t.id} value={t.id}>
            {nombreDelPiso(t.piso)} · {t.nombre}
          </option>
        ))}
      </Seleccion>
    </div>
  )
}

/** "Qué muestra" de un televisor de publicidad: se guarda lo elegido, pero no se usa. */
function AvisoSinTurnos({ alIrAlDiseno }: { alIrAlDiseno: () => void }) {
  return (
    <div role="note" className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-950">
      <Megaphone size={20} weight="fill" aria-hidden className="shrink-0 text-violet-600" />
      <p className="min-w-0 flex-1 basis-64 leading-5">
        Este televisor es de publicidad: no muestra turnos. Activa Turnos en la pestaña Diseño para elegir qué muestra.
      </p>
      <Button size="sm" variant="secondary" onClick={alIrAlDiseno}>
        Ir a Diseño
      </Button>
    </div>
  )
}
