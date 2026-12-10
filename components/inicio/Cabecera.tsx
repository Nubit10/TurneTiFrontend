'use client'

/**
 * Cabecera fija de las paginas publicas: logo, enlaces del menu (se marca la
 * pagina abierta) e "Iniciar sesion". En celular los enlaces se pliegan en un
 * menu que se cierra al cambiar de pagina.
 *
 * Efecto de agentsapp.ar (pedido del dueño, 8-dic-2026): arriba de todo la
 * cabecera es transparente y a todo lo ancho; al bajar se despega del borde y
 * se vuelve una pildora blanca flotante, mas angosta, con desenfoque y sombra.
 * Solo cambian ancho, fondo, sombra y posicion, con una transicion suave que
 * se apaga con "reducir movimiento".
 */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { List, X } from '@phosphor-icons/react'
import { LogoTurnetix } from '@/components/brand/Turnetix'
import { SECCIONES } from './piezas'

/** Pixeles bajados a partir de los cuales la cabecera flota. */
const UMBRAL_FLOTANTE = 40

function useBajoElUmbral() {
  const [flota, setFlota] = useState(false)
  useEffect(() => {
    const revisar = () => setFlota(window.scrollY > UMBRAL_FLOTANTE)
    revisar()
    window.addEventListener('scroll', revisar, { passive: true })
    return () => window.removeEventListener('scroll', revisar)
  }, [])
  return flota
}

export function Cabecera() {
  const ruta = usePathname()
  const [abierto, setAbierto] = useState(false)
  const flota = useBajoElUmbral()
  const esActiva = (href: string) => (href === '/' ? ruta === '/' : ruta.startsWith(href))
  // Con el menu de celular abierto la pildora se ve aunque no se haya bajado.
  const pildora = flota || abierto

  return (
    <header className="sticky top-0 z-40 px-3 sm:px-4">
      <div
        className={`mx-auto transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          pildora
            ? 'translate-y-3 max-w-[1100px] rounded-[28px] border border-white/70 bg-white/85 shadow-[0_8px_32px_-12px_rgba(24,23,53,0.25),0_0_0_1px_rgba(24,23,53,0.04)] backdrop-blur-md'
            : 'translate-y-0 max-w-[1240px] rounded-[28px] border border-transparent bg-transparent'
        }`}
      >
        <div className="flex h-[68px] items-center justify-between gap-3 pl-5 pr-2.5 sm:gap-6 sm:pl-6">
          <Link href="/" aria-label="Turnetix, ir al inicio" onClick={() => setAbierto(false)}>
            <LogoTurnetix alto={34} className="[&_img]:!h-7 sm:[&_img]:!h-[32px] [&_img]:!w-auto" />
          </Link>

          <nav aria-label="Páginas" className="hidden lg:block">
            <ul className="flex items-center gap-1">
              {SECCIONES.map((s) => (
                <li key={s.id}>
                  <Link
                    href={s.href}
                    aria-current={esActiva(s.href) ? 'page' : undefined}
                    className={`block whitespace-nowrap rounded-full px-4 py-2 text-[15px] font-medium transition-colors ${
                      esActiva(s.href)
                        ? 'bg-inicio-azul-suave text-inicio-azul'
                        : 'text-inicio-tinta-suave hover:bg-inicio-tinta/5 hover:text-inicio-tinta'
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
              className="whitespace-nowrap rounded-[18px] bg-inicio-azul px-4 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(5,89,244,0.7)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-inicio-azul-hover motion-reduce:hover:translate-y-0 sm:px-6 sm:py-3 sm:text-[15px]"
            >
              Iniciar sesión
            </Link>
            <button
              type="button"
              className="grid size-11 place-items-center rounded-full text-inicio-tinta hover:bg-inicio-azul-suave lg:hidden"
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
          <nav id="menu-inicio" aria-label="Páginas" className="border-t border-inicio-borde/70 lg:hidden">
            <ul className="px-3 py-2">
              {SECCIONES.map((s) => (
                <li key={s.id}>
                  <Link
                    href={s.href}
                    onClick={() => setAbierto(false)}
                    aria-current={esActiva(s.href) ? 'page' : undefined}
                    className={`block rounded-2xl px-3 py-3 text-base ${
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
      </div>
    </header>
  )
}
