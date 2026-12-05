'use client'

import { Slider } from '@/components/ui/slider'
/**
 * La imagen de fondo del televisor, elegida en UNA sola galeria.
 *
 * Todo lo que se puede poner esta en la misma rejilla:
 *   - subir una foto nueva (la primera casilla, con clic o arrastrando);
 *   - la FOTO DEL HOSPITAL (la del doctor), fija: viene con el sistema y no se
 *     puede borrar, asi que siempre hay a que volver;
 *   - SIN FONDO, el color liso institucional;
 *   - las fotos subidas a Cloudinary (ver `lib/fondos/cloudinary.ts`), que el
 *     hospital cambia segun el dia o para un evento especial.
 *
 * Ya no hay "ruta propia": las fotos se suben aqui. Un valor viejo con una
 * ruta del sitio se sigue respetando (ver `lib/turnos/fondo-pantalla.ts`),
 * solo que no se ofrece escribir una nueva.
 *
 * Elegir no aplica nada por si solo: se aplica con "Guardar configuracion",
 * como el resto de la pantalla. Que valor se guarda para cada eleccion lo
 * decide `lib/turnos/fondo-pantalla.ts`, no este componente.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowClockwise,
  ArrowsOutCardinal,
  Check,
  CircleNotch,
  Lock,
  Trash,
  UploadSimple,
  Warning,
} from '@phosphor-icons/react/dist/ssr'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { anotarInicioDePeticion } from '@/lib/version/actividad'
import { MAXIMO_MB_SUBIDA } from '@/lib/fondos/limites'
import { cn } from '@/lib/ui'
import { estiloDeEncuadre } from '@/app/pantalla/MarcoCartelera'
import {
  ANCHO_MINIMO_HD,
  ENCUADRE_CENTRADO,
  FONDO_POR_DEFECTO,
  TAMANO_MINIATURA,
  ZOOM_MAXIMO,
  conEncuadre,
  esFondoValido,
  esFotoDeGaleria,
  fotoTransformada,
  opcionDelFondo,
  rutaDelFondo,
  separarFondo,
  valorDelFondo,
  type Encuadre,
} from '@/lib/turnos/fondo-pantalla'

/** Lo que pesa como mucho una foto: una de camara cabe de sobra; un video no. */
const MAXIMO_MB = MAXIMO_MB_SUBIDA
const FORMATOS_ACEPTADOS = 'image/jpeg,image/png,image/webp'

type FotoDeGaleria = { id: string; url: string; ancho: number; alto: number; subidaEn: string }

type ElegirFondoProps = {
  valor: string
  alCambiar: (valor: string) => void
}

export default function ElegirFondo({ valor, alCambiar }: ElegirFondoProps) {
  const opcion = opcionDelFondo(valor)
  const { base, encuadre } = separarFondo(valor)
  const vista = esFondoValido(valor) ? rutaDelFondo(valor) : null

  return (
    <Card padded={false}>
      <CardHeader>
        <div className="min-w-0">
          <CardTitle>Fondo de la pantalla</CardTitle>
          <CardDescription>
            Elige la imagen que se ve detras de la cartelera, o sube una nueva. Solo el administrador la cambia.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Elegir otra imagen la deja centrada: el encuadre era de la anterior. */}
        <Galeria
          esHospital={opcion === 'POR_DEFECTO'}
          esLiso={opcion === 'NINGUNO'}
          fotoElegida={opcion === 'GALERIA' ? base : ''}
          alElegirHospital={() => alCambiar(valorDelFondo('POR_DEFECTO', ''))}
          alElegirLiso={() => alCambiar(valorDelFondo('NINGUNO', ''))}
          alElegirFoto={(url) => alCambiar(valorDelFondo('GALERIA', '', url))}
        />
        <EditorDeEncuadre
          ruta={vista}
          encuadre={encuadre}
          alCambiar={(nuevo) => alCambiar(conEncuadre(base, nuevo))}
        />
      </CardContent>
    </Card>
  )
}

/**
 * La vista previa del televisor, y donde se ENCUADRA la foto.
 *
 * Se pinta exactamente como la cartelera (`FotoCartelera` y su
 * `estiloDeEncuadre`): la foto llena la pantalla, con el mismo velo arriba y
 * abajo. Se arrastra para elegir que parte se ve y la barra la acerca: sirve
 * para una foto muy grande o para mostrar solo una parte. El recuadro punteado
 * es donde va la tabla de turnos, que tapa esa zona.
 */
