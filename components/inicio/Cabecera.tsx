'use client'

/**
 * Cabecera fija de las paginas publicas: logo, enlaces del menu (se marca la
 * pagina abierta) e "Iniciar sesion". En celular los enlaces se pliegan en un
 * menu que se cierra al cambiar de pagina.
 */
import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { List, X } from '@phosphor-icons/react'
import { LogoTurnetix } from '@/components/brand/Turnetix'
import { SECCIONES } from './piezas'

export function Cabecera() {
  const ruta = usePathname()
  const [abierto, setAbierto] = useState(false)
  const esActiva = (href: string) => (href === '/' ? ruta === '/' : ruta.startsWith(href))

  return (
    <header className="sticky top-0 z-40 border-b border-inicio-borde/70 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] max-w-[1200px] items-center justify-between gap-3 px-4 sm:gap-6 sm:px-8">
        <Link href="/" aria-label="Turnetix, ir al inicio" onClick={() => setAbierto(false)}>
          <LogoTurnetix alto={34} className="[&_img]:!h-7 sm:[&_img]:!h-[34px] [&_img]:!w-auto" />
        </Link>

        <nav aria-label="Páginas" className="hidden h-full lg:block">
          <ul className="flex h-full items-stretch gap-1 xl:gap-4">
            {SECCIONES.map((s) => (
              <li key={s.id} className="flex">
                <Link
                  href={s.href}
                  aria-current={esActiva(s.href) ? 'page' : undefined}
                  className={`relative flex items-center whitespace-nowrap px-3 text-[15px] transition-colors after:absolute after:inset-x-1 after:bottom-0 after:h-[3px] after:rounded-full after:bg-inicio-azul after:transition-transform after:duration-200 ${
                    esActiva(s.href)
                      ? 'font-semibold text-inicio-azul after:scale-x-100'
                      : 'text-inicio-tinta-suave after:scale-x-0 hover:text-inicio-tinta'
                  }`}
                >
                  {s.texto}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/auth/redirect"
            className="whitespace-nowrap rounded-xl bg-inicio-azul px-4 py-2.5 text-sm sm:px-5 sm:text-[15px] font-semibold text-white shadow-[0_8px_20px_-8px_rgba(5,89,244,0.7)] transition-colors hover:bg-inicio-azul-hover"
          >
            Iniciar sesión
          </Link>
          <button
            type="button"
            className="grid size-11 place-items-center rounded-xl text-inicio-tinta hover:bg-inicio-azul-suave lg:hidden"
            aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={abierto}
            aria-controls="menu-inicio"
            onClick={() => setAbierto((v) => !v)}
          >
            {abierto ? <X size={24} /> : <List size={24} />}
          </button>
        </div>
      </div>

      {abierto ? (
        <nav id="menu-inicio" aria-label="Páginas" className="border-t border-inicio-borde bg-white lg:hidden">
          <ul className="mx-auto max-w-[1200px] px-5 py-2">
            {SECCIONES.map((s) => (
              <li key={s.id}>
                <Link
                  href={s.href}
                  onClick={() => setAbierto(false)}
                  aria-current={esActiva(s.href) ? 'page' : undefined}
                  className={`block rounded-lg px-3 py-3 text-base ${
                    esActiva(s.href) ? 'bg-inicio-azul-suave font-semibold text-inicio-azul' : 'text-inicio-tinta'
                  }`}
                >
                  {s.texto}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </header>
  )
}
