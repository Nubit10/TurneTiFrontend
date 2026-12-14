/**
 * Marca Turnetix — Medical Blue: la cruz de dos piezas azules y el nombre.
 *
 * Son las imagenes oficiales del logo (`public/img/turnetix-logo.png`, con el
 * nombre, y `public/img/turnetix-marca.png`, solo la cruz), con fondo
 * transparente. Se usan tal cual: no se redibujan en SVG.
 */
import Image from 'next/image'

/** Proporcion del logo completo (1471 x 332). */
const LOGO_ANCHO = 1471
const LOGO_ALTO = 332

/** Solo la cruz: para el menu plegado y las barras estrechas. */
export function MarcaTurnetix({ className = 'size-8' }: { className?: string }) {
  return (
    <Image
      src="/img/turnetix-marca.png"
      alt=""
      aria-hidden="true"
      width={256}
      height={256}
      className={`shrink-0 object-contain ${className}`}
    />
  )
}

/**
 * La cruz y el nombre. `alto` en pixeles: el ancho sale de la proporcion.
 * `fondo="oscuro"` usa la version con el nombre en blanco
 * (`turnetix-logo-oscuro.png`): el azul marino no se lee sobre fondo oscuro.
 */
export function LogoTurnetix({
  subtitulo,
  alto = 28,
  className = '',
  fondo = 'claro',
}: {
  subtitulo?: string
  alto?: number
  className?: string
  fondo?: 'claro' | 'oscuro'
}) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Image
        src={fondo === 'oscuro' ? '/img/turnetix-logo-oscuro.png' : '/img/turnetix-logo.png'}
        alt="Turnetix"
        width={LOGO_ANCHO}
        height={LOGO_ALTO}
        priority
        style={{ height: alto, width: Math.round((alto * LOGO_ANCHO) / LOGO_ALTO) }}
      />
      {subtitulo ? (
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{subtitulo}</span>
      ) : null}
    </span>
  )
}