function EditorDeEncuadre({
  ruta,
  encuadre,
  alCambiar,
}: {
  ruta: string | null
  encuadre: Encuadre
  alCambiar: (encuadre: Encuadre) => void
}) {
  const arrastre = useRef<{ x: number; y: number; desde: Encuadre; ancho: number; alto: number } | null>(null)
  const [arrastrando, setArrastrando] = useState(false)
  const centrado = encuadre.x === 50 && encuadre.y === 50 && encuadre.zoom === 1

  function mover(dx: number, dy: number, desde: Encuadre, ancho: number, alto: number) {
    // Arrastrar a la derecha muestra lo que hay a la izquierda de la foto. A
    // mas acercamiento, la misma distancia recorre menos foto.
    const paso = 100 / desde.zoom
    alCambiar({
      ...desde,
      x: Math.min(100, Math.max(0, desde.x - (dx / ancho) * paso)),
      y: Math.min(100, Math.max(0, desde.y - (dy / alto) * paso)),
    })
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-slate-700">Asi se vera en el televisor</p>
        {ruta ? <p className="text-xs text-slate-500">Arrastra la foto para moverla</p> : null}
      </div>

      <div className="mx-auto max-w-2xl rounded-2xl bg-slate-900 p-2 shadow-[var(--sombra-md)]">
        <div
          className={cn(
            'relative aspect-video touch-none select-none overflow-hidden rounded-lg bg-gradient-to-br from-brand-50 to-slate-100 outline-none focus-visible:ring-2 focus-visible:ring-brand-400',
            ruta && (arrastrando ? 'cursor-grabbing' : 'cursor-grab'),
          )}
          tabIndex={ruta ? 0 : -1}
          role={ruta ? 'application' : undefined}
          aria-label={ruta ? 'Encuadre de la foto: arrastra o usa las flechas para moverla' : undefined}
          onKeyDown={(e) => {
            if (!ruta) return
            const pasos: Record<string, [number, number]> = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }
            const paso = pasos[e.key]
            if (!paso) return
            e.preventDefault()
            alCambiar({
              ...encuadre,
              x: Math.min(100, Math.max(0, encuadre.x + paso[0])),
              y: Math.min(100, Math.max(0, encuadre.y + paso[1])),
            })
          }}
          onPointerDown={(e) => {
            if (!ruta) return
            const caja = e.currentTarget.getBoundingClientRect()
            arrastre.current = { x: e.clientX, y: e.clientY, desde: encuadre, ancho: caja.width, alto: caja.height }
            e.currentTarget.setPointerCapture(e.pointerId)
            setArrastrando(true)
          }}
          onPointerMove={(e) => {
            const inicio = arrastre.current
            if (!inicio) return
            mover(e.clientX - inicio.x, e.clientY - inicio.y, inicio.desde, inicio.ancho, inicio.alto)
          }}
          onPointerUp={() => {
            arrastre.current = null
            setArrastrando(false)
          }}
          onPointerCancel={() => {
            arrastre.current = null
            setArrastrando(false)
          }}
        >
          {ruta ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- foto configurable por el administrador */}
              <img
                src={ruta}
                alt="Vista previa del fondo"
                draggable={false}
                className="pointer-events-none h-full w-full object-cover"
                style={estiloDeEncuadre(encuadre)}
              />
              {/* El mismo velo que la cartelera. */}
              <span className="pointer-events-none absolute inset-0 bg-white/15" />
              <span className="pointer-events-none absolute inset-x-0 top-0 h-[22%] bg-gradient-to-b from-white/85 via-white/45 to-transparent" />
              <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[14%] bg-gradient-to-t from-[#EEF4FB]/80 to-transparent" />
              {/* Donde va la tabla de turnos. */}
              <span className="pointer-events-none absolute left-[12.5%] top-[10.5%] grid h-[33%] w-[75%] place-items-center rounded-md border border-dashed border-white/90 bg-white/20 text-[10px] font-semibold uppercase tracking-[0.08em] text-white [text-shadow:0_1px_2px_rgba(0,0,0,.45)]">
                Tabla de turnos
              </span>
            </>
          ) : (
            <span className="absolute inset-0 grid place-items-center text-xs font-medium text-slate-400">Fondo liso</span>
          )}
        </div>
      </div>

      {ruta ? (
        <div className="mx-auto mt-4 flex max-w-2xl flex-wrap items-center gap-4">
          <label className="flex min-w-[14rem] flex-1 items-center gap-3">
            <span className="text-[13px] font-medium text-slate-700">Acercar</span>
            <Slider
              min={100}
              max={ZOOM_MAXIMO * 100}
              paso={5}
              valor={Math.round(encuadre.zoom * 100)}
              alCambiar={(valor) => alCambiar({ ...encuadre, zoom: valor / 100 })}
              className="flex-1"
              aria-label="Acercar la foto"
            />
            <span className="w-12 text-right text-sm font-semibold tabular-nums text-slate-900">
              {Math.round(encuadre.zoom * 100)}%
            </span>
          </label>
          <Button size="sm" variant="secondary" disabled={centrado} onClick={() => alCambiar(ENCUADRE_CENTRADO)}>
            <ArrowsOutCardinal size={15} weight="bold" />
            Centrar
          </Button>
        </div>
      ) : null}
    </div>
  )
}

