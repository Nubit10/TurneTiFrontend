'use client'

/**
 * Demo del digiturno, pagina `/demo` (SPEC-08): el visitante prueba el digiturno. Arriba el
 * televisor de la sala de espera; abajo el panel del operador con la cola.
 * Al llamar, el televisor muestra el nombre y el consultorio y suena el
 * llamado (campana y voz). Todo en el navegador, con pacientes ficticios.
 */
import { useEffect, useRef, useState } from 'react'
import {
  ArrowCounterClockwise,
  ArrowUp,
  ArrowsClockwise,
  Check,
  Clock,
  Monitor,
  Play,
  SpeakerHigh,
  SpeakerSlash,
  Stethoscope,
  User,
} from '@phosphor-icons/react'
import {
  completar,
  enEspera,
  estadoInicial,
  fraseDelLlamado,
  llamar,
  pacienteSeleccionado,
  pasoDelRecorrido,
  rellamar,
  seleccionar,
  type EstadoDeLaDemo,
  type EstadoDelPaciente,
} from '@/lib/demo-digiturno/demo'
import { LogoMini, Titulo } from './piezas'
import { useVozDeLaDemo } from './useVozDeLaDemo'

const MS_ENTRE_PASOS = 6000

const horaDeAhora = () => new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false })

const ESTADOS: Record<EstadoDelPaciente, { texto: string; clase: string }> = {
  espera: { texto: 'En espera', clase: 'bg-slate-100 text-slate-600' },
  llamado: { texto: 'Llamado', clase: 'bg-[#dce9ff] text-[#0b3fae]' },
  atendido: { texto: 'Atendido', clase: 'bg-emerald-50 text-emerald-700' },
}

type Modo = 'libre' | 'guiado'

function useHora() {
  const [hora, setHora] = useState<string | null>(null)
  useEffect(() => {
    const poner = () => setHora(horaDeAhora())
    const primera = setTimeout(poner, 0)
    const reloj = setInterval(poner, 1000)
    return () => {
      clearTimeout(primera)
      clearInterval(reloj)
    }
  }, [])
  return hora
}

