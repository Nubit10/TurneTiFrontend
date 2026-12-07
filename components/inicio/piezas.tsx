/**
 * Piezas comunes de la pagina de inicio (SPEC-06): etiqueta, titulo con la
 * parte azul, y la tarjeta "Turnos del dia" que aparece en el portatil y en
 * Servicios. Todo dibujado en HTML: no son capturas.
 */
import Image from 'next/image'

/**
 * Paginas publicas, en el orden del menu. Cada una es su propia ruta: el
 * visitante entra a cada pagina en vez de bajar por una sola larga.
 */
export const SECCIONES = [
  { id: 'inicio', texto: 'Inicio', href: '/' },
  { id: 'nosotros', texto: 'Sobre nosotros', href: '/nosotros' },
  { id: 'servicios', texto: 'Servicios', href: '/servicios' },
  { id: 'demo', texto: 'Demo', href: '/demo' },
  { id: 'planes', texto: 'Planes', href: '/planes' },
  { id: 'contacto', texto: 'Contáctanos', href: '/contacto' },
] as const

/** Contacto de Turnetix (Nubitech). */
export const CONTACTO = {
  whatsappVisible: '+57 320 568 5222',
  whatsappEnlace: `https://wa.me/573205685222?text=${encodeURIComponent('Hola, quiero conocer Turnetix para mi institución.')}`,
  correo: 'nubitechsoluciones@gmail.com',
  /**
   * Abre la ventana de "Redactar" de Gmail con el destinatario y el asunto
   * puestos. Un `mailto:` no abre nada en un equipo sin programa de correo
   * (lo normal en Windows), y el visitante creia que el enlace no servia.
   */
  correoEnlace: `https://mail.google.com/mail/?view=cm&fs=1&to=nubitechsoluciones@gmail.com&su=${encodeURIComponent('Quiero conocer Turnetix')}&body=${encodeURIComponent('Hola, quiero conocer Turnetix para mi institución.')}`,
} as const

export function Etiqueta({ children, mayusculas = false }: { children: React.ReactNode; mayusculas?: boolean }) {
  return (
    <span
      className={`inline-flex rounded-full bg-inicio-azul-suave px-3.5 py-1.5 text-sm font-semibold text-inicio-azul ${
        mayusculas ? 'uppercase tracking-wide text-xs' : ''
      }`}
    >
      {children}
    </span>
  )
}

/** Titulo de seccion: `texto` en tinta y `resaltado` en azul. */
export function Titulo({
  texto,
  resaltado,
  como: Etiqueta = 'h2',
  className = '',
}: {
  texto: string
  resaltado?: string
  como?: 'h1' | 'h2'
  className?: string
}) {
  return (
    <Etiqueta className={`font-extrabold tracking-[-0.035em] text-inicio-tinta ${className}`}>
      {texto}
      {resaltado ? <span className="text-inicio-azul"> {resaltado}</span> : null}
    </Etiqueta>
  )
}

export type EstadoTurno = 'atencion' | 'espera' | 'pendiente'

const ESTADOS: Record<EstadoTurno, { texto: string; clase: string }> = {
  atencion: { texto: 'En atención', clase: 'bg-[#dce9ff] text-[#0b3fae]' },
  espera: { texto: 'En espera', clase: 'bg-[#fdf0c4] text-[#6b4b00]' },
  pendiente: { texto: 'Pendiente', clase: 'bg-slate-100 text-slate-600' },
}

export const TURNOS_DE_EJEMPLO: { nombre: string; estado: EstadoTurno }[] = [
  { nombre: 'María José Pérez', estado: 'atencion' },
  { nombre: 'Carlos Andrés Díaz', estado: 'espera' },
  { nombre: 'Luisa Fernanda Ruiz', estado: 'pendiente' },
]

export function EstadoChip({ estado, className = '' }: { estado: EstadoTurno; className?: string }) {
  const { texto, clase } = ESTADOS[estado]
  return <span className={`whitespace-nowrap rounded-md px-2 py-0.5 font-semibold ${clase} ${className}`}>{texto}</span>
}

/** Logo pequeño para las pantallas dibujadas. */
export function LogoMini({ alto = 16 }: { alto?: number }) {
  return (
    <Image
      src="/img/turnetix-logo.png"
      alt=""
      aria-hidden="true"
      width={1471}
      height={332}
      style={{ height: alto, width: Math.round((alto * 1471) / 332) }}
    />
  )
}

/** Tarjeta "Turnos del dia" con marco oscuro, como un monitor pequeño. */
export function TarjetaTurnosDelDia() {
  return (
    <div className="w-full max-w-[340px] rounded-2xl border-[3px] border-[#11131f] bg-white p-3 shadow-[0_18px_40px_-18px_rgba(5,89,244,0.45)]">
      <div className="flex items-center justify-between rounded-lg bg-gradient-to-r from-[#f3f7ff] to-[#e8f0ff] px-2 py-1.5">
        <LogoMini alto={15} />
        <span className="h-3 w-16 rounded-full bg-white/80" />
      </div>
      <p className="mt-2 rounded-md bg-[#f6f8fc] px-2 py-1.5 text-sm font-semibold text-inicio-tinta">Turnos del día</p>
      <ul className="mt-1 divide-y divide-slate-100 text-[13px]">
        {TURNOS_DE_EJEMPLO.map((t) => (
          <li key={t.nombre} className="flex items-center justify-between gap-2 px-2 py-2">
            <span className="truncate text-inicio-tinta">{t.nombre}</span>
            <EstadoChip estado={t.estado} className="text-xs" />
          </li>
        ))}
      </ul>
    </div>
  )
}
