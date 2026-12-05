'use client'

/**
 * Los programas de un servicio (PYM, Cronicos, Ruta materna...). El programa
 * es del MEDICO: aqui solo se arma el catalogo; se asigna en la ficha de
 * Profesionales. Borrar solo se puede si ningun medico ni televisor lo usa.
 * La pantalla es la de `CatalogoDelServicio`, compartida con especialidades.
 */

import type { Programa } from '@/lib/programas/repository'
import type { Servicio } from '@/lib/turnos/types'
import CatalogoDelServicio, { type TextosDelCatalogo } from './CatalogoDelServicio'

const TEXTOS: TextosDelCatalogo = {
  ruta: '/api/turnos/programas',
  titulo: 'Programas',
  descripcion: 'Por ejemplo PYM, Cronicos o Ruta materna. Se asignan a cada medico en Profesionales; el medico sin programa atiende consulta general.',
  nuevo: 'Nuevo programa',
  ejemplo: 'PYM',
  vacio: 'Este servicio aun no tiene programas.',
  creado: 'Programa creado',
  noCreado: 'No se pudo crear el programa',
  eliminado: 'Programa eliminado',
  noEliminado: 'No se pudo eliminar el programa',
  renombrado: 'Programa renombrado',
  activado: 'Programa activado',
  desactivado: 'Programa desactivado',
  noGuardado: 'No se pudo guardar el programa',
  avisoDeBorrado: 'Se borra del catalogo. Si algun medico lo tiene asociado o lo usa un televisor no se puede borrar: en ese caso desactivalo.',
}

interface Props {
  servicio: Servicio
  programas: Programa[]
  /** Tras cada cambio: vuelve a pedir el catalogo de programas. */
  alCambiar: () => Promise<void>
}

export default function ProgramasDelServicio({ programas, ...resto }: Props) {
  return <CatalogoDelServicio elementos={programas} textos={TEXTOS} {...resto} />
}