/** Una casilla elegible de la galeria: la imagen, su rotulo y la marca de "elegida". */
function Casilla({
  elegida,
  alElegir,
  rotulo,
  insignia,
  children,
  accion,
}: {
  elegida: boolean
  alElegir: () => void
  /** Texto bajo la imagen, para las casillas fijas. */
  rotulo?: string
  /** Etiqueta fija arriba a la derecha (p. ej. "Fija"). */
  insignia?: React.ReactNode
  children: React.ReactNode
  /** Boton que aparece al pasar por encima (borrar). */
  accion?: React.ReactNode
}) {
  return (
    <li className="group relative">
      <button
        type="button"
        onClick={alElegir}
        aria-pressed={elegida}
        className={cn(
          'block w-full overflow-hidden rounded-xl bg-white text-left ring-offset-2 transition',
          elegida ? 'ring-[3px] ring-brand-600' : 'ring-1 ring-slate-200 hover:ring-brand-300',
        )}
      >
        <span className="relative block aspect-video w-full overflow-hidden bg-slate-100">{children}</span>
        {rotulo ? <span className="block truncate px-3 py-2 text-xs font-semibold text-slate-900">{rotulo}</span> : null}
      </button>
      {elegida ? (
        <span className="pointer-events-none absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-semibold text-white">
          <Check size={12} weight="bold" />
          Elegida
        </span>
      ) : null}
      {/* Comparte esquina con el boton de borrar: se aparta cuando este aparece. */}
      {insignia ? (
        <span className={cn('pointer-events-none absolute right-2 top-2 transition-opacity', Boolean(accion) && !elegida && 'group-hover:opacity-0')}>
          {insignia}
        </span>
      ) : null}
      {!elegida && accion ? accion : null}
    </li>
  )
}

/**
 * La rejilla: subir, la foto del hospital (fija), sin fondo, y las subidas.
 *
 * Al subir una foto queda elegida de una vez y sale en la vista previa: casi
 * siempre se sube para usarla.
 */
