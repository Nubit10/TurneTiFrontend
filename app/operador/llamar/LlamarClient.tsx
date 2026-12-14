'use client'

/**
 * Admisiones (SPEC-39, SPEC-36 del Backend): la admisionista, en un puesto de
 * una sala, llama a quien llego sin cita.
 *
 * 1. Elige el puesto con tarjetas (si no tiene sala fija, primero la sala).
 *    Se recuerda en el equipo; arriba queda "Laboratorio · Puesto 1" para
 *    cambiarlo.
 * 2. `GET /admissions/desk?officeId=`: la persona abierta, la fila, las
 *    atendidas de hoy y si puede registrar o llamar en cualquier orden.
 * 3. Cada accion manda `openTicketId`: si la pantalla estaba vieja (doble
 *    toque, otra pestaña), el 409 `stale_screen` trae la buena y se pinta sin
 *    error.
 *
 * En vivo por el canal del personal (`admissions.changed` de su sala): nada de
 * relecturas por reloj. Barra espaciadora = "Llamar siguiente".
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowsClockwise, CaretDown, MapPin, Microphone, WarningCircle, WifiSlash } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { IndicadorConexion } from '@/components/ui/IndicadorConexion'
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
  leerPuestoGuardado,
  opcionesDeAdmisionDesdeBackend,
  puestoVigente,
  resultadoDeAdmisionDesdeBackend,
  rotuloDelPuesto,
  salasParaRegistrarDesdeBackend,
  type EscritorioDeAdmision,
  type PersonaEnAdmision,
  type PuestoElegido,
  type SalaConPuestos,
  type SalaParaRegistrar,
} from '@/lib/admisiones/backend'
import { FilaDeLaSala, SinConexionAlPuesto, TarjetaDeLaPersona, type AccionDeAdmision } from './PiezasDeAdmisiones'
import estilos from './admisiones.module.css'

const LLAVE_SONIDO = 'turnos-admisiones-sonido'

function leerGuardado(): PuestoElegido | null {
  try {
    return leerPuestoGuardado(window.localStorage.getItem(LLAVE_PUESTO_DEL_EQUIPO))
  } catch {
    return null
  }
}

function guardar(eleccion: PuestoElegido) {
  try {
    window.localStorage.setItem(LLAVE_PUESTO_DEL_EQUIPO, JSON.stringify(eleccion))
  } catch {
    // Sin almacenamiento: se elige otra vez al volver.
  }
}

export default function LlamarClient() {
  const [opciones, setOpciones] = useState<SalaConPuestos[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [eleccion, setEleccion] = useState<PuestoElegido | null>(null)
  const [eligiendo, setEligiendo] = useState(false)

  const cargarOpciones = useCallback(async () => {
    setError(null)
    try {
      const lista = opcionesDeAdmisionDesdeBackend(await pedir<unknown>(RUTA_OPCIONES_DE_ADMISION))
      setOpciones(lista)
      setEleccion((actual) => actual ?? puestoVigente(leerGuardado(), lista))
    } catch (e) {
      setError(mensajeDeError(e) ?? 'No hubo respuesta del servidor.')
    }
  }, [])

  useEffect(() => {
    void cargarOpciones()
  }, [cargarOpciones])

  if (opciones === null) {
    return error ? (
      <EmptyState
        icon={WifiSlash}
        title="No se pudieron cargar los puestos"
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

  if (!eleccion || eligiendo) {
    return (
      <SelectorDePuesto
        opciones={opciones}
        actual={eleccion}
        onElegir={(nueva) => {
          guardar(nueva)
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
      onCambiar={() => {
        setEligiendo(true)
        void cargarOpciones()
      }}
    />
  )
}

// ---------------------------------------------------------------------------
// Elegir el puesto
// ---------------------------------------------------------------------------

function SelectorDePuesto({
  opciones,
  actual,
  onElegir,
  onCancelar,
}: {
  opciones: SalaConPuestos[]
  actual: PuestoElegido | null
  onElegir: (e: PuestoElegido) => void
  onCancelar?: () => void
}) {
  // Sin sala fija y con varias salas: primero la sala; con una sola, directo a sus puestos.
  const [salaId, setSalaId] = useState<string | null>(() => (opciones.length === 1 ? opciones[0].id : (opciones.find((s) => s.mia)?.id ?? actual?.salaId ?? null)))
  const sala = opciones.find((s) => s.id === salaId) ?? null

  if (opciones.length === 0) {
    return (
      <EmptyState
        icon={MapPin}
        title="No hay puestos de admisión para ti"
        description="Pide al administrador que cree un puesto en tu sala (Salas y televisores)."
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
          <h2 className="text-xl font-semibold text-tinta">{sala ? '¿En qué puesto atiendes?' : '¿En qué sala atiendes?'}</h2>
          <p className="text-sm text-slate-500">Este equipo lo recordará la próxima vez.</p>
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
              <span className="font-normal text-slate-500">· cambiar sala</span>
            </button>
          ) : null}
          {sala.puestos.length === 0 ? (
            <p className="text-sm text-slate-500">Esta sala no tiene puestos activos.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {sala.puestos.map((p) => {
                const deOtra = Boolean(p.ocupadoPor) && !p.mio
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={deOtra}
                    onClick={() => onElegir({ salaId: sala.id, puestoId: p.id })}
                    className={tarjeta(actual?.puestoId === p.id, deOtra)}
                  >
                    <span className="text-lg font-semibold text-tinta">{p.nombre}</span>
                    <span className="text-sm text-slate-500">{deOtra ? `Lo está usando ${p.ocupadoPor}` : p.mio ? 'Es tuyo' : 'Libre'}</span>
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
    </div>
  )
}

// ---------------------------------------------------------------------------
// El puesto
// ---------------------------------------------------------------------------

function EscritorioDelPuesto({ eleccion, onCambiar }: { eleccion: PuestoElegido; onCambiar: () => void }) {
  const [escritorio, setEscritorio] = useState<EscritorioDeAdmision | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [enVuelo, setEnVuelo] = useState<AccionDeAdmision | null>(null)
  const enVueloRef = useRef(false)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [salasParaRegistrar, setSalasParaRegistrar] = useState<SalaParaRegistrar[]>([])
  const [registroAbierto, setRegistroAbierto] = useState(false)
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
    if (enVueloRef.current) return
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
        setOcupado(mensajeDeError(e) ?? 'Ese puesto lo está usando otra persona.')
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
  const hayAQuien = (escritorio?.fila.length ?? 0) > 0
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-[0_8px_20px_-8px_rgb(37_99_235/0.8)]">
            <Microphone size={24} weight="fill" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-500">Admisiones{escritorio.sala.piso ? ` · ${escritorio.sala.piso}` : ''}</p>
            <h1 className="truncate text-2xl font-semibold tracking-[-0.02em] text-tinta">{rotuloDelPuesto(escritorio.sala, escritorio.puesto)}</h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <IndicadorConexion estado={conexion} />
          <Button variant="secondary" onClick={onCambiar} disabled={enVuelo !== null} className="min-h-11">
            <ArrowsClockwise size={16} weight="bold" aria-hidden="true" />
            Cambiar puesto
          </Button>
        </div>
      </div>

      {ocupado ? (
        <div role="alert" className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="flex items-start gap-2.5 text-sm font-medium text-amber-900">
            <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
            {ocupado}
          </p>
          <Button size="sm" variant="secondary" onClick={onCambiar}>
            Cambiar de puesto
          </Button>
        </div>
      ) : null}

      {error ? <p className="text-sm font-medium text-amber-700">{error}</p> : null}

      <div className={estilos.escritorio}>
        <div className={estilos.celda}>
          <TarjetaDeLaPersona abierta={abierta} siguiente={escritorio.fila[0] ?? null} enVuelo={enVuelo} onAccion={(a) => void hacer(a)} />
          {puedeRegistrar ? (
            <section className="rounded-2xl border border-borde bg-superficie">
              <button
                type="button"
                aria-expanded={registroAbierto}
                onClick={() => setRegistroAbierto((v) => !v)}
                className="flex min-h-14 w-full items-center justify-between gap-3 px-5 text-left"
              >
                <span className="text-base font-semibold text-tinta">Registrar persona</span>
                <CaretDown size={18} weight="bold" className={cn('text-slate-500 transition-transform', registroAbierto && 'rotate-180')} aria-hidden="true" />
              </button>
              {registroAbierto ? (
                <div className="border-t border-borde p-5">
                  <FormularioDeRegistro compacto salas={salasParaRegistrar} alCambiar={() => void recargar()} />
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
            salas={salasParaRegistrar.length > 0 ? salasParaRegistrar : [{ ...escritorio.sala, esperando: escritorio.fila.length, puestosActivos: 1, mia: true }]}
            ordenLibre={escritorio.ordenLibre}
            enVuelo={enVuelo !== null}
            onLlamar={(p) => void hacer('siguiente', p)}
            alCambiar={() => void recargar()}
            sonido={sonido}
            onSonido={cambiarSonido}
          />
        </div>
      </div>
    </div>
  )
}
