/**
 * Armazon del inicio de sesion con la marca Turnetix: formulario a la
 * izquierda y, en pantallas grandes, la foto de la sala de espera a la
 * derecha (`public/img/login-sala.webp`, que ya trae el lema dentro).
 *
 * Colores y tipografia (DM Sans) propios de esta pantalla, tomados del diseño
 * de referencia de Turnetix, en la paleta Medical Blue.
 */
import { DM_Sans } from 'next/font/google'
import Image from 'next/image'
import { LogoTurnetix } from '@/components/brand/Turnetix'

const dmSans = DM_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'], display: 'swap' })

/** Paleta de la pantalla de ingreso: Turnetix — Medical Blue. */
export const COLORES_INGRESO = {
  primario: '#2563eb',
  primarioOscuro: '#1d4ed8',
  primarioClaro: '#3b82f6',
  fondoSuave: '#eff6ff',
  tinta: '#0f172a',
  tintaSuave: '#475569',
  borde: '#cbd5e1',
  lienzo: '#ffffff',
} as const

export function FieldIcon({ children }: { children: React.ReactNode }) {
  return (
    <span className="pointer-events-none absolute left-[18px] top-1/2 -translate-y-1/2" style={{ color: COLORES_INGRESO.tinta }}>
      {children}
    </span>
  )
}

/** El logo oficial, en grande para la pantalla de ingreso. */
export function MarcaTurnetix() {
  return <LogoTurnetix alto={38} />
}

export function AuthShell({
  cabecera,
  pie,
  children,
}: {
  cabecera: React.ReactNode
  pie: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <main
      className={`${dmSans.className} min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden`}
      style={{ backgroundColor: '#f8fafc', color: COLORES_INGRESO.tinta }}
    >
      <div className="grid min-h-[100dvh] w-full lg:h-[100dvh] lg:grid-cols-[minmax(420px,2fr)_3fr]">
        <section className="flex min-h-[100dvh] flex-col px-6 py-7 sm:px-10 lg:h-[100dvh] lg:overflow-y-auto">
          <header className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">{cabecera}</header>
          <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">{children}</div>
          <footer className="mx-auto w-full max-w-[400px] text-xs">{pie}</footer>
        </section>

        <aside className="relative hidden overflow-hidden lg:block">
          <Image
            src="/img/login-sala.webp"
            alt="Cada paciente, su turno, su consultorio. Una espera más clara y organizada. Sala de espera Turnetix con pantalla de pacientes y consultorios."
            fill
            priority
            sizes="60vw"
            unoptimized
            className="object-cover object-left-top"
          />
        </aside>
      </div>
    </main>
  )
}
