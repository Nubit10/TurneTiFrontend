/**
 * Marco de las paginas publicas de Turnetix (`/`, `/nosotros`, `/servicios`,
 * `/demo`, `/planes`, `/contacto`): tipografia,
 * cabecera con el menu y pie con los derechos.
 */
import { DM_Sans } from 'next/font/google'
import { Cabecera } from './Cabecera'

const dmSans = DM_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], display: 'swap' })

export function MarcoPublico({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${dmSans.className} flex min-h-[100dvh] flex-col bg-white text-inicio-tinta antialiased`}>
      <Cabecera />
      {/* El pie queda abajo aunque la pagina sea corta. */}
      <main className="flex-1">{children}</main>
      <footer className="border-t border-inicio-borde bg-white">
        <p className="mx-auto max-w-[1200px] px-5 py-5 text-center text-sm text-inicio-tinta-suave sm:px-8">
          © {new Date().getFullYear()} Turnetix · Todos los derechos reservados · by{' '}
          <span className="font-semibold text-inicio-tinta">Nubitech</span>
        </p>
      </footer>
    </div>
  )
}
