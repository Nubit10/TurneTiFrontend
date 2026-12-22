'use client'

/**
 * «Traer la agenda» (SPEC-42; SPEC-34 del Backend): DigiTurno entra al
 * sistema del negocio y trae la agenda sola. Uno por negocio.
 *
 * A la izquierda el formulario; a la derecha (fija en pantallas anchas) el
 * estado y los botones. Probar manda lo que hay en pantalla sin guardar.
 *
 * SPEC-46: arriba se elige el sistema (Salud Plus u Otro sistema) y abajo va
 * su formulario. Con Salud Plus, el aviso de médicos sin enlazar.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowsClockwise, CalendarCheck, CaretDown, CheckCircle, Flask, FloppyDisk, Plus, Trash, Warning, XCircle } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import ConfirmModal from '@/components/ui/ConfirmModal'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { ErrorApi, hoyEnColombia, mensajeDeError } from '@/lib/api/cliente'
import type { Conector, ResultadoDeLaPruebaDelConector } from '@/lib/contratos/conector-de-agenda'
import type { Integracion } from '@/lib/contratos/integraciones'
import {
  cifrasDelDia,
  conexionesQueSirven,
  cuerpoDelFormulario,
  errorDelCampo,
  estadoDelConector,
  formularioDesdeConector,
  formularioVacio,
  medicosSinEnlazar,
  revisarFormulario,
  secretosQueSirven,
  textoDePacientesPendientes,
  textoDelCampoConError,
  type ErroresDelFormulario,
  type FormularioDelConector as Formulario,
  type TonoDelConector,
} from '@/lib/integraciones/conector'
import { cn } from '@/lib/ui'
import FormularioDelConector from './FormularioDelConector'
import FormularioDeSaludPlus, { SelectorDeSistema } from './FormularioDeSaludPlus'
import { useConectorDeAgenda } from './useConectorDeAgenda'
import VentanaDeEnlaces, { AvisoDeSinEnlazar } from './VentanaDeEnlaces'

const CAJA: Record<TonoDelConector, string> = {
  green: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  amber: 'border-amber-200 bg-amber-50 text-amber-900',
  red: 'border-red-200 bg-red-50 text-red-900',
  blue: 'border-brand-200 bg-brand-50 text-brand-900',
  slate: 'border-slate-200 bg-slate-50 text-slate-700',
}

const CIFRA: Record<TonoDelConector, string> = {
  green: 'text-emerald-700',
  amber: 'text-amber-700',
  red: 'text-red-700',
  blue: 'text-brand-700',
  slate: 'text-slate-600',
}

interface Props {
  conexiones: Integracion[] | null
  alCrearConexion: () => void
  ahora: number
}

export default function PanelDelConector({ conexiones, alCrearConexion, ahora }: Props) {
  const { conector, error, recargar, guardar, probar, sincronizar, borrar, enlazar } = useConectorDeAgenda()
  const [verEnlaces, setVerEnlaces] = useState(false)
  const [formulario, setFormulario] = useState<Formulario | null>(null)
  const [cambiado, setCambiado] = useState(false)
  const [errores, setErrores] = useState<ErroresDelFormulario>({})
  const [prueba, setPrueba] = useState<ResultadoDeLaPruebaDelConector | null>(null)
  const [enCurso, setEnCurso] = useState<'probar' | 'guardar' | 'sincronizar' | null>(null)
  const [borrando, setBorrando] = useState(false)
  const [confirmarBorrar, setConfirmarBorrar] = useState(false)
  const resultado = useRef<HTMLDivElement>(null)
  const sirven = conexiones ? conexionesQueSirven(conexiones) : null
  const guardados = secretosQueSirven(conector ?? null, formulario?.sistema ?? null)

  // SPEC-46: médicos de Salud Plus sin enlazar, del último resumen y de la prueba.
  const deSaludPlus = conector?.adapter === 'saludplus'
  const listas = useMemo(
    () => [...(conector?.state.lastSummary?.days ?? []).map((d) => d.unlinked), prueba?.ok ? prueba.unlinked : undefined],
    [conector, prueba],
  )
  const sinEnlazar = useMemo(() => (deSaludPlus ? medicosSinEnlazar(listas, conector?.professionalLinks) : []), [deSaludPlus, listas, conector])
  const conocidos = useMemo(() => medicosSinEnlazar(listas, undefined), [listas])

  // El formulario se llena con lo guardado la primera vez que llega.
  useEffect(() => {
    if (conector && !formulario) setFormulario(formularioDesdeConector(conector))
  }, [conector, formulario])

  function cambiar(cambios: Partial<Formulario>) {
    setFormulario((actual) => (actual ? { ...actual, ...cambios } : actual))
    setCambiado(true)
    setErrores({})
  }

  /** Revisa en el navegador; si hay errores los pinta y baja hasta el primero. */
  function revisar(f: Formulario): boolean {
    const encontrados = revisarFormulario(f, secretosQueSirven(conector ?? null, f.sistema))
    setErrores(encontrados)
    const primero = Object.keys(encontrados)[0]
    if (primero) {
      bajarHasta(primero)
      toast.error('Revisa el formulario', encontrados[primero])
      return false
    }
    return true
  }

  /** Un 400 con `field`: junto a su campo. Sin él, en un aviso. */
  function mostrarError(e: unknown, titulo: string) {
    const delCampo = e instanceof ErrorApi && e.status === 400 ? errorDelCampo(e.cuerpo) : null
    if (delCampo) {
      setErrores({ [delCampo.campo]: delCampo.mensaje })
      if (!bajarHasta(delCampo.campo)) toast.error(titulo, `${delCampo.campo}: ${delCampo.mensaje}`)
      return
    }
    toast.error(titulo, mensajeDeError(e))
  }

  async function alProbar() {
    if (!formulario || !revisar(formulario)) return
    setEnCurso('probar')
    try {
      setPrueba(await probar(cuerpoDelFormulario(formulario)))
      requestAnimationFrame(() => resultado.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    } catch (e) {
      mostrarError(e, 'No se pudo probar')
    } finally {
      setEnCurso(null)
    }
  }

  async function alGuardar() {
    if (!formulario || !revisar(formulario)) return
    setEnCurso('guardar')
    try {
      const guardado = await guardar(cuerpoDelFormulario(formulario))
      setFormulario(formularioDesdeConector(guardado))
      setCambiado(false)
      toast.success('Conector guardado', guardado.isActive === false ? 'Está apagado: solo corre con «Sincronizar ahora».' : 'Traerá la agenda sola en su horario.')
    } catch (e) {
      mostrarError(e, 'No se pudo guardar')
    } finally {
      setEnCurso(null)
    }
  }

  async function alSincronizar() {
    setEnCurso('sincronizar')
    try {
      await sincronizar()
      toast.success('Sincronizando', 'El estado se actualiza solo.')
    } catch (e) {
      if (e instanceof ErrorApi && e.status === 409) {
        toast.info('Ya está sincronizando', 'Espera a que termine.')
        void recargar()
      } else toast.error('No se pudo sincronizar', mensajeDeError(e))
    } finally {
      setEnCurso(null)
    }
  }

  async function alBorrar() {
    setBorrando(true)
    try {
      await borrar()
      setFormulario(null)
      setPrueba(null)
      setCambiado(false)
      setConfirmarBorrar(false)
      toast.success('Conector borrado', 'DigiTurno ya no entra al sistema del negocio. Las citas cargadas siguen.')
    } catch (e) {
      toast.error('No se pudo borrar', mensajeDeError(e))
    } finally {
      setBorrando(false)
    }
  }

  if (error && conector === undefined) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between">
        <span>{error}</span>
        <Button size="sm" variant="secondary" onClick={() => void recargar()}>
          Reintentar
        </Button>
      </div>
    )
  }
  if (conector === undefined || !sirven) {
    return <Skeleton className="h-[420px] rounded-xl" aria-busy="true" aria-label="Cargando el conector" />
  }

  if (sirven.length === 0 && !conector) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-superficie">
        <EmptyState
          icon={CalendarCheck}
          title="Primero crea una conexión para la agenda"
          description="El conector carga las citas a nombre de una conexión con el permiso «Mandar la agenda». Crea una (la plantilla «Solo mandar la agenda» sirve) y vuelve aquí."
          action={
            <Button onClick={alCrearConexion}>
              <Plus size={16} weight="bold" aria-hidden />
              Nueva conexión
            </Button>
          }
        />
      </div>
    )
  }

  if (!formulario) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-superficie">
        <EmptyState
          icon={CalendarCheck}
          title="Traer la agenda de su sistema"
          description="Si el sistema del negocio no sabe mandar la agenda, DigiTurno puede entrar con sus credenciales, pedirla cada pocos minutos y cargarla sola."
          action={
            <Button onClick={() => setFormulario(formularioVacio(sirven[0]?.id ?? '', null))}>
              <Plus size={16} weight="bold" aria-hidden />
              Configurar
            </Button>
          }
        />
      </div>
    )
  }

  // La conexión guardada puede haber perdido el permiso: se sigue mostrando.
  const opciones = conector && !sirven.some((c) => c.id === conector.integrationId) && conexiones
    ? [...sirven, ...conexiones.filter((c) => c.id === conector.integrationId)]
    : sirven

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <aside className="space-y-4 self-start xl:sticky xl:top-4 xl:order-2">
        {conector ? <TarjetaDeEstado conector={conector} ahora={ahora} /> : null}
        <div className="space-y-2 rounded-xl border border-borde bg-superficie p-4 shadow-sm">
          {cambiado ? <p className="text-xs font-medium text-amber-700">Hay cambios sin guardar.</p> : null}
          <Button variant="secondary" className="w-full" loading={enCurso === 'probar'} disabled={enCurso !== null || !formulario.sistema} onClick={() => void alProbar()}>
            <Flask size={16} aria-hidden />
            Probar
          </Button>
          <Button className="w-full" loading={enCurso === 'guardar'} disabled={enCurso !== null || !formulario.sistema || (!cambiado && conector !== null)} onClick={() => void alGuardar()}>
            <FloppyDisk size={16} aria-hidden />
            Guardar
          </Button>
          <Button
            variant="secondary"
            className="w-full"
            loading={enCurso === 'sincronizar'}
            disabled={enCurso !== null || !conector || conector.state.running || cambiado}
            onClick={() => void alSincronizar()}
            title={!conector ? 'Guarda primero' : conector.state.running ? 'Ya está sincronizando' : cambiado ? 'Guarda los cambios primero' : undefined}
          >
            <ArrowsClockwise size={16} aria-hidden className={cn(conector?.state.running && 'animate-spin')} />
            {conector?.state.running ? 'Sincronizando…' : 'Sincronizar ahora'}
          </Button>
          <p className="text-xs leading-5 text-slate-500">{formulario.sistema ? 'Probar usa lo que está en pantalla y no guarda nada.' : 'Elige primero qué sistema usa el negocio.'}</p>
          {conector ? (
            <button
              type="button"
              onClick={() => setConfirmarBorrar(true)}
              className="mt-1 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg text-sm font-medium text-red-700 hover:bg-red-50"
            >
              <Trash size={15} aria-hidden />
              Borrar conector
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setFormulario(null)
                setCambiado(false)
                setErrores({})
                setPrueba(null)
              }}
              className="mt-1 inline-flex h-9 w-full items-center justify-center rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancelar
            </button>
          )}
        </div>
      </aside>

      <div className="min-w-0 space-y-5 xl:order-1">
        {sinEnlazar.length && formulario.sistema === 'saludplus' ? <AvisoDeSinEnlazar medicos={sinEnlazar} alEnlazar={() => setVerEnlaces(true)} /> : null}
        {prueba ? (
          <div ref={resultado} className="scroll-mt-4">
            <ResultadoDeLaPrueba prueba={prueba} saludPlus={formulario.sistema === 'saludplus'} alCerrar={() => setPrueba(null)} />
          </div>
        ) : null}
        <SelectorDeSistema sistema={formulario.sistema} alElegir={(sistema) => (sistema === formulario.sistema ? undefined : cambiar({ sistema }))} error={errores.adapter} />
        {formulario.sistema === 'saludplus' ? (
          <FormularioDeSaludPlus formulario={formulario} cambiar={cambiar} errores={errores} secretoGuardado={guardados?.clientSecret === true} conexiones={opciones} />
        ) : formulario.sistema === 'generic' ? (
          <FormularioDelConector formulario={formulario} cambiar={cambiar} errores={errores} secretosGuardados={guardados} conexiones={opciones} hoy={hoyEnColombia()} />
        ) : null}
      </div>

      {deSaludPlus ? (
        <VentanaDeEnlaces
          open={verEnlaces}
          onClose={() => setVerEnlaces(false)}
          sinEnlazar={sinEnlazar}
          conocidos={conocidos}
          enlaces={conector?.professionalLinks}
          enlazar={enlazar}
          alSincronizar={conector && !conector.state.running && !cambiado ? () => void alSincronizar() : null}
        />
      ) : null}

      <ConfirmModal
        open={confirmarBorrar}
        onClose={() => (borrando ? undefined : setConfirmarBorrar(false))}
        onConfirm={() => void alBorrar()}
        loading={borrando}
        danger
        title="Borrar el conector"
        description="DigiTurno deja de traer la agenda de su sistema y se borran las credenciales guardadas. Las citas ya cargadas se quedan."
        confirmLabel="Borrar conector"
      />
    </div>
  )
}

