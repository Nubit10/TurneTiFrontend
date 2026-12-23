'use client'

/**
 * Ventanilla (SPEC-32): el funcionario de caja, facturacion, SIAU... ve la
 * fila de su servicio y llama, repite y cierra.
 *
 * 1. Elige servicio y ventanilla (`GET /counter/options`). La eleccion se
 *    guarda en el equipo y se usa sola al volver, si sigue existiendo.
 * 2. `GET /counter?serviceId&officeId`: la fila con los nombres y el turno que ESTE
 *    funcionario tiene abierto en esa ventanilla, en grande.
 * 3. Cada accion manda `openTicketId` (el abierto a la vista o `null`): si el
 *    servidor tiene otro, responde 409 `stale_screen` con el bueno y la
 *    pantalla se pone al dia sin cerrar nada por error.
 *
 * Mientras va una peticion todos los botones se apagan. En vivo por el canal
 * del personal (SPEC-21): la fila cambia sola al entregar o llamar un turno.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowClockwise,
  ArrowsClockwise,
  Storefront,
  WarningCircle,
  WifiSlash,
} from '@phosphor-icons/react/dist/ssr'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { IndicadorConexion } from '@/components/ui/IndicadorConexion'
import { useCargaConReintento, useRecargaEnVivo, useUltimaPeticion } from '@/lib/hooks'
import { esReintentable, type ResultadoDeCarga } from '@/lib/api/reintento'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import estilos from './ventanilla.module.css'
import {
  agregarCerrado,
  diaEnColombia,
  leerCerrados,
  llaveDeCerrados,
  type ResultadoDelTurno,
  type TurnoCerrado,
} from '@/lib/ventanilla/atendidos-del-equipo'
import { PanelDeLaFila, TarjetaDelLlamado, useAtajosDeVentanilla, type AccionDeVentanilla } from './PiezasDeLaVentanilla'
import {
  RUTA_LLAMAR_SIGUIENTE,
  RUTA_OPCIONES_DE_VENTANILLA,
  rutaDeAccion,
  rutaDelEscritorio,
} from '@/lib/contratos/ventanilla'
import {
  LLAVE_VENTANILLA_DEL_EQUIPO,
  clasificarErrorDeVentanilla,
  eleccionVigente,
  enEspera,
  escritorioDesdeBackend,
  interesaALaVentanilla,
  leerVentanillaGuardada,
  minutosLegibles,
  opcionesDeVentanillaDesdeBackend,
  resultadoDesdeBackend,
  rotuloDeVentanilla,
  type EscritorioDeVentanilla,
  type OpcionDeVentanilla,
  type TurnoAbierto,
  type VentanillaElegida,
} from '@/lib/ventanilla/backend'

type Accion = AccionDeVentanilla

function leerDelEquipo(): VentanillaElegida | null {
  try {
    return leerVentanillaGuardada(window.localStorage.getItem(LLAVE_VENTANILLA_DEL_EQUIPO))
  } catch {
    return null
  }
}

function guardarEnElEquipo(eleccion: VentanillaElegida) {
  try {
    window.localStorage.setItem(LLAVE_VENTANILLA_DEL_EQUIPO, JSON.stringify(eleccion))
  } catch {
    // Sin almacenamiento (modo privado estricto): se elige otra vez al volver.
  }
}

export default function VentanillaClient() {
  const [opciones, setOpciones] = useState<OpcionDeVentanilla[] | null>(null)
  const [errorOpciones, setErrorOpciones] = useState<string | null>(null)
  const [eleccion, setEleccion] = useState<VentanillaElegida | null>(null)
  /** La guardada en el equipo, para ofrecerla en el selector. */
  const [guardada, setGuardada] = useState<VentanillaElegida | null>(null)
  const [eligiendo, setEligiendo] = useState(false)

  const cargarOpciones = useCallback(async () => {
    setErrorOpciones(null)
    try {
      const lista = opcionesDeVentanillaDesdeBackend(await pedir<unknown>(RUTA_OPCIONES_DE_VENTANILLA))
      setOpciones(lista)
      const vigente = eleccionVigente(leerDelEquipo(), lista)
      setGuardada(vigente)
      setEleccion((actual) => actual ?? vigente)
    } catch (e) {
      setErrorOpciones(mensajeDeError(e) ?? 'No hubo respuesta del servidor.')
    }
  }, [])

  useEffect(() => {
    void cargarOpciones()
  }, [cargarOpciones])

  function elegir(nueva: VentanillaElegida) {
    guardarEnElEquipo(nueva)
    setGuardada(nueva)
    setEleccion(nueva)
    setEligiendo(false)
  }

  function cambiarVentanilla() {
    setEligiendo(true)
    void cargarOpciones()
  }

  if (opciones === null) {
    return errorOpciones ? (
      <EmptyState
        icon={WifiSlash}
        title="No se pudieron cargar los puntos de atención"
        description={errorOpciones}
        action={
          <Button variant="secondary" onClick={() => void cargarOpciones()}>
            <ArrowClockwise size={16} weight="bold" aria-hidden="true" />
            Intentar de nuevo
          </Button>
        }
      />
    ) : (
      <Skeleton className="h-72 rounded-xl" />
    )
  }

  if (!eleccion || eligiendo) {
    return (
      <SelectorDeVentanilla
        opciones={opciones}
        guardada={guardada}
        onElegir={elegir}
        onCancelar={eleccion ? () => setEligiendo(false) : undefined}
      />
    )
  }

  return <EscritorioDeLaVentanilla key={`${eleccion.servicioId}:${eleccion.ventanillaId}`} eleccion={eleccion} onCambiar={cambiarVentanilla} />
}

