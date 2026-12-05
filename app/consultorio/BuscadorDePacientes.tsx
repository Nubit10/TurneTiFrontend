'use client'

/**
 * El buscador de pacientes del doctor: filtra la agenda que la pantalla ya
 * tiene (ver `buscarEnAgenda`), sin pedir nada al servidor. Los resultados van
 * agrupados por lo que el doctor puede hacer con cada paciente; "No ha llegado"
 * existe para que recepcion sepa que esa llegada nunca se registro.
 */
import { MagnifyingGlass } from '@phosphor-icons/react/dist/ssr'
import { Entrada } from '@/components/admin/Campos'
import { buscarEnAgenda } from '@/lib/consultorio/buscador-agenda'
import type { GrupoDeAgenda } from '@/lib/turnos/agenda-profesional'
import type { DespliegueDeFila } from '@/lib/consultorio/vista-agenda'
import type { ItemAgendaProfesional } from '@/lib/turnos/types'
import { FilaDeAgenda, type AccionesDeLasFilas } from './FilaDeAgenda'

const TITULO_DEL_GRUPO: Record<GrupoDeAgenda, string> = {
  EN_ATENCION: 'En atención',
  EN_ESPERA: 'En espera',
  SIN_RESPUESTA: 'Pendientes de confirmar',
  ATENDIDO: 'Atendido',
  NO_HA_LLEGADO: 'No ha llegado',
}

export function CampoDeBusqueda({ valor, alCambiar }: { valor: string; alCambiar: (valor: string) => void }) {
  return (
    <div className="relative mt-5">
      <MagnifyingGlass
        size={17}
        weight="bold"
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
      />
      <Entrada
        type="search"
        value={valor}
        onChange={(evento) => alCambiar(evento.target.value)}
        placeholder="Buscar paciente por nombre o documento"
        aria-label="Buscar paciente por nombre o documento"
        className="pl-9"
      />
    </div>
  )
}

export function ResultadosDeBusqueda({
  agenda,
  texto,
  turnoActualId,
  sinCodigo,
  acciones,
  despliegue,
}: {
  agenda: ItemAgendaProfesional[]
  texto: string
  turnoActualId: string | null
  sinCodigo: boolean
  /** Las mismas que la lista de hoy: el paciente responde igual en los dos sitios. */
  acciones: AccionesDeLasFilas
  despliegue: DespliegueDeFila
}) {
  const grupos = buscarEnAgenda(agenda, texto)
  if (grupos.length === 0) {
    return (
      <p className="mt-6 rounded-2xl bg-slate-50 px-5 py-6 text-center text-sm leading-6 text-slate-500">
        Ningun paciente de tu agenda de hoy coincide con “{texto.trim()}”.
      </p>
    )
  }
  return (
    <div className="mt-5 space-y-5" aria-live="polite">
      {grupos.map(({ grupo, items }) => (
        <section key={grupo} aria-label={TITULO_DEL_GRUPO[grupo]}>
          <h3 className="mb-2 text-[13px] font-medium text-slate-500">
            {TITULO_DEL_GRUPO[grupo]} ({items.length})
          </h3>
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
      ))}
    </div>
  )
}
