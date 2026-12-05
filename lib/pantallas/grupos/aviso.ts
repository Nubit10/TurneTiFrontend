/**
 * El AVISO del panel de televisores: los medicos que no salen en ningun
 * televisor de grupo. Pura: la misma regla del televisor (`visibilidad.ts`),
 * preguntada por medico en vez de por casilla.
 *
 * Quien la llama decide que grupos cuentan (los activos con televisores) y que
 * medicos se revisan.
 */
import type { CoberturaDeServicio } from './repository'
import { medicoVisibleEnGrupo, prepararCobertura, type VigentesPorMedico } from './visibilidad'

export interface MedicoDelAviso {
  id: string
  nombre: string
  servicioId: string
}

export interface DatosDelAviso<M extends MedicoDelAviso> {
  coberturas: CoberturaDeServicio[][]
  medicos: readonly M[]
  vigentes: VigentesPorMedico
}

export function medicosFueraDeLosTelevisores<M extends MedicoDelAviso>(datos: DatosDelAviso<M>): M[] {
  const preparadas = datos.coberturas.map(prepararCobertura)
  const sale = (medico: M) =>
    preparadas.some((cobertura) => medicoVisibleEnGrupo(cobertura, { servicioId: medico.servicioId, profesionalId: medico.id }, datos.vigentes))
  return datos.medicos.filter((medico) => !sale(medico))
}
