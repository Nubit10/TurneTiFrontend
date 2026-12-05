'use client'

/**
 * Los pacientes de HOY del doctor, en el orden real de atencion: el mismo de
 * "Llamar siguiente" (ver `armarAgenda`). Antes iban por hora de cita y el
 * doctor veia arriba a un paciente distinto del que el sistema llamaba.
 *
 * Solo los que ya registraron su llegada en admisiones: con los que aun no
 * llegan el doctor no puede hacer nada, y se cuentan arriba en vez de llenar
 * la lista. El paciente en atencion se marca; los cerrados quedan atenuados.
 * Los que se pasaron con "Siguiente" sin confirmar, y los ausentes, van en su
 * propio bloque, "Pendientes de confirmar" (ver `partirLaLista`). Cada fila
 * con algo que hacer se toca y despliega su panel (ver `FilaDeAgenda`).
 * Siempre es el dia de hoy: la pantalla pasa sola al dia siguiente.
 *
 * FILTROS (pedido del hospital): "en espera" y "atendidos" se tocan y dejan en
 * la lista solo esos; tocar otra vez el mismo vuelve a todos. El total del dia
 * es solo un numero, no filtra.
 *
 * BUSCADOR: con texto, la lista deja paso a los resultados agrupados, que
 * incluyen tambien a los que no han llegado (ver `BuscadorDePacientes`), y
 * salen SOLO los que coinciden.
 *
 * Con un filtro, los pacientes EN ESPERA que quedan fuera se muestran aparte,
 * arriba (ver `EsperandoFueraDeLaVista`): la llegada que admisiones acaba de
 * registrar no queda escondida. Y busqueda y filtro se limpian solos cuando
 * el doctor llama o cierra a un paciente (ver `vista-agenda`).
 */
import { useState } from 'react'
import { CalendarCheck } from '@phosphor-icons/react/dist/ssr'
import type { ResumenDelDia } from '@/lib/consultorio/presentacion'
import { cn } from '@/lib/ui'
import type { ItemAgendaProfesional } from '@/lib/turnos/types'
import {
  DEJA_VER,
  VISTA_COMPLETA,
  alternarDesplegada,
  conBusqueda,
  conFiltro,
  enEsperaFueraDeLaVista,
  partirLaLista,
  vistaTrasCambioDeTurno,
  type FiltroDeAgenda as Filtro,
} from '@/lib/consultorio/vista-agenda'
import { FilaDeAgenda, type AccionesDeLasFilas } from './FilaDeAgenda'
import { CampoDeBusqueda, ResultadosDeBusqueda } from './BuscadorDePacientes'
import { EsperandoFueraDeLaVista } from './EsperandoFueraDeLaVista'
import { PendientesDeConfirmar } from './PendientesDeConfirmar'

/** Lo que se dice cuando el filtro no deja a nadie. */
const SIN_NADIE: Record<Exclude<Filtro, 'todos'>, string> = {
  espera: 'No hay pacientes esperando en este momento.',
  atendidos: 'Todavia no has atendido a ningun paciente hoy.',
}

const SUBTITULO: Record<Filtro, string> = {
  espera: 'Solo los que estan esperando, en el orden de atención',
  atendidos: 'Solo los que ya atendiste hoy',
  todos: 'Los que ya registraron su llegada, en el orden de atención',
}

function Contador({ valor, texto, tono }: { valor: number; texto: string; tono: string }) {
  return (
    <span className={cn('inline-flex items-baseline gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium', tono)}>
      <span className="text-sm font-semibold tabular-nums">{valor}</span>
      {texto}
    </span>
  )
}

/** Un contador que filtra: se ve apretado mientras su filtro esta puesto. */
function Filtrar({
  valor,
  texto,
  tono,
  activo,
  alPulsar,
}: {
  valor: number
  texto: string
  tono: { normal: string; activo: string }
  activo: boolean
  alPulsar: () => void
}) {
  return (
    <button
      type="button"
      onClick={alPulsar}
      aria-pressed={activo}
      title={activo ? 'Ver todos los pacientes' : `Ver solo los ${texto}`}
      className={cn(
        'inline-flex items-baseline gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition active:scale-[.97]',
        activo ? tono.activo : tono.normal,
      )}
    >
      <span className="text-sm font-semibold tabular-nums">{valor}</span>
      {texto}
    </button>
  )
}

function Encabezado({
  filtro,
  resumen,
  alternar,
}: {
  filtro: Filtro
  resumen: ResumenDelDia
  alternar: (elegido: Exclude<Filtro, 'todos'>) => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <CalendarCheck size={22} />
        </span>
        <div>
          <h2 className="text-lg font-semibold tracking-[-0.02em] text-slate-900">Pacientes de hoy</h2>
          <p className="text-xs font-medium text-slate-500">{SUBTITULO[filtro]}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Filtrar
          valor={resumen.enEspera}
          texto="en espera"
          activo={filtro === 'espera'}
          alPulsar={() => alternar('espera')}
          tono={{
            normal: 'bg-brand-50 text-brand-800 ring-transparent hover:ring-brand-200',
            activo: 'bg-brand-600 text-white ring-brand-600',
          }}
        />
        <Filtrar
          valor={resumen.atendidos}
          texto="atendidos"
          activo={filtro === 'atendidos'}
          alPulsar={() => alternar('atendidos')}
          tono={{
            normal: 'bg-emerald-50 text-emerald-800 ring-transparent hover:ring-emerald-200',
            activo: 'bg-emerald-600 text-white ring-emerald-600',
          }}
        />
        {/* El total no filtra: es cuantos pacientes tiene el medico hoy. */}
        <Contador valor={resumen.total} texto="pacientes hoy" tono="bg-slate-100 text-slate-600" />
      </div>
    </div>
  )
}

