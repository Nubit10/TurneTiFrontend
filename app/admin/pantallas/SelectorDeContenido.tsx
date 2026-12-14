'use client'

/**
 * Pestaña "Contenido" del editor del televisor (SPEC-34, rediseñada en SPEC-35):
 * que videos e imagenes muestra, en que orden, cuanto dura cada imagen y si el
 * video va sin sonido.
 *
 * Por Videos e Imagenes, dos opciones grandes:
 *   - "Mostrar todos/todas" = `null`: lo que se suba despues tambien sale.
 *   - "Seleccionar … específicos" = lista con orden (el numero de cada
 *     miniatura); vacia = `[]` (se ve el logo).
 * Videos e Imagenes van en dos pestañas (una a la vez, sin bajar tanto). Se
 * sube aqui mismo (varios a la vez); lo subido queda marcado. Cada miniatura
 * dice en que televisores sale. "Copiar de otro televisor" esta arriba, en la
 * cabecera del editor (copia independiente). Borrar de la galeria avisa a que
 * televisores afecta.
 */
import { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle, Images, PlayCircle, Trash, UploadSimple, Warning } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import { Entrada, Interruptor, Seleccion } from '@/components/admin/Campos'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { BarraDeAvance, imagenDelElemento, useSubidaALaGaleria } from '@/components/galeria/subida'
import type { useGaleria } from '@/components/galeria/useGaleria'
import { mensajeDeError } from '@/lib/api/cliente'
import { ACEPTA, duracionLegible, megas, type ElementoDeGaleria, type TipoDeElemento } from '@/lib/galeria/backend'
import {
  SEGUNDOS_POR_IMAGEN,
  alternarEnLista,
  contenidoCopiadoDe,
  moverEnLista,
  problemaDelContenido,
  televisoresQueUsan,
  type ContenidoDelTelevisor,
  type DisenoDelTelevisor,
} from '@/lib/pantallas/diseno-del-televisor'
import type { Sala } from '@/lib/pantallas/salas-del-backend'
import { cn } from '@/lib/ui'

interface TelevisorConContenido {
  id: string
  nombre: string
  salaId: string
  contenido: ContenidoDelTelevisor
  diseno: DisenoDelTelevisor
}

interface Props {
  televisorId: string
  borrador: ContenidoDelTelevisor
  alCambiar: (contenido: ContenidoDelTelevisor) => void
  galeria: ReturnType<typeof useGaleria>
  /** Todos los televisores del negocio (este con su borrador), para "en qué televisores sale". */
  televisores: TelevisorConContenido[]
  salas: Sala[]
  videoEscondido: boolean
  imagenesEscondidas: boolean
  /** Televisor de publicidad (SPEC-38): el sonido del video no tapa llamados. */
  publicidad?: boolean
  alIrAlDiseno: () => void
}

const PALABRAS: Record<TipoDeElemento, { plural: string; todos: string; especificos: string; subir: string; ninguno: string; sinMarcar: string }> = {
  video: { plural: 'videos', todos: 'Mostrar todos los videos', especificos: 'Seleccionar videos específicos', subir: 'Subir videos', ninguno: 'Aún no hay videos.', sinMarcar: 'No hay videos marcados' },
  imagen: { plural: 'imágenes', todos: 'Mostrar todas las imágenes', especificos: 'Seleccionar imágenes específicas', subir: 'Subir fotos', ninguno: 'Aún no hay fotos.', sinMarcar: 'No hay imágenes marcadas' },
}

