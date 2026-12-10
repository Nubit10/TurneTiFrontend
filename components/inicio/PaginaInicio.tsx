/**
 * Pagina de inicio publica de Turnetix (SPEC-06): la portada y la franja de
 * aliados (SPEC-10). Las demas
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