function Galeria({
  esHospital,
  esLiso,
  fotoElegida,
  alElegirHospital,
  alElegirLiso,
  alElegirFoto,
}: {
  esHospital: boolean
  esLiso: boolean
  fotoElegida: string
  alElegirHospital: () => void
  alElegirLiso: () => void
  alElegirFoto: (url: string) => void
}) {
  const [fotos, setFotos] = useState<FotoDeGaleria[] | null>(null)
  const [configurada, setConfigurada] = useState(true)
  // Si fallo la conexion con Cloudinary: NO es "no hay fotos", y decirlo asi
  // invitaba a subir una que tambien iba a fallar.
  const [falloCarga, setFalloCarga] = useState<string | null>(null)
  const [subiendo, setSubiendo] = useState(false)
  const [arrastrando, setArrastrando] = useState(false)
  const [aBorrar, setABorrar] = useState<FotoDeGaleria | null>(null)
  const [borrando, setBorrando] = useState(false)
  const entrada = useRef<HTMLInputElement>(null)

  const cargar = useCallback(async () => {
    setFalloCarga(null)
    try {
      const respuesta = await pedir<{ configurada: boolean; fotos: FotoDeGaleria[] }>('/api/fondos')
      setConfigurada(respuesta.configurada)
      setFotos(respuesta.fotos)
    } catch (error) {
      setFotos([])
      setFalloCarga(mensajeDeError(error) ?? 'No se pudo conectar con la galeria.')
    }
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar])

  const puedeSubir = configurada && !falloCarga

  async function subir(archivo: File | undefined) {
    if (!archivo || subiendo || !puedeSubir) return
    if (!FORMATOS_ACEPTADOS.split(',').includes(archivo.type)) {
      toast.error('Ese archivo no es una foto', 'Sube una imagen JPG, PNG o WEBP.')
      return
    }
    if (archivo.size > MAXIMO_MB * 1024 * 1024) {
      toast.error('La foto es muy pesada', `El maximo es ${MAXIMO_MB} MB.`)
      return
    }
    // Subir a Cloudinary no pasa por `pedir`: se anota a mano para que el aviso de version no recargue a mitad.
    const terminarPeticion = anotarInicioDePeticion()
    setSubiendo(true)
    try {
      // El permiso lo firma el servidor; la foto va directo a Cloudinary.
      const permiso = await pedir<{ url: string; campos: Record<string, string> }>('/api/fondos', { method: 'POST' })
      const formulario = new FormData()
      for (const [clave, valor] of Object.entries(permiso.campos)) formulario.append(clave, valor)
      formulario.append('file', archivo)
      const respuesta = await fetch(permiso.url, { method: 'POST', body: formulario })
      const cuerpo = (await respuesta.json().catch(() => null)) as { secure_url?: string; width?: number; height?: number; error?: { message?: string } } | null
      if (!respuesta.ok || !cuerpo?.secure_url) {
        throw new Error(explicarFalloDeSubida(cuerpo?.error?.message))
      }
      if (esFotoDeGaleria(cuerpo.secure_url)) alElegirFoto(cuerpo.secure_url)
      if (cuerpo.width && cuerpo.width < ANCHO_MINIMO_HD) {
        // Se sube igual (es la que tienen), pero se dice por que se va a ver mal.
        toast.info(
          'Foto subida, pero de baja resolucion',
          `Mide ${cuerpo.width}x${cuerpo.height ?? '?'} px: en el televisor se vera borrosa. Para que se vea en HD, sube una de al menos 1920x1080.`,
        )
      } else {
        toast.success('Foto subida', 'Ya esta en la vista previa. Pulsa "Guardar configuracion" para ponerla en el televisor.')
      }
      await cargar()
    } catch (error) {
      toast.error('No se pudo subir la foto', mensajeDeError(error) ?? (error instanceof Error ? error.message : undefined))
    } finally {
      terminarPeticion()
      setSubiendo(false)
      // Para poder volver a elegir el mismo archivo si fallo.
      if (entrada.current) entrada.current.value = ''
    }
  }

  async function borrar() {
    if (!aBorrar) return
    setBorrando(true)
    try {
      await pedir(`/api/fondos?id=${encodeURIComponent(aBorrar.id)}`, { method: 'DELETE' })
      toast.info('Foto borrada de la galeria')
      setABorrar(null)
      await cargar()
    } catch (error) {
      toast.error('No se pudo borrar la foto', mensajeDeError(error))
    } finally {
      setBorrando(false)
    }
  }

  return (
    <div className="space-y-3">
      <input
        ref={entrada}
        type="file"
        accept={FORMATOS_ACEPTADOS}
        className="hidden"
        onChange={(e) => void subir(e.target.files?.[0])}
      />

      {!configurada ? (
        <Aviso>
          Para subir fotos falta conectar Cloudinary en el servidor. Mientras tanto puedes usar la foto del hospital o
          el fondo liso.
        </Aviso>
      ) : falloCarga ? (
        <Aviso
          accion={
            <Button size="sm" variant="secondary" onClick={() => void cargar()}>
              <ArrowClockwise size={15} weight="bold" />
              Reintentar
            </Button>
          }
        >
          {falloCarga}
        </Aviso>
      ) : null}

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {/* Subir: clic o arrastrar la imagen encima. */}
        <li>
          <button
            type="button"
            onClick={() => entrada.current?.click()}
            disabled={subiendo || !puedeSubir}
            onDragOver={(e) => {
              e.preventDefault()
              if (puedeSubir) setArrastrando(true)
            }}
            onDragLeave={() => setArrastrando(false)}
            onDrop={(e) => {
              e.preventDefault()
              setArrastrando(false)
              void subir(e.dataTransfer.files?.[0])
            }}
            title={`JPG, PNG o WEBP, hasta ${MAXIMO_MB} MB. Mejor apaisada.`}
            className={cn(
              'flex h-full min-h-[8.5rem] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-3 text-center transition-colors duration-[var(--suave)]',
              arrastrando ? 'border-brand-500 bg-brand-50' : 'border-slate-300 bg-slate-50/60 hover:border-brand-400 hover:bg-brand-50/50',
              subiendo && 'cursor-wait',
              !puedeSubir && 'cursor-not-allowed opacity-50 hover:border-slate-300 hover:bg-slate-50/60',
            )}
          >
            <span className="grid h-10 w-10 place-items-center rounded-full bg-white text-brand-600 shadow-[var(--sombra-sm)]">
              {subiendo ? <CircleNotch size={20} className="animate-spin" /> : <UploadSimple size={20} weight="bold" />}
            </span>
            <span className="text-sm font-semibold text-slate-900">{subiendo ? 'Subiendo...' : 'Subir foto'}</span>
            <span className="text-[11px] text-slate-500">Clic o arrastrar · hasta {MAXIMO_MB} MB</span>
          </button>
        </li>

        <Casilla
          elegida={esHospital}
          alElegir={alElegirHospital}
          rotulo="Foto del hospital"
          insignia={
            <span
              title="Viene con el sistema: no se puede borrar"
              className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-slate-600 shadow-sm"
            >
              <Lock size={11} weight="bold" />
              Fija
            </span>
          }
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- imagen del propio sitio */}
          <img src={FONDO_POR_DEFECTO} alt="" className="h-full w-full object-cover" />
        </Casilla>

        <Casilla elegida={esLiso} alElegir={alElegirLiso} rotulo="Sin fondo (liso)">
          <span className="absolute inset-0 bg-gradient-to-br from-brand-50 to-slate-100" />
        </Casilla>

        {fotos === null
          ? [0, 1].map((i) => (
              <li key={i}>
                <Skeleton className="aspect-video w-full rounded-xl" />
              </li>
            ))
          : fotos.map((foto) => (
              <Casilla
                key={foto.id}
                elegida={foto.url === fotoElegida}
                alElegir={() => alElegirFoto(foto.url)}
                rotulo={`Subida el ${fechaCorta(foto.subidaEn)}`}
                insignia={
                  foto.ancho < ANCHO_MINIMO_HD ? (
                    <span
                      title={`Mide ${foto.ancho}x${foto.alto} px: en el televisor se vera borrosa. Lo ideal es 1920x1080 o mas.`}
                      className="inline-flex items-center gap-1 rounded-full bg-amber-100/95 px-2 py-0.5 text-[11px] font-semibold text-amber-800 shadow-sm"
                    >
                      <Warning size={11} weight="fill" />
                      Baja resolucion
                    </span>
                  ) : undefined
                }
                accion={
                  <button
                    type="button"
                    onClick={() => setABorrar(foto)}
                    aria-label="Borrar esta foto de la galeria"
                    title="Borrar de la galeria"
                    className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-lg bg-white/90 text-slate-500 opacity-0 shadow-sm transition hover:text-red-600 focus-visible:opacity-100 group-hover:opacity-100"
                  >
                    <Trash size={16} weight="bold" />
                  </button>
                }
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- miniatura servida por Cloudinary */}
                <img
                  src={fotoTransformada(foto.url, TAMANO_MINIATURA)}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </Casilla>
            ))}
      </ul>

      <p className="text-xs text-slate-500">Elige una y pulsa &ldquo;Guardar configuracion&rdquo; para ponerla en el televisor.</p>

      <ConfirmModal
        open={aBorrar !== null}
        onClose={() => setABorrar(null)}
        onConfirm={() => void borrar()}
        loading={borrando}
        danger
        title="¿Borrar esta foto?"
        description="Se borra de la galeria de Cloudinary y ya no se podra elegir. Esto no se puede deshacer."
        confirmLabel="Borrar foto"
      />
    </div>
  )
}

/** "25 oct 2026": para distinguir las fotos de la galeria por cuando se subieron. */
function fechaCorta(iso: string) {
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'America/Bogota',
  }).format(new Date(iso))
}

/** Lo que contesta Cloudinary al subir, dicho para quien administra. */
function explicarFalloDeSubida(mensaje: string | undefined): string {
  if (mensaje && /cloud_name/i.test(mensaje)) {
    return 'El nombre de la cuenta de Cloudinary (CLOUDINARY_CLOUD_NAME) no es el correcto. Copia el "Cloud name" del Dashboard de Cloudinary.'
  }
  return mensaje ?? 'Cloudinary no acepto la foto.'
}

function Aviso({ children, accion }: { children: React.ReactNode; accion?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
      <Warning size={20} weight="fill" className="mt-0.5 shrink-0 text-amber-600" />
      <span className="min-w-0 flex-1">{children}</span>
      {accion}
    </div>
  )
}
