'use client'

/**
 * Demo del digiturno, pagina `/demo` (SPEC-08, mejorada en SPEC-12): el
 * visitante elige un area (consulta, examenes, resultados) y prueba el
 * llamado. Televisor y panel van lado a lado desde 1280 px para que el
 * efecto del llamado se vea en la misma vista; en pantallas menores el panel
 * repite "Ahora en pantalla". Al llamar suena la campana y la voz. Todo en
 * el navegador, con pacientes ficticios.
 */
import { useEffect, useRef, useState } from 'react'
import {
  ArrowCounterClockwise,
  ArrowsClockwise,
  Check,
  Clock,
  Flask,
  FileText,
  Monitor,
  Play,
  SpeakerHigh,
  SpeakerSlash,
  Stethoscope,
  User,
} from '@phosphor-icons/react'
import type { Icon } from '@phosphor-icons/react'
import {
  AREAS,
  completar,
  enEspera,
  estadoInicial,
  fraseDelLlamado,
  llamarSiguiente,
  lugarVisible,
  pacienteSeleccionado,
  pasoDelRecorrido,
  rellamar,
  seleccionar,
  type AreaDeLaDemo,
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

const ICONO_DEL_AREA: Record<AreaDeLaDemo, Icon> = {
  consulta: Stethoscope,
  examenes: Flask,
  resultados: FileText,
}

const ORDEN_DE_AREAS: AreaDeLaDemo[] = ['consulta', 'examenes', 'resultados']

/** Nombre corto para las pestañas en celular: las tres caben sin desplazar. */
const NOMBRE_CORTO: Record<AreaDeLaDemo, string> = {
  consulta: 'Consulta',
  examenes: 'Exámenes',
  resultados: 'Resultados',
}

const PASOS_DE_USO = ['Elige un área', 'Toca «Llamar siguiente»', 'Mira y escucha la sala']

const FOCO = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inicio-azul'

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
    if (!silencio && estado.actual) anunciar(fraseDelLlamado(estado.actual, estado.area))
  }, [estado.llamados, estado.actual, estado.area, silencio, anunciar])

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
    setEstado(pasoDelRecorrido(estadoInicial(estado.area), horaDeAhora()))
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

  const empezarDeNuevo = (area: AreaDeLaDemo) => {
    callar()
    llamadosSonados.current = 0
    setModo('libre')
    setEstado(estadoInicial(area))
  }

  const seleccionado = pacienteSeleccionado(estado)
  const quedan = enEspera(estado)
  const totalLlamados = estado.pacientes.filter((p) => p.estado !== 'espera').length
  const area = AREAS[estado.area]
  const IconoArea = ICONO_DEL_AREA[estado.area]
  const enPantalla = estado.actual
  const textoDelBoton =
    seleccionado?.estado === 'espera' && enPantalla?.pacienteId !== seleccionado.id
      ? `Llamar a ${seleccionado.nombre}`
      : 'Llamar siguiente'

  return (
    <section className="bg-gradient-to-b from-white to-inicio-fondo">
      <div className="mx-auto max-w-[1240px] px-5 pb-12 pt-8 sm:px-8 lg:pb-14 lg:pt-10">
        {/* Encabezado y como usarla */}
        <div className="text-center">
          <Titulo como="h1" texto="Prueba el" resaltado="digiturno" className="text-[2rem] leading-tight sm:text-[2.6rem]" />
          <p className="mx-auto mt-3 max-w-[640px] text-inicio-tinta-suave">
            Llama a un paciente desde el panel y mira cómo aparece al instante en el televisor de la sala, con campana y
            voz.
          </p>
          <ol className="mt-5 flex flex-wrap justify-center gap-2 text-sm">
            {PASOS_DE_USO.map((paso, n) => (
              <li key={paso} className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 ring-1 ring-inicio-borde">
                <span className="grid size-5 place-items-center rounded-full bg-inicio-azul text-[11px] font-bold text-white">
                  {n + 1}
                </span>
                <span className="text-inicio-tinta">{paso}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Areas y controles */}
        <div className="mt-6 flex flex-col items-center gap-4 lg:flex-row lg:justify-between">
          <div role="group" aria-label="Área de la demo" className="grid w-full grid-cols-3 gap-1 rounded-2xl bg-white p-1 ring-1 ring-inicio-borde lg:flex lg:w-auto">
            {ORDEN_DE_AREAS.map((clave) => {
              const Icono = ICONO_DEL_AREA[clave]
              const activa = clave === estado.area
              return (
                <button
                  key={clave}
                  type="button"
                  aria-pressed={activa}
                  onClick={() => empezarDeNuevo(clave)}
                  className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2.5 text-sm font-semibold transition-colors sm:gap-2 sm:px-4 ${FOCO} ${
                    activa ? 'bg-inicio-azul text-white shadow-[0_8px_18px_-10px_rgba(5,89,244,0.8)]' : 'text-inicio-tinta-suave hover:bg-inicio-azul-suave hover:text-inicio-azul'
                  }`}
                >
                  <Icono size={18} weight={activa ? 'fill' : 'regular'} className="shrink-0" />
                  <span className="sm:hidden">{NOMBRE_CORTO[clave]}</span>
                  <span className="hidden sm:inline">{AREAS[clave].nombre}</span>
                </button>
              )
            })}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={iniciarRecorrido}
              className={`inline-flex items-center gap-2 rounded-xl border border-inicio-borde bg-white px-4 py-2.5 text-sm font-semibold text-inicio-tinta transition-colors hover:border-inicio-azul hover:text-inicio-azul ${FOCO}`}
            >
              <Play size={16} weight="fill" className="text-inicio-azul" />
              {modo === 'guiado' ? 'Reiniciar recorrido' : 'Recorrido automático'}
            </button>
            <button
              type="button"
              onClick={alternarSonido}
              aria-pressed={silencio}
              className={`inline-flex items-center gap-2 rounded-xl border border-inicio-borde bg-white px-4 py-2.5 text-sm font-semibold text-inicio-tinta transition-colors hover:border-inicio-azul hover:text-inicio-azul ${FOCO}`}
            >
              {silencio ? <SpeakerSlash size={18} /> : <SpeakerHigh size={18} />}
              {silencio ? 'Activar sonido' : 'Silenciar'}
            </button>
          </div>
        </div>
        <p className="mt-3 text-center text-sm text-inicio-tinta-suave lg:text-left">
          Cada área de tu institución puede tener su propia fila y su propio televisor.
        </p>
        {disponible === 'no' && !silencio && estado.llamados > 0 ? (
          <p role="status" className="mt-2 text-center text-sm text-inicio-tinta-suave lg:text-left">
            Este navegador no tiene una voz en español: sonará solo la campana del llamado.
          </p>
        ) : null}

        <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.25fr_1fr]">
          {/* Televisor de la sala */}
          <div className="rounded-[22px] bg-[#1b2230] p-2.5 shadow-[0_30px_60px_-25px_rgba(16,24,40,0.55)] sm:p-3">
            <div className="overflow-hidden rounded-[14px] bg-white">
              <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#0b3fae] to-inicio-azul px-4 py-3 text-white sm:px-5">
                <span className="rounded-md bg-white px-2 py-1">
                  <LogoMini alto={18} />
                </span>
                <span className="hidden items-center gap-2 text-sm font-semibold text-white/90 sm:inline-flex">
                  <IconoArea size={18} /> {area.nombre}
                </span>
                <span className="text-xl font-bold tabular-nums sm:text-2xl" suppressHydrationWarning>
                  {hora ?? '--:--'}
                </span>
              </div>

              <div
                className="relative flex min-h-[250px] flex-col items-center justify-center bg-gradient-to-br from-[#eef5fe] via-white to-[#e3eefe] px-5 py-9 text-center"
                aria-live="polite"
              >
                {enPantalla ? (
                  <div key={estado.llamados} className="flex animate-pop-in flex-col items-center">
                    <span className="relative inline-flex items-center gap-2 rounded-full bg-inicio-azul-suave px-5 py-2 font-semibold text-inicio-azul">
                      <span className="absolute inset-0 animate-ping rounded-full bg-inicio-azul/15 [animation-iteration-count:3]" />
                      <SpeakerHigh size={20} weight="bold" />
                      Paciente llamado
                    </span>
                    <p className="mt-5 text-[2rem] font-extrabold leading-[1.05] tracking-[-0.03em] text-inicio-tinta sm:text-[3rem]">
                      {enPantalla.nombre}
                    </p>
                    <span className="mt-5 inline-flex items-center gap-3 rounded-full bg-gradient-to-r from-[#0b3fae] to-inicio-azul px-7 py-3 text-2xl font-bold text-white shadow-[0_12px_28px_-12px_rgba(5,89,244,0.8)] sm:text-3xl">
                      <IconoArea size={30} weight="bold" />
                      {lugarVisible(estado.area, enPantalla.consultorio)}
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center text-inicio-tinta-suave">
                    <Monitor size={44} className="text-inicio-azul/60" />
                    <p className="mt-3 text-lg font-semibold text-inicio-tinta">Esperando el primer llamado</p>
                    <p className="mt-1 text-sm">Toca «Llamar siguiente» en el panel.</p>
                  </div>
                )}
              </div>

              <div className="border-t border-inicio-borde bg-[#f7faff] px-4 py-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-inicio-tinta">
                  <Clock size={18} /> Llamados recientes
                </p>
                {estado.recientes.length > 0 ? (
                  <ul className="mt-2 grid gap-2 sm:grid-cols-3">
                    {estado.recientes.map((l) => (
                      <li
                        key={`${l.pacienteId}-${l.hora}`}
                        className="flex animate-fade-in items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 ring-1 ring-inicio-borde"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-inicio-tinta">{l.nombre}</span>
                          <span className="block text-xs text-inicio-tinta-suave">{lugarVisible(estado.area, l.consultorio)}</span>
                        </span>
                        <span className="text-xs tabular-nums text-inicio-tinta-suave">{l.hora}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-sm text-inicio-tinta-suave">Aún no hay llamados anteriores.</p>
                )}
              </div>
            </div>
          </div>

          {/* Panel del operador */}
          <div className="rounded-2xl border border-inicio-borde bg-white p-4 shadow-[0_20px_50px_-30px_rgba(16,24,40,0.35)] sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-3 text-lg font-bold text-inicio-tinta">
                <span className="grid size-9 place-items-center rounded-xl bg-inicio-azul text-white">
                  <User size={20} weight="bold" />
                </span>
                Panel del operador
              </h2>
              {quedan === 0 ? (
                <button
                  type="button"
                  onClick={() => empezarDeNuevo(estado.area)}
                  className={`inline-flex items-center gap-2 rounded-lg border border-inicio-borde px-3 py-2 text-sm font-medium text-inicio-tinta hover:border-inicio-azul/40 ${FOCO}`}
                >
                  <ArrowCounterClockwise size={16} /> Empezar de nuevo
                </button>
              ) : (
                <span className="text-sm text-inicio-tinta-suave">{quedan} en espera</span>
              )}
            </div>

            {/* Lo que ve la sala, para pantallas donde el televisor queda arriba */}
            <p className="mt-3 flex items-center gap-2 rounded-xl bg-inicio-azul-suave px-3 py-2 text-sm text-[#0b3fae] xl:hidden" aria-hidden="true">
              <Monitor size={18} className="shrink-0" />
              {enPantalla
                ? `En pantalla: ${enPantalla.nombre} · ${lugarVisible(estado.area, enPantalla.consultorio)}`
                : 'El televisor de arriba muestra cada llamado.'}
            </p>

            <ul className="mt-4 overflow-hidden rounded-xl border border-inicio-borde">
              {estado.pacientes.map((p, i) => {
                const activo = p.id === estado.seleccionado
                return (
                  <li key={p.id} className="border-t border-inicio-borde first:border-t-0">
                    <button
                      type="button"
                      onClick={() => aMano((e) => seleccionar(e, p.id))}
                      aria-pressed={activo}
                      className={`grid w-full grid-cols-[1fr_auto] items-center gap-3 px-3 py-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-inicio-azul ${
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
                          <span className="block text-xs text-inicio-tinta-suave">{lugarVisible(estado.area, p.consultorio)}</span>
                        </span>
                      </span>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${ESTADOS[p.estado].clase}`}>
                        {ESTADOS[p.estado].texto}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>

            <button
              type="button"
              onClick={() => aMano((e) => llamarSiguiente(e, horaDeAhora()))}
              disabled={quedan === 0}
              className={`mt-4 inline-flex w-full items-center justify-center gap-3 rounded-xl bg-inicio-azul px-5 py-3.5 text-lg font-bold text-white shadow-[0_10px_24px_-10px_rgba(5,89,244,0.8)] transition-colors hover:bg-inicio-azul-hover disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none ${FOCO}`}
            >
              <SpeakerHigh size={24} weight="fill" className="shrink-0" />
              <span className="truncate">{quedan === 0 ? 'No queda nadie en espera' : textoDelBoton}</span>
            </button>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => aMano((e) => rellamar(e, horaDeAhora()))}
                disabled={seleccionado?.estado !== 'llamado'}
                className={`inline-flex items-center justify-center gap-2 rounded-xl border border-inicio-borde bg-white px-3 py-2.5 font-semibold text-inicio-tinta transition-colors hover:border-inicio-azul/40 disabled:cursor-not-allowed disabled:opacity-50 ${FOCO}`}
              >
                <ArrowsClockwise size={18} /> Repetir llamado
              </button>
              <button
                type="button"
                onClick={() => aMano(completar)}
                disabled={seleccionado?.estado !== 'llamado'}
                className={`inline-flex items-center justify-center gap-2 rounded-xl border border-inicio-borde bg-white px-3 py-2.5 font-semibold text-inicio-tinta transition-colors hover:border-inicio-azul/40 disabled:cursor-not-allowed disabled:opacity-50 ${FOCO}`}
              >
                <Check size={18} /> Atendido
              </button>
            </div>
            <p className="mt-3 text-center text-xs text-inicio-tinta-suave">
              {modo === 'guiado'
                ? `Recorrido automático · llamado ${totalLlamados} de ${estado.pacientes.length}. Toca el panel para tomar el control.`
                : 'Puedes elegir un paciente de la fila antes de llamar.'}
            </p>
          </div>
        </div>
        <p className="mt-5 text-center text-xs text-inicio-tinta-suave">Pacientes ficticios. La demo funciona en tu navegador y no guarda nada.</p>
      </div>
    </section>
  )
}
