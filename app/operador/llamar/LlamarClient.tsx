'use client'

/**
 * Admisiones (SPEC-39, SPEC-47): la admisionista, en una ventanilla de una
 * sala, llama a quien llego sin cita y lo manda a la fila de un medico.
 *
 * 1. Si el administrador le asigno una ventanilla (SPEC-50) entra directo a
 *    ella. Si no, la elige con tarjetas y se recuerda en el equipo; arriba
 *    queda "Laboratorio · Ventanilla 1" para cambiarla.
 * 2. `GET /admissions/desk?officeId=`: la persona abierta, la fila, las
 *    atendidas de hoy y si puede registrar o llamar en cualquier orden.
 * 3. Cada accion manda `openTicketId`: si la pantalla estaba vieja (doble
 *    toque, otra pestaña), el 409 `stale_screen` trae la buena y se pinta sin
 *    error.
 * 4. Con consultorios asignados, un toque en una tarjeta la cierra como atendida
 *    y la pone en la fila del medico. "Atendidos hace poco" deja enviarla
 *    despues o cambiarle el destino mientras espera.
 * 5. "Registrar a alguien aqui": anotar y enviar sin pasar por la fila.
 *
 * En vivo por el canal del personal (`admissions.changed` de su sala). Ademas
 * relee cada 60 s: mantiene la ventanilla como atendida (de ahi sale el modulo
 * sugerido del portero). Barra espaciadora = "Llamar siguiente", sin nadie
 * abierto.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowsClockwise, CaretDown, MapPin, Microphone, WarningCircle, WifiSlash } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { IndicadorConexion } from '@/components/ui/IndicadorConexion'
import AtendidosHacePoco from '@/components/admisiones/AtendidosHacePoco'
import DestinosParaEnviar, { useDestinosParaEnviar } from '@/components/admisiones/DestinosParaEnviar'
import useEnvioAlConsultorio from '@/components/admisiones/useEnvioAlConsultorio'
import Modal from '@/components/ui/Modal'
import FormularioDeRegistro from '@/components/admisiones/FormularioDeRegistro'
import { useCargaConReintento, useRecargaEnVivo, useUltimaPeticion } from '@/lib/hooks'
import { esReintentable, type ResultadoDeCarga } from '@/lib/api/reintento'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import { sonarCampana } from '@/lib/turnos/anuncio'
import { cn } from '@/lib/ui'
import {
  RUTA_LLAMAR_SIGUIENTE_EN_ADMISION,
  RUTA_OPCIONES_DE_ADMISION,
  RUTA_SALAS_PARA_REGISTRAR,
  rutaDeAccionEnAdmision,
  rutaDelEscritorioDeAdmision,
} from '@/lib/contratos/admisiones'
import {
  LLAVE_PUESTO_DEL_EQUIPO,
  clasificarErrorDeAdmision,
  escritorioDeAdmisionDesdeBackend,
  interesaAAdmisiones,
  interesaALosDestinos,
  leerPuestoGuardado,
  opcionesDeAdmisionDesdeBackend,
  puestoAsignado,
  puestoSinPreguntar,
  puestoVigente,
  resultadoDeAdmisionDesdeBackend,
  rotuloDelPuesto,
  salasParaRegistrarDesdeBackend,
  type EscritorioDeAdmision,
  type PersonaEnAdmision,
  type PuestoElegido,
  type PuestoGuardado,
  type PuestoParaElegir,
  type SalaConPuestos,
  type SalaParaRegistrar,
} from '@/lib/admisiones/backend'
import { AvisoDeEnvio, FilaDeLaSala, SinConexionAlPuesto, TarjetaDeLaPersona, type AccionDeAdmision } from './PiezasDeAdmisiones'
import estilos from './admisiones.module.css'

const LLAVE_SONIDO = 'turnos-admisiones-sonido'
const MS_RELECTURA_DE_LA_VENTANILLA = 60_000

function leerGuardado(): PuestoGuardado | null {
  try {
    return leerPuestoGuardado(window.localStorage.getItem(LLAVE_PUESTO_DEL_EQUIPO))
  } catch {
    return null
  }
}

function guardar(eleccion: PuestoGuardado) {
  try {
    window.localStorage.setItem(LLAVE_PUESTO_DEL_EQUIPO, JSON.stringify(eleccion))
  } catch {
    // Sin almacenamiento: se elige otra vez al volver.
  }
}

export default function LlamarClient({
  ingreso = 0,
}: {
  /** Cuando inicio sesion: la ventanilla se pregunta una vez por ingreso (SPEC-53). */
  ingreso?: number
}) {
  const [opciones, setOpciones] = useState<SalaConPuestos[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [eleccion, setEleccion] = useState<PuestoElegido | null>(null)
  const [eligiendo, setEligiendo] = useState(false)

  const cargarOpciones = useCallback(async () => {
    setError(null)
    try {
      const lista = opcionesDeAdmisionDesdeBackend(await pedir<unknown>(RUTA_OPCIONES_DE_ADMISION))
      setOpciones(lista)
      const asignado = puestoAsignado(lista)
      if (asignado) setEligiendo(false)
      setEleccion((actual) => asignado ?? actual ?? puestoSinPreguntar(lista, leerGuardado(), ingreso))
    } catch (e) {
      setError(mensajeDeError(e) ?? 'No hubo respuesta del servidor.')
    }
  }, [ingreso])

  useEffect(() => {
    void cargarOpciones()
  }, [cargarOpciones])

  if (opciones === null) {
    return error ? (
      <EmptyState
        icon={WifiSlash}
        title="No se pudieron cargar las ventanillas"
        description={error}
        action={
          <Button variant="secondary" onClick={() => void cargarOpciones()}>
            Intentar de nuevo
          </Button>
        }
      />
    ) : (
      <Skeleton className="h-80 rounded-2xl" />
    )
  }

  const fija = puestoAsignado(opciones) !== null

  if (!eleccion || eligiendo) {
    return (
      <SelectorDePuesto
        opciones={opciones}
        actual={eleccion}
        ultima={puestoVigente(leerGuardado(), opciones)}
        onElegir={(nueva) => {
          guardar({ ...nueva, ingreso })
          setEleccion(nueva)
          setEligiendo(false)
        }}
        onCancelar={eleccion ? () => setEligiendo(false) : undefined}
      />
    )
  }

  return (
    <EscritorioDelPuesto
      key={eleccion.puestoId}
      eleccion={eleccion}
      fija={fija}
      onCambiar={() => {
        if (!fija) setEligiendo(true)
        void cargarOpciones()
      }}
    />
  )
}

// ---------------------------------------------------------------------------
// Elegir la ventanilla
// ---------------------------------------------------------------------------

function SelectorDePuesto({
  opciones,
  actual,
  ultima,
  onElegir,
  onCancelar,
}: {
  opciones: SalaConPuestos[]
  /** Donde esta ahora; null = acaba de entrar. */
  actual: PuestoElegido | null
  /** La ultima que se uso en este equipo, si sigue libre. */
  ultima: PuestoElegido | null
  onElegir: (e: PuestoElegido) => void
  onCancelar?: () => void
}) {
  // Sin sala fija y con varias salas: primero la sala; con una sola, directo a sus ventanillas.
  const [salaId, setSalaId] = useState<string | null>(() => (opciones.length === 1 ? opciones[0].id : (actual?.salaId ?? ultima?.salaId ?? null)))
  /** Otra persona la tiene abierta: se confirma antes de entrar. */
  const [confirmando, setConfirmando] = useState<PuestoParaElegir | null>(null)
  const sala = opciones.find((s) => s.id === salaId) ?? null

  if (opciones.length === 0) {
    return (
      <EmptyState
        icon={MapPin}
        title="No hay ventanillas para ti"
        description="Pide al administrador que te asigne una en Admisiones."
      />
    )
  }

  const tarjeta = (elegida: boolean, deshabilitada = false) =>
    cn(
      'flex min-h-[5rem] flex-col items-start justify-center gap-1 rounded-2xl border-2 p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
      deshabilitada ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-60' : elegida ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-white hover:border-brand-300',
    )

  return (
    <div className="mx-auto max-w-4xl space-y-6 rounded-2xl border border-borde bg-superficie p-5 sm:p-7">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-tinta">{sala ? '¿En qué ventanilla atiendes hoy?' : '¿En qué admisión atiendes hoy?'}</h2>
          <p className="text-sm text-slate-500">{actual ? 'La fila es la misma en todas: llamas a quien siga.' : 'Te lo preguntamos cada vez que inicias sesión.'}</p>
        </div>
        {onCancelar ? (
          <Button variant="ghost" onClick={onCancelar}>
            Cancelar
          </Button>
        ) : null}
      </div>

      {sala ? (
        <>
          {opciones.length > 1 ? (
            <button type="button" onClick={() => setSalaId(null)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-slate-100 px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-200">
              <MapPin size={15} weight="fill" className="text-brand-600" aria-hidden="true" />
              {sala.nombre}
              <span className="font-normal text-slate-500">· cambiar admisión</span>
            </button>
          ) : null}
          {sala.puestos.length === 0 ? (
            <p className="text-sm text-slate-500">Esta admisión no tiene ventanillas.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {sala.puestos.map((p) => {
                const deOtra = Boolean(p.ocupadoPor) && !p.mio
                const esLaUltima = !actual && ultima?.puestoId === p.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={deOtra}
                    onClick={() => (p.abiertaPor ? setConfirmando(p) : onElegir({ salaId: sala.id, puestoId: p.id }))}
                    className={tarjeta((actual ?? ultima)?.puestoId === p.id, deOtra)}
                  >
                    <span className="text-lg font-semibold text-tinta">{p.nombre}</span>
                    <span className="text-sm text-slate-500">{deOtra ? `${p.ocupadoPor} está atendiendo aquí` : p.abiertaPor ? `La tiene abierta ${p.abiertaPor}` : actual?.puestoId === p.id ? 'Estás aquí' : 'Libre'}</span>
                    {esLaUltima ? <span className="text-xs font-semibold text-brand-700">La última que usaste en este equipo</span> : null}
                  </button>
                )
              })}
            </div>
          )}
        </>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {opciones.map((s) => (
            <button key={s.id} type="button" onClick={() => setSalaId(s.id)} className={tarjeta(false)}>
              <span className="text-lg font-semibold text-tinta">{s.nombre}</span>
              <span className="text-sm text-slate-500">
                {s.piso ?? 'Sin piso'} · {s.esperando === 1 ? '1 esperando' : `${s.esperando} esperando`}
              </span>
            </button>
          ))}
        </div>
      )}

      <Modal
        open={confirmando !== null}
        onClose={() => setConfirmando(null)}
        size="sm"
        title={`${confirmando?.abiertaPor ?? 'Otra persona'} la tiene abierta`}
        footer={
          <div className="flex w-full flex-wrap justify-end gap-2">
            <Button variant="secondary" className="min-h-12" onClick={() => setConfirmando(null)}>
              Elegir otra
            </Button>
            <Button className="min-h-12" onClick={() => sala && confirmando && onElegir({ salaId: sala.id, puestoId: confirmando.id })}>
              Entrar de todos modos
            </Button>
          </div>
        }
      >
        <p className="text-base text-slate-700">Entra solo si vas a reemplazarla: si las dos llaman desde {confirmando?.nombre}, el televisor mandaría a dos personas al mismo sitio.</p>
      </Modal>
    </div>
  )
}

// ---------------------------------------------------------------------------
// La ventanilla
// ---------------------------------------------------------------------------

function EscritorioDelPuesto({
  eleccion,
  fija,
  onCambiar,
}: {
  eleccion: PuestoElegido
  /** Se la asigno el administrador: no hay otra que elegir. */
  fija: boolean
  onCambiar: () => void
}) {
  const [escritorio, setEscritorio] = useState<EscritorioDeAdmision | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [enVuelo, setEnVuelo] = useState<AccionDeAdmision | null>(null)
  const enVueloRef = useRef(false)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [salasParaRegistrar, setSalasParaRegistrar] = useState<SalaParaRegistrar[]>([])
  /** Lo que se toco en "Registrar a alguien aquí"; null = abierto solo si no hay nadie que atender. */
  const [registroTocado, setRegistroTocado] = useState<boolean | null>(null)
  /** Se abrio con un clic: el foco va a Nombre. Si se abrio sola, no se roba la barra espaciadora. */
  const [enfocarRegistro, setEnfocarRegistro] = useState(false)
  /** Cambia tras cada envio directo: el formulario vuelve vacio. */
  const [envios, setEnvios] = useState(0)
  const [ultimoEnvio, setUltimoEnvio] = useState<PersonaEnAdmision | null>(null)
  /** A quien se le elige consultorio en la ventana. */
  const [moviendo, setMoviendo] = useState<PersonaEnAdmision | null>(null)
  const destinos = useDestinosParaEnviar()
  const [sonido, setSonido] = useState(false)
  const peticiones = useUltimaPeticion()
  /** Los ids que ya estaban en la fila: para sonar solo cuando llega alguien nuevo. */
  const vistos = useRef<Set<string> | null>(null)

  useEffect(() => {
    try {
      setSonido(window.localStorage.getItem(LLAVE_SONIDO) === 'si')
    } catch {
      setSonido(false)
    }
  }, [])

  function cambiarSonido(v: boolean) {
    setSonido(v)
    try {
      window.localStorage.setItem(LLAVE_SONIDO, v ? 'si' : 'no')
    } catch {
      // Sin almacenamiento: dura mientras la pestaña este abierta.
    }
    if (v) sonarCampana(0.3)
  }

  const cargar = useCallback(async (): Promise<ResultadoDeCarga> => {
    const peticion = peticiones.iniciar()
    try {
      const cuerpo = await pedir<unknown>(rutaDelEscritorioDeAdmision(eleccion.puestoId), { signal: peticion.signal })
      if (!peticion.esVigente()) return 'reemplazada'
      const leido = escritorioDeAdmisionDesdeBackend(cuerpo)
      if (!leido) throw new Error('El servidor respondió algo que no se entiende. Intenta de nuevo.')
      setEscritorio(leido)
      setError(null)
    } catch (e) {
      if (!peticion.esVigente()) return 'reemplazada'
      setError(mensajeDeError(e) ?? 'No hubo respuesta del servidor.')
      if (esReintentable(e)) throw e
    }
  }, [peticiones, eleccion])

  const recargar = useCargaConReintento(cargar, { omitirReintento: () => enVueloRef.current })

  useEffect(() => {
    void recargar()
  }, [recargar])

  useEffect(() => {
    const reloj = window.setInterval(() => void recargar(), MS_RELECTURA_DE_LA_VENTANILLA)
    return () => window.clearInterval(reloj)
  }, [recargar])

  const envio = useEnvioAlConsultorio({
    alEnviar: (persona, quien, conCita) => {
      if (conCita) toast.success('Llegada registrada', `${persona.nombreCompleto} espera al médico con la hora de su cita.`)
      setUltimoEnvio(persona)
      setMoviendo(null)
      if (quien.tipo === 'nueva') {
        setEnvios((n) => n + 1)
        setRegistroTocado(null)
      }
      setEscritorio((actual) => (actual && actual.abierta?.id === persona.id ? { ...actual, abierta: null, atendidasHoy: actual.atendidasHoy + 1 } : actual))
      destinos.recargarPronto()
      void recargar()
    },
    alFallar: () => {
      destinos.recargar()
      void recargar()
    },
  })

  const puedeRegistrar = escritorio?.puedeRegistrar ?? false
  const cargarSalasParaRegistrar = useCallback(async () => {
    try {
      setSalasParaRegistrar(salasParaRegistrarDesdeBackend(await pedir<unknown>(RUTA_SALAS_PARA_REGISTRAR)))
    } catch {
      setSalasParaRegistrar([])
    }
  }, [])

  useEffect(() => {
    if (puedeRegistrar) void cargarSalasParaRegistrar()
  }, [puedeRegistrar, cargarSalasParaRegistrar])

  const conexion = useRecargaEnVivo(() => void recargar(), {
    interesa: (evento) => interesaAAdmisiones(evento, [eleccion.salaId]),
    alEvento: (evento) => {
      if (interesaALosDestinos(evento)) destinos.recargarPronto()
    },
    alConectar: destinos.recargarPronto,
  })

  // Sonido suave (si esta encendido) cuando llega alguien nuevo a la fila.
  useEffect(() => {
    if (!escritorio) return
    const ids = new Set(escritorio.fila.map((p) => p.id))
    const antes = vistos.current
    vistos.current = ids
    if (!antes || !sonido) return
    if ([...ids].some((id) => !antes.has(id))) sonarCampana(0.3)
  }, [escritorio, sonido])

  const abierta = escritorio?.abierta ?? null

  function ponerAbierta(persona: PersonaEnAdmision | null) {
    setEscritorio((actual) => (actual ? { ...actual, abierta: persona } : actual))
  }

  async function hacer(accion: AccionDeAdmision, elegida?: PersonaEnAdmision) {
    if (enVueloRef.current || envio.enviandoA) return
    const persona = abierta
    if (accion !== 'siguiente' && !persona) return
    enVueloRef.current = true
    setEnVuelo(accion)
    setOcupado(null)
    // Optimista: la llamada sale de la fila al instante; si la API dice otra cosa, se relee abajo.
    try {
      if (accion === 'siguiente') {
        const cuerpo = JSON.stringify({ officeId: eleccion.puestoId, openTicketId: persona?.id ?? null })
        const ruta = elegida ? rutaDeAccionEnAdmision(elegida.id, 'call') : RUTA_LLAMAR_SIGUIENTE_EN_ADMISION
        const r = resultadoDeAdmisionDesdeBackend(await pedir<unknown>(ruta, { method: 'POST', body: cuerpo }))
        setEscritorio((actual) =>
          actual ? { ...actual, abierta: r.persona, fila: actual.fila.filter((p) => p.id !== r.persona?.id), atendidasHoy: actual.atendidasHoy + (persona ? 1 : 0) } : actual,
        )
        setUltimoEnvio(null)
        setRegistroTocado(null)
        if (r.cerrada || persona) toast.success(`${r.cerrada ?? persona?.nombreCompleto} quedó como atendida`, r.persona ? `Llamando a ${r.persona.nombreCompleto}.` : undefined)
      } else {
        const cuerpo = accion === 'repeat' ? JSON.stringify({ timesCalledSeen: persona!.vecesLlamada }) : undefined
        const r = resultadoDeAdmisionDesdeBackend(await pedir<unknown>(rutaDeAccionEnAdmision(persona!.id, accion), { method: 'POST', body: cuerpo }))
        if (accion === 'repeat') {
          if (r.persona) ponerAbierta(r.persona)
          if (r.yaHecho) toast.info('Ya se había repetido', 'No se anuncia dos veces.')
        } else {
          setEscritorio((actual) => (actual ? { ...actual, abierta: null, atendidasHoy: actual.atendidasHoy + (accion === 'attended' ? 1 : 0) } : actual))
          toast.success(accion === 'attended' ? `${persona!.nombreCompleto}: atendida` : `${persona!.nombreCompleto}: no se presentó`)
        }
      }
    } catch (e) {
      manejarError(e, accion === 'siguiente')
    } finally {
      enVueloRef.current = false
      setEnVuelo(null)
      void recargar()
    }
  }

  function manejarError(e: unknown, alLlamar: boolean) {
    if (!(e instanceof ErrorApi)) {
      toast.error('No se pudo completar', mensajeDeError(e))
      return
    }
    const clase = clasificarErrorDeAdmision(e.status, e.cuerpo, alLlamar)
    switch (clase.tipo) {
      case 'fila-vacia':
        toast.info('Nadie en espera', mensajeDeError(e))
        return
      case 'pantalla-vieja':
        // Doble toque u otra pestaña: se pinta la buena, sin error.
        ponerAbierta(clase.abierta)
        return
      case 'puesto-ocupado':
        setOcupado(mensajeDeError(e) ?? 'Esa ventanilla la está usando otra persona.')
        return
      default:
        toast.error('No se pudo completar', mensajeDeError(e))
    }
  }

  // Barra espaciadora = Llamar siguiente (fuera de campos y sin ventanas abiertas).
  const ultimaHacer = useRef(hacer)
  useEffect(() => {
    ultimaHacer.current = hacer
  })
  /** Sin consultorios asignados la pantalla es solo atender. Mientras cargan se cuenta con que los hay. */
  const enviaAConsultorios = destinos.lista === null || destinos.lista.length > 0
  const hayAQuien = (escritorio?.fila.length ?? 0) > 0 && !(abierta && enviaAConsultorios)
  useEffect(() => {
    if (!escritorio || ocupado) return
    function alPresionar(e: KeyboardEvent) {
      if (e.code !== 'Space' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      const destino = e.target as HTMLElement | null
      if (destino && (destino.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(destino.tagName))) return
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return
      e.preventDefault()
      if (hayAQuien) void ultimaHacer.current('siguiente')
    }
    window.addEventListener('keydown', alPresionar)
    return () => window.removeEventListener('keydown', alPresionar)
  }, [escritorio, ocupado, hayAQuien])

  if (!escritorio) {
    return error ? <SinConexionAlPuesto mensaje={error} onReintentar={() => void recargar()} onCambiar={onCambiar} /> : <Skeleton className="h-80 rounded-2xl" />
  }

  const sinNadie = !abierta && escritorio.fila.length === 0
  const registroAbierto = registroTocado ?? sinNadie
  // El estado al dia de quien se acaba de enviar: si el medico ya la llamo, no se cambia.
  const enviada = ultimoEnvio ? (escritorio.recientes.find((p) => p.id === ultimoEnvio.id && p.envio) ?? ultimoEnvio) : null

  function elegirDestinoDe(persona: PersonaEnAdmision) {
    destinos.recargar()
    setMoviendo(persona)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-[0_8px_20px_-8px_rgb(37_99_235/0.8)]">
            <Microphone size={24} weight="fill" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-500">Admisiones{escritorio.sala.piso ? ` · ${escritorio.sala.piso}` : ''}</p>
            <h1 className="text-xl font-semibold tracking-[-0.02em] text-tinta sm:truncate sm:text-2xl">{rotuloDelPuesto(escritorio.sala, escritorio.puesto)}</h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <IndicadorConexion estado={conexion} />
          {fija ? null : (
            <Button variant="secondary" onClick={onCambiar} disabled={enVuelo !== null} className="min-h-11">
              <ArrowsClockwise size={16} weight="bold" aria-hidden="true" />
              Cambiar ventanilla
            </Button>
          )}
        </div>
      </div>

      {ocupado ? (
        <div role="alert" className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="flex items-start gap-2.5 text-sm font-medium text-amber-900">
            <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
            {ocupado}
          </p>
          <Button size="sm" variant="secondary" onClick={onCambiar}>
            {fija ? 'Volver a intentar' : 'Cambiar de ventanilla'}
          </Button>
        </div>
      ) : null}

      {error ? <p className="text-sm font-medium text-amber-700">{error}</p> : null}

      <div className={estilos.escritorio}>
        <div className={estilos.celda}>
          {enviada ? <AvisoDeEnvio persona={enviada} ocupado={envio.enviandoA !== null} onCambiar={() => elegirDestinoDe(enviada)} /> : null}
          <TarjetaDeLaPersona
            abierta={abierta}
            siguiente={escritorio.fila[0] ?? null}
            enVuelo={enVuelo}
            enviando={envio.enviandoA !== null}
            onAccion={(a) => void hacer(a)}
            destinos={
              abierta && enviaAConsultorios ? (
                <DestinosParaEnviar destinos={destinos} enviandoA={envio.enviandoA} deshabilitado={enVuelo !== null} onElegir={(d) => envio.enviar({ tipo: 'registrada', persona: abierta }, d)} />
              ) : null
            }
          />
          {abierta && !enviaAConsultorios ? <p className="text-sm text-slate-500">No tienes consultorios asignados. Pídeselo al administrador.</p> : null}
          {puedeRegistrar ? (
            <section className="rounded-2xl border border-borde bg-superficie">
              <button
                type="button"
                aria-expanded={registroAbierto}
                onClick={() => {
                  setRegistroTocado(!registroAbierto)
                  setEnfocarRegistro(true)
                }}
                className="flex min-h-14 w-full items-center justify-between gap-3 px-5 text-left"
              >
                <span className="text-base font-semibold text-tinta">Registrar a alguien aquí</span>
                <CaretDown size={18} weight="bold" className={cn('text-slate-500 transition-transform', registroAbierto && 'rotate-180')} aria-hidden="true" />
              </button>
              {registroAbierto ? (
                // Al escribir queda fijo: si llega alguien a la fila no se cierra con el nombre a medias.
                <div className="border-t border-borde p-5" onChangeCapture={() => setRegistroTocado(true)}>
                  <FormularioDeRegistro
                    key={envios}
                    compacto
                    enfocar={enfocarRegistro}
                    deLaVentanilla={eleccion.salaId}
                    salas={salasParaRegistrar}
                    alCambiar={() => {
                      void recargar()
                      void cargarSalasParaRegistrar()
                    }}
                    directo={
                      !abierta && enviaAConsultorios
                        ? {
                            destinos,
                            enviandoA: envio.enviandoA,
                            deshabilitado: enVuelo !== null,
                            onElegir: (datos, d) => envio.enviar({ tipo: 'nueva', puestoId: eleccion.puestoId, ...datos }, d),
                          }
                        : undefined
                    }
                  />
                </div>
              ) : null}
            </section>
          ) : null}
          <p className="text-sm text-slate-500">
            Atendidas hoy: <strong className="font-semibold text-tinta">{escritorio.atendidasHoy}</strong>
          </p>
        </div>
        <div className={estilos.celda}>
          <FilaDeLaSala
            fila={escritorio.fila}
            salas={salasParaRegistrar.length > 0 ? salasParaRegistrar : [{ ...escritorio.sala, esperando: escritorio.fila.length, puestosActivos: 1, puestosAtendiendo: 1, mia: true, sugerida: true }]}
            ordenLibre={escritorio.ordenLibre}
            enVuelo={enVuelo !== null}
            onLlamar={(p) => void hacer('siguiente', p)}
            alCambiar={() => void recargar()}
            sonido={sonido}
            onSonido={cambiarSonido}
          />
          <AtendidosHacePoco personas={escritorio.recientes} puedeEnviar={enviaAConsultorios} ocupado={envio.enviandoA !== null} onEnviar={elegirDestinoDe} />
        </div>
      </div>

      <Modal
        open={moviendo !== null && !envio.preguntando}
        onClose={() => setMoviendo(null)}
        size="xl"
        title={moviendo?.envio ? `Cambiar destino de ${moviendo.nombreCompleto}` : `¿A dónde va ${moviendo?.nombreCompleto ?? ''}?`}
        description="Toca un consultorio y queda en su fila."
      >
        {moviendo ? (
          <DestinosParaEnviar
            destinos={destinos}
            enviandoA={envio.enviandoA}
            actual={moviendo.envio?.consultorio ? [moviendo.envio.consultorio.id, moviendo.envio.medico?.id].filter(Boolean).join(':') : null}
            onElegir={(d) => envio.enviar({ tipo: 'registrada', persona: moviendo }, d)}
          />
        ) : null}
      </Modal>
      {envio.ventana}
    </div>
  )
}
