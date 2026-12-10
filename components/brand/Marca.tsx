/**
 * Marca del sistema.
 *
 * El logo institucional lo puede cambiar el administrador en Ajustes (lo
 * guarda el Backend en Cloudinary, SPEC-29; ver `LogoInstitucional`). El de `public/img/` sigue siendo el
 * de partida y el respaldo: el sistema debe seguir viendose bien aunque la
 * sede se quede sin internet.
 *
 * El logo del hospital es un circulo con fondo blanco y SU PROPIO ARO con el
 * nombre escrito: se muestra recortado en circulo y SIN MARCOS ALREDEDOR. Cada
 * aro o disco de mas le restaba espacio, y las letras del aro dejaban de leerse.
 * Por lo mismo va grande en todas partes: por debajo de unos 60 px el nombre
 * escrito en el aro ya no se lee.
 */
import LogoInstitucional from './LogoInstitucional'
import type { FuenteDelLogo } from './useLogoDelNegocio'

/**
 * El nombre institucional, partido en sus dos lineas naturales.
 *
 * La barra lateral lo muestra en dos renglones ("ESE Hospital" encima y la sede
 * debajo, mas grande), que es como se lee el nombre de verdad. Se parte aqui, y
 * no en la barra, para que el nombre completo siga teniendo UNA sola fuente en
 * vez de dos que se desincronicen el dia que cambie.
 */
export const NOMBRE_ENTIDAD = 'ESE Hospital'
export const NOMBRE_SEDE = 'San Rafael de Chinu'
export const NOMBRE_INSTITUCION = `${NOMBRE_ENTIDAD} ${NOMBRE_SEDE}`
export const NOMBRE_SISTEMA = 'Sistema de Turnos'
/** Lema institucional. Acompana a la marca donde hay sitio para el. */
export const LEMA_INSTITUCION = 'Tu salud es nuestra prioridad'

type IsotipoProps = {
  /** En pixeles, o una medida CSS ("4rem") para que escale con la pantalla del televisor. */
  size?: number | string
  className?: string
  /** De donde sale el logo (SPEC-29); sin ella, la del contexto (el personal). */
  fuente?: FuenteDelLogo
}

export function Isotipo({ size = 40, className, fuente }: IsotipoProps) {
  return (
    <span
      className={`inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-white ${className ?? ''}`}
      style={{ width: size, height: size }}
    >
      <LogoInstitucional
        alt={NOMBRE_INSTITUCION}
        className="h-full w-full object-contain"
        fuente={fuente}
      />
    </span>
  )
}

type LogotipoProps = {
  /** `claro` para fondos oscuros (barra lateral), `oscuro` para fondos claros. */
  tono?: 'claro' | 'oscuro'
  compacto?: boolean
  /**
   * Que nombre manda en la marca.
   *
   * `sistema` (el de siempre) pone arriba "Sistema de Turnos". `institucion`
   * pone arriba el nombre del hospital y anade el lema: es lo que va en la
   * cabecera de la barra lateral, donde a quien trabaja no hay que recordarle
   * en que sistema esta —lleva el dia entero dentro— sino dejarle ver de un
   * vistazo de que hospital es la pantalla que tiene delante.
   */
  variante?: 'sistema' | 'institucion'
  className?: string
}

export function Logotipo({
  tono = 'oscuro',
  compacto = false,
  variante = 'sistema',
  className,
}: LogotipoProps) {
  const claro = tono === 'claro'

  if (variante === 'institucion') {
    // El logo ARRIBA Y GRANDE, el nombre debajo: al lado del texto cabia en
    // 44 px y las letras de su aro no se leian.
    return (
      <span className={`flex min-w-0 flex-col items-center gap-3 text-center ${className ?? ''}`}>
        <Isotipo size={compacto ? 92 : 100} className="shadow-[0_6px_20px_rgba(0,0,0,.28)]" />
        <span className="min-w-0 max-w-full">
          <span
            className={`block truncate text-[11px] font-semibold leading-tight tracking-[0.01em] ${
              claro ? 'text-white/75' : 'text-slate-500'
            }`}
          >
            {NOMBRE_ENTIDAD}
          </span>
          <span
            className={`block truncate font-black leading-tight tracking-[-0.02em] ${
              compacto ? 'text-sm' : 'text-[15px]'
            } ${claro ? 'text-white' : 'text-slate-900'}`}
          >
            {NOMBRE_SEDE}
          </span>
          <span
            className={`block truncate text-[10px] font-medium leading-tight ${
              claro ? 'text-brand-300/80' : 'text-slate-400'
            }`}
          >
            {LEMA_INSTITUCION}
          </span>
        </span>
      </span>
    )
  }

  return (
    <span className={`flex min-w-0 items-center gap-3 ${className ?? ''}`}>
      <Isotipo size={compacto ? 36 : 44} />
      <span className="min-w-0">
        <span
          className={`block truncate font-black leading-tight tracking-[-0.02em] ${
            compacto ? 'text-sm' : 'text-base'
          } ${claro ? 'text-white' : 'text-slate-900'}`}
        >
          {NOMBRE_SISTEMA}
        </span>
        <span
          className={`block truncate text-[11px] font-semibold leading-tight ${
            claro ? 'text-white/75' : 'text-slate-500'
          }`}
        >
          {NOMBRE_INSTITUCION}
        </span>
      </span>
    </span>
  )
}