// ---------------------------------------------------------------------------
// Elegir donde atiende
// ---------------------------------------------------------------------------

function SelectorDeVentanilla({
  opciones,
  guardada,
  onElegir,
  onCancelar,
}: {
  opciones: OpcionDeVentanilla[]
  guardada: VentanillaElegida | null
  onElegir: (eleccion: VentanillaElegida) => void
  onCancelar?: () => void
}) {
  if (opciones.length === 0) {
    return (
      <EmptyState
        icon={Storefront}
        title="No hay servicios por orden de llegada"
        description="El administrador los crea en Servicios, eligiendo «Por orden de llegada», y sus puntos de atención en Consultorios."
      />
    )
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>¿Dónde atiendes?</CardTitle>
          <CardDescription>Elige el servicio y el punto donde atiendes. Este equipo lo recordará la próxima vez.</CardDescription>
        </div>
        {onCancelar ? (
          <Button variant="ghost" onClick={onCancelar}>
            Cancelar
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-5">
        {opciones.map((servicio) => (
          <section key={servicio.id} aria-labelledby={`servicio-${servicio.id}`} className="rounded-xl border border-borde p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 id={`servicio-${servicio.id}`} className="text-base font-semibold text-tinta">
                {servicio.nombre}
              </h3>
              <Badge tone={servicio.esperando > 0 ? 'blue' : 'slate'}>{enEspera(servicio.esperando)}</Badge>
            </div>
            {servicio.ventanillas.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">Este servicio no tiene puntos de atención para ti. El administrador los crea en Consultorios.</p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {servicio.ventanillas.map((v) => {
                  const esLaGuardada = guardada?.servicioId === servicio.id && guardada.ventanillaId === v.id
                  return (
                    <Button
                      key={v.id}
                      variant={esLaGuardada ? 'primary' : 'secondary'}
                      size="lg"
                      onClick={() => onElegir({ servicioId: servicio.id, ventanillaId: v.id })}
                    >
                      {rotuloDeVentanilla(v)}
                      {v.generica ? <span className="text-xs font-normal opacity-80">(general)</span> : null}
                      {esLaGuardada ? <span className="text-xs font-normal opacity-80">· la de este equipo</span> : null}
                    </Button>
                  )
                })}
              </div>
            )}
          </section>
        ))}
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// La pantalla de la ventanilla
// ---------------------------------------------------------------------------

