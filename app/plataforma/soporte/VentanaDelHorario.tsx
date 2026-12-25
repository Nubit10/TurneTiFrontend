'use client'

/**
 * «Horario»: a que horas atiende el soporte, que dias cierra y si se reciben
 * tickets fuera de esas horas (SPEC-70 y SPEC-71). Se guarda todo junto y rige en el acto.
 */
import { useEffect, useState } from 'react'
import { CalendarPlus, CalendarX, Clock, CopySimple, Plus, Trash, WarningCircle, X } from '@phosphor-icons/react'
import { Campo, Entrada, Interruptor, InterruptorConAyuda } from '@/components/admin/Campos'
import { Button } from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'
import Modal from '@/components/ui/Modal'
import { toast } from '@/components/ui/toast'
import { mensajeDeError } from '@/lib/api/cliente'
import { guardarHorario, pedirHorario } from '@/lib/api/soporte'
import type { DiaEspecial, TramoDeAtencion } from '@/lib/contratos/soporte'
import { avisarSoporteCambiado } from '@/lib/soporte/aviso'
import {
  abrirOCerrar,
  aEditar,
  aGuardar,
  copiarALosAbiertos,
  enOrdenDeFecha,
  fechasDe,
  horasDe,
  LETRAS_DEL_MOTIVO,
  problemaDelDiaEspecial,
  problemaDelHorario,
  problemaDeLosTramos,
  TRAMOS_MAXIMOS,
  tramoNuevo,
  type DiaDeLaSemana,
  type HorarioEditado,
} from '@/lib/soporte/horario'
import { diaColombia } from '@/lib/turnos/tiempo'
import { cn } from '@/lib/utils'

const BOTON_DE_ICONO =
  'grid h-10 w-10 shrink-0 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500'

function Problema({ children }: { children: string | null }) {
  if (!children) return null
  return (
    <p role="alert" className="text-[13px] font-medium leading-5 text-red-700">
      {children}
    </p>
  )
}

