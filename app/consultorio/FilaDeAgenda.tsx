'use client'

/**
 * Un paciente de la lista del doctor: la hora de su cita (siempre), cuando
 * llego, su puesto en la fila y si llego tarde. Lo comparten la lista de hoy y
 * el buscador, para que el mismo paciente se vea igual en los dos sitios.
 *
 * TOCAR LA FILA (pedido del hospital, nov. 2026): toda fila con algo que hacer
 * se toca y despliega su panel, una sola a la vez. Que ofrece cada una lo
 * decide `accionesDeLaFila`; si se puede volver a llamar lo decide el servidor
 * (`recuperable`): la pantalla no repite ninguna regla.
 */
import { useId } from 'react'
import { ArrowClockwise, CheckCircle, Clock, Megaphone, UserMinus } from '@phosphor-icons/react/dist/ssr'
import type { Icon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { horaCorta } from '@/lib/api/cliente'
import { documentoLegible, iniciales } from '@/lib/consultorio/presentacion'
import { grupoDeAgenda } from '@/lib/turnos/agenda-profesional'
import type { DespliegueDeFila } from '@/lib/consultorio/vista-agenda'
import { cn } from '@/lib/ui'
import { aunNoEsSuHora } from '@/lib/turnos/llamado-de-la-fila'
import { accionesDeLaFila, type AccionDeLaFila, type PanelDeLaFila } from '@/lib/consultorio/acciones-de-la-fila'
import type { EstadoAgendaItem, ItemAgendaProfesional } from '@/lib/turnos/types'

type Tono = 'blue' | 'green' | 'amber' | 'red' | 'slate'

const ETIQUETA: Record<EstadoAgendaItem, { texto: string; tono: Tono }> = {
  PROGRAMADA: { texto: 'Aun no ha llegado', tono: 'slate' },
  EN_ESPERA: { texto: 'En espera', tono: 'blue' },
  LLAMADO: { texto: 'En atención', tono: 'amber' },
  EN_ATENCION: { texto: 'En atención', tono: 'amber' },
  ATENDIDA: { texto: 'Atendido', tono: 'green' },
  AUSENTE: { texto: 'No se presentó', tono: 'red' },
}

// Un turno que se cerro solo (al pasar al siguiente sin cerrar al anterior) no
// se puede ver igual que uno atendido de verdad: nadie confirmo que lo atendio.
const SIN_RESPUESTA = { texto: 'Sin confirmar', tono: 'slate' as const }
const SIN_RESPUESTA_FIN_DE_JORNADA = { texto: 'Sin confirmar · fin de jornada', tono: 'slate' as const }

function etiquetaDe(item: ItemAgendaProfesional) {
  if (item.estado === 'EN_ESPERA' && aunNoEsSuHora(item.horaCita, new Date().toISOString())) {
    return { texto: `Cita ${horaCorta(item.horaCita)} · aun no es su hora`, tono: 'slate' as const }
  }
  if (item.estado !== 'ATENDIDA' || !item.cierreAutomatico) return ETIQUETA[item.estado]
  return item.cierrePorFinDeJornada ? SIN_RESPUESTA_FIN_DE_JORNADA : SIN_RESPUESTA
}

/** Llegada, puesto y tardanza, en una linea corta bajo el nombre. */
function DatosDeLlegada({ item }: { item: ItemAgendaProfesional }) {
  if (!item.horaLlegada) return null
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
      <span className="tabular-nums">Llegó {horaCorta(item.horaLlegada)}</span>
      {item.puestoEnFila !== null ? (
        <span className="font-semibold tabular-nums text-brand-700">Puesto {item.puestoEnFila} en la fila</span>
      ) : null}
      {item.llegoTarde ? <Badge tone="amber">Llegó tarde</Badge> : null}
    </span>
  )
}

/** Cuando se le llamo por ultima vez y cuantas veces: lo que se mira antes de rellamar. */
function DatosDelLlamado({ item }: { item: ItemAgendaProfesional }) {
  if (grupoDeAgenda(item) !== 'SIN_RESPUESTA') return null
  return (
    <span className="mt-1 block text-xs tabular-nums text-slate-600">
      Llamado {horaCorta(item.horaUltimoLlamado ?? item.horaPrimerLlamado)} · {item.vecesLlamado}{' '}
      {item.vecesLlamado === 1 ? 'vez' : 'veces'}
    </span>
  )
}

/** Lo que la pantalla deja hacer desde las filas: lo comparten todas las listas. */
export interface AccionesDeLasFilas {
  /** Hay red y el consultorio esta en uso: se puede llamar y volver a llamar. */
  puedeLlamar: boolean
  /** Hay una accion del doctor en curso: los botones del panel se apagan. */
  ocupado: boolean
  alElegir: (accion: AccionDeLaFila, item: ItemAgendaProfesional) => void
}

type VarianteDeBoton = 'primary' | 'secondary'

/** Como se ve cada accion del panel. Una accion nueva es una linea aqui. */
const BOTON: Record<AccionDeLaFila, { texto: string; icono: Icon; variante: VarianteDeBoton }> = {
  llamar: { texto: 'Llamar', icono: Megaphone, variante: 'primary' },
  confirmar_atendido: { texto: 'Sí vino (atendido)', icono: CheckCircle, variante: 'secondary' },
  confirmar_ausente: { texto: 'No vino', icono: UserMinus, variante: 'secondary' },
  volver_a_llamar: { texto: 'Volver a llamar', icono: ArrowClockwise, variante: 'primary' },
}