/** Baja hasta el campo con esa ruta y le pasa el foco. `false` si no está a la vista. */
function bajarHasta(campo: string): boolean {
  const caja = document.querySelector<HTMLElement>(`[data-campo="${CSS.escape(campo)}"]`)
  if (!caja) return false
  caja.scrollIntoView({ behavior: 'smooth', block: 'center' })
  caja.querySelector<HTMLElement>('input, textarea, button')?.focus({ preventScroll: true })
  return true
}

function TarjetaDeEstado({ conector, ahora }: { conector: Conector; ahora: number }) {
  const estado = estadoDelConector(conector, ahora)
  const dias = conector.state.lastSummary?.days ?? []
  const Icono = estado.tono === 'green' ? CheckCircle : estado.tono === 'red' ? XCircle : estado.tono === 'amber' ? Warning : ArrowsClockwise
  return (
    <section className={cn('rounded-xl border p-4', CAJA[estado.tono])} aria-live="polite" aria-label="Estado del conector">
      <div className="flex items-start gap-2.5">
        <Icono size={20} weight="fill" aria-hidden className={cn('mt-0.5 shrink-0', estado.tono === 'blue' && 'animate-spin')} />
        <div className="min-w-0">
          <p className="break-words text-sm font-semibold">{estado.titulo}</p>
          {estado.detalle ? <p className="mt-1 text-xs leading-5 opacity-90">{estado.detalle}</p> : null}
          <p className="mt-1 text-xs opacity-75">
            {conector.integrationName ? `Conexión: ${conector.integrationName} · ` : ''}
            {conector.isActive === false ? 'Apagado' : `Cada ${conector.schedule?.everyMinutes ?? 10} min, de ${conector.schedule?.from ?? '06:00'} a ${conector.schedule?.to ?? '20:00'}`}
          </p>
        </div>
      </div>
      {dias.length ? (
        <ul className="mt-3 space-y-2">
          {dias.map((d) => (
            <li key={d.date} className="rounded-lg bg-white/80 p-3 text-slate-700">
              <p className="text-xs font-semibold text-slate-900">
                {d.date} · {d.received} recibidas
              </p>
              <ul className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs">
                {cifrasDelDia(d).map((c) => (
                  <li key={c.texto}>
                    <span className={cn('font-semibold tabular-nums', c.valor > 0 ? CIFRA[c.tono] : 'text-slate-400')}>{c.valor}</span> {c.texto}
                  </li>
                ))}
              </ul>
              {textoDePacientesPendientes(d.pendingPatient) ? <p className="mt-1.5 text-xs text-brand-800">{textoDePacientesPendientes(d.pendingPatient)}</p> : null}
              {d.errors.length ? (
                <details className="group mt-2">
                  <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-red-700">
                    <CaretDown size={12} className="transition-transform group-open:rotate-180" aria-hidden />
                    Ver {d.errors.length} {d.errors.length === 1 ? 'error' : 'errores'}
                  </summary>
                  <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
                    {d.errors.map((e, i) => (
                      <li key={i} className="break-words">
                        {e.externalId ? <span className="font-mono">{e.externalId}</span> : null}
                        {e.field ? <span className="text-slate-400"> · {textoDelCampoConError(e.field)}</span> : null} — {e.message}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

function ResultadoDeLaPrueba({ prueba, saludPlus, alCerrar }: { prueba: ResultadoDeLaPruebaDelConector; saludPlus: boolean; alCerrar: () => void }) {
  return (
    <section className="rounded-xl border border-borde bg-superficie p-5 shadow-sm" aria-labelledby="resultado-de-la-prueba">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 id="resultado-de-la-prueba" className="text-base font-semibold text-tinta">
            Resultado de la prueba
          </h3>
          <p className="text-sm text-slate-500">
            Agenda del {prueba.date}.{saludPlus && prueba.ok ? ' Muestra de la primera página (hasta 500 citas) y el paciente de 5.' : ''} No se guardó nada.
          </p>
        </div>
        <button type="button" onClick={alCerrar} aria-label="Cerrar el resultado" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600">
          <XCircle size={20} aria-hidden />
        </button>
      </header>

      {!prueba.ok ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800 break-words">
          {prueba.error}
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { texto: 'Recibidas', valor: prueba.received, tono: 'text-slate-900' },
              { texto: 'Válidas', valor: prueba.valid, tono: 'text-emerald-700' },
              { texto: 'Ignoradas', valor: prueba.ignored, tono: 'text-slate-600' },
              { texto: 'De otro día', valor: prueba.otherDay, tono: 'text-amber-700' },
            ].map((c) => (
              <div key={c.texto} className="rounded-lg bg-slate-50 px-3 py-2.5">
                <dt className="text-xs text-slate-500">{c.texto}</dt>
                <dd className={cn('text-2xl font-semibold tabular-nums', c.tono)}>{c.valor}</dd>
              </div>
            ))}
          </dl>

          {textoDePacientesPendientes(prueba.pendingPatient) ? <p className="mt-4 text-sm text-brand-800">{textoDePacientesPendientes(prueba.pendingPatient)}</p> : null}
          {prueba.unlinked?.length ? (
            <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
              Sin enlazar: {prueba.unlinked.map((m) => `${m.name} (${m.appointments})`).join(', ')}. Sus citas no se cargarán hasta enlazarlos.
            </p>
          ) : null}
          {prueba.preview.length ? (
            <div className="mt-5">
              <p className="mb-2 text-sm font-medium text-slate-700">Así las entendió DigiTurno (las primeras {prueba.preview.length})</p>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="px-3 py-2 font-medium">Id</th>
                      <th className="px-3 py-2 font-medium">Paciente</th>
                      <th className="px-3 py-2 font-medium">Médico</th>
                      <th className="px-3 py-2 font-medium">Servicio</th>
                      <th className="px-3 py-2 font-medium">Fecha y hora</th>
                      <th className="px-3 py-2 font-medium">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {prueba.preview.map((cita) => (
                      <tr key={cita.externalId}>
                        <td className="px-3 py-2 font-mono text-xs">{cita.externalId}</td>
                        <td className="px-3 py-2">
                          <span className="block">{cita.patient.name}</span>
                          <span className="font-mono text-xs text-slate-500">
                            {cita.patient.documentType ? `${cita.patient.documentType} ` : ''}
                            {cita.patient.document}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-mono text-xs">{cita.professionalKey}</td>
                        <td className="px-3 py-2 text-xs">{cita.serviceKey ?? '—'}</td>
                        <td className="px-3 py-2 tabular-nums">
                          {cita.date} {cita.time}
                        </td>
                        <td className="px-3 py-2 text-xs">{cita.status === 'CANCELLED' ? <span className="text-amber-700">Cancelada</span> : 'Programada'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-500">Ninguna cita válida para mostrar.</p>
          )}

          {prueba.errors.length ? (
            <div className="mt-5">
              <p className="mb-2 text-sm font-medium text-red-700">Errores de lectura ({prueba.errors.length})</p>
              <ul className="divide-y divide-red-100 rounded-lg border border-red-200 bg-red-50/60 text-sm">
                {prueba.errors.map((e, i) => (
                  <li key={i} className="flex flex-wrap gap-x-3 gap-y-0.5 px-3 py-2">
                    <span className="font-mono text-xs text-slate-500">#{e.index}</span>
                    {e.externalId ? <span className="font-mono text-xs">{e.externalId}</span> : null}
                    <span className="font-mono text-xs text-red-700">{textoDelCampoConError(e.field)}</span>
                    <span className="text-slate-700">{e.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      )}
    </section>
  )
}
