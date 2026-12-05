/**
 * Lo que el doctor deja ver de su lista: el filtro ("en espera", "atendidos")
 * y el texto del buscador.
 *
 * CON EL FILTRO, LOS QUE ESPERAN NO SE ESCONDEN. La vista es de la pantalla y
 * las recargas no la borran: con "atendidos" apretado, el paciente que acababa
 * de registrar su llegada entraba al contador pero no a la lista, y el doctor
 * creia que no habia llegado. `enEsperaFueraDeLaVista` dice quienes de los que
 * puede llamar quedaron fuera, para mostrarlos aparte.
 *
 * CON TEXTO ESCRITO salen SOLO los que coinciden (pedido del hospital, nov.
 * 2026): el bloque aparte tapaba lo que el doctor estaba buscando.
 *
 * Y la vista vuelve a "todos" en cuanto cambia el paciente en atencion (el
 * doctor llamo a otro o cerro al que tenia): la busqueda era para ese momento.
 *
 * UNA SOLA FILA DESPLEGADA A LA VEZ, entre las tres listas (hoy, buscador y
 * los que esperan fuera): con dos paneles abiertos el doctor puede tocar el
 * que no era. Buscar, filtrar o cambiar de paciente en atencion la pliega.
 */
import { grupoDeAgenda, type GrupoDeAgenda } from '@/lib/turnos/agenda-profesional'
import type { ItemAgendaProfesional } from '@/lib/turnos/types'

export type FiltroDeAgenda = 'todos' | 'espera' | 'atendidos'

export interface VistaDeAgenda {
  filtro: FiltroDeAgenda
  busqueda: string
  /** El paciente en atencion cuando se armo la vista. */
  turnoActualId: string | null
  /** La cita cuya fila tiene su panel desplegado (ninguna: null). */
  desplegada: string | null
}

export const VISTA_COMPLETA: VistaDeAgenda = { filtro: 'todos', busqueda: '', turnoActualId: null, desplegada: null }

type Criterio = (item: ItemAgendaProfesional) => boolean

/** Que deja ver cada filtro. */
export const DEJA_VER: Record<FiltroDeAgenda, Criterio> = {
  todos: () => true,
  espera: (item) => item.estado === 'EN_ESPERA',
  // Solo los que el doctor dio por atendidos: el pasado con "Siguiente" va en pendientes.
  atendidos: (item) => grupoDeAgenda(item) === 'ATENDIDO',
}

/**
 * La lista partida alrededor del bloque "Pendientes de confirmar": arriba lo
 * que esta en curso, el bloque, y abajo lo cerrado. Cada parte conserva el
 * orden de la agenda.
 */
export interface ListaPartida {
  arriba: ItemAgendaProfesional[]
  pendientes: ItemAgendaProfesional[]
  abajo: ItemAgendaProfesional[]
}

const PARTE_DEL_GRUPO: Record<GrupoDeAgenda, keyof ListaPartida> = {
  EN_ATENCION: 'arriba',
  EN_ESPERA: 'arriba',
  SIN_RESPUESTA: 'pendientes',
  ATENDIDO: 'abajo',
  NO_HA_LLEGADO: 'abajo',
}

export function partirLaLista(items: readonly ItemAgendaProfesional[]): ListaPartida {
  const partes: ListaPartida = { arriba: [], pendientes: [], abajo: [] }
  for (const item of items) partes[PARTE_DEL_GRUPO[grupoDeAgenda(item)]].push(item)
  return partes
}

/** Con texto escrito no hay nadie "fuera": salen solo los que coinciden. */
export function enEsperaFueraDeLaVista(
  agenda: readonly ItemAgendaProfesional[],
  vista: Pick<VistaDeAgenda, 'filtro' | 'busqueda'>,
): ItemAgendaProfesional[] {
  if (vista.busqueda.trim()) return []
  const seVe = DEJA_VER[vista.filtro]
  return agenda.filter((item) => item.estado === 'EN_ESPERA' && !seVe(item))
}

export function vistaTrasCambioDeTurno(vista: VistaDeAgenda, turnoActualId: string | null): VistaDeAgenda {
  if (vista.turnoActualId === turnoActualId) return vista
  return { ...VISTA_COMPLETA, turnoActualId }
}

export function alternarDesplegada(vista: VistaDeAgenda, citaId: string): VistaDeAgenda {
  return { ...vista, desplegada: vista.desplegada === citaId ? null : citaId }
}

export function conFiltro(vista: VistaDeAgenda, filtro: FiltroDeAgenda): VistaDeAgenda {
  return { ...vista, filtro, desplegada: null }
}

export function conBusqueda(vista: VistaDeAgenda, busqueda: string): VistaDeAgenda {
  return { ...vista, busqueda, desplegada: null }
}

/** Lo que las listas necesitan para desplegar una sola fila a la vez. */
export interface DespliegueDeFila {
  citaId: string | null
  alternar: (citaId: string) => void
}