function Vacio({ children }: { children: React.ReactNode }) {
  return <p className="mt-6 rounded-2xl bg-slate-50 px-5 py-6 text-center text-sm leading-6 text-slate-500">{children}</p>
}

export function AgendaDeHoy({
  agenda,
  resumen,
  turnoActualId,
  sinCodigo = false,
  acciones,
}: {
  /** Con la cartelera de nombres el codigo no se muestra (el paciente no lo conoce). */
  sinCodigo?: boolean
  agenda: ItemAgendaProfesional[]
  resumen: ResumenDelDia
  turnoActualId: string | null
  /** Lo que se hace al tocar una fila (ver `FilaDeAgenda`). */
  acciones: AccionesDeLasFilas
}) {
  const [guardada, setVista] = useState({ ...VISTA_COMPLETA, turnoActualId })
  // Ajuste durante el render (patron de React para "reiniciar al cambiar una
  // prop"): llamar o cerrar a un paciente cambia `turnoActualId`.
  const vista = vistaTrasCambioDeTurno(guardada, turnoActualId)
  if (vista !== guardada) setVista(vista)
  const { filtro, busqueda } = vista
  const setFiltro = (nuevo: Filtro) => setVista((actual) => conFiltro(actual, nuevo))
  const setBusqueda = (texto: string) => setVista((actual) => conBusqueda(actual, texto))
  const verTodos = () => setVista((actual) => conFiltro(conBusqueda(actual, ''), 'todos'))
  const despliegue = {
    citaId: vista.desplegada,
    alternar: (citaId: string) => setVista((actual) => alternarDesplegada(actual, citaId)),
  }
  const alternar = (elegido: Exclude<Filtro, 'todos'>) => setFiltro(filtro === elegido ? 'todos' : elegido)

  const confirmados = agenda.filter((item) => item.estado !== 'PROGRAMADA')
  const visibles = confirmados.filter(DEJA_VER[filtro])
  const partes = partirLaLista(visibles)
  const esperandoFuera = enEsperaFueraDeLaVista(agenda, vista)
  const fila = (item: ItemAgendaProfesional) => (
    <FilaDeAgenda
      key={item.citaId}
      item={item}
      actual={item.turnoId !== null && item.turnoId === turnoActualId}
      sinCodigo={sinCodigo}
      acciones={acciones}
      despliegue={despliegue}
    />
  )

  return (
    <section
      aria-label="Pacientes de hoy"
      className="rounded-[1.75rem] border border-white bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(20,108,140,0.14)] sm:p-7"
    >
      <Encabezado filtro={filtro} resumen={resumen} alternar={alternar} />
      {agenda.length > 0 ? <CampoDeBusqueda valor={busqueda} alCambiar={setBusqueda} /> : null}
      <EsperandoFueraDeLaVista
        items={esperandoFuera}
        turnoActualId={turnoActualId}
        sinCodigo={sinCodigo}
        alVerTodos={verTodos}
        acciones={acciones}
        despliegue={despliegue}
      />

      {busqueda.trim() ? (
        <ResultadosDeBusqueda
          agenda={agenda}
          texto={busqueda}
          turnoActualId={turnoActualId}
          sinCodigo={sinCodigo}
          acciones={acciones}
          despliegue={despliegue}
        />
      ) : confirmados.length > 0 && visibles.length === 0 && filtro !== 'todos' ? (
        <Vacio>
          {SIN_NADIE[filtro]}{' '}
          <button type="button" onClick={() => setFiltro('todos')} className="font-semibold text-brand-700 hover:underline">
            Ver todos
          </button>
        </Vacio>
      ) : confirmados.length === 0 ? (
        <Vacio>
          {agenda.length > 0
            ? `Tienes ${resumen.sinLlegar} ${resumen.sinLlegar === 1 ? 'cita' : 'citas'} hoy. Los pacientes aparecen aqui en cuanto registran su llegada en admisiones.`
            : 'No tienes citas programadas para hoy.'}
        </Vacio>
      ) : (
        <>
          {partes.arriba.length > 0 ? <ol className="mt-5 space-y-2">{partes.arriba.map(fila)}</ol> : null}
          <PendientesDeConfirmar cantidad={partes.pendientes.length}>{partes.pendientes.map(fila)}</PendientesDeConfirmar>
          {partes.abajo.length > 0 ? <ol className="mt-5 space-y-2">{partes.abajo.map(fila)}</ol> : null}
        </>
      )}
    </section>
  )
}