export default function SelectorDeContenido(props: Props) {
  const { borrador, alCambiar, galeria, televisores, televisorId } = props
  const { subida, subiendo, subirArchivos } = useSubidaALaGaleria(galeria.galeria, galeria.subir)
  const [aBorrar, setABorrar] = useState<ElementoDeGaleria | null>(null)
  const [borrando, setBorrando] = useState(false)
  const problema = problemaDelContenido(borrador)
  // Una a la vez: primero la que se ve en el diseño.
  const [tipo, setTipo] = useState<TipoDeElemento>(props.videoEscondido && !props.imagenesEscondidas ? 'imagen' : 'video')

  async function subirA(tipo: TipoDeElemento, archivos: File[]) {
    const nuevos = (await subirArchivos(archivos)).filter((e) => e.tipo === tipo).map((e) => e.id)
    if (!nuevos.length) return
    // Lo subido queda marcado (con "todos" ya sale solo).
    if (tipo === 'video' && borrador.videoIds !== null) alCambiar({ ...borrador, videoIds: [...borrador.videoIds, ...nuevos] })
    if (tipo === 'imagen' && borrador.imagenIds !== null) alCambiar({ ...borrador, imagenIds: [...borrador.imagenIds, ...nuevos] })
  }

  async function confirmarBorrado() {
    if (!aBorrar) return
    const borrado = aBorrar
    setBorrando(true)
    try {
      await galeria.borrar(borrado.id)
      const sin = (ids: string[] | null) => (ids === null ? null : ids.filter((id) => id !== borrado.id))
      alCambiar({ ...borrador, videoIds: sin(borrador.videoIds), imagenIds: sin(borrador.imagenIds) })
      toast.success('Borrado de la galería', borrado.nombre || undefined)
      setABorrar(null)
    } catch (fallo) {
      toast.error('No se pudo borrar', mensajeDeError(fallo))
      void galeria.recargar()
    } finally {
      setBorrando(false)
    }
  }

  const usanElBorrado = aBorrar ? televisoresQueUsan(televisores, aBorrar.id, aBorrar.tipo) : []

  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Videos o imágenes" className="inline-flex rounded-xl bg-slate-200/60 p-1">
        {(['video', 'imagen'] as const).map((t) => {
          const elegido = t === tipo
          const ids = t === 'video' ? borrador.videoIds : borrador.imagenIds
          const oculta = t === 'video' ? props.videoEscondido : props.imagenesEscondidas
          const Icono = t === 'video' ? PlayCircle : Images
          return (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={elegido}
              onClick={() => setTipo(t)}
              className={cn(
                'inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold transition',
                elegido ? 'bg-white text-tinta shadow-sm' : 'text-slate-600 hover:text-tinta',
              )}
            >
              <Icono size={16} weight={elegido ? 'fill' : 'regular'} aria-hidden />
              {t === 'video' ? 'Videos' : 'Imágenes'}
              <span className={cn('rounded-full px-1.5 text-[11px] font-bold', oculta ? 'bg-slate-100 text-slate-400' : 'bg-brand-50 text-brand-700')}>
                {oculta ? 'Oculta' : ids === null ? 'Todos' : ids.length}
              </span>
            </button>
          )
        })}
      </div>

      {galeria.error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudo cargar la galería: {galeria.error}
          <Button size="sm" variant="secondary" onClick={() => void galeria.recargar()}>
            Reintentar
          </Button>
        </div>
      ) : null}
      {galeria.galeria && !galeria.galeria.configurada ? (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">La subida de fotos y videos no está configurada en el servidor. Pídelo a soporte.</p>
      ) : null}
      <BarraDeAvance subida={subida} />

      {tipo === 'video' ? (
      <BloqueDeMedios
        tipo="video"
        elegidos={borrador.videoIds}
        alCambiar={(videoIds) => alCambiar({ ...borrador, videoIds })}
        galeria={galeria}
        subiendo={subiendo}
        alSubir={(archivos) => void subirA('video', archivos)}
        alBorrar={setABorrar}
        televisores={televisores}
        televisorId={televisorId}
        escondida={props.videoEscondido}
        alIrAlDiseno={props.alIrAlDiseno}
      >
        <div className="flex items-center justify-between gap-3 rounded-xl border border-borde px-4 py-3">
          <span>
            <span className="block text-sm font-semibold text-tinta">Video sin sonido</span>
            {props.publicidad ? (
              <span className="block text-xs text-tinta-suave">
                En una pantalla de publicidad no hay llamados que tapar.
                {borrador.videoSinSonido ? <span className="font-semibold text-violet-800"> Puedes apagarlo para que el video suene.</span> : null}
              </span>
            ) : (
              <span className="block text-xs text-tinta-suave">Recomendado: así se oye bien el llamado de turnos.</span>
            )}
          </span>
          <Interruptor activo={borrador.videoSinSonido} onChange={(v) => alCambiar({ ...borrador, videoSinSonido: v })} etiqueta="Video sin sonido" />
        </div>
      </BloqueDeMedios>
      ) : (
      <BloqueDeMedios
        tipo="imagen"
        elegidos={borrador.imagenIds}
        alCambiar={(imagenIds) => alCambiar({ ...borrador, imagenIds })}
        galeria={galeria}
        subiendo={subiendo}
        alSubir={(archivos) => void subirA('imagen', archivos)}
        alBorrar={setABorrar}
        televisores={televisores}
        televisorId={televisorId}
        escondida={props.imagenesEscondidas}
        alIrAlDiseno={props.alIrAlDiseno}
      >
        <label className="flex flex-wrap items-center gap-3 rounded-xl border border-borde px-4 py-3">
          <span className="text-sm font-semibold text-tinta">Cada imagen dura</span>
          <input
            type="range"
            min={SEGUNDOS_POR_IMAGEN.minimo}
            max={SEGUNDOS_POR_IMAGEN.maximo}
            value={borrador.segundosPorImagen}
            onChange={(e) => alCambiar({ ...borrador, segundosPorImagen: Number(e.target.value) })}
            className="min-w-40 flex-1 accent-brand-700"
            aria-label="Segundos de cada imagen"
          />
          <Entrada
            type="number"
            min={SEGUNDOS_POR_IMAGEN.minimo}
            max={SEGUNDOS_POR_IMAGEN.maximo}
            value={String(borrador.segundosPorImagen)}
            onChange={(e) => alCambiar({ ...borrador, segundosPorImagen: Math.round(Number(e.target.value) || 0) })}
            className="h-9 w-28"
            aria-label="Segundos de cada imagen"
          />
          <span className="text-sm text-tinta-suave">segundos</span>
        </label>
      </BloqueDeMedios>
      )}

      {problema ? (
        <p role="alert" className="text-sm font-medium text-red-600">
          {problema}
        </p>
      ) : null}

      <ConfirmModal
        open={aBorrar !== null}
        onClose={() => (borrando ? undefined : setABorrar(null))}
        onConfirm={() => void confirmarBorrado()}
        loading={borrando}
        danger
        title={aBorrar?.tipo === 'video' ? '¿Borrar este video de la galería?' : '¿Borrar esta foto de la galería?'}
        description={[
          usanElBorrado.length ? `Deja de verse en ${usanElBorrado.length === 1 ? 'el televisor' : `${usanElBorrado.length} televisores`}: ${usanElBorrado.map((t) => t.nombre).join(', ')}.` : 'Ningún televisor lo muestra ahora.',
          aBorrar?.enUso ? 'También es el fondo de la sala: volverá el de fábrica.' : '',
          'No se puede deshacer.',
        ]
          .filter(Boolean)
          .join(' ')}
        confirmLabel="Borrar de la galería"
      />
    </div>
  )
}