function PanelDesplegado({
  id,
  panel,
  item,
  desplegada,
  acciones,
}: {
  id: string
  panel: PanelDeLaFila
  item: ItemAgendaProfesional
  desplegada: boolean
  acciones: AccionesDeLasFilas
}) {
  return (
    <div id={id} hidden={!desplegada} className="mt-3 space-y-3">
      {panel.pregunta ? <p className="text-sm font-semibold text-slate-900">{panel.pregunta}</p> : null}
      {panel.aviso ? <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-600">{panel.aviso}</p> : null}
      {panel.acciones.length > 0 ? (
        <div className="grid gap-2 sm:auto-cols-fr sm:grid-flow-col">
          {panel.acciones.map((accion) => {
            const { texto, icono: Icono, variante } = BOTON[accion]
            return (
              <Button key={accion} size="lg" variant={variante} className="w-full" disabled={acciones.ocupado} onClick={() => acciones.alElegir(accion, item)}>
                <Icono size={18} weight="bold" />
                {texto}
              </Button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

/** Hora, codigo, paciente y estado. */
function ContenidoDeLaFila({ item, sinCodigo }: { item: ItemAgendaProfesional; sinCodigo: boolean }) {
  const etiqueta = etiquetaDe(item)
  const documento = documentoLegible(item.documentoPaciente)
  return (
    <>
      <span className="flex items-center gap-2 text-sm font-medium tabular-nums text-slate-500" title="Hora de la cita">
        <Clock size={16} className="text-brand-500" />
        <span className="sr-only">Cita</span>
        {horaCorta(item.horaCita)}
      </span>
      {sinCodigo ? null : <span className="text-sm font-semibold tabular-nums text-slate-900">{item.codigo ?? '—'}</span>}
      <span className="col-span-2 flex min-w-0 items-center gap-3 sm:col-span-1">
        <span
          aria-hidden="true"
          className="hidden h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600 sm:grid"
        >
          {iniciales(item.nombrePaciente)}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-slate-800">{item.nombrePaciente}</span>
          {documento ? <span className="block truncate text-xs tabular-nums text-slate-500">{documento}</span> : null}
          <DatosDeLlegada item={item} />
          <DatosDelLlamado item={item} />
        </span>
      </span>
      <span className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:justify-self-end">
        <Badge tone={etiqueta.tono}>{etiqueta.texto}</Badge>
      </span>
    </>
  )
}

function columnas(sinCodigo: boolean) {
  // Sin codigo no se deja la columna vacia: el nombre ocupa su lugar.
  return cn(
    'grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 text-left',
    sinCodigo ? 'sm:grid-cols-[6.5rem_minmax(0,1fr)_auto]' : 'sm:grid-cols-[6.5rem_4.5rem_minmax(0,1fr)_auto]',
  )
}

export function FilaDeAgenda({
  item,
  actual,
  sinCodigo,
  acciones,
  despliegue,
}: {
  item: ItemAgendaProfesional
  /** Es el paciente que el doctor tiene en atencion. */
  actual: boolean
  /** Con la cartelera de nombres el codigo no se muestra (el paciente no lo conoce). */
  sinCodigo: boolean
  acciones: AccionesDeLasFilas
  /** Cual fila esta desplegada: una sola a la vez entre todas las listas. */
  despliegue: DespliegueDeFila
}) {
  const panelId = useId()
  const panel = accionesDeLaFila(item, { puedeLlamar: acciones.puedeLlamar })
  const desplegada = panel !== null && despliegue.citaId === item.citaId
  const cerrado = item.estado === 'ATENDIDA' || item.estado === 'AUSENTE'
  const atendido = grupoDeAgenda(item) === 'ATENDIDO'
  return (
    <li
      aria-current={actual ? 'true' : undefined}
      className={cn(
        'rounded-2xl border px-4 py-3 transition-colors duration-[var(--suave)]',
        panel && 'hover:border-brand-200',
        actual && 'border-brand-200 bg-brand-50/60 ring-1 ring-brand-100',
        // El atendido se atenua con el fondo y no con opacidad: su panel debe leerse.
        !actual && (atendido ? 'border-slate-100 bg-slate-50/70' : 'border-slate-100 bg-white'),
        cerrado && !panel && 'opacity-70',
      )}
    >
      {panel ? (
        <button
          type="button"
          aria-expanded={desplegada}
          aria-controls={panelId}
          onClick={() => despliegue.alternar(item.citaId)}
          className={cn(columnas(sinCodigo), 'cursor-pointer rounded-xl')}
        >
          <ContenidoDeLaFila item={item} sinCodigo={sinCodigo} />
        </button>
      ) : (
        <div className={columnas(sinCodigo)}>
          <ContenidoDeLaFila item={item} sinCodigo={sinCodigo} />
        </div>
      )}
      {panel ? <PanelDesplegado id={panelId} panel={panel} item={item} desplegada={desplegada} acciones={acciones} /> : null}
    </li>
  )
}
