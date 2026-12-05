'use client'

/**
 * Los programas del medico en su ficha (PYM, Cronicos...): varios o ninguno.
 * Ninguno = consulta general de su servicio. La pantalla es la de
 * `CasillasDelCatalogo`, compartida con las especialidades.
 */

import CasillasDelCatalogo, { type PropsDeLasCasillas, type TextosDeLasCasillas } from './CasillasDelCatalogo'

const TEXTOS: TextosDeLasCasillas = {
  leyenda: 'Programas',
  genero: 'masculino',
  ayuda: 'Opcional. Sin programa atiende consulta general de su servicio.',
  leyendo: 'Cargando los programas del medico...',
  fallo: 'No se pudieron leer sus programas. Si guardas ahora, no se cambian.',
}

export default function ProgramasDelMedico(props: PropsDeLasCasillas) {
  return <CasillasDelCatalogo textos={TEXTOS} {...props} />
}
