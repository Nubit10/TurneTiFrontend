'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Fragment, useEffect, useState } from 'react'
import { CaretLeft, CaretRight, Headset, List, SealCheck, SignOut } from '@phosphor-icons/react'
import { Isotipo } from '@/components/brand/Marca'
import { LogoTurnetix, MarcaTurnetix } from '@/components/brand/Turnetix'
import type { RolUsuario } from '@/lib/usuarios/types'
import type { ModoAccesoProfesional } from '@/lib/turnos/types'
import type { NombresSecciones } from '@/lib/permissions/nombres-secciones'
import { esDeTodasLasSedes, PAGINA_DE_MI_PLAN, SECCION_MIS_SEDES, sinMenuLateral } from '@/lib/permissions/rutas'
import { fechaCorta } from '@/lib/plataforma/textos'
import { useCambioDeSede, useMiPlan } from '@/lib/api/plataforma'
import { bloqueoDeDesplazamiento } from '@/lib/ui/bloqueo-de-desplazamiento'
import { navDelUsuario, rolLabels, type NavSection } from './navigation'
import MarcoOperativo from './MarcoOperativo'
import MenuDeInicio from './MenuDeInicio'
import { ContextoDeSedes, useSedesDeLaCuenta } from '@/components/sedes/useSedesDeLaCuenta'
import { FechaYHora, esActiva, rutaActivaDe, useCerrarSesion, useRedDeSeguridadDelDesplazamiento } from './piezas-del-marco'
import { cn } from '@/lib/ui'
import { PAGINA_DE_SOPORTE, PAGINA_DE_SOPORTE_DE_LA_PLATAFORMA, SOPORTE_DESDE_INICIO, useSoporteDelMarco } from '@/components/soporte/useSoporteEnElMarco'
import VigiaDeInactividad from './VigiaDeInactividad'
import AvisoBloqueosDePin, { veBloqueosDePin } from './AvisoBloqueosDePin'
import AvisoDelConector from './AvisoDelConector'
import AvisoDelPlan from './AvisoDelPlan'

export type AppShellProps = {
  rol: RolUsuario
  nombreUsuario?: string | null
  area?: string | null
  title: string
  description: string
  /** Secciones permitidas del usuario; `null` = las propias de su rol. */
  secciones?: string[] | null
  /** Cuenta de demostracion: sin los avisos de equipos reales. */
  demostracion?: boolean
  /** Ve la Simulacion (SPEC-62). */
  usuarioDePrueba?: boolean
  /** Administra varias sedes: tiene «Inicio» y, dentro de una, «Todas las sedes» (SPEC-79). */
  llevaVariasSedes?: boolean
  /** La sede en la que esta la sesion. */
  negocioId?: string | null
  /** La pantalla se abrio desde «Inicio» y no es de una sede. Las que lo son siempre se reconocen por su ruta. */
  deTodasLasSedes?: boolean
  /** Como entran los medicos: decide si el menu muestra Enlaces o PIN. */
  modoAcceso?: ModoAccesoProfesional
  /** Los nombres que el hospital le puso a las secciones en Ajustes. */
  nombresSecciones?: NombresSecciones
  /** El negocio de la cuenta; `null` (super administrador) no saca la tarjeta y sin dato (cargando) guarda su sitio. */
  negocio?: string | null
  /** La seccion que se marca como abierta. Por defecto, la de la ruta (las muestras viven en otra). */
  rutaActiva?: string
  children: React.ReactNode
}

const CLAVE_SIDEBAR = 'turnos-sidebar-colapsado'

/** Rotulo de un grupo del menu con su icono; con la barra plegada solo lo oye el lector de pantalla. */
function RotuloDeGrupo({ id, seccionNav, oculto }: { id: string; seccionNav: NavSection; oculto: boolean }) {
  return (
    <p
      id={id}
      className={cn(
        /*
          A 10px y en mayusculas, la negra maxima cierra los huecos de las
          letras y la palabra se vuelve un borron; en semi-negrita mantiene la
          presencia y se lee. El espaciado amplio se queda, que es lo que hace
          legible una mayuscula pequena.
        */
        'px-2.5 pb-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400',
        oculto && 'lg:sr-only',
      )}
    >
      {seccionNav.label}
    </p>
  )
}

