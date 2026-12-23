'use client'

/**
 * Lo que rodea a la tabla de la CARTELERA (SPEC-24): el fondo claro con su
 * onda, la cabecera con la marca, la hora y el estado de la conexion, la
 * tarjeta "Turnos en atencion" y el panel de contenido institucional. Aqui no
 * se decide nada de turnos.
 *
 * Todo se mide en `rem`/`vmin`, que en el televisor escalan con la pantalla
 * (ver `html:has([data-pantalla-tv])` en globals.css): en un 4K la cabecera
 * crece igual que los turnos.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Clock, UsersThree, Video } from '@phosphor-icons/react/dist/ssr'
import { useLogoDelNegocio, useNombreDelNegocio } from '@/components/brand/useLogoDelNegocio'
import { LEMA_INSTITUCION, NOMBRE_SISTEMA } from '@/components/brand/Marca'
import { rutaDelFondo, SIN_FONDO, videoDelFondo, type Encuadre } from '@/lib/turnos/fondo-pantalla'
import { AZUL_PROFUNDO, FONDO_DE_LA_SALA } from './colores-cartelera'
import { ESTILO_DEL_MEDIO, MedioCompleto } from './MedioCompleto'

/** La foto de fabrica del panel: ya trae su boton y su rotulo. */
export const CONTENIDO_DE_FABRICA = '/img/pantalla/contenido-institucional.webp'

/**
 * El encuadre elegido en Pantalla (ver `Encuadre`): que punto de la foto queda
 * al centro y cuanto se acerca. Lo usan el panel del televisor y la vista
 * previa de Ajustes.
 */
export function estiloDeEncuadre(encuadre: Encuadre): CSSProperties {
  const origen = `${encuadre.x}% ${encuadre.y}%`
  return {
    objectPosition: origen,
    transformOrigin: origen,
    transform: encuadre.zoom === 1 ? undefined : `scale(${encuadre.zoom})`,
  }
}

/** El fondo de toda la pantalla: azul muy claro y una onda blanca detras de la cabecera. */
export function FondoDeLaSala() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden" style={{ backgroundColor: FONDO_DE_LA_SALA }}>
      <svg className="absolute left-0 top-0 h-[24%] w-[68%]" viewBox="0 0 1000 220" preserveAspectRatio="none">
        <defs>
          <linearGradient id="onda-sala" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="0.75" stopColor="#FFFFFF" stopOpacity="0.7" />
            <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M0 0 H1000 C 900 10, 860 150, 700 170 C 520 195, 260 190, 0 215 Z" fill="url(#onda-sala)" />
      </svg>
      <div className="absolute -right-[10%] -top-[30%] h-[60%] w-[45%] rounded-full bg-white/40 blur-3xl" />
    </div>
  )
}

/**
 * La cruz de dos azules, cuando el hospital aun no subio su logo (o no carga).
 */
function CruzDeLaSala() {
  return (
    <svg viewBox="0 0 24 24" className="h-full w-full" aria-hidden>
      <defs>
        <linearGradient id="cruz-sala-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2F7BEA" />
          <stop offset="1" stopColor="#1557C0" />
        </linearGradient>
      </defs>
      <path
        d="M8.6 1.5h6.8a1.6 1.6 0 0 1 1.6 1.6V7h3.9a1.6 1.6 0 0 1 1.6 1.6v6.8a1.6 1.6 0 0 1-1.6 1.6H17v3.9a1.6 1.6 0 0 1-1.6 1.6H8.6A1.6 1.6 0 0 1 7 20.9V17H3.1a1.6 1.6 0 0 1-1.6-1.6V8.6A1.6 1.6 0 0 1 3.1 7H7V3.1a1.6 1.6 0 0 1 1.6-1.6Z"
        fill="url(#cruz-sala-a)"
      />
      <rect x="7" y="7" width="10" height="10" rx="1.2" fill="#5FB4FF" opacity="0.55" />
    </svg>
  )
}