export function SeccionDemo() {
  const [estado, setEstado] = useState<EstadoDeLaDemo>(estadoInicial)
  const [modo, setModo] = useState<Modo>('libre')
  const [silencio, setSilencio] = useState(false)
  const hora = useHora()
  const { anunciar, callar, prepararAudio, disponible } = useVozDeLaDemo()

  const estadoActual = useRef(estado)
  useEffect(() => {
    estadoActual.current = estado
  })

  // Cada llamado o rellamado suena una vez.
  const llamadosSonados = useRef(0)
  useEffect(() => {
    if (estado.llamados === llamadosSonados.current) return
    llamadosSonados.current = estado.llamados
    if (!silencio && estado.actual) anunciar(fraseDelLlamado(estado.actual))
  }, [estado.llamados, estado.actual, silencio, anunciar])

  // Recorrido guiado: un llamado cada pocos segundos hasta vaciar la cola.
  useEffect(() => {
    if (modo !== 'guiado') return
    const pasos = setInterval(() => {
      const siguiente = pasoDelRecorrido(estadoActual.current, horaDeAhora())
      setEstado(siguiente)
      if (enEspera(siguiente) === 0) setModo('libre')
    }, MS_ENTRE_PASOS)
    return () => clearInterval(pasos)
  }, [modo])

  const iniciarRecorrido = () => {
    prepararAudio()
    llamadosSonados.current = 0
    setEstado(pasoDelRecorrido(estadoInicial(), horaDeAhora()))
    setModo('guiado')
  }

  /** Cualquier accion del visitante en el panel detiene el recorrido. */
  const aMano = (cambio: (e: EstadoDeLaDemo) => EstadoDeLaDemo) => {
    prepararAudio()
    setModo('libre')
    setEstado((e) => cambio(e))
  }

  const alternarSonido = () => {
    prepararAudio()
    if (!silencio) callar()
    setSilencio((s) => !s)
  }

  const reiniciar = () => {
    callar()
    llamadosSonados.current = 0
    setModo('libre')
    setEstado(estadoInicial())
  }

  const seleccionado = pacienteSeleccionado(estado)
  const quedan = enEspera(estado)
  const totalLlamados = estado.pacientes.filter((p) => p.estado !== 'espera').length

  return (
    <section className="bg-gradient-to-b from-white to-inicio-fondo">
      <div className="mx-auto max-w-[1200px] px-5 py-12 sm:px-8 lg:py-16">
        <div className="text-center">
          <Titulo como="h1" texto="Demo interactiva del" resaltado="digiturno" className="text-[2rem] leading-tight sm:text-[2.6rem]" />
          <p className="mx-auto mt-3 max-w-[620px] text-inicio-tinta-suave">
            Llama a un paciente desde el panel del operador y mira cómo aparece al instante en la pantalla de la sala de espera.
          </p>
        </div>

        {/* Controles */}
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={iniciarRecorrido}
            className="inline-flex items-center gap-2.5 rounded-xl bg-inicio-azul px-5 py-3 font-semibold text-white shadow-[0_8px_20px_-8px_rgba(5,89,244,0.7)] transition-colors hover:bg-inicio-azul-hover"
          >
            <Play size={18} weight="fill" />
            {modo === 'guiado' ? 'Reiniciar recorrido' : 'Iniciar recorrido guiado'}
          </button>
          <button
            type="button"
            onClick={alternarSonido}
            aria-pressed={silencio}
            className="inline-flex items-center gap-2.5 rounded-xl border border-inicio-borde bg-white px-5 py-3 font-medium text-inicio-tinta transition-colors hover:border-inicio-azul/40"
          >
            {silencio ? <SpeakerSlash size={20} /> : <SpeakerHigh size={20} />}
            {silencio ? 'Activar sonido' : 'Silenciar'}
          </button>
        </div>
        {disponible === 'no' && !silencio ? (
          <p className="mt-3 text-center text-sm text-inicio-tinta-suave">
            Este navegador no tiene una voz en español: sonará solo la campana del llamado.
          </p>
        ) : null}

        {/* Televisor de la sala de espera */}
        <div className="mx-auto mt-10 max-w-[1000px] rounded-[22px] bg-[#1b2230] p-2.5 shadow-[0_30px_60px_-25px_rgba(16,24,40,0.55)] sm:p-3">
          <div className="overflow-hidden rounded-[14px] bg-white">
            <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#0b3fae] to-inicio-azul px-4 py-3 text-white sm:px-6">
              <span className="rounded-md bg-white px-2 py-1">
                <LogoMini alto={18} />
              </span>
              <span className="hidden text-sm text-white/85 sm:block">Digiturno – Sala de espera</span>
              <span className="text-xl font-bold tabular-nums sm:text-2xl" suppressHydrationWarning>
                {hora ?? '--:--'}
              </span>
            </div>

            <div className="grid lg:grid-cols-[1fr_280px]">
              <div
                className="relative flex min-h-[260px] flex-col items-center justify-center bg-gradient-to-br from-[#eef5fe] via-white to-[#e3eefe] px-5 py-10 text-center"
                aria-live="polite"
              >
                {estado.actual ? (
                  <div key={estado.llamados} className="flex animate-pop-in flex-col items-center">
                    <span className="relative inline-flex items-center gap-2 rounded-full bg-inicio-azul-suave px-5 py-2 font-semibold text-inicio-azul">
                      <span className="absolute inset-0 animate-ping rounded-full bg-inicio-azul/15 [animation-iteration-count:3]" />
                      <SpeakerHigh size={20} weight="bold" />
                      Paciente llamado
                    </span>
                    <p className="mt-5 text-[2.2rem] font-extrabold leading-[1.05] tracking-[-0.03em] text-inicio-tinta sm:text-[3.4rem]">
                      {estado.actual.nombre}
                    </p>
                    <span className="mt-6 inline-flex items-center gap-3 rounded-full bg-gradient-to-r from-[#0b3fae] to-inicio-azul px-7 py-3 text-2xl font-bold text-white shadow-[0_12px_28px_-12px_rgba(5,89,244,0.8)] sm:text-3xl">
                      <Stethoscope size={30} weight="bold" />
                      Consultorio {estado.actual.consultorio}
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center text-inicio-tinta-suave">
                    <Monitor size={44} className="text-inicio-azul/60" />
                    <p className="mt-3 text-lg font-semibold text-inicio-tinta">Esperando el primer llamado</p>
                    <p className="mt-1 text-sm">Toca «Llamar paciente» en el panel del operador.</p>
                  </div>
                )}
              </div>

              <aside className="border-t border-inicio-borde bg-[#f7faff] p-4 lg:border-l lg:border-t-0">
                <h3 className="flex items-center gap-2 rounded-lg bg-inicio-azul-suave/70 px-3 py-2 font-semibold text-inicio-tinta">
                  <Clock size={20} /> Llamados recientes
                </h3>
                {estado.recientes.length > 0 ? (
                  <ul className="mt-1 divide-y divide-inicio-borde">
                    {estado.recientes.map((l) => (
                      <li key={`${l.pacienteId}-${l.hora}`} className="flex animate-fade-in items-center justify-between gap-2 px-2 py-3">
                        <div>
                          <p className="font-semibold text-inicio-tinta">{l.nombre}</p>
                          <p className="text-sm text-inicio-tinta-suave">Consultorio {l.consultorio}</p>
                        </div>
                        <span className="rounded-md bg-white px-2 py-1 text-sm tabular-nums text-inicio-tinta-suave ring-1 ring-inicio-borde">
                          {l.hora}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-2 py-4 text-sm text-inicio-tinta-suave">Aún no hay llamados anteriores.</p>
                )}
              </aside>
            </div>
          </div>
        </div>

        {/* Puente entre el panel y la pantalla */}
        <div className="flex flex-col items-center">
          <ArrowUp size={26} weight="bold" className="mt-3 text-inicio-azul" />
          <p className="mt-2 inline-flex max-w-full items-center gap-3 rounded-full border border-inicio-azul/30 bg-white px-5 py-2.5 text-center text-sm font-medium text-[#0b3fae] sm:text-base">
            <Monitor size={22} className="shrink-0" />
            {modo === 'guiado' && seleccionado
              ? `Recorrido guiado · llamado ${totalLlamados} de ${estado.pacientes.length}: el operador llama a ${seleccionado.nombre} y la sala lo ve al instante.`
              : 'Al llamar un paciente, el digiturno se actualiza al instante.'}
          </p>
        </div>

        {/* Panel del operador */}
        <div className="mx-auto mt-6 max-w-[1080px] rounded-2xl border border-inicio-borde bg-white p-4 shadow-[0_20px_50px_-30px_rgba(16,24,40,0.35)] sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-3 text-xl font-bold text-inicio-tinta">
              <span className="grid size-10 place-items-center rounded-xl bg-inicio-azul text-white">
                <User size={22} weight="bold" />
              </span>
              Panel del operador
            </h3>
            {quedan === 0 ? (
              <button
                type="button"
                onClick={reiniciar}
                className="inline-flex items-center gap-2 rounded-lg border border-inicio-borde px-3 py-2 text-sm font-medium text-inicio-tinta hover:border-inicio-azul/40"
              >
                <ArrowCounterClockwise size={16} /> Reiniciar demo
              </button>
            ) : null}
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-[1.45fr_1fr]">
            {/* Cola */}
            <div className="overflow-hidden rounded-xl border border-inicio-borde">
              <div className="grid grid-cols-[1fr_auto] gap-3 bg-[#f4f7fc] px-4 py-2.5 text-sm text-inicio-tinta-suave sm:grid-cols-[1fr_120px_100px]">
                <span>Cola de pacientes ({quedan})</span>
                <span className="hidden sm:block">Consultorio</span>
                <span>Estado</span>
              </div>
              <ul>
                {estado.pacientes.map((p, i) => {
                  const activo = p.id === estado.seleccionado
                  return (
                    <li key={p.id} className="border-t border-inicio-borde first:border-t-0">
                      <button
                        type="button"
                        onClick={() => aMano((e) => seleccionar(e, p.id))}
                        aria-pressed={activo}
                        className={`grid w-full grid-cols-[1fr_auto] items-center gap-3 px-4 py-3 text-left transition-colors sm:grid-cols-[1fr_120px_100px] ${
                          activo ? 'bg-inicio-azul-suave' : 'hover:bg-[#f7faff]'
                        } ${p.estado === 'atendido' ? 'opacity-60' : ''}`}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <span
                            className={`grid size-7 shrink-0 place-items-center rounded-md text-sm font-bold ${
                              activo ? 'bg-inicio-azul text-white' : 'bg-slate-100 text-inicio-tinta'
                            }`}
                          >
                            {i + 1}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-inicio-tinta">{p.nombre}</span>
                            <span className="block text-xs text-inicio-tinta-suave sm:hidden">Consultorio {p.consultorio}</span>
                          </span>
                        </span>
                        <span className="hidden text-inicio-tinta-suave sm:block">Consultorio {p.consultorio}</span>
                        <span className={`justify-self-start rounded-full px-2.5 py-1 text-xs font-semibold ${ESTADOS[p.estado].clase}`}>
                          {ESTADOS[p.estado].texto}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>

            {/* Paciente seleccionado */}
            <div className="flex flex-col rounded-xl border border-inicio-borde bg-[#f7faff] p-4">
              <p className="flex items-center gap-2 text-sm text-inicio-tinta-suave">
                <User size={18} /> Paciente seleccionado
              </p>
              {seleccionado ? (
                <>
                  <div className="mt-3 rounded-xl bg-white px-4 py-5 text-center ring-1 ring-inicio-borde">
                    <p className="text-2xl font-extrabold tracking-[-0.02em] text-inicio-tinta">{seleccionado.nombre}</p>
                    <span className="mt-2 inline-flex items-center gap-2 rounded-full bg-inicio-azul-suave px-4 py-1.5 font-semibold text-inicio-azul">
                      <Stethoscope size={18} /> Consultorio {seleccionado.consultorio}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => aMano((e) => llamar(e, horaDeAhora()))}
                    disabled={seleccionado.estado !== 'espera'}
                    className="mt-4 inline-flex items-center justify-center gap-3 rounded-xl bg-inicio-azul px-5 py-3.5 text-lg font-bold text-white shadow-[0_10px_24px_-10px_rgba(5,89,244,0.8)] transition-colors hover:bg-inicio-azul-hover disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
                  >
                    <SpeakerHigh size={24} weight="fill" />
                    Llamar paciente
                  </button>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => aMano((e) => rellamar(e, horaDeAhora()))}
                      disabled={seleccionado.estado !== 'llamado'}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-inicio-borde bg-white px-3 py-2.5 font-semibold text-inicio-tinta transition-colors hover:border-inicio-azul/40 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <ArrowsClockwise size={18} /> Rellamar
                    </button>
                    <button
                      type="button"
                      onClick={() => aMano(completar)}
                      disabled={seleccionado.estado !== 'llamado'}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-inicio-borde bg-white px-3 py-2.5 font-semibold text-inicio-tinta transition-colors hover:border-inicio-azul/40 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Check size={18} /> Completar
                    </button>
                  </div>
                  <p className="mt-3 text-center text-xs text-inicio-tinta-suave">
                    {seleccionado.estado === 'espera'
                      ? 'Llámalo y mira la pantalla de arriba.'
                      : seleccionado.estado === 'llamado'
                        ? 'Ya está en pantalla. Rellama o complétalo para pasar al siguiente.'
                        : 'Ya fue atendido. Elige otro paciente de la cola.'}
                  </p>
                </>
              ) : null}
            </div>
          </div>
        </div>
        <p className="mt-4 text-center text-xs text-inicio-tinta-suave">Pacientes ficticios. La demo funciona en tu navegador y no guarda nada.</p>
      </div>
    </section>
  )
}
