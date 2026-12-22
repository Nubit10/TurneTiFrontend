'use client'

/**
 * Los programas del medico en su ficha (PYM, Cronicos...): varios o ninguno.
 * Ninguno = consulta general de su servicio. La pantalla es la de
 * `CasillasDelCatalogo`, compartida con las especialidades.
 */

import { ClipboardText } from '@phosphor-icons/react/dist/ssr'
import CasillasDelCatalogo, { type PropsDeLasCasillas, type TextosDeLasCasillas } from './CasillasDelCatalogo'

const TEXTOS: TextosDeLasCasillas = {
  leyenda: 'Programas',
  genero: 'masculino',
  icono: ClipboardText,
  sinMarcar: 'consulta general',
  buscar: 'Buscar programa',
  leyendo: 'Cargando los programas...',
  fallo: 'No se pudieron leer sus programas. Si guardas ahora, no se cambian.',
}

export default function ProgramasDelMedico(props: PropsDeLasCasillas) {
  return <CasillasDelCatalogo textos={TEXTOS} {...props} />
}
