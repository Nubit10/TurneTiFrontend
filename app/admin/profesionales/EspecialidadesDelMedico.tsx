'use client'

/**
 * Las especialidades del medico en su ficha (Pediatria, Ginecologia...):
 * varias o ninguna, aparte de sus programas. Misma pantalla que los programas
 * (`CasillasDelCatalogo`).
 */

import CasillasDelCatalogo, { type PropsDeLasCasillas, type TextosDeLasCasillas } from './CasillasDelCatalogo'

const TEXTOS: TextosDeLasCasillas = {
  leyenda: 'Especialidades',
  genero: 'femenino',
  ayuda: 'Opcional. Un medico puede tener especialidades, programas, ambos o ninguno.',
  leyendo: 'Cargando las especialidades del medico...',
  fallo: 'No se pudieron leer sus especialidades. Si guardas ahora, no se cambian.',
}

export default function EspecialidadesDelMedico(props: PropsDeLasCasillas) {
  return <CasillasDelCatalogo textos={TEXTOS} {...props} />
}