/** Lo que hay sin leer en Soporte; con la barra plegada queda como un punto sobre el icono. */
function SinLeer({ cuantos, plegada }: { cuantos: number; plegada: boolean }) {
  if (!cuantos) return null
  return (
    <span className={cn('ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold tabular-nums text-white', plegada && 'lg:absolute lg:right-1 lg:top-1 lg:h-4 lg:min-w-4 lg:px-1 lg:text-[10px]')}>
      {cuantos > 99 ? '99+' : cuantos}
      <span className="sr-only"> sin leer</span>
    </span>
  )
}

/** El marco de las pantallas internas: con menu lateral para quien administra, sin el para quien opera (SPEC-57). */
export default function AppShell(props: AppShellProps) {
  return (
    <>
      <VigiaDeInactividad />
      {sinMenuLateral(props.rol) ? <MarcoOperativo {...props} /> : <MarcoConMenu {...props} />}
    </>
  )
}

function MarcoConMenu({
  rol,
  nombreUsuario,
  area,
  title,
  description,
  secciones,
  demostracion = false,
  usuarioDePrueba = false,
  llevaVariasSedes = false,
  negocioId = null,
  deTodasLasSedes = false,
  modoAcceso,
  nombresSecciones,
  negocio,
  rutaActiva,
  children,
}: AppShellProps) {
  const pathname = usePathname()
  const [sidebarColapsado, setSidebarColapsado] = useState(false)
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false)
  const { cerrandoSesion, cerrarSesion } = useCerrarSesion()
  const sinLeer = useSoporteDelMarco(rol)
  const veSuPlan = veBloqueosDePin(rol, demostracion)
  const miPlan = useMiPlan(veSuPlan ? `${negocio}|${nombreUsuario}` : null)

  useEffect(() => {
    setSidebarColapsado(localStorage.getItem(CLAVE_SIDEBAR) === 'true')
  }, [])

  useEffect(() => {
    setMenuMovilAbierto(false)
  }, [pathname])

  useRedDeSeguridadDelDesplazamiento(pathname)
  const enInicio = llevaVariasSedes && (deTodasLasSedes || esDeTodasLasSedes(pathname))
  const enUnaSede = llevaVariasSedes && !enInicio
  const sedes = useSedesDeLaCuenta(enInicio)
  useCambioDeSede(llevaVariasSedes, enInicio ? null : negocioId, negocio ?? null)

  useEffect(() => {
    if (!menuMovilAbierto) return
    return bloqueoDeDesplazamiento.bloquear()
  }, [menuMovilAbierto])

  function alternarSidebar() {
    setSidebarColapsado((actual) => {
      const siguiente = !actual
      localStorage.setItem(CLAVE_SIDEBAR, String(siguiente))
      return siguiente
    })
  }

  const iniciales = (nombreUsuario || rolLabels[rol]).slice(0, 2).toUpperCase()

  const seccionesNav = navDelUsuario({ rol, secciones, usuarioDePrueba, modoAcceso, nombresSecciones })
  const hrefActivo = rutaActivaDe(
    rutaActiva ?? pathname,
    seccionesNav.flatMap((seccionNav) => seccionNav.items),
  )

  // Se pinta dos veces (barra de movil y de escritorio): el prefijo evita ids repetidos.
  const navegacion = (prefijo: string) => (
    <>
      {seccionesNav.map((seccionNav, indice) => {
        const items = seccionNav.items
        const idRotulo = `${prefijo}-grupo-${indice}`

        return (
        <div
          key={seccionNav.label}
          // Los grupos se separan con aire, no con lineas.
          className={cn(indice > 0 && 'pt-1', sidebarColapsado && indice > 0 && 'lg:border-t lg:border-slate-200 lg:pt-3')}
        >
          <RotuloDeGrupo id={idRotulo} seccionNav={seccionNav} oculto={sidebarColapsado} />
          <div
            role="group"
            aria-labelledby={idRotulo}
            className={cn('mt-1.5 space-y-0.5', sidebarColapsado && 'lg:mt-0 lg:flex lg:flex-col lg:items-center lg:gap-1 lg:space-y-0')}
          >
            {items.map((item) => {
              const activa = item.href === hrefActivo
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={sidebarColapsado ? item.label : undefined}
                  className={cn(
                    /*
                      LA SECCION ACTIVA PESA MAS QUE LAS DEMAS.
                      Antes todas iban en negrita y solo cambiaba el fondo, asi
                      que "donde estoy" dependia de un solo indicio. Ahora la
                      activa sube de grosor y las otras bajan a peso medio: se
                      distingue de un vistazo incluso de reojo, y el menu deja
                      de leerse como un bloque uniforme de texto grueso.

                      El encogido responde en 110ms, no en los 150 genericos.
                    */
                    'group relative flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm',
                    /*
                      El color responde en el acto al pasar y al pulsar: la
                      curva de la casa es la misma que usa el resto del sistema,
                      y a 220ms el cambio se nota sin llamar la atencion.
                    */
                    'transition-[background-color,color] duration-[var(--suave)] ease-[var(--curva)]',
                    'active:scale-[.98] active:transition-transform active:duration-[var(--toque)]',
                    sidebarColapsado && 'lg:h-10 lg:w-10 lg:justify-center lg:gap-0 lg:px-0 lg:py-0',
                    /*
                      LA SECCION ACTIVA ES UNA PASTILLA AZUL, NO UN HUECO BLANCO.

                      En blanco sobre el fondo oscuro parecia un agujero
                      recortado en la barra y, de lejos, competia con el logo,
                      que tambien es blanco. En el teal de la marca tampoco
                      funcionaba: la barra entera ya es teal, asi que la pastilla
                      se confundia con su propio fondo. El azul de acento es el
                      unico color de la barra que no esta en ninguna otra parte
                      de ella, y por eso se ve antes que nada.

                      El degradado es minimo —dos tonos vecinos— pero es lo que
                      hace que la pastilla se lea como una tecla iluminada y no
                      como un rectangulo relleno. Hace el trabajo que aqui no
                      puede hacer una sombra: las sombras en botones y enlaces
                      estan desactivadas en todo el sistema (ver globals.css).
                    */
                    /*
                      Barra clara (spec de rediseño, §3.3): la activa es un
                      fondo gris suave con el texto en tinta y el icono en el
                      teal de la marca; las demas, gris medio.

                      Barra en el AZUL DEL LOGO (pedido del usuario, nov. 2026):
                      la activa es una pieza blanca con el texto en el azul
                      profundo; las demas, blanco sobre el azul.
                    */
                    /*
                      Turnetix (dic. 2026), al estilo Terram: barra blanca, la
                      activa en azul suave con el texto en azul profundo; las
                      demas en gris pizarra.
                    */
                    activa
                      ? 'bg-brand-50 font-semibold text-brand-900'
                      : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900',
                  )}
                  aria-current={activa ? 'page' : undefined}
                >
                  <item.icon
                    size={18}
                    weight={activa ? 'fill' : 'regular'}
                    className={cn('shrink-0', activa ? 'text-brand-700' : 'text-slate-500 group-hover:text-slate-700')}
                  />
                  <span className={cn('whitespace-nowrap', sidebarColapsado && 'lg:hidden')}>{item.label}</span>
                  {item.href === PAGINA_DE_SOPORTE_DE_LA_PLATAFORMA ? <SinLeer cuantos={sinLeer} plegada={sidebarColapsado} /> : null}
                </Link>
              )
            })}
          </div>
        </div>
        )
      })}
    </>
  )

  const botonSalir = (
    <button
      type="button"
      onClick={cerrarSesion}
      disabled={cerrandoSesion}
      className={cn(
        'flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm text-slate-700 transition hover:bg-red-50 hover:text-red-700 active:scale-[.98] disabled:cursor-wait disabled:opacity-70',
        sidebarColapsado && 'lg:h-10 lg:w-10 lg:justify-center lg:gap-0 lg:self-center lg:px-0 lg:py-0',
      )}
      aria-busy={cerrandoSesion}
      title="Cerrar sesión"
    >
      <SignOut size={18} className="shrink-0 text-slate-500" />
      <span className={cn(sidebarColapsado && 'lg:hidden')}>
        {cerrandoSesion ? 'Cerrando sesión...' : 'Cerrar sesión'}
      </span>
    </button>
  )

  /*
    El pie de la barra se separa del menu con una linea tenue. La salida no es
    una seccion del sistema, y sin esa separacion "Cerrar sesion"
    se leia como una seccion mas del menu, justo debajo de la ultima.
  */
  const paginaDeSoporte = enInicio ? SOPORTE_DESDE_INICIO : PAGINA_DE_SOPORTE
  const pieDeBarra = (
    <div
      className={cn(
        'mt-3 space-y-0.5 border-t border-slate-200 pt-3',
        sidebarColapsado && 'lg:flex lg:flex-col lg:items-center lg:space-y-1',
      )}
    >
      {/* Quien tiene la sesion abierta: al pie, como en cualquier panel. */}
      <div className={cn('mb-2 flex items-center gap-2.5 px-2.5', sidebarColapsado && 'lg:mb-1 lg:justify-center lg:px-0')}>
        <span
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-[11px] font-semibold text-white"
          title={sidebarColapsado ? `${nombreUsuario || rolLabels[rol]} · ${rolLabels[rol]}` : undefined}
        >
          {iniciales}
        </span>
        <span className={cn('min-w-0 flex-1', sidebarColapsado && 'lg:hidden')}>
          <span className="block truncate text-sm font-medium text-slate-900">{nombreUsuario || rolLabels[rol]}</span>
          <span className="block truncate text-xs text-slate-500">{rolLabels[rol]}</span>
        </span>
      </div>
      {rol === 'PLATAFORMA' ? null : (
        <Link
          href={paginaDeSoporte}
          aria-current={pathname === PAGINA_DE_SOPORTE ? 'page' : undefined}
          title={sidebarColapsado ? 'Soporte técnico' : undefined}
          className={cn(
            'relative flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition active:scale-[.98]',
            pathname === PAGINA_DE_SOPORTE ? 'bg-brand-50 font-semibold text-brand-900' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900',
            sidebarColapsado && 'lg:h-10 lg:w-10 lg:justify-center lg:gap-0 lg:self-center lg:px-0 lg:py-0',
          )}
        >
          <Headset size={18} weight={pathname === PAGINA_DE_SOPORTE ? 'fill' : 'regular'} className={cn('shrink-0', pathname === PAGINA_DE_SOPORTE ? 'text-brand-700' : 'text-slate-500')} />
          <span className={cn(sidebarColapsado && 'lg:hidden')}>Soporte técnico</span>
          <SinLeer cuantos={sinLeer} plegada={sidebarColapsado} />
        </Link>
      )}
      {botonSalir}
    </div>
  )

  /** El nombre de la institucion; con una sola sede es el del negocio. */
  const institucion = sedes.datos?.institution ?? miPlan?.institution ?? null
  const municipio = enUnaSede ? miPlan?.sites.find((s) => s.isCurrent)?.city : null
  const nombreDeArriba = enInicio ? institucion : negocio

  /** Siempre en el mismo sitio, tambien con la barra plegada (SPEC-79). */
  const volverATodas = enUnaSede ? (
    <Link
      href={SECCION_MIS_SEDES}
      title={sidebarColapsado ? 'Todas las sedes' : undefined}
      className={cn(
        'mt-3 flex min-h-9 items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-medium text-brand-700 transition-colors hover:bg-brand-50 active:scale-[.98] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-500/20',
        sidebarColapsado && 'lg:h-10 lg:w-10 lg:justify-center lg:gap-0 lg:self-center lg:px-0 lg:py-0',
      )}
    >
      <CaretLeft size={16} weight="bold" aria-hidden="true" className="shrink-0" />
      <span className={cn(sidebarColapsado && 'lg:sr-only')}>Todas las sedes</span>
    </Link>
  ) : null

  /** La institucion de la cuenta, como la "Organizacion" de Terram; o la sede en la que esta. */
  const tarjetaInstitucion = nombreDeArriba ? (
    <div className={cn('flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-2', enUnaSede ? 'mt-1' : 'mt-3', sidebarColapsado && 'lg:hidden')} title={nombreDeArriba}>
      {/* El logo del negocio (SPEC-29, `GET /api/brand`); sin logo subido, el de fabrica. */}
      <Isotipo size={28} className="ring-1 ring-slate-200" />
      <span className="min-w-0 flex-1">
        <span className="block text-[10.5px] font-medium uppercase tracking-wider text-slate-500">{enUnaSede ? 'Sede' : 'Institución'}</span>
        <span className="block break-words text-sm font-medium leading-5 text-slate-900">{nombreDeArriba}</span>
        {municipio ? <span className="block break-words text-xs leading-4 text-slate-500">{municipio}</span> : null}
      </span>
    </div>
  ) : negocio === undefined || enInicio ? (
    <div aria-hidden="true" className={cn('mt-3 h-[52px] animate-pulse rounded-lg bg-slate-50', sidebarColapsado && 'lg:hidden')} />
  ) : null

  /** El plan que tiene, siempre a la vista: al tocarlo se ve lo que incluye (SPEC-72). */
  const enMiPlan = pathname === PAGINA_DE_MI_PLAN
  const planDeLaInstitucion = veSuPlan ? (
    <Link
      href={PAGINA_DE_MI_PLAN}
      aria-current={enMiPlan ? 'page' : undefined}
      title={sidebarColapsado ? 'Mi plan' : undefined}
      className={cn(
        'mt-1 flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors active:scale-[.98] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-500/20',
        enMiPlan ? 'bg-brand-50 font-semibold text-brand-900' : 'font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900',
        sidebarColapsado && 'lg:mt-3 lg:h-10 lg:w-10 lg:justify-center lg:gap-0 lg:self-center lg:px-0 lg:py-0',
      )}
    >
      <SealCheck size={18} weight="fill" aria-hidden="true" className="shrink-0 text-brand-600" />
      <span className={cn('min-w-0 flex-1 break-words leading-5', sidebarColapsado && 'lg:hidden')}>
        {miPlan?.plan ? `Plan ${miPlan.plan.name}` : 'Mi plan'}
        {miPlan?.status === 'TRIAL' ? <span className="block text-xs font-medium text-brand-700">Gratis hasta el {fechaCorta(miPlan.expiresOn)}</span> : null}
      </span>
      <CaretRight size={13} weight="bold" aria-hidden="true" className={cn('shrink-0 text-slate-400', sidebarColapsado && 'lg:hidden')} />
    </Link>
  ) : null

  const menu = (prefijo: string) =>
    enInicio ? <MenuDeInicio prefijo={prefijo} plegada={sidebarColapsado} sedes={sedes} plan={planDeLaInstitucion} /> : navegacion(prefijo)

  /** Donde esta: quien lleva varias sedes lee siempre en cual. Si la sede se llama como la institucion, se dice una vez. */
  const migas = llevaVariasSedes
    ? [institucion, enUnaSede && negocio !== institucion ? negocio : null].filter((m): m is string => Boolean(m))
    : [rolLabels[rol], area].filter((m): m is string => Boolean(m))

  const marco = (
    <main className="min-h-[100dvh] overflow-x-clip bg-[var(--turnos-bg)] text-slate-950">
      <button
        type="button"
        aria-label="Cerrar menú"
        className={cn(
          'fixed inset-0 z-40 touch-none bg-slate-950/40 backdrop-blur-[2px] transition-opacity duration-200 lg:hidden',
          menuMovilAbierto ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={() => setMenuMovilAbierto(false)}
      />

      <aside
        id="menu-lateral"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[280px] max-w-[82vw] flex-col border-r border-slate-200 bg-white px-3 py-4 text-slate-900 transition-transform duration-300 ease-out lg:hidden',
          menuMovilAbierto ? 'translate-x-0 shadow-2xl' : '-translate-x-full',
        )}
        aria-hidden={!menuMovilAbierto}
        inert={!menuMovilAbierto}
      >
        <div className="flex items-center justify-between gap-3 px-1">
          <LogoTurnetix subtitulo="Panel" />
          <button
            type="button"
            onClick={() => setMenuMovilAbierto(false)}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 active:scale-95"
            aria-label="Ocultar menú"
          >
            <CaretLeft size={16} weight="bold" />
          </button>
        </div>

        {volverATodas}
        {tarjetaInstitucion}
        {llevaVariasSedes ? null : planDeLaInstitucion}
        <nav aria-label="Menú" className="sidebar-scrollbar mt-4 flex-1 space-y-4 overflow-y-auto overflow-x-hidden pr-1">{menu('nav-movil')}</nav>
        {pieDeBarra}
      </aside>

      {/*
        BARRA LATERAL TURNETIX (dic. 2026), al estilo del panel de Terram:
        blanca, con filo derecho gris, la marca arriba, la institucion debajo
        y las secciones agrupadas.
      */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-slate-200 bg-white py-4 text-slate-900 transition-[width,padding] duration-300 lg:flex',
          sidebarColapsado ? 'w-[72px] px-3' : 'w-[256px] px-3',
        )}
      >
        <div className={cn('flex h-10 items-center px-1', sidebarColapsado && 'justify-center px-0')}>
          {sidebarColapsado ? <MarcaTurnetix className="size-9" /> : <LogoTurnetix subtitulo="Panel" />}
        </div>
        {volverATodas}
        {tarjetaInstitucion}
        {llevaVariasSedes ? null : planDeLaInstitucion}

        <nav aria-label="Menú" className="sidebar-scrollbar mt-4 flex-1 space-y-4 overflow-y-auto overflow-x-hidden pr-0.5">{menu('nav-escritorio')}</nav>
        {pieDeBarra}
      </aside>

      <section
        inert={menuMovilAbierto}
        className={cn('min-w-0 transition-[padding] duration-300', sidebarColapsado ? 'lg:pl-[72px]' : 'lg:pl-[256px]')}
      >
        {/* Barra de movil: material claro traslucido, con su filo inferior. */}
        <div className="material-chrome sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200/80 px-3 text-slate-900 lg:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMenuMovilAbierto(true)}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-slate-600 transition hover:bg-slate-100 active:scale-[.98]"
              aria-label="Abrir menú"
              aria-expanded={menuMovilAbierto}
              aria-controls="menu-lateral"
            >
              <List size={22} />
            </button>
            <MarcaTurnetix className="size-7 shrink-0" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold leading-5">{title}</span>
              {enUnaSede ? <span className="block truncate text-xs leading-4 text-slate-500">{negocio}</span> : null}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Link
              href={rol === 'PLATAFORMA' ? PAGINA_DE_SOPORTE_DE_LA_PLATAFORMA : paginaDeSoporte}
              aria-label={sinLeer ? `Soporte técnico, ${sinLeer} sin leer` : 'Soporte técnico'}
              className="relative grid h-10 w-10 place-items-center rounded-lg text-slate-600 transition hover:bg-slate-100"
            >
              <Headset size={21} aria-hidden="true" />
              {sinLeer ? <span aria-hidden="true" className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-red-600" /> : null}
            </Link>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-[11px] font-semibold text-white">
              {iniciales}
            </span>
          </div>
        </div>

        <header>
          {/*
            BARRA SUPERIOR: una franja blanca y fina con plegar, las migas y la
            fecha. El titulo baja al lienzo, alineado con el contenido.
          */}
          <div className="sticky top-0 z-20 hidden h-14 items-center gap-3 border-b border-slate-200/70 bg-white/80 px-4 backdrop-blur-md supports-[not(backdrop-filter:blur(1px))]:bg-white lg:flex xl:px-6">
            <button
              type="button"
              onClick={alternarSidebar}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-slate-500 transition-colors duration-[var(--suave)] ease-[var(--curva)] hover:bg-slate-100 hover:text-slate-900 active:scale-[.98] active:transition-transform active:duration-[var(--toque)]"
              aria-label={sidebarColapsado ? 'Expandir menú lateral' : 'Contraer menú lateral'}
              aria-expanded={!sidebarColapsado}
              title={sidebarColapsado ? 'Expandir menú lateral' : 'Contraer menú lateral'}
            >
              <List size={18} />
            </button>
            <span aria-hidden="true" className="h-5 w-px bg-slate-200" />
            <nav aria-label="Ubicación" className="flex min-w-0 items-center gap-1.5 text-[13px] text-slate-500">
              {migas.map((miga) => (
                <Fragment key={miga}>
                  <span className="truncate" title={miga}>
                    {miga}
                  </span>
                  <CaretRight size={12} aria-hidden="true" className="shrink-0 text-slate-300" />
                </Fragment>
              ))}
              <span className="shrink-0 font-medium text-slate-900">{title}</span>
            </nav>
            <span className="flex-1" />
            <FechaYHora />
          </div>

          {/*
            SIN TITULO EN EL LIENZO. El nombre de la pantalla ya esta en las
            migas de arriba (y en la barra del movil): repetirlo con su
            descripcion se comia unos 90 px antes del contenido. Queda solo
            para el lector de pantalla.
          */}
          <h1 className="sr-only">{title}</h1>
          <p className="sr-only">{description}</p>
        </header>

        <div className="mx-auto w-full max-w-[1520px] px-4 py-5 pb-10 md:px-7 md:py-6 xl:px-8">
          {/* Los equipos y el conector son de una sede: en «Inicio» no se sabria de cual. */}
          {veBloqueosDePin(rol, demostracion) && !enInicio ? <AvisoBloqueosDePin /> : null}
          {veSuPlan && !enMiPlan ? <AvisoDelPlan plan={miPlan} dentroDeUnaSede={enUnaSede} /> : null}
          {veBloqueosDePin(rol, demostracion) && !enInicio ? <AvisoDelConector /> : null}
          {children}
        </div>
      </section>
    </main>
  )

  return enInicio ? <ContextoDeSedes.Provider value={sedes}>{marco}</ContextoDeSedes.Provider> : marco
}