/**
 * EL LOGO DEL NEGOCIO (SPEC-29): el que se suba en Ajustes, por el Backend
 * (`useLogoDelNegocio`: el personal en `/pantalla`, el televisor en `/tv`).
 * Sin logo subido o si no carga, la cruz: la cabecera nunca queda con un hueco.
 */
export function LogoDelHospital({ tamano = '8.4vmin' }: { tamano?: string }) {
  const delNegocio = useLogoDelNegocio()
  const [fallida, setFallida] = useState<string | null>(null)
  const imagen = useRef<HTMLImageElement>(null)
  useEffect(() => {
    // Si fallo antes de que React se enganchara, `onError` no se entero.
    const actual = imagen.current
    if (delNegocio && actual?.complete && actual.naturalWidth === 0) setFallida(delNegocio)
  }, [delNegocio])
  const sinLogo = !delNegocio || delNegocio === fallida
  return (
    <span aria-hidden className="grid shrink-0 place-items-center" style={{ width: tamano, height: tamano }}>
      {delNegocio === undefined ? null : sinLogo ? (
        <CruzDeLaSala />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- logo subido por el administrador (Cloudinary)
        <img ref={imagen} src={delNegocio} alt="" className="h-full w-full object-contain" onError={() => setFallida(delNegocio)} />
      )}
    </span>
  )
}

/** Una linea vertical fina entre las piezas de la cabecera. */
function Separador({ alto }: { alto: string }) {
  return <span aria-hidden className="w-[0.22vmin] min-w-px shrink-0 rounded-full bg-slate-300" style={{ height: alto }} />
}

/**
 * La cabecera (imagen del dueño, dic. 2026): una barra blanca redondeada con
 * el logo y el nombre del negocio (SPEC-51) a la izquierda; a la derecha la marca
 * Turnetix y la hora en su pastilla. La conexion solo se nota cuando se cae
 * (`conexion`, el aviso rojo): conectada, un punto verde junto a la hora. Los
 * mandos (sonido, pantalla completa) van al final en `controles`: ver
 * `ControlesPantalla`.
 */
