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

/** Lo que se pone cuando no se sabe el nombre del negocio (ver `useNombreDelNegocio`). */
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
        alt="Logo de la institución"
        className="h-full w-full object-contain"
        fuente={fuente}
      />
    </span>
  )
}
