/**
 * Que puede hacer el doctor al TOCAR una fila de su lista (pedido del
 * hospital, nov. 2026): en vez de botones sueltos, toda fila con algo que
 * hacer se toca y despliega su panel. La comparten la lista de hoy y el
 * buscador, para que el mismo paciente responda igual en los dos sitios.
 *
 *   - En espera: "Llamar".
 *   - Sin confirmar (se cerro solo al pasar al siguiente): "Si vino", "No
 *     vino" y "Volver a llamar". Sin esto quedaba pegado en "Sin confirmar".
 *   - No se presento (quizas salio a comer y vuelve): volverlo a llamar.
 *   - Atendido a mano: volverlo a llamar, recordando que ya se atendio.
 *
 * Si se puede volver a llamar lo decide el servidor (`recuperable`, con el
 * limite de fin de jornada). Pasada la jornada la fila cerrada se sigue
 * tocando y dice por que ya no (`jornadaTerminoA`), en vez de callar.
 *
 * Puro: ni React ni red.
 */
import type { EstadoAgendaItem, ItemAgendaProfesional } from '@/lib/turnos/types'

export type AccionDeLaFila = 'llamar' | 'confirmar_atendido' | 'confirmar_ausente' | 'volver_a_llamar'

export interface PanelDeLaFila {
  acciones: AccionDeLaFila[]
  /** Lo que se le pregunta al doctor antes de las acciones, o null. */
  pregunta: string | null
  /** Por que falta una accion que el doctor esperaria (vencio el plazo para volver a llamar), o null. */
  aviso: string | null
}

/** Sin red o con el consultorio fuera de uso no se llama (ni se rellama). */
export interface ContextoDeLaFila {
  puedeLlamar: boolean
}

type ItemDeLaFila = Pick<ItemAgendaProfesional, 'estado' | 'turnoId' | 'cierreAutomatico' | 'recuperable' | 'jornadaTerminoA'>

type TipoDeFila = 'EN_ESPERA' | 'SIN_CONFIRMAR' | 'AUSENTE' | 'ATENDIDO'

const TIPO_POR_ESTADO: Partial<Record<EstadoAgendaItem, TipoDeFila>> = {
  EN_ESPERA: 'EN_ESPERA',
  AUSENTE: 'AUSENTE',
}

function tipoDeFila(item: ItemDeLaFila): TipoDeFila | null {
  if (!item.turnoId) return null
  if (item.estado === 'ATENDIDA') return item.cierreAutomatico ? 'SIN_CONFIRMAR' : 'ATENDIDO'
  return TIPO_POR_ESTADO[item.estado] ?? null
}

function rellamar(item: ItemDeLaFila, contexto: ContextoDeLaFila): AccionDeLaFila[] {
  return item.recuperable && contexto.puedeLlamar ? ['volver_a_llamar'] : []
}

function avisoDeJornada(item: ItemDeLaFila): string | null {
  return item.jornadaTerminoA ? `El plazo para volver a llamar terminó a las ${item.jornadaTerminoA}.` : null
}

/** Un cerrado que solo se puede volver a llamar: la pregunta sale solo si se ofrece. */
function panelDeRellamado(pregunta: string) {
  return (item: ItemDeLaFila, contexto: ContextoDeLaFila): PanelDeLaFila => {
    const acciones = rellamar(item, contexto)
    return { acciones, pregunta: acciones.length > 0 ? pregunta : null, aviso: avisoDeJornada(item) }
  }
}

/** Un tipo de fila nuevo es una linea aqui. */
const PANEL: Record<TipoDeFila, (item: ItemDeLaFila, contexto: ContextoDeLaFila) => PanelDeLaFila> = {
  EN_ESPERA: (_item, contexto) => ({ acciones: contexto.puedeLlamar ? ['llamar'] : [], pregunta: null, aviso: null }),
  SIN_CONFIRMAR: (item, contexto) => ({
    acciones: ['confirmar_atendido', 'confirmar_ausente', ...rellamar(item, contexto)],
    pregunta: '¿El paciente entró a la consulta?',
    aviso: avisoDeJornada(item),
  }),
  AUSENTE: panelDeRellamado('¿Quieres volverlo a llamar?'),
  ATENDIDO: panelDeRellamado('Ya lo atendiste. ¿Quieres volver a llamarlo?'),
}

/** El panel de la fila, o null si la fila no se toca (no hay nada que hacer ni que explicar). */
export function accionesDeLaFila(item: ItemDeLaFila, contexto: ContextoDeLaFila): PanelDeLaFila | null {
  const tipo = tipoDeFila(item)
  if (!tipo) return null
  const panel = PANEL[tipo](item, contexto)
  return panel.acciones.length > 0 || panel.aviso ? panel : null
}
