/**
 * Pagina de inicio publica de Turnetix (SPEC-06): solo la portada. Las demas
 * secciones del menu son paginas propias (`/nosotros`, `/servicios`, `/demo`,
 * `/planes`, `/contacto`).
 */
import { MarcoPublico } from './MarcoPublico'
import { SeccionInicio } from './SeccionInicio'

export function PaginaInicio() {
  return (
    <MarcoPublico>
      <SeccionInicio />
    </MarcoPublico>
  )
}
