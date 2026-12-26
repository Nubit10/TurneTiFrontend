'use client'

/**
 * El marco de la admisionista, el portero y el dueño (SPEC-57): sin menu lateral. La
 * marca y la cuenta van en la barra de arriba; sus pantallas, que son una o
 * pocas, como pestañas en la cabecera de la pagina.
 *
 * Caben cuatro (dos en el celular); las demas quedan en "Más".
 */
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CaretDown } from '@phosphor-icons/react'
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/ui'
import { PAGINA_DE_SOPORTE, tieneSoporte, useSoporteDelMarco } from '@/components/soporte/useSoporteEnElMarco'
import type { AppShellProps } from './AppShell'
import BarraSuperior from './BarraSuperior'
import PermisosAlDia from './PermisosAlDia'
import { rutaActivaDe, useCerrarSesion, useRedDeSeguridadDelDesplazamiento } from './piezas-del-marco'
import { navDeLaBarra, rolLabels, type NavItem } from './navigation'
import estilos from './barra-superior.module.css'

const A_LA_VISTA = 4
const EN_EL_CELULAR = 2

function Pantallas({ items, activa }: { items: NavItem[]; activa: string | undefined }) {
  const indiceActivo = items.findIndex((item) => item.href === activa)
  const enMas = items.slice(EN_EL_CELULAR)
  /** El boton dice la pantalla abierta cuando es una de las que guarda. */
  const rotulo = (visibles: number) => (indiceActivo >= visibles ? items[indiceActivo].label : 'Más')

  return (
    <nav aria-label="Pantallas" className={estilos.pantallas} data-con-mas={enMas.length > 0 ? '' : undefined}>
      {items.slice(0, A_LA_VISTA).map((item, indice) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.href === activa ? 'page' : undefined}
          data-activa={item.href === activa ? '' : undefined}
          className={cn(estilos.pantalla, indice >= EN_EL_CELULAR && estilos.desdeTableta, 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500')}
        >
          <item.icon size={18} weight={item.href === activa ? 'fill' : 'regular'} aria-hidden="true" />
          <span className="truncate">{item.label}</span>
        </Link>
      ))}
      {enMas.length > 0 ? (
        <Popover>
          <PopoverTrigger
            aria-label="Más pantallas"
            data-activa={indiceActivo >= A_LA_VISTA ? '' : undefined}
            className={cn(estilos.pantalla, items.length <= A_LA_VISTA && estilos.soloCelular, 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500')}
          >
            <span className={cn(estilos.soloCelular, 'truncate')}>{rotulo(EN_EL_CELULAR)}</span>
            <span className={estilos.desdeTableta}>{rotulo(A_LA_VISTA)}</span>
            <CaretDown size={14} weight="bold" aria-hidden="true" />
          </PopoverTrigger>
          <PopoverContent align="end" className="min-w-[15rem] p-1.5">
            <ul>
              {enMas.map((item, indice) => (
                <li key={item.href} className={indice + EN_EL_CELULAR < A_LA_VISTA ? estilos.soloCelular : undefined}>
                  <PopoverClose asChild>
                    <Link
                      href={item.href}
                      aria-current={item.href === activa ? 'page' : undefined}
                      className={cn(
                        'flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-[15px]',
                        item.href === activa ? 'bg-brand-50 font-semibold text-brand-900' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900',
                      )}
                    >
                      <item.icon size={18} weight={item.href === activa ? 'fill' : 'regular'} aria-hidden="true" />
                      {item.label}
                    </Link>
                  </PopoverClose>
                </li>
              ))}
            </ul>
          </PopoverContent>
        </Popover>
      ) : null}
    </nav>
  )
}

export default function MarcoOperativo({
  rol,
  nombreUsuario,
  title,
  description,
  secciones,
  modoAcceso,
  nombresSecciones,
  negocio,
  rutaActiva,
  children,
}: AppShellProps) {
  const pathname = usePathname()
  const { cerrandoSesion, cerrarSesion } = useCerrarSesion()
  useRedDeSeguridadDelDesplazamiento(pathname)

  const items = navDeLaBarra({ rol, secciones, modoAcceso, nombresSecciones })
  const activa = rutaActivaDe(rutaActiva ?? pathname, items)
  const nombre = nombreUsuario || rolLabels[rol]
  const sinLeer = useSoporteDelMarco(rol)
  /** Soporte no es una de sus pantallas: hay que mostrarlas para poder volver. */
  const enSoporte = pathname === PAGINA_DE_SOPORTE

  return (
    <main className="min-h-[100dvh] overflow-x-clip bg-[var(--turnos-bg)] text-slate-950">
      <PermisosAlDia />
      <BarraSuperior
        institucion={negocio}
        iniciales={nombre.slice(0, 2).toUpperCase()}
        nombre={nombre}
        detalle={rolLabels[rol]}
        alSalir={() => void cerrarSesion()}
        saliendo={cerrandoSesion}
        soporte={tieneSoporte(rol) ? { href: PAGINA_DE_SOPORTE, sinLeer, abierto: enSoporte } : undefined}
      />
      <h1 className="sr-only">{title}</h1>
      <p className="sr-only">{description}</p>
      <div className="mx-auto w-full max-w-[1520px] px-4 py-4 pb-10 md:px-7 md:py-5">
        {/* Con una sola pantalla no hay a donde ir: basta con su nombre. */}
        <div className="mb-4">
          {items.length > 1 || (enSoporte && items.length === 1) ? <Pantallas items={items} activa={activa} /> : <p aria-hidden="true" className="text-xl font-semibold tracking-[-0.01em] text-slate-900">{title}</p>}
        </div>
        {children}
      </div>
    </main>
  )
}
