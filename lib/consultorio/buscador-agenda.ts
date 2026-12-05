/**
 * El buscador de pacientes de la pantalla del doctor.
 *
 * Filtra la agenda que la pantalla YA tiene cargada: no pide nada al servidor,
 * asi que no hay endpoint nuevo ni otra puerta a los datos del paciente. Busca
 * por nombre (sin distinguir tildes ni mayusculas) y por documento (escrito con
 * o sin puntos), y devuelve los resultados agrupados por lo que el doctor puede
 * hacer con cada uno, en el mismo orden que la lista.
 */
import { grupoDeAgenda, ORDEN_DE_GRUPOS, type GrupoDeAgenda } from '@/lib/turnos/agenda-profesional'
import { normalizarTexto } from '@/lib/turnos/columnas-cartelera'
import { normalizarDocumento } from '@/lib/turnos/documento'
import type { ItemAgendaProfesional } from '@/lib/turnos/types'

export interface GrupoDeResultados {
  grupo: GrupoDeAgenda
  items: ItemAgendaProfesional[]
}

export function buscarEnAgenda(agenda: readonly ItemAgendaProfesional[], texto: string): GrupoDeResultados[] {
  const buscado = texto.trim()
  if (!buscado) return []
  const coincide = coincidenciaCon(buscado)
  return agruparPorGrupo(agenda.filter(coincide))
}

/** Si el paciente sale en los resultados de ese texto (ya recortado). */
export function coincidenciaCon(buscado: string) {
  const nombre = normalizarTexto(buscado)
  const documento = normalizarDocumento(buscado)
  return (item: ItemAgendaProfesional) =>
    normalizarTexto(item.nombrePaciente).includes(nombre) ||
    (documento.length > 0 && normalizarDocumento(item.documentoPaciente).includes(documento))
}

function agruparPorGrupo(encontrados: ItemAgendaProfesional[]): GrupoDeResultados[] {
  return ORDEN_DE_GRUPOS.map((grupo) => ({ grupo, items: encontrados.filter((item) => grupoDeAgenda(item) === grupo) })).filter(
    (resultado) => resultado.items.length > 0,
  )
}