function BloqueDeMedios({
  tipo,
  elegidos,
  alCambiar,
  galeria,
  subiendo,
  alSubir,
  alBorrar,
  televisores,
  televisorId,
  escondida,
  alIrAlDiseno,
  children,
}: {
  tipo: TipoDeElemento
  elegidos: string[] | null
  alCambiar: (ids: string[] | null) => void
  galeria: ReturnType<typeof useGaleria>
  subiendo: boolean
  alSubir: (archivos: File[]) => void
  alBorrar: (e: ElementoDeGaleria) => void
  televisores: TelevisorConContenido[]
  televisorId: string
  escondida: boolean
  alIrAlDiseno: () => void
  children: React.ReactNode
}) {
  const entrada = useRef<HTMLInputElement>(null)
  const palabras = PALABRAS[tipo]
  const todos = elegidos === null
  const elementos = galeria.galeria ? galeria.galeria.elementos.filter((e) => e.tipo === tipo) : null
  const porId = new Map((elementos ?? []).map((e) => [e.id, e]))
  const lista = (elegidos ?? []).filter((id) => porId.has(id) || elementos === null)
  const puedeSubir = Boolean(galeria.galeria?.configurada) && !subiendo
  const limites = galeria.galeria?.limites

  return (
    <section className="space-y-4" aria-labelledby={`bloque-${tipo}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id={`bloque-${tipo}`} className="sr-only">
          {tipo === 'video' ? 'Videos' : 'Imágenes'}
        </h3>
        <p className="text-sm text-tinta-suave">
          {elementos === null ? 'Cargando la galería…' : `${elementos.length} ${elementos.length === 1 ? (tipo === 'video' ? 'video' : 'foto') : palabras.plural} en la galería del negocio`}
        </p>
        <input
          ref={entrada}
          type="file"
          multiple
          accept={ACEPTA[tipo]}
          className="hidden"
          onChange={(e) => {
            const archivos = [...(e.target.files ?? [])]
            e.target.value = ''
            alSubir(archivos)
          }}
        />
        <Button size="sm" onClick={() => entrada.current?.click()} disabled={!puedeSubir} loading={subiendo}>
          {subiendo ? null : <UploadSimple size={16} weight="bold" />} {palabras.subir}
        </Button>
      </div>

      {escondida ? (
        <p className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <Warning size={18} weight="fill" className="shrink-0 text-amber-600" aria-hidden />
          La sección {tipo === 'video' ? 'Video' : 'Imágenes'} está oculta en el diseño: no se verá.
          <button type="button" onClick={alIrAlDiseno} className="font-semibold text-amber-900 underline underline-offset-2">
            Ir a Diseño
          </button>
        </p>
      ) : null}

      <div role="radiogroup" aria-label={`Qué ${palabras.plural} muestra`} className="grid gap-3 sm:grid-cols-2">
        {[
          { valor: true, titulo: palabras.todos, ayuda: 'También los que subas después, sin hacer nada más.' },
          { valor: false, titulo: palabras.especificos, ayuda: 'Tú eliges cuáles y en qué orden.' },
        ].map((opcion) => {
          const activa = todos === opcion.valor
          return (
            <button
              key={opcion.titulo}
              type="button"
              role="radio"
              aria-checked={activa}
              // Al pasar a "específicos" quedan marcados los que ya salian: nada desaparece de golpe.
              onClick={() => alCambiar(opcion.valor ? null : (elegidos ?? (elementos ?? []).map((e) => e.id)))}
              className={cn(
                'flex items-start gap-3 rounded-xl border-2 px-4 py-3 text-left transition-colors',
                activa ? 'border-brand-600 bg-brand-50/60' : 'border-borde bg-superficie hover:border-slate-300',
              )}
            >
              <span aria-hidden className={cn('mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2', activa ? 'border-brand-600' : 'border-slate-300')}>
                {activa ? <span className="h-2.5 w-2.5 rounded-full bg-brand-600" /> : null}
              </span>
              <span>
                <span className="block text-sm font-semibold text-tinta">{opcion.titulo}</span>
                <span className="block text-xs text-tinta-suave">{opcion.ayuda}</span>
              </span>
            </button>
          )
        })}
      </div>

      {elementos === null && !galeria.error ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="aspect-video w-full rounded-lg" />
          ))}
        </div>
      ) : elementos && elementos.length === 0 ? (
        <button
          type="button"
          onClick={() => entrada.current?.click()}
          disabled={!puedeSubir}
          className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-4 py-8 text-sm text-slate-600 hover:border-brand-400 hover:bg-brand-50/40 disabled:opacity-60"
        >
          <Images size={28} aria-hidden className="text-slate-400" />
          {palabras.ninguno} <span className="font-semibold text-brand-700">{palabras.subir}</span>
        </button>
      ) : elementos ? (
        <>
          <p className="text-xs text-tinta-suave">
            {todos ? `Saldrán las ${elementos.length} de la galería, en este orden.` : 'Toca para marcar o quitar. El número es el orden en que salen.'}
            {limites ? (tipo === 'imagen' ? ` PNG, JPG o WEBP hasta ${megas(limites.bytesImagen)}.` : ` MP4, WEBM o MOV hasta ${megas(limites.bytesVideo)} y ${Math.round(limites.segundosVideo / 60)} min.`) : ''}
          </p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
            {elementos.map((e) => {
              const orden = todos ? null : (elegidos ?? []).indexOf(e.id)
              const usan = televisoresQueUsan(televisores, e.id, tipo).filter((t) => t.id !== televisorId)
              return (
                <Miniatura
                  key={e.id}
                  elemento={e}
                  todos={todos}
                  orden={orden !== null && orden >= 0 ? orden + 1 : null}
                  otrosQueLoUsan={usan.map((t) => t.nombre)}
                  alTocar={() => alCambiar(alternarEnLista(elegidos, e.id))}
                  alBorrar={() => alBorrar(e)}
                />
              )
            })}
          </ul>
          {!todos && lista.length === 0 ? (
            <p className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
              <Warning size={18} weight="fill" className="shrink-0 text-amber-600" aria-hidden />
              {palabras.sinMarcar}: en su lugar se verá el logo del negocio.
            </p>
          ) : null}
          {!todos && lista.length > 1 ? <OrdenElegido lista={lista} porId={porId} alCambiar={alCambiar} /> : null}
        </>
      ) : null}
      {children}
    </section>
  )
}

function Miniatura({
  elemento,
  todos,
  orden,
  otrosQueLoUsan,
  alTocar,
  alBorrar,
}: {
  elemento: ElementoDeGaleria
  todos: boolean
  orden: number | null
  otrosQueLoUsan: string[]
  alTocar: () => void
  alBorrar: () => void
}) {
  const [rota, setRota] = useState(false)
  const marcado = todos || orden !== null
  const nombre = elemento.nombre || (elemento.tipo === 'video' ? 'Video' : 'Imagen')
  return (
    <li className="group relative">
      <button
        type="button"
        disabled={todos}
        aria-pressed={todos ? undefined : marcado}
        aria-label={`${nombre}${orden ? `, número ${orden}` : ''}`}
        onClick={alTocar}
        className={cn(
          'relative block aspect-video w-full overflow-hidden rounded-xl bg-slate-100 ring-2 transition',
          todos ? 'cursor-default ring-transparent' : marcado ? 'ring-brand-600' : 'ring-slate-200 hover:ring-slate-400',
        )}
      >
        {rota ? (
          <span className="grid h-full place-items-center text-xs text-slate-500">{nombre}</span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- miniatura de la galeria (Cloudinary)
          <img src={imagenDelElemento(elemento)} alt="" loading="lazy" onError={() => setRota(true)} className={cn('h-full w-full object-cover', !todos && !marcado && 'opacity-70')} />
        )}
        {orden ? (
          <span className="absolute left-1.5 top-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-brand-600 px-1.5 text-xs font-bold text-white shadow">{orden}</span>
        ) : todos ? (
          <CheckCircle weight="fill" size={20} className="absolute left-1.5 top-1.5 text-brand-600 drop-shadow" aria-hidden />
        ) : null}
        {elemento.tipo === 'video' && elemento.duracion !== null ? (
          <span className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-medium text-white">{duracionLegible(elemento.duracion)}</span>
        ) : null}
      </button>
      <button
        type="button"
        onClick={alBorrar}
        aria-label={`Borrar ${nombre} de la galería`}
        title="Borrar de la galería"
        className="absolute right-1.5 top-1.5 grid h-8 w-8 place-items-center rounded-lg bg-white/90 text-slate-600 opacity-0 shadow transition-opacity hover:text-red-600 focus-visible:opacity-100 group-hover:opacity-100"
      >
        <Trash size={16} />
      </button>
      <p className="mt-1 truncate text-xs text-slate-600" title={nombre}>
        {nombre}
      </p>
      {otrosQueLoUsan.length ? (
        <p className="truncate text-[11px] text-tinta-suave" title={`También en: ${otrosQueLoUsan.join(', ')}`}>
          También en {otrosQueLoUsan.length === 1 ? otrosQueLoUsan[0] : `${otrosQueLoUsan.length} televisores`}
        </p>
      ) : null}
    </li>
  )
}

/** El orden de lo elegido, en una fila: flechas para correrlo o arrastrar. */
function OrdenElegido({ lista, porId, alCambiar }: { lista: string[]; porId: Map<string, ElementoDeGaleria>; alCambiar: (ids: string[]) => void }) {
  const [arrastrado, setArrastrado] = useState<number | null>(null)
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-tinta-suave">Orden en que salen (arrastra o usa las flechas)</p>
      <ol className="flex gap-2 overflow-x-auto pb-1">
        {lista.map((id, i) => {
          const e = porId.get(id)
          return (
            <li
              key={id}
              draggable
              onDragStart={() => setArrastrado(i)}
              onDragOver={(ev) => ev.preventDefault()}
              onDrop={(ev) => {
                ev.preventDefault()
                if (arrastrado !== null) alCambiar(moverEnLista(lista, arrastrado, i))
                setArrastrado(null)
              }}
              className={cn('w-28 shrink-0 cursor-grab rounded-lg border border-borde bg-superficie p-1 active:cursor-grabbing', arrastrado === i && 'opacity-50')}
            >
              <span className="relative block aspect-video overflow-hidden rounded-md bg-slate-100">
                {e ? (
                  // eslint-disable-next-line @next/next/no-img-element -- miniatura de la galeria (Cloudinary)
                  <img src={imagenDelElemento(e)} alt="" className="h-full w-full object-cover" />
                ) : null}
                <span className="absolute left-1 top-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand-600 px-1 text-[11px] font-bold text-white">{i + 1}</span>
              </span>
              <span className="mt-1 flex justify-between">
                <button type="button" aria-label="Antes" disabled={i === 0} onClick={() => alCambiar(moverEnLista(lista, i, i - 1))} className="grid h-7 w-7 place-items-center rounded-md text-slate-500 hover:bg-slate-100 disabled:opacity-30">
                  <ArrowLeft size={14} />
                </button>
                <button type="button" aria-label="Después" disabled={i === lista.length - 1} onClick={() => alCambiar(moverEnLista(lista, i, i + 1))} className="grid h-7 w-7 place-items-center rounded-md text-slate-500 hover:bg-slate-100 disabled:opacity-30">
                  <ArrowRight size={14} />
                </button>
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
