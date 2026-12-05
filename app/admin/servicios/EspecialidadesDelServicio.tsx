'use client'

/**
 * Las especialidades de un servicio (Pediatria, Ginecologia...). Son otra cosa
 * que los programas, pero se arman igual: aqui el catalogo, y se asignan en la
 * ficha de Profesionales. Una especialidad con medicos asociados no se borra.
 */

import type { Especialidad } from '@/lib/especialidades/repository'
import type { Servicio } from '@/lib/turnos/types'
import CatalogoDelServicio, { type TextosDelCatalogo } from './CatalogoDelServicio'

const TEXTOS: TextosDelCatalogo = {
  ruta: '/api/turnos/especialidades',
  titulo: 'Especialidades',
  descripcion: 'Por ejemplo Pediatria o Ginecologia. Se asignan a cada medico en Profesionales; un medico puede tener especialidades, programas, ambos o ninguno.',
  nuevo: 'Nueva especialidad',
  ejemplo: 'Pediatria',
  vacio: 'Este servicio aun no tiene especialidades.',
  creado: 'Especialidad creada',
  noCreado: 'No se pudo crear la especialidad',
  eliminado: 'Especialidad eliminada',
  noEliminado: 'No se pudo eliminar la especialidad',
  renombrado: 'Especialidad renombrada',
  activado: 'Especialidad activada',
  desactivado: 'Especialidad desactivada',
  noGuardado: 'No se pudo guardar la especialidad',
  avisoDeBorrado: 'Se borra del catalogo. Si algun medico la tiene asociada no se puede borrar: en ese caso desactivala.',
}

interface Props {
  servicio: Servicio
  especialidades: Especialidad[]
  /** Tras cada cambio: vuelve a pedir el catalogo de especialidades. */
  alCambiar: () => Promise<void>
}

export default function EspecialidadesDelServicio({ especialidades, ...resto }: Props) {
  return <CatalogoDelServicio elementos={especialidades} textos={TEXTOS} {...resto} />
}