function EscritorioDeLaVentanilla({ eleccion, onCambiar }: { eleccion: VentanillaElegida; onCambiar: () => void }) {
  const [escritorio, setEscritorio] = useState<EscritorioDeVentanilla | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [enVuelo, setEnVuelo] = useState<Accion | null>(null)
  const enVueloRef = useRef(false)
  /** "Ventanilla 1 lo está usando Ana…": se ofrece cambiar de ventanilla. */
  const [ocupada, setOcupada] = useState<string | null>(null)
  const peticiones = useUltimaPeticion()
  /** Lo que este equipo cerro hoy aqui: la pestaña "Atendidos" de la fila. */
  const [cerrados, setCerrados] = useState<TurnoCerrado[]>([])
  /** turnoId -> nombre de los cerrados, solo en memoria: no se guarda en el equipo (SPEC-48). */
  const [nombresDeCerrados, setNombresDeCerrados] = useState<Record<string, string>>({})

  useEffect(() => {
    try {
      setCerrados(leerCerrados(window.localStorage.getItem(llaveDeCerrados(diaEnColombia(new Date()), eleccion.servicioId, eleccion.ventanillaId))))
    } catch {
      setCerrados([])
    }
  }, [eleccion])

  function registrarCierre(turno: TurnoAbierto, resultado: ResultadoDelTurno) {
    const ahora = new Date()
    setNombresDeCerrados((antes) => ({ ...antes, [turno.id]: turno.nombre }))
    const llave = llaveDeCerrados(diaEnColombia(ahora), eleccion.servicioId, eleccion.ventanillaId)
    setCerrados((antes) => {
      const lista = agregarCerrado(antes, { turnoId: turno.id, resultado, hora: ahora.toISOString() })
      try {
        window.localStorage.setItem(llave, JSON.stringify(lista))
      } catch {
        // Sin almacenamiento: la lista dura mientras la pestaña este abierta.
      }
      return lista
    })
  }

  const cargar = useCallback(async (): Promise<ResultadoDeCarga> => {
    const peticion = peticiones.iniciar()
    try {
      const cuerpo = await pedir<unknown>(rutaDelEscritorio(eleccion.servicioId, eleccion.ventanillaId), { signal: peticion.signal })
      if (!peticion.esVigente()) return 'reemplazada'
      const leido = escritorioDesdeBackend(cuerpo)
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

  const conexion = useRecargaEnVivo(() => void recargar(), {
    interesa: (evento) => interesaALaVentanilla(evento, eleccion.servicioId),
  })

  const abierto = escritorio?.abierto ?? null

  function ponerAbierto(turno: TurnoAbierto | null) {
    setEscritorio((actual) => (actual ? { ...actual, abierto: turno } : actual))
  }

  async function hacer(accion: Accion) {
    if (enVueloRef.current) return
    const turno = abierto
    if (accion !== 'siguiente' && !turno) return
    enVueloRef.current = true
    setEnVuelo(accion)
    setOcupada(null)
    try {
      if (accion === 'siguiente') {
        const r = resultadoDesdeBackend(
          await pedir<unknown>(RUTA_LLAMAR_SIGUIENTE, {
            method: 'POST',
            body: JSON.stringify({ serviceId: eleccion.servicioId, officeId: eleccion.ventanillaId, openTicketId: turno?.id ?? null }),
          }),
        )
        ponerAbierto(r.turno)
        if (r.cerrado) registrarCierre(r.cerrado, 'atendido')
        if (r.cerrado) toast.success(`${r.cerrado.nombre} quedó como atendido`, r.turno ? `Llamando a ${r.turno.nombre}.` : undefined)
      } else {
        const cuerpo = accion === 'repeat' ? JSON.stringify({ timesCalledSeen: turno!.vecesLlamado }) : undefined
        const r = resultadoDesdeBackend(await pedir<unknown>(rutaDeAccion(turno!.id, accion), { method: 'POST', body: cuerpo }))
        if (accion === 'repeat') {
          if (r.turno) ponerAbierto(r.turno)
          if (r.yaHecho) toast.info('Ya se había repetido', 'No se anuncia dos veces.')
        } else {
          ponerAbierto(null)
          registrarCierre(turno!, accion === 'attended' ? 'atendido' : 'no-vino')
          toast.success(accion === 'attended' ? `${turno!.nombre} quedó como atendido` : `${turno!.nombre} no se presentó`)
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
    const clase = clasificarErrorDeVentanilla(e.status, e.cuerpo, alLlamar)
    switch (clase.tipo) {
      case 'fila-vacia':
        toast.info('Nadie en espera', mensajeDeError(e))
        return
      case 'pantalla-vieja':
        ponerAbierto(clase.abierto)
        toast.warning('Tu pantalla no estaba al día', 'Ya se actualizó. Revisa el turno abierto y vuelve a intentarlo.')
        return
      case 'ventanilla-ocupada':
        setOcupada(mensajeDeError(e) ?? 'Ese punto de atención lo está usando otra persona.')
        return
      default:
        toast.error('No se pudo completar', mensajeDeError(e))
    }
  }

  const ocupado = enVuelo !== null

  useAtajosDeVentanilla((accion) => {
    if (accion === 'siguiente' && !abierto && (escritorio?.fila.length ?? 0) === 0) return
    void hacer(accion)
  }, escritorio !== null && !ocupada)

  if (!escritorio) {
    return error ? (
      <EmptyState
        icon={WifiSlash}
        title="No se pudo abrir el punto de atención"
        description={error}
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => void recargar()}>
              <ArrowClockwise size={16} weight="bold" aria-hidden="true" />
              Intentar de nuevo
            </Button>
            <Button variant="ghost" onClick={onCambiar}>
              Cambiar punto
            </Button>
          </div>
        }
      />
    ) : (
      <Skeleton className="h-72 rounded-xl" />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-[0_8px_20px_-8px_rgb(37_99_235/0.8)]">
            <Storefront size={24} weight="fill" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-500">
              {escritorio.servicio.nombre}
            </p>
            <h1 className="truncate text-2xl font-semibold tracking-[-0.02em] text-tinta">{rotuloDeVentanilla(escritorio.ventanilla)}</h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <IndicadorConexion estado={conexion} />
          <Button variant="secondary" onClick={onCambiar} disabled={ocupado}>
            <ArrowsClockwise size={16} weight="bold" aria-hidden="true" />
            Cambiar punto
          </Button>
        </div>
      </div>

      {ocupada ? (
        <div role="alert" className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="flex items-start gap-2.5 text-sm font-medium text-amber-900">
            <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
            {ocupada}
          </p>
          <Button size="sm" variant="secondary" onClick={onCambiar}>
            Cambiar de punto
          </Button>
        </div>
      ) : null}

      {error ? <p className="text-sm font-medium text-amber-700">{error}</p> : null}

      <div className={estilos.escritorio}>
        <div className={estilos.celda}>
        <TarjetaDelLlamado
          abierto={abierto}
          siguiente={escritorio.fila[0] ?? null}
          enFila={escritorio.fila.length}
          enVuelo={enVuelo}
          onAccion={(accion) => void hacer(accion)}
        />
        </div>
        <div className={estilos.celda}>
          <PanelDeLaFila fila={escritorio.fila} cerrados={cerrados} nombresDeCerrados={nombresDeCerrados} />
        </div>
      </div>
    </div>
  )
}
