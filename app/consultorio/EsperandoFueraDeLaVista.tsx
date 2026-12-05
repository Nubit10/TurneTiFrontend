'use client'

/**
 * Los pacientes en espera que el filtro del doctor ("atendidos") dejo fuera.
 * Van ARRIBA: son los que puede llamar, y el recien llegado no puede quedar
 * escondido detras de un filtro viejo (ver `enEsperaFueraDeLaVista`). Con
 * texto en el buscador no sale: ahi se ven solo los que coinciden. "Ver
 * todos" quita el filtro.
 */
import { Bell } from '@phosphor-icons/react/dist/ssr'
import type { DespliegueDeFila } from '@/lib/consultorio/vista-agenda'
import type { ItemAgendaProfesional } from '@/lib/turnos/types'
import { FilaDeAgenda, type AccionesDeLasFilas } from './FilaDeAgenda'

function titulo(cuantos: number): string {
  const quien = cuantos === 1 ? '1 paciente en espera' : `${cuantos} pacientes en espera`
  return `${quien} que el filtro no muestra`
}

export function EsperandoFueraDeLaVista({
  items,
  turnoActualId,
  sinCodigo,
  alVerTodos,
  acciones,
  despliegue,
}: {
  items: ItemAgendaProfesional[]
  turnoActualId: string | null
  sinCodigo: boolean
  alVerTodos: () => void
  /** Las mismas que la lista de hoy; sin red o fuera de uso la fila no se toca. */
  acciones: AccionesDeLasFilas
  despliegue: DespliegueDeFila
}) {
  if (items.length === 0) return null
  return (
    <section aria-label="Pacientes en espera" aria-live="polite" className="mt-5 rounded-2xl bg-brand-50 p-3 ring-1 ring-brand-100">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-brand-800">
          <Bell size={16} weight="fill" aria-hidden="true" />
          {titulo(items.length)}
        </h3>
        <button type="button" onClick={alVerTodos} className="text-sm font-semibold text-brand-700 hover:underline">
          Ver todos
        </button>
      </div>
      <ol className="space-y-2">
        {items.map((item) => (
          <FilaDeAgenda
            key={item.citaId}
            item={item}
            actual={item.turnoId !== null && item.turnoId === turnoActualId}
            sinCodigo={sinCodigo}
            acciones={acciones}
            despliegue={despliegue}
          />
        ))}
      </ol>
    </section>
  )
}