export function CabeceraCartelera({ hora, conectada, conexion, controles }: { hora: string | null; conectada: boolean; conexion: ReactNode; controles: ReactNode }) {
  const nombre = useNombreDelNegocio()
  return (
    <header className="relative z-10 shrink-0 px-[1.8vmin] pt-[1.6vmin]">
      <div
        className="relative flex items-center justify-between gap-[2.4vmin] overflow-hidden rounded-[2.2vmin] px-[2.6vmin] py-[1.3vmin] shadow-[0_2px_6px_rgba(11,59,122,.05),0_10px_28px_rgba(11,59,122,.10)]"
        style={{
          background: 'linear-gradient(100deg, #FFFFFF 0%, #FFFFFF 45%, #F2F7FE 62%, #E6F0FC 100%)',
        }}
      >
        {/* El brillo en diagonal de la pieza. */}
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-[46%] w-[22%] -skew-x-[24deg] bg-gradient-to-r from-transparent via-[#DCEAFB]/70 to-transparent" />
        <div className="relative flex min-w-0 items-center gap-[2vmin]">
          <LogoDelHospital />
          <Separador alto="7vmin" />
          <div className="min-w-0">
            <p className="truncate text-[clamp(1.3rem,3.9vmin,3rem)] font-extrabold leading-[1.1] tracking-[-0.02em]" style={{ color: AZUL_PROFUNDO }}>
              {/* Mientras se averigua, el renglon guarda su alto: la cabecera no salta. */}
              {nombre === undefined ? '\u00a0' : (nombre ?? NOMBRE_SISTEMA)}
            </p>
            <p className="mt-[0.3vmin] truncate text-[clamp(0.85rem,2.2vmin,1.7rem)] font-medium leading-tight text-slate-500">{LEMA_INSTITUCION}</p>
          </div>
        </div>

        <div className="relative flex shrink-0 items-center gap-[2.4vmin]">
          {conexion}
          <span className="flex items-start">
            {/* eslint-disable-next-line @next/next/no-img-element -- marca fija, sin optimizar */}
            <img src="/img/turnetix-logo.png" alt="Turnetix" className="w-auto" style={{ height: '4.4vmin' }} />
            <span aria-hidden className="ml-[0.3vmin] text-[1.5vmin] font-bold leading-none" style={{ color: AZUL_PROFUNDO }}>
              ®
            </span>
          </span>
          <Separador alto="5.6vmin" />
          {hora ? (
            <span className="flex items-center gap-[1.2vmin] rounded-full bg-[#DCEAFB] px-[2.2vmin] py-[1vmin]" style={{ color: AZUL_PROFUNDO }}>
              <Clock weight="bold" style={{ width: '3.6vmin', height: '3.6vmin' }} aria-hidden />
              <span data-cifras className="whitespace-nowrap text-[clamp(1.2rem,3.4vmin,2.6rem)] font-bold leading-none tabular-nums tracking-[-0.01em]">
                {hora}
              </span>
              {conectada ? (
                <span role="status" className="ml-[0.4vmin] h-[1.3vmin] w-[1.3vmin] rounded-full bg-emerald-500">
                  <span className="sr-only">Pantalla conectada</span>
                </span>
              ) : null}
            </span>
          ) : null}
          {/* Los mandos al final, a la derecha (pedido del dueño): no se mezclan con la marca. */}
          <Separador alto="5.6vmin" />
          {controles}
        </div>
      </div>
    </header>
  )
}

/** La tarjeta blanca de los turnos: barra azul con el titulo y, debajo, la tabla. */
export function TarjetaDeTurnos({ children, className = 'flex-[2.3]' }: { children: ReactNode; /** En la cuadricula del televisor (SPEC-34): `h-full`. */ className?: string }) {
  return (
    <section className={`${className} flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[1.6vmin] bg-white shadow-[0_2px_6px_rgba(11,59,122,.06),0_18px_40px_rgba(11,59,122,.12)]`}>
      {/*
        Tercera imagen del dueño: el título al centro, con su ícono y una línea a
        cada lado. Medidas en `style`: un `next dev` abierto antes no genera las
        clases nuevas de Tailwind y el título salía diminuto.
      */}
      <div
        className="flex shrink-0 items-center justify-center text-white"
        style={{
          gap: '3vmin',
          padding: '1.6vmin 3.4vmin',
          background: `linear-gradient(90deg, #0F3F86 0%, ${AZUL_PROFUNDO} 50%, #082F66 100%)`,
        }}
      >
        <span aria-hidden className="rounded-full" style={{ flex: '1 1 0', maxWidth: '9vmin', height: '0.3vmin', minHeight: 1, backgroundColor: 'rgba(255,255,255,.8)' }} />
        <UsersThree weight="fill" className="shrink-0" style={{ width: '5.4vmin', height: '5.4vmin' }} aria-hidden />
        <h2 className="min-w-0 truncate font-extrabold" style={{ fontSize: 'clamp(1.2rem, 4.2vmin, 3.2rem)', lineHeight: 1.1, letterSpacing: '-0.02em' }}>
          Turnos en atención
        </h2>
        <span aria-hidden className="rounded-full" style={{ flex: '1 1 0', maxWidth: '9vmin', height: '0.3vmin', minHeight: 1, backgroundColor: 'rgba(255,255,255,.8)' }} />
      </div>
      <div className="relative min-h-0 flex-1">{children}</div>
    </section>
  )
}

/**
 * El panel de CONTENIDO INSTITUCIONAL, a la derecha. La foto es la que eligio
 * el administrador como fondo (`fondoPantalla`); de fabrica, la de la pieza
 * aprobada, que ya trae su boton y su rotulo. Con "sin fondo" no hay panel.
 * Un VIDEO de la galeria (SPEC-30) se reproduce sin sonido y en bucle.
 */
export function PanelInstitucional({ ruta, className = 'flex-1' }: { ruta: string; /** En la cuadricula del televisor (SPEC-34): `h-full`. */ className?: string }) {
  if (ruta.trim() === SIN_FONDO) return null
  const propia = rutaDelFondo(ruta)
  const video = videoDelFondo(ruta)
  const deFabrica = !ruta.trim() || !propia || propia === rutaDelFondo('')
  const imagen = deFabrica ? CONTENIDO_DE_FABRICA : propia
  return (
    <aside
      aria-label="Contenido institucional"
      className={`${className} relative min-h-0 min-w-0 overflow-hidden rounded-[1.6vmin] bg-[#DCE9F8] shadow-[0_2px_6px_rgba(11,59,122,.06),0_18px_40px_rgba(11,59,122,.12)]`}
    >
      {video && propia ? (
        <VideoDelPanel key={video} url={video} poster={propia} />
      ) : deFabrica ? (
        // eslint-disable-next-line @next/next/no-img-element -- foto de fabrica del panel
        <img
          src={imagen}
          alt=""
          className="h-[120%] w-full object-cover"
          // De fabrica, 20 % mas alta y pegada arriba: su propio rotulo (el 15 % de abajo) queda fuera del panel;
          // y la doctora y la paciente al centro, porque el panel suele ser mas angosto que la foto.
          // Es la unica que se recorta: es nuestra, no contenido del negocio.
          style={{ objectPosition: '38% top' }}
        />
      ) : (
        // La del negocio llena el panel, centrada (sin el encuadre manual de antes).
        <MedioCompleto key={imagen}>
          {/* eslint-disable-next-line @next/next/no-img-element -- ruta configurable por el administrador */}
          <img src={imagen} alt="" style={ESTILO_DEL_MEDIO} />
        </MedioCompleto>
      )}
      {/*
        El rotulo lo pinta la pantalla, sobre una franja azul que tapa el que trae
        la foto de fabrica: con la tabla mas ancha (14 turnos a la vista) el panel
        se angosta y el rotulo de la foto se cortaba. Solo con la foto de
        fabrica: sobre la imagen o el video del negocio taparia parte de lo que
        tiene que verse.
      */}
      {deFabrica && !video ? (
        <>
          <div
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-[42%]"
            style={{
              background: 'linear-gradient(to top, #1A63CC 0%, #1A63CC 20%, rgba(31,111,214,.55) 30%, rgba(31,111,214,0) 100%)',
            }}
          />
          <div className="absolute bottom-[5%] left-[6%] right-[4%] flex items-center gap-[1.8vmin] text-white">
            <Video weight="regular" className="shrink-0" style={{ width: '4.6vmin', height: '4.6vmin' }} aria-hidden />
            <span aria-hidden className="h-[4.2vmin] w-[0.25vmin] min-w-px shrink-0 bg-white/70" />
            <span className="truncate text-[clamp(1rem,3vmin,2.2rem)] font-semibold tracking-[-0.01em]">Contenido institucional</span>
          </div>
        </>
      ) : null}
    </aside>
  )
}

/**
 * El video de fondo (SPEC-30): sin sonido, en bucle, llenando el panel
 * (`MedioCompleto`, centrado). Si no
 * carga o se corta por un error, queda su primer cuadro; si tampoco, el panel
 * liso. Nunca un recuadro negro ni un icono roto. `key` = la URL: un video
 * nuevo empieza de cero.
 */
function VideoDelPanel({ url, poster }: { url: string; poster: string }) {
  const [estado, setEstado] = useState<'video' | 'cuadro' | 'liso'>('video')
  const elemento = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    // Algunos navegadores de televisor no arrancan solos aunque vaya sin sonido.
    elemento.current?.play().catch(() => {})
  }, [])

  if (estado === 'liso') return null
  if (estado === 'cuadro') {
    return (
      <MedioCompleto>
        {/* eslint-disable-next-line @next/next/no-img-element -- primer cuadro del video, de Cloudinary */}
        <img src={poster} alt="" style={ESTILO_DEL_MEDIO} onError={() => setEstado('liso')} />
      </MedioCompleto>
    )
  }
  return (
    <MedioCompleto>
      <video ref={elemento} src={url} poster={poster} autoPlay muted loop playsInline preload="auto" aria-hidden style={ESTILO_DEL_MEDIO} onError={() => setEstado('cuadro')} />
    </MedioCompleto>
  )
}