/** Desde y hasta, una linea por tramo. `de` completa el nombre de cada campo: «Lunes». */
function Tramos({ tramos, de, alCambiar }: { tramos: readonly TramoDeAtencion[]; de: string; alCambiar: (tramos: TramoDeAtencion[]) => void }) {
  const poner = (indice: number, cambio: Partial<TramoDeAtencion>) => alCambiar(tramos.map((t, i) => (i === indice ? { ...t, ...cambio } : t)))
  return (
    <div className="space-y-2">
      {tramos.map((tramo, i) => (
        <div key={i} className="flex items-center gap-2">
          <Entrada type="time" value={tramo.from} onChange={(e) => poner(i, { from: e.target.value })} aria-label={`${de}, abre`} className="w-[8.25rem] flex-1 sm:flex-none" />
          <span className="text-[13px] text-tinta-suave">a</span>
          <Entrada type="time" value={tramo.to} onChange={(e) => poner(i, { to: e.target.value })} aria-label={`${de}, cierra`} className="w-[8.25rem] flex-1 sm:flex-none" />
          {tramos.length > 1 ? (
            <button type="button" onClick={() => alCambiar(tramos.filter((_, j) => j !== i))} aria-label={`Quitar ${horasDe([tramo])}`} title="Quitar estas horas" className={BOTON_DE_ICONO}>
              <X size={16} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ))}
      <Problema>{problemaDeLosTramos(tramos)}</Problema>
    </div>
  )
}

function FilaDelDia({ dia, alCambiar, alCopiar }: { dia: DiaDeLaSemana; alCambiar: (dia: DiaDeLaSemana) => void; alCopiar: () => void }) {
  return (
    <li className="flex flex-wrap items-start gap-x-3 gap-y-2 py-3 sm:flex-nowrap">
      <div className="flex h-10 w-36 shrink-0 items-center gap-3">
        <Interruptor activo={dia.abierto} etiqueta={`Atender el ${dia.nombre.toLowerCase()}`} onChange={(abierto) => alCambiar(abrirOCerrar(dia, abierto))} />
        <span className={cn('text-sm font-medium', dia.abierto ? 'text-tinta' : 'text-tinta-suave')}>{dia.nombre}</span>
      </div>
      {dia.abierto ? (
        <>
          <div className="order-3 basis-full sm:order-2 sm:basis-0 sm:flex-1">
            <Tramos tramos={dia.tramos} de={dia.nombre} alCambiar={(tramos) => alCambiar({ ...dia, tramos })} />
          </div>
          <div className="order-2 ml-auto flex sm:order-3">
            {dia.tramos.length < TRAMOS_MAXIMOS ? (
              <button
                type="button"
                onClick={() => alCambiar({ ...dia, tramos: [...dia.tramos, tramoNuevo(dia.tramos)] })}
                aria-label={`Agregar otras horas el ${dia.nombre.toLowerCase()}`}
                title="Agregar otras horas"
                className={BOTON_DE_ICONO}
              >
                <Plus size={17} aria-hidden="true" />
              </button>
            ) : null}
            <button type="button" onClick={alCopiar} aria-label={`Copiar las horas del ${dia.nombre.toLowerCase()} a los demás días abiertos`} title="Copiar a los demás días abiertos" className={BOTON_DE_ICONO}>
              <CopySimple size={17} aria-hidden="true" />
            </button>
          </div>
        </>
      ) : (
        <span className="flex h-10 items-center text-[13px] text-tinta-suave">Cerrado</span>
      )}
    </li>
  )
}

interface DiaPorAgregar {
  dia: DiaEspecial
  conHoras: boolean
}

function FormularioDelDia({ borrador, problema, alCambiar, alAgregar, alCancelar }: { borrador: DiaPorAgregar; problema: string | null; alCambiar: (borrador: DiaPorAgregar) => void; alAgregar: () => void; alCancelar: () => void }) {
  const { dia, conHoras } = borrador
  const hoy = diaColombia(new Date())
  const poner = (cambio: Partial<DiaEspecial>) => alCambiar({ ...borrador, dia: { ...dia, ...cambio } })
  return (
    <div className="space-y-4 rounded-xl border border-borde bg-canvas p-4">
      <div className="grid gap-3">
        <Campo etiqueta="Desde">
          {/* Lo normal es un solo dia: el final sigue al inicio hasta que se cambie. */}
          <Entrada type="date" min={hoy} value={dia.from} onChange={(e) => poner({ from: e.target.value, to: dia.to === dia.from || dia.to < e.target.value ? e.target.value : dia.to })} />
        </Campo>
        <Campo etiqueta="Hasta">
          <Entrada type="date" min={dia.from || hoy} value={dia.to} onChange={(e) => poner({ to: e.target.value })} />
        </Campo>
      </div>
      <div className="flex gap-1 rounded-lg bg-slate-200/60 p-1" role="group" aria-label="Qué pasa ese día">
        {[
          { valor: false, texto: 'Cerrado' },
          { valor: true, texto: 'Otras horas' },
        ].map(({ valor, texto }) => (
          <button
            key={texto}
            type="button"
            aria-pressed={conHoras === valor}
            onClick={() => alCambiar({ conHoras: valor, dia: { ...dia, shifts: valor && !dia.shifts.length ? [{ from: '08:00', to: '12:00' }] : dia.shifts } })}
            className={cn(
              'h-9 flex-1 rounded-md text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
              conHoras === valor ? 'bg-superficie text-tinta' : 'text-tinta-suave hover:text-tinta',
            )}
          >
            {texto}
          </button>
        ))}
      </div>
      {conHoras ? <Tramos tramos={dia.shifts} de="Día especial" alCambiar={(shifts) => poner({ shifts })} /> : null}
      <Campo etiqueta="Motivo (opcional)" ayuda="Lo ven las instituciones.">
        <Entrada value={dia.note} maxLength={LETRAS_DEL_MOTIVO} onChange={(e) => poner({ note: e.target.value })} placeholder="Fin de año, vacaciones…" />
      </Campo>
      <Problema>{problema}</Problema>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={alCancelar}>
          Cancelar
        </Button>
        <Button size="sm" onClick={alAgregar}>
          Agregar
        </Button>
      </div>
    </div>
  )
}

function DiasEspeciales({ dias, agregando, alAbrir, alQuitar, formulario }: { dias: readonly DiaEspecial[]; agregando: boolean; alAbrir: () => void; alQuitar: (dia: DiaEspecial) => void; formulario: React.ReactNode }) {
  return (
    <section aria-label="Días especiales" className="space-y-3">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-tinta">Días especiales</h3>
        {agregando ? null : (
          <Button variant="secondary" size="sm" onClick={alAbrir}>
            <CalendarPlus size={16} aria-hidden="true" />
            Agregar
          </Button>
        )}
      </div>
      {formulario}
      {dias.length ? (
        <ul className="divide-y divide-borde rounded-xl border border-borde">
          {dias.map((dia) => {
            const Icono = dia.shifts.length ? Clock : CalendarX
            return (
              <li key={dia.from} className="flex items-center gap-3 py-1.5 pl-3 pr-1.5">
                <Icono size={19} className={cn('shrink-0', dia.shifts.length ? 'text-brand-700' : 'text-amber-600')} aria-hidden="true" />
                <span className="min-w-0 flex-1 text-[13px] leading-5">
                  <span className="block font-medium text-tinta">{fechasDe(dia)}</span>
                  <span className="block text-tinta-suave">
                    {horasDe(dia.shifts)}
                    {dia.note ? ` · ${dia.note}` : ''}
                  </span>
                </span>
                <button type="button" onClick={() => alQuitar(dia)} aria-label={`Quitar ${fechasDe(dia)}`} title="Quitar" className={cn(BOTON_DE_ICONO, 'hover:bg-red-50 hover:text-red-700')}>
                  <Trash size={17} aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ul>
      ) : agregando ? null : (
        <p className="rounded-xl border border-dashed border-slate-300 px-4 py-4 text-[13px] leading-5 text-tinta-suave">Un día o varios en que cierras o atiendes a otras horas. Mandan sobre la semana y los festivos.</p>
      )}
    </section>
  )
}

const DIA_VACIO: DiaPorAgregar = { dia: { from: '', to: '', shifts: [], note: '' }, conHoras: false }

export function VentanaDelHorario({ alCerrar }: { alCerrar: () => void }) {
  const [horario, setHorario] = useState<HorarioEditado | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [vuelta, setVuelta] = useState(0)
  const [guardando, setGuardando] = useState(false)
  const [porAgregar, setPorAgregar] = useState<DiaPorAgregar | null>(null)
  const [problemaDelDia, setProblemaDelDia] = useState<string | null>(null)

  useEffect(() => {
    let vigente = true
    pedirHorario()
      .then((leido) => vigente && setHorario(aEditar(leido)))
      .catch((falla: unknown) => vigente && setError(mensajeDeError(falla) ?? 'Vuelve a intentarlo en un momento.'))
    return () => {
      vigente = false
    }
  }, [vuelta])

  const poner = (cambio: Partial<HorarioEditado>) => setHorario((previo) => previo && { ...previo, ...cambio })
  const problema = horario && problemaDelHorario(horario)

  /** El horario con el dia del formulario, o `null` si a ese dia le falta algo. */
  function conElDiaNuevo(): HorarioEditado | null {
    if (!horario || !porAgregar) return horario
    const { dia, conHoras } = porAgregar
    const falta = problemaDelDiaEspecial(dia, horario.especiales, conHoras)
    setProblemaDelDia(falta)
    if (falta) return null
    const nuevo = { ...dia, note: dia.note.trim(), shifts: conHoras ? dia.shifts : [] }
    return { ...horario, especiales: enOrdenDeFecha([...horario.especiales, nuevo]) }
  }

  function agregarDia() {
    const nuevo = conElDiaNuevo()
    if (!nuevo) return
    setHorario(nuevo)
    setPorAgregar(null)
  }

  async function guardar() {
    // Un dia a medio agregar tambien cuenta: nadie espera perderlo al guardar.
    const completo = conElDiaNuevo()
    if (!completo || problema) return
    setGuardando(true)
    try {
      const { schedule } = await guardarHorario(aGuardar(completo))
      avisarSoporteCambiado()
      toast.success('Horario guardado', `${schedule.hours}.`)
      alCerrar()
    } catch (falla) {
      toast.error('No se guardó el horario', mensajeDeError(falla))
      setGuardando(false)
    }
  }

  let contenido
  if (error && !horario) {
    contenido = (
      <EmptyState
        icon={WarningCircle}
        title="No se pudo cargar el horario"
        description={error}
        action={
          <Button
            variant="secondary"
            onClick={() => {
              setError(null)
              setVuelta((n) => n + 1)
            }}
          >
            Reintentar
          </Button>
        }
      />
    )
  } else if (!horario) {
    contenido = (
      <div aria-hidden="true" className="space-y-3">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100" />
        ))}
      </div>
    )
  } else {
    contenido = (
      <div className="grid gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-label="Cada semana">
          <h3 className="flex min-h-9 items-center text-sm font-semibold text-tinta">Cada semana</h3>
          <ul className="divide-y divide-borde">
            {horario.semana.map((dia) => (
              <FilaDelDia
                key={dia.dia}
                dia={dia}
                alCambiar={(nuevo) => poner({ semana: horario.semana.map((d) => (d.dia === nuevo.dia ? nuevo : d)) })}
                alCopiar={() => poner({ semana: copiarALosAbiertos(horario.semana, dia.dia) })}
              />
            ))}
          </ul>
        </section>
        <div className="space-y-6">
          <DiasEspeciales
            dias={horario.especiales}
            agregando={porAgregar !== null}
            alAbrir={() => setPorAgregar(DIA_VACIO)}
            alQuitar={(dia) => poner({ especiales: horario.especiales.filter((d) => d !== dia) })}
            formulario={
              porAgregar ? (
                <FormularioDelDia
                  borrador={porAgregar}
                  problema={problemaDelDia}
                  alCambiar={(borrador) => {
                    setPorAgregar(borrador)
                    setProblemaDelDia(null)
                  }}
                  alAgregar={agregarDia}
                  alCancelar={() => {
                    setPorAgregar(null)
                    setProblemaDelDia(null)
                  }}
                />
              ) : null
            }
          />
          <div className="space-y-3">
            <InterruptorConAyuda
              titulo="Cerrar en festivos"
              ayuda="Los de Colombia. Se calculan solos cada año."
              etiqueta="Cerrar en festivos"
              activo={horario.cierraEnFestivos}
              onChange={(cierraEnFestivos) => poner({ cierraEnFestivos })}
            />
            <InterruptorConAyuda
              titulo="Recibir tickets fuera de servicio"
              ayuda={
                horario.recibeFueraDeServicio
                  ? 'Se guardan, te avisan y los respondes al volver.'
                  : 'Apagado: nadie puede abrir tickets ni escribir. Ven «No estamos en servicio» y el día en que vuelves.'
              }
              etiqueta="Recibir tickets fuera de servicio"
              activo={horario.recibeFueraDeServicio}
              onChange={(recibeFueraDeServicio) => poner({ recibeFueraDeServicio })}
            />
            {horario.recibeFueraDeServicio ? (
              <InterruptorConAyuda
                titulo="Que suenen a toda hora"
                ayuda="Apagado, los de fuera de servicio te avisan sin sonar."
                etiqueta="Que los avisos suenen a toda hora"
                activo={horario.suenaSiempre}
                onChange={(suenaSiempre) => poner({ suenaSiempre })}
              />
            ) : null}
          </div>
        </div>
      </div>
    )
  }

  return (
    <Modal
      open
      onClose={alCerrar}
      size="2xl"
      title="Horario de atención"
      description="Fuera de estas horas el soporte se ve cerrado, con el día en que vuelves. Los tickets con prioridad siguen abiertos."
      footer={
        <>
          {problema ? <p className="mr-auto min-w-0 text-[13px] font-medium leading-5 text-red-700">{problema}</p> : null}
          <Button variant="secondary" onClick={alCerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button onClick={() => void guardar()} loading={guardando} disabled={!horario || Boolean(problema)}>
            Guardar
          </Button>
        </>
      }
    >
      {contenido}
    </Modal>
  )
}
