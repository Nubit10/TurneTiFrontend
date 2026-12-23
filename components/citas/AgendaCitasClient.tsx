'use client'

/**
 * Horario de citas del dia.
 *
 * La comparten dos pantallas, con el mismo comportamiento: `/admin/citas`
 * (administrador) y `/operador/agenda` (operador). Por eso vive aqui y no
 * dentro de la carpeta de un rol.
 *
 * UNA COLUMNA POR DOCTOR, UNA JORNADA A LA VEZ. La pregunta que se hace el que
 * agenda no es "que citas hay" sino "como va este doctor", asi que la pantalla
 * son tarjetas —una por doctor— con sus pacientes seguidos en orden de hora, y
 * arriba dos pestañas para elegir la jornada que se esta trabajando.
 *
 * LAS HORAS SALEN DE LAS CITAS, NO DE UNA REJILLA FIJA. Antes las horas eran
 * las franjas de la configuracion (7:00, 7:10, 7:20...) y lo que no caia justo
 * ahi se mandaba a una lista al pie. Con la agenda real del hospital eso
 * vaciaba columnas enteras: sus citas vienen a las 7:09 y a las 7:13, cada
 * doctor con su ritmo —uno cada diez minutos, otro cada trece, uno con treinta
 * pacientes y otro con veintisiete—, y ese ritmo no lo decide este sistema.
 * Ahora cada cita cae en su hora de verdad; las franjas configuradas siguen
 * apareciendo, pero solo como los huecos donde se puede agendar A MANO.
 *
 * SOLO SALEN LOS MEDICOS CON CITAS ese dia y en esa jornada (ver
 * `agenda-del-dia.ts`). Al medico que no trae citas en el reporte no se le
 * pinta tarjeta y no hay interruptor para traerlo; para darle una cita se le
 * busca por nombre o consultorio, o se usa "Nueva cita", que ofrece a todos
 * los medicos que atienden hoy, tengan o no citas.
 *
 * El horario lo arma el SERVIDOR (`horarioDelDia`), porque depende de la
 * configuracion del hospital, de la jornada de cada doctor y de sus citas.
 * Aqui solo se pinta y se piden los cambios.
 *
 * El documento y el nombre completo del paciente solo se manejan en esta
 * pantalla CON sesion; nunca salen hacia la pantalla de la sala de espera.
 */

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CalendarPlus,
  Faders,
  MapPin,
  Plus,
  User,
  Warning,
  CaretDown,
  CaretLeft,
  CaretRight,
  CheckCircle,
  Clock,
  Stethoscope,
  Trash,
  ArrowsLeftRight,
  CircleNotch,
  Eraser,
} from '@phosphor-icons/react/dist/ssr'
import { Card, CardContent, CardHeader } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import Modal from '@/components/ui/Modal'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { Skeleton } from '@/components/ui/Loader'
import { PanelDeJornada, PestanasDeJornada } from '@/components/ui/PestanasDeJornada'
import { jornadaDeAhora } from '@/lib/turnos/pestanas-de-jornada'
import EmptyState from '@/components/ui/EmptyState'
import { toast } from '@/components/ui/toast'
import { Campo, Entrada, Seleccion } from '@/components/admin/Campos'
import { CampoFecha } from '@/components/ui/campos-de-fecha'
import { PasosDeVentana, PieDeVentana } from '@/components/ui/PasosDeVentana'
import CargarReporteCitas from './CargarReporteCitas'
import PurgaDatosModal from '@/components/seguridad/PurgaDatosModal'
import { SelectorDeHora } from './SelectorDeHora'
import CambiarProfesional from './CambiarProfesional'
import ReprogramarCita from './ReprogramarCita'
import ConsultorioDeLaTarjeta from './ConsultorioDeLaTarjeta'
import { ProveedorDeConsultoriosTemporales } from './ConsultoriosTemporales'
import { estilosEstado } from './estilos-de-cita'
import NuevaCitaDeHoy from './NuevaCitaDeHoy'
import { useHorarioParaAgendar } from './useHorarioParaAgendar'
import { useRegistroDeLlegada } from './ComprobanteDeLlegada'
import { ETIQUETA_DEL_TURNO } from '@/lib/citas/llegada'
import { ErrorApi, hoyEnColombia, mensajeDeError, pedir } from '@/lib/api/cliente'
import {
  MAXIMO_BUSQUEDA,
  agendaDesdeBackend,
  cercaDelFinal,
  conPagina,
  horarioDeLaAgenda,
  otraJornadaConResultados,
  paginaDesdeBackend,
  consultaDeLaAgenda,
  consultaDeLaPagina,
  separarPorCoincidencia,
  serviciosDeLaAgenda,
  type AgendaDelDia,
  type FiltrosDeLaAgenda,
  type TarjetaDeLaAgenda,
} from '@/lib/citas/agenda-por-tarjetas'
import { RUTA_CITAS, rutaCancelarCita } from '@/lib/contratos/agenda-y-consultorios'
import { pedirAgenda } from '@/lib/api/agenda-de-citas'
import { rotuloDeConsultorio } from '@/lib/turnos/nombre-consultorio'
import { rotuloDeLoQueAtiende } from '@/lib/catalogo-del-medico/lo-que-atiende'
import {
  celdaDeAgenda,
  franjasLibresDeLaTarjeta,
  horasOcupadasDelDoctor,
  opcionesDelSelectorDeHora,
  problemaConLaHora,
  solicitudDeCita,
  type CeldaDeAgenda,
} from '@/lib/citas/cita-a-mano'
import {
  avanceDeColumna,
  datosDelAvance,
  jornadaTerminada,
  medicoDelHorario,
  type AvanceDeAtencion,
  type DatoDelAvance,
  type MomentoDelAvance,
  type TonoDelAvance,
} from '@/lib/citas/agenda-del-dia'
import {
  useCargaConReintento,
  useFechaQueSigueAHoy,
  useQuedoArriba,
  useRecargaEnVivo,
  useValorConRetraso,
} from '@/lib/hooks'
import type { ResultadoDeCarga } from '@/lib/api/reintento'
import { cn } from '@/lib/ui'
import { diaVecino, fechaLarga } from '@/lib/api/dia-elegido'
import { aLaHora, esFechaValida, horaColombia, horaEn12 } from '@/lib/turnos/tiempo'
import type {
  BloqueHorario,
  CitaEnHorario,
  FilaHorario,
  HorarioDia,
} from '@/lib/turnos/types'

interface Confirmacion {
  citaId: string
  nombrePaciente: string
  hora: string
  profesionalNombre: string
  origen: 'nueva'
}

type PacienteDeLaCita = Parameters<typeof solicitudDeCita>[1]

/** "11/09, 09:00" — para mostrar de donde venia una cita que se movio. */
function fechaYHora(iso: string) {
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: '2-digit',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/Bogota',
  }).format(new Date(iso))
}

/**
 * Color de cada servicio, para el distintivo de la tarjeta del doctor.
 *
 * Sirve para leer la pantalla por bloques ("estas son las de odontologia")
 * cuando hay muchas tarjetas. El color se asigna por posicion del servicio
 * dentro de la jornada, no al azar, para que no cambie entre recargas.
 *
 * SON TONOS PASTEL, NO COLORES PLENOS. Antes el encabezado de cada columna iba
 * pintado a saturacion completa y la pantalla parecia una caja de lapices: seis
 * bloques de color gritando a la vez, y encima el color del servicio pesaba mas
 * que el estado de las citas, que es lo unico que de verdad hay que mirar. El
 * distintivo solo tiene que dejar agrupar de reojo, asi que va en un disco
 * suave con el icono en el tono fuerte: se distingue sin competir.
 */
const COLORES_SERVICIO = [
  'bg-brand-50 text-brand-600',
  'bg-emerald-50 text-emerald-600',
  'bg-amber-50 text-amber-600',
  'bg-violet-50 text-violet-600',
  'bg-rose-50 text-rose-600',
  'bg-cyan-50 text-cyan-600',
]

type Jornada = 'MANANA' | 'TARDE'

/** Un solo conjunto vacio para no estrenar uno en cada render mientras no hay dia cargado. */
const SIN_HORAS_OCUPADAS: ReadonlySet<string> = new Set()

/** "la mañana" / "la tarde", para frases como "en la jornada de la tarde". */
function nombreDeJornada(jornada: Jornada): string {
  return jornada === 'MANANA' ? 'la mañana' : 'la tarde'
}

const CITAS_CONTADAS = { singular: 'cita', plural: 'citas' }

/** Las pestañas antes de la primera respuesta: sin numero, para no mostrar un 0 falso. */
const PESTANAS_SIN_CARGAR = [
  { jornada: 'MANANA' as const, etiqueta: 'Jornada de la mañana', desde: '', hasta: '', contador: null },
  { jornada: 'TARDE' as const, etiqueta: 'Jornada de la tarde', desde: '', hasta: '', contador: null },
]

/** Los servicios conocidos del dia mas los de la ultima respuesta, sin repetir y por nombre. */
function unirServicios(
  antes: readonly { id: string; nombre: string }[],
  nuevos: readonly { id: string; nombre: string }[],
): { id: string; nombre: string }[] {
  const porId = new Map(antes.map((s) => [s.id, s.nombre]))
  for (const s of nuevos) porId.set(s.id, s.nombre)
  return [...porId].map(([id, nombre]) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
}

export default function AgendaCitasClient({
  puedeCambiarProfesional = false,
  puedeCambiarConsultorioHabitual = false,
  puedePurgar = false,
  veProfesionales = false,
}: {
  /** Tiene la llave `ACCION_CAMBIAR_PROFESIONAL` (el servidor la vuelve a exigir). */
  puedeCambiarProfesional?: boolean
  /** Ademas ve Profesionales: puede el cambio "Definitivo" de consultorio. */
  puedeCambiarConsultorioHabitual?: boolean
  /** Rol ADMIN: ve "Anonimizar datos" (SPEC-15). Al resto no se le muestra. */
  puedePurgar?: boolean
  /** Tiene la seccion Profesionales: sin medicos, "Nueva cita" le da el enlace. */
  veProfesionales?: boolean
}) {
  const [fecha, setFecha] = useState(hoyEnColombia)
  const [purgaAbierta, setPurgaAbierta] = useState(false)
  // La cita que se esta pasando a otro profesional (segunda ventana).
  const [aMover, setAMover] = useState<CitaEnHorario | null>(null)
  // Si se estaba mirando hoy, pasa solo al dia siguiente a medianoche.
  useFechaQueSigueAHoy(setFecha)
  // La agenda tal como llega del Backend: la jornada elegida, con sus tarjetas
  // y las paginas que se van cargando en cada una (SPEC-16).
  const [agenda, setAgenda] = useState<AgendaDelDia | null>(null)
  const [cargando, setCargando] = useState(true)
  /** Lo que dijo el Backend al rechazar la agenda (400, 403 o 404). */
  const [errorDeCarga, setErrorDeCarga] = useState<string | null>(null)

  /*
   * UN SOLO BUSCADOR (SPEC-16): paciente, cedula, medico o consultorio. Lo
   * filtra el Backend, asi que se pide 300 ms despues de dejar de escribir y
   * no en cada tecla. El servicio va aparte, por su id.
   */
  const [busqueda, setBusqueda] = useState('')
  const [servicioFiltro, setServicioFiltro] = useState('')
  const busquedaDiferida = useValorConRetraso(busqueda, 300)

  /**
   * La jornada que se esta mirando. Arranca con la que corresponde a la hora.
   *
   * ES UNA SOLA, Y ESO ES EL CAMBIO. Antes las dos jornadas se apilaban una
   * debajo de la otra y se plegaban a mano. En el mostrador se trabaja sobre
   * UNA jornada durante horas, asi que la pantalla muestra esa entera y la
   * otra queda a un clic en la pestaña de al lado. Desde SPEC-16 cada pestaña
   * se pide al Backend por separado.
   */
  const [jornadaActiva, setJornadaActiva] = useState<Jornada>(jornadaDeAhora)

  // Alta de cita sobre una franja libre.
  const [celda, setCelda] = useState<CeldaDeAgenda | null>(null)
  /** Paso del alta: 1 la hora, 2 el paciente. Vuelve al 1 cada vez que se abre. */
  const [pasoDelAlta, setPasoDelAlta] = useState<1 | 2>(1)
  // La jornada de la tarjeta que se toco, fijada al abrir: el selector de hora
  // ofrece sus minutos aunque la celda llegue sin hora (no quedaba franja libre).
  const [jornadaDeLaCelda, setJornadaDeLaCelda] = useState<Jornada>('MANANA')
  const [documento, setDocumento] = useState('')
  const [nombre, setNombre] = useState('')
  const [guardando, setGuardando] = useState(false)
  // "Nueva cita" de la cabecera, para el paciente que se presenta hoy.
  const [nuevaDeHoyAbierta, setNuevaDeHoyAbierta] = useState(false)
  const accionesRef = useRef<HTMLDivElement>(null)
  const accionesQuedaronArriba = useQuedoArriba(accionesRef)

  // Detalle de una cita ya agendada.
  const [detalle, setDetalle] = useState<CitaEnHorario | null>(null)
  // La cita a la que se le cambia el dia o la hora (segunda ventana).
  const [aReprogramar, setAReprogramar] = useState<CitaEnHorario | null>(null)
  const [aCancelar, setACancelar] = useState<CitaEnHorario | null>(null)
  const [cancelando, setCancelando] = useState(false)
  const [motivoCancelar, setMotivoCancelar] = useState('')

  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null)

  /** Lo que se le pide al Backend: cambia con la fecha, la pestaña, el texto o el servicio. */
  const filtros = useMemo<FiltrosDeLaAgenda>(
    () => ({ fecha, jornada: jornadaActiva, q: busquedaDiferida, servicioId: servicioFiltro }),
    [fecha, jornadaActiva, busquedaDiferida, servicioFiltro],
  )

  /**
   * Cada carga de la agenda lleva su numero. Una respuesta (o una pagina de
   * una tarjeta) que llega cuando ya se pidio otra cosa se descarta: si no, la
   * respuesta mas lenta ganaba y la pantalla mostraba un dia o un filtro que
   * nadie estaba mirando, y se agendaba sobre lo que no era.
   */
  const generacionRef = useRef(0)
  /** Los filtros de la agenda que esta en pantalla: las paginas se piden con ellos. */
  const filtrosMostradosRef = useRef<FiltrosDeLaAgenda | null>(null)
  const agendaRef = useRef<AgendaDelDia | null>(null)
  useEffect(() => {
    agendaRef.current = agenda
  }, [agenda])

  const [falloLaCarga, setFalloLaCarga] = useState(false)

  // Hasta que hora ya paso el dia cuando se cargo (solo HOY; otro dia, null):
  // las franjas anteriores no se ofrecen como atajo.
  const [horaDeCorte, setHoraDeCorte] = useState<string | null>(null)

  /** Servicios vistos en el dia, para el selector: no se pierden al filtrar por uno. */
  const [serviciosDelDia, setServiciosDelDia] = useState<{ id: string; nombre: string }[]>([])

  /** Paginas en curso por tarjeta: nunca dos a la vez de la misma. */
  const paginasEnCursoRef = useRef(new Set<string>())
  const [cargandoMas, setCargandoMas] = useState<ReadonlySet<string>>(() => new Set())

  const cargar = useCallback(async (pedido: FiltrosDeLaAgenda): Promise<ResultadoDeCarga> => {
    const generacion = ++generacionRef.current
    const mostrada = filtrosMostradosRef.current
    // Buscar o recargar no tapa las tarjetas con el esqueleto; otro dia u otra
    // pestaña si, porque lo de antes ya no es lo que se pidio.
    if (!mostrada || mostrada.fecha !== pedido.fecha || mostrada.jornada !== pedido.jornada) setCargando(true)
    try {
      const datos = agendaDesdeBackend(await pedirAgenda(consultaDeLaAgenda(pedido)), pedido)
      if (generacion !== generacionRef.current) return 'reemplazada'
      // Las paginas de todas las tarjetas vuelven a empezar.
      paginasEnCursoRef.current = new Set()
      setCargandoMas(new Set())
      setServiciosDelDia((antes) => unirServicios(mostrada?.fecha === pedido.fecha ? antes : [], serviciosDeLaAgenda(datos)))
      filtrosMostradosRef.current = pedido
      setAgenda(datos)
      setHoraDeCorte(pedido.fecha === hoyEnColombia() ? horaColombia(new Date()) : null)
      setFalloLaCarga(false)
      setErrorDeCarga(null)
    } catch (error) {
      if (generacion !== generacionRef.current) return 'reemplazada'
      // Un fallo en una recarga no borra lo que ya se veia de ESE dia y pestaña.
      setAgenda((previa) => (previa?.fecha === pedido.fecha && previa.jornada === pedido.jornada ? previa : null))
      setFalloLaCarga(true)
      // 400, 403 y 404 no se arreglan solos: se dice el mensaje y no se reintenta.
      if (error instanceof ErrorApi && [400, 403, 404].includes(error.status)) {
        setErrorDeCarga(error.message)
        return
      }
      setErrorDeCarga(null)
      throw error
    } finally {
      if (generacion === generacionRef.current) setCargando(false)
    }
  }, [])

  const cargarLaElegida = useCallback(() => cargar(filtros), [cargar, filtros])
  const recargarAgenda = useCargaConReintento(cargarLaElegida)
  useRecargaEnVivo(() => void recargarAgenda())

  /** Registrar la llegada y dictar el comprobante (SPEC-18); despues, la agenda se recarga. */
  const recargarDespuesDeLaLlegada = useCallback(() => void recargarAgenda(), [recargarAgenda])
  const llegada = useRegistroDeLlegada({ alTerminar: recargarDespuesDeLaLlegada })

  useEffect(() => {
    void recargarAgenda()
  }, [recargarAgenda, filtros])

  /**
   * La siguiente pagina de una tarjeta (scroll infinito, SPEC-16). Con los
   * mismos filtros de la agenda en pantalla y desde las citas ya cargadas.
   */
  const cargarMas = useCallback(async (profesionalId: string) => {
    const actual = agendaRef.current
    const pedido = filtrosMostradosRef.current
    const tarjeta = actual?.tarjetas.find((t) => t.columna.profesionalId === profesionalId)
    if (!actual || !pedido || !tarjeta?.hayMas || paginasEnCursoRef.current.has(profesionalId)) return
    const generacion = generacionRef.current
    paginasEnCursoRef.current.add(profesionalId)
    setCargandoMas(new Set(paginasEnCursoRef.current))
    try {
      const cuerpo = await pedirAgenda(consultaDeLaPagina(pedido, profesionalId, tarjeta.citas.length))
      const pagina = paginaDesdeBackend(cuerpo, profesionalId, actual.fecha)
      if (generacion !== generacionRef.current || !pagina) return
      setAgenda((previa) => (previa ? conPagina(previa, pagina) : previa))
    } catch (error) {
      if (generacion === generacionRef.current) toast.error('No se pudieron cargar más citas', mensajeDeError(error))
    } finally {
      if (generacion === generacionRef.current) {
        paginasEnCursoRef.current.delete(profesionalId)
        setCargandoMas(new Set(paginasEnCursoRef.current))
      }
    }
  }, [])

  /**
   * Al cambiar de dia se vuelve a la jornada que toca por la hora.
   *
   * En un dia que no es hoy la hora no dice nada, asi que se abre la mañana,
   * que es por donde se empieza a leer una agenda.
   */
  useEffect(() => {
    setJornadaActiva(fecha === hoyEnColombia() ? jornadaDeAhora() : 'MANANA')
  }, [fecha])

  /** La agenda como `HorarioDia`, para el alta desde la tarjeta y el selector de hora. */
  const horario = useMemo(() => (agenda ? horarioDeLaAgenda(agenda) : null), [agenda])
  /** "Nueva cita" necesita a todos los medicos de hoy, no solo a los de la agenda filtrada (SPEC-54). */
  const paraAgendar = useHorarioParaAgendar(agenda, nuevaDeHoyAbierta)

  const filtrando = busquedaDiferida.trim() !== '' || servicioFiltro !== ''
  // Un dia que ya paso se consulta, pero no se agenda: el servidor tambien lo
  // rechaza, y ofrecer el boton solo lleva al operador a un error evitable.
  const esPasado = fecha < hoyEnColombia()

  /** La agenda en pantalla es la de la pestaña elegida (y no la de la que se acaba de dejar). */
  const agendaDeLaPestana = agenda && agenda.jornada === jornadaActiva ? agenda : null

  /** Con la pestaña en 0 y la otra no, la otra jornada (ver `otraJornadaConResultados`). */
  const otraJornada = useMemo(() => (agendaDeLaPestana ? otraJornadaConResultados(agendaDeLaPestana) : null), [agendaDeLaPestana])

  /**
   * Las pestañas de la fila de filtros. Se ven siempre, tambien mientras
   * carga: con la ultima cuenta conocida (las dos jornadas llegan en cada
   * respuesta) o sin numero antes de la primera.
   */
  const pestanasDeJornada = useMemo(
    () =>
      agenda
        ? agenda.jornadas.map((j) => ({ jornada: j.jornada, etiqueta: j.etiqueta, desde: j.desde, hasta: j.hasta, contador: j.citas }))
        : PESTANAS_SIN_CARGAR,
    [agenda],
  )

  /**
   * SI LO BUSCADO ESTA EN LA OTRA JORNADA, SE VA ALLA SOLA. Buscar a un
   * paciente de la tarde con la mañana abierta daba "Hay resultados en la
   * otra jornada" y un boton: un clic que no decidia nada. Solo salta tras
   * escribir o cambiar el servicio, nunca al elegir la pestaña a mano.
   */
  const saltoPendienteRef = useRef(false)
  useEffect(() => {
    saltoPendienteRef.current = true
  }, [busquedaDiferida, servicioFiltro])
  useEffect(() => {
    const mostrada = filtrosMostradosRef.current
    if (!saltoPendienteRef.current || !agendaDeLaPestana || !mostrada) return
    if (mostrada.q !== busquedaDiferida || mostrada.servicioId !== servicioFiltro) return
    saltoPendienteRef.current = false
    if (filtrando && otraJornada) {
      setJornadaActiva(otraJornada)
      toast.info(`Resultados en la jornada de ${nombreDeJornada(otraJornada)}`, `En la de ${nombreDeJornada(agendaDeLaPestana.jornada)} no hay nada que coincida.`)
    }
  }, [agendaDeLaPestana, otraJornada, filtrando, busquedaDiferida, servicioFiltro])

  /** "/" pone el cursor en el buscador, como en la mayoria de sistemas. */
  const buscadorRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    function alTeclear(evento: KeyboardEvent) {
      if (evento.key !== '/' || evento.ctrlKey || evento.metaKey || evento.altKey) return
      const destino = evento.target as HTMLElement | null
      if (destino?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return
      evento.preventDefault()
      buscadorRef.current?.focus()
      buscadorRef.current?.select()
    }
    document.addEventListener('keydown', alTeclear)
    return () => document.removeEventListener('keydown', alTeclear)
  }, [])

  /** Lo que el formulario de alta avisa de la hora escrita, antes de enviarla. */
  const problemaDeLaHora = useMemo(() => {
    if (!celda || !horario) return null
    return problemaConLaHora(celda.hora, {
      bloques: horario.bloques,
      ocupadas: horasOcupadasDelDoctor(horario.bloques, celda.profesionalId),
      doctor: celda.profesionalNombre,
    })
  }, [celda, horario])

  // Ventana cerrada: la proxima empieza en la hora. Se ajusta al pintar.
  if (!celda && pasoDelAlta !== 1) setPasoDelAlta(1)

  /** Jornada, minutos tomados y franjas sugeridas que muestra el selector de hora del alta. */
  const opcionesDeHora = useMemo(() => {
    if (!celda || !horario) return null
    return opcionesDelSelectorDeHora({
      bloques: horario.bloques,
      profesionalId: celda.profesionalId,
      hora: celda.hora,
      jornada: jornadaDeLaCelda,
      horaDeCorte,
    })
  }, [celda, horario, jornadaDeLaCelda, horaDeCorte])

  /** Nombre del doctor de una cita, para el paso a paso de la llegada. */
  const nombreDelDoctor = useCallback(
    (profesionalId: string) =>
      horario?.bloques.flatMap((b) => b.columnas).find((c) => c.profesionalId === profesionalId)?.profesionalNombre ??
      '',
    [horario],
  )

  /** Solo se confirma la llegada de una cita de HOY que todavia no llego. */
  const esHoy = fecha === hoyEnColombia()
  const sePuedeConfirmar = (cita: CitaEnHorario) => esHoy && cita.estado === 'PROGRAMADA'

  /**
   * "Registrar llegada" (SPEC-18): un clic, sin pregunta previa. La cita pasa
   * a "Ya llego", el paciente entra a la fila y sale el comprobante para
   * dictarselo. El Backend es idempotente: repetirlo da el mismo turno.
   */
  const pedirConfirmacion = useCallback(
    (cita: CitaEnHorario) => {
      setDetalle(null)
      void llegada.registrar(cita.id)
    },
    [llegada],
  )

  /** "Si, ya llego" tras agendar una cita de hoy. */
  function confirmarLlegada() {
    if (!confirmacion) return
    setConfirmacion(null)
    void llegada.registrar(confirmacion.citaId)
  }

  const abrirNueva = useCallback((profesionalId: string, profesionalNombre: string, hora: string) => {
    // El dia queda fijado AHORA (ver `cita-a-mano.ts`): si el modal sigue
    // abierto al pasar la medianoche, la cita no se muda sola al dia siguiente.
    setCelda(celdaDeAgenda(fecha, { id: profesionalId, nombre: profesionalNombre }, hora))
    setJornadaDeLaCelda(jornadaActiva)
    setDocumento('')
    setNombre('')
  }, [fecha, jornadaActiva])

  /** Un dia adelante o atras (ver `diaVecino`: nunca lanza con una fecha invalida). */
  const moverDia = useCallback((dias: number) => {
    setFecha((actual) => diaVecino(actual, dias))
  }, [])

  /**
   * Agenda la cita y, si es de hoy, abre el paso "¿ya llego?". Es el mismo
   * camino para la franja de la tarjeta y para "Nueva cita" de la cabecera:
   * `alGuardar` cierra el formulario de quien la pidio antes de seguir.
   */
  async function registrarCita(elegida: CeldaDeAgenda, paciente: PacienteDeLaCita, alGuardar: () => void) {
    setGuardando(true)
    try {
      const cita = await pedir<{ id: string }>(RUTA_CITAS, {
        method: 'POST',
        body: JSON.stringify(solicitudDeCita(elegida, paciente)),
      })
      alGuardar()
      seguirConLaLlegada(cita.id, elegida, paciente.nombre)
      await recargarAgenda()
    } catch (error) {
      toast.error('No se pudo agendar', mensajeDeError(error))
    } finally {
      setGuardando(false)
    }
  }

  // Hoy, lo normal es que el paciente este delante: se pregunta en el acto
  // si ya llego (paso 2). Otro dia no hay llegada que confirmar.
  function seguirConLaLlegada(citaId: string, elegida: CeldaDeAgenda, nombrePaciente: string) {
    if (elegida.fecha !== hoyEnColombia()) {
      toast.success('Cita agendada', `${nombrePaciente} ${aLaHora(elegida.hora)} con ${elegida.profesionalNombre}.`)
      return
    }
    setConfirmacion({
      citaId,
      nombrePaciente: nombrePaciente.trim(),
      hora: elegida.hora,
      profesionalNombre: elegida.profesionalNombre,
      origen: 'nueva',
    })
  }

  async function agendar(evento: React.FormEvent) {
    evento.preventDefault()
    if (!celda) return
    await registrarCita(celda, { documento, nombre }, () => setCelda(null))
  }

  /**
   * "Nueva cita" de la cabecera: siempre para HOY. Si se miraba otro dia, la
   * agenda vuelve a hoy, que es donde va a quedar la cita y de donde salen los
   * medicos, las franjas y las citas que ya tiene el paciente.
   */
  function abrirNuevaDeHoy() {
    if (fecha !== hoyEnColombia()) setFecha(hoyEnColombia())
    setNuevaDeHoyAbierta(true)
  }

  async function confirmarCancelar() {
    if (!aCancelar) return
    setCancelando(true)
    try {
      // El motivo viaja con la cancelacion. Es opcional para no trancar al
      // mostrador, pero el servidor graba siempre quien y cuando: antes
      // cancelar no dejaba ningun rastro y no habia como responderle al
      // paciente que venia a reclamar.
      await pedir(rutaCancelarCita(aCancelar.id), {
        method: 'POST',
        body: JSON.stringify({ reason: motivoCancelar.trim() || undefined }),
      })
      toast.info('Cita cancelada', `${aCancelar.nombrePaciente}, ${horaEn12(aCancelar.hora)}`)
      setACancelar(null)
      setMotivoCancelar('')
      setDetalle(null)
      await recargarAgenda()
    } catch (error) {
      toast.error('No se pudo cancelar', mensajeDeError(error))
    } finally {
      setCancelando(false)
    }
  }

  return (
    <>
      {/*
        "NUEVA CITA" SE QUEDA A MANO AL BAJAR. El paciente que llega sin cita
        se atiende en cualquier momento, tambien con la agenda bajada hasta la
        ultima tarjeta. Cuando la barra de arriba sale de la pantalla aparece
        este boton flotante, y solo entonces: con la barra a la vista seria el
        mismo boton dos veces.

        Flotante y no la fila de la barra pegada arriba: `sticky` no sale de
        su padre, y la fila vive dentro de la tarjeta, que se acaba con la
        barra. Sacarla partia la tarjeta en dos, y en el movil la fila partida
        en tres renglones tapaba un tercio de la agenda.
      */}
      {accionesQuedaronArriba ? (
        <Button
          size="lg"
          onClick={abrirNuevaDeHoy}
          title="Nueva cita para hoy"
          aria-label="Nueva cita para hoy"
          className="fixed bottom-5 right-5 z-30 rounded-full shadow-[var(--sombra-lg)]"
        >
          <CalendarPlus size={20} weight="bold" aria-hidden="true" />
          Nueva cita
        </Button>
      ) : null}

      {nuevaDeHoyAbierta ? (
        <NuevaCitaDeHoy
          horario={paraAgendar.horario}
          falloLaCarga={paraAgendar.fallo || (falloLaCarga && !cargando && fecha === hoyEnColombia())}
          veProfesionales={veProfesionales}
          onReintentar={() => {
            paraAgendar.reintentar()
            void recargarAgenda()
          }}
          guardando={guardando}
          onCerrar={() => setNuevaDeHoyAbierta(false)}
          onAgendar={(elegida, paciente) => registrarCita(elegida, paciente, () => setNuevaDeHoyAbierta(false))}
          onConfirmarLlegada={(cita) => {
            setNuevaDeHoyAbierta(false)
            pedirConfirmacion(cita)
          }}
        />
      ) : null}

      {/*
        LA BARRA EN TRES FRANJAS, CADA UNA CON SU TRABAJO.

        Antes todo iba en una sola fila que se partia como podia: la fecha, la
        carga del reporte, el buscador de pacientes, el de doctores y el de
        servicios se amontonaban y cambiaban de sitio segun el ancho. Ahora:
        arriba el DIA y sus acciones (cargar la agenda, nueva cita); en medio
        los BUSCADORES, cada uno con su etiqueta; abajo el RESUMEN del dia.
      */}
      <Card padded={false} className="mb-5 overflow-hidden rounded-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-5">
          <div className="flex flex-wrap items-center gap-2.5">
            {/*
              EL DIA SE NAVEGA, NO SOLO SE TECLEA.

              Lo que mas se hace es moverse un dia adelante o atras —"¿y mañana
              como va?"—, y eso con un selector de fecha son tres gestos: abrir
              el calendario, buscar el numero y pulsarlo. Las flechas lo dejan en
              uno. El selector se queda en medio para los saltos largos.
            */}
            <div className="flex h-10 items-center rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <button
                type="button"
                onClick={() => moverDia(-1)}
                aria-label="Día anterior"
                className="grid h-full w-9 place-items-center rounded-l-lg text-slate-400 transition-colors duration-[var(--suave)] ease-[var(--curva)] hover:bg-brand-50 hover:text-brand-600 active:scale-95 active:transition-transform active:duration-[var(--toque)]"
              >
                <CaretLeft size={16} weight="bold" />
              </button>
              <span className="flex h-full items-center border-x border-slate-200">
                <CampoFecha
                  value={fecha}
                  // Vacio mientras se corrige con Retroceso, o con año de cinco
                  // cifras: se ignora y queda la ultima fecha buena.
                  onChange={(e) => {
                    if (esFechaValida(e.target.value)) setFecha(e.target.value)
                  }}
                  aria-label="Día de la agenda"
                  className="h-full w-[11.75rem] rounded-none border-0 bg-transparent shadow-none hover:bg-slate-50"
                />
              </span>
              <button
                type="button"
                onClick={() => moverDia(1)}
                aria-label="Día siguiente"
                className="grid h-full w-9 place-items-center rounded-r-lg text-slate-400 transition-colors duration-[var(--suave)] ease-[var(--curva)] hover:bg-brand-50 hover:text-brand-600 active:scale-95 active:transition-transform active:duration-[var(--toque)]"
              >
                <CaretRight size={16} weight="bold" />
              </button>
            </div>

            <Button
              variant="secondary"
              onClick={() => setFecha(hoyEnColombia())}
              disabled={fecha === hoyEnColombia()}
            >
              Hoy
            </Button>

            <span className="hidden min-w-0 pl-1 sm:block">
              <span className="block text-sm font-semibold leading-tight first-letter:uppercase tracking-[-0.012em] text-slate-900">
                {fechaLarga(fecha)}
              </span>
              {esPasado ? (
                <span className="block text-xs font-medium text-amber-600">Día pasado: solo consulta</span>
              ) : fecha === hoyEnColombia() ? (
                <span className="block text-xs font-medium text-emerald-600">Agenda de hoy</span>
              ) : null}
            </span>
          </div>

          {/*
            LAS ACCIONES DEL DIA, JUNTAS A LA DERECHA. La agenda no se teclea:
            la trae el reporte del hospital, una vez al abrir; por eso cargarla
            va en secundario. La accion de todo el dia es dar una cita al que
            llega, y esa es la unica en azul, la ultima. `ml-auto` la deja a la
            derecha aunque la fila se parta o quede sola. En el movil cada boton
            ocupa su renglon entero.
          */}
          <div ref={accionesRef} className="ml-auto flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
            <CargarReporteCitas
              alTerminar={() => recargarAgenda()}
              veProfesionales={veProfesionales}
              boton={{ variant: 'secondary', className: 'w-full sm:w-auto' }}
            />
            {puedePurgar ? (
              <Button
                variant="secondary"
                onClick={() => setPurgaAbierta(true)}
                title="Quitar nombre y documento de los pacientes de días viejos"
                className="w-full sm:w-auto"
              >
                <Eraser size={18} weight="bold" aria-hidden="true" />
                Anonimizar datos
              </Button>
            ) : null}
            {puedePurgar ? (
              <PurgaDatosModal
                abierto={purgaAbierta}
                onCerrar={() => {
                  setPurgaAbierta(false)
                  recargarAgenda()
                }}
              />
            ) : null}
            <Button
              onClick={abrirNuevaDeHoy}
              title="Nueva cita para hoy"
              aria-label="Nueva cita para hoy"
              className="w-full sm:w-auto"
            >
              <CalendarPlus size={18} weight="bold" aria-hidden="true" />
              Nueva cita
            </Button>
          </div>
        </div>

        {/*
          TODOS LOS FILTROS EN UNA FILA (SPEC-17): buscar, jornada y servicio,
          los tres del mismo alto. Antes la jornada iba sola debajo de la
          tarjeta, como un bloque de 60 px, y para cambiarla habia que bajar la
          vista despues de escribir. En pantallas angostas bajan de renglon.
        */}
        <div className="flex flex-wrap items-end gap-3 border-t border-slate-100 bg-slate-50/70 px-4 py-3.5 md:px-5">
          {/*
            UN SOLO BUSCADOR (SPEC-16). El paciente que llega, su cedula, el
            medico o el consultorio: todo en la misma caja, y lo filtra el
            Backend. Antes eran dos cajas y habia que adivinar en cual escribir.
            "/" lleva el cursor aqui desde cualquier parte de la pantalla.
          */}
          <label className="block min-w-[15rem] flex-1">
            <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Buscar</span>
            <Entrada
              ref={buscadorRef}
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Paciente, cédula, médico o consultorio"
              aria-label="Buscar paciente, cédula, médico o consultorio"
              aria-keyshortcuts="/"
              maxLength={MAXIMO_BUSQUEDA}
            />
          </label>

          <div className="w-full sm:w-auto">
            <span className="mb-1.5 block text-[13px] font-medium text-slate-700" aria-hidden="true">
              Jornada
            </span>
            <PestanasDeJornada
              idBase="jornada"
              compacta
              pestanas={pestanasDeJornada}
              activa={jornadaActiva}
              alCambiar={setJornadaActiva}
              queSeCuenta={CITAS_CONTADAS}
            />
          </div>

          {serviciosDelDia.length > 1 || servicioFiltro ? (
            <label className="block w-full sm:w-56">
              <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Servicio</span>
              <span className="relative block">
                <Faders
                  size={17}
                  weight="bold"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <Seleccion
                  value={servicioFiltro}
                  onChange={(e) => setServicioFiltro(e.target.value)}
                  aria-label="Servicio"
                  className="pl-9"
                >
                  <option value="">Todos los servicios</option>
                  {serviciosDelDia.map((servicio) => (
                    <option key={servicio.id} value={servicio.id}>
                      {servicio.nombre}
                    </option>
                  ))}
                </Seleccion>
              </span>
            </label>
          ) : null}

          {busqueda || servicioFiltro ? (
            <Button
              variant="ghost"
              onClick={() => {
                setBusqueda('')
                setServicioFiltro('')
              }}
            >
              Limpiar filtros
            </Button>
          ) : null}
        </div>

        {agendaDeLaPestana ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-100 px-4 py-3 md:px-5">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Stethoscope size={16} className="text-slate-400" />
              {agendaDeLaPestana.resumen.citas} {agendaDeLaPestana.resumen.citas === 1 ? 'cita agendada' : 'citas agendadas'}
            </span>
            <span className="inline-flex items-center gap-2 text-sm font-medium tabular-nums text-slate-500">
              · {agendaDeLaPestana.resumen.atendidas} {agendaDeLaPestana.resumen.atendidas === 1 ? 'atendida' : 'atendidas'}
              {agendaDeLaPestana.resumen.citas > 0 ? (
                <BarraDeAvance
                  atendidas={agendaDeLaPestana.resumen.atendidas}
                  total={agendaDeLaPestana.resumen.citas}
                  className="w-16"
                />
              ) : null}
            </span>
            <span className="h-3.5 w-px bg-slate-200" aria-hidden="true" />
            <span className="text-sm font-medium text-slate-500">
              {agendaDeLaPestana.resumen.medicos}{' '}
              {agendaDeLaPestana.resumen.medicos === 1 ? 'médico atiende' : 'médicos atienden'}
            </span>
          </div>
        ) : null}
      </Card>

      {cargando || (!agendaDeLaPestana && agenda && !falloLaCarga) ? (
        <div className="space-y-5" aria-busy="true" aria-label="Cargando el horario">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {[0, 1, 2, 3].map((tarjeta) => (
              <Card key={tarjeta} padded={false} className="rounded-xl">
                <CardHeader>
                  <Skeleton className="h-9 w-44" />
                </CardHeader>
                <CardContent className="space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : !agendaDeLaPestana || !horario ? (
        falloLaCarga ? (
          <Card>
            <EmptyState
              icon={Warning}
              title="No se pudo cargar el horario"
              description={errorDeCarga ?? 'Revisa la conexión. Se sigue intentando solo; también puedes reintentar ahora.'}
              action={
                <Button variant="secondary" onClick={() => void recargarAgenda()}>
                  Reintentar
                </Button>
              }
            />
          </Card>
        ) : null
      ) : (
        // `pb-16`: al final de la agenda el boton flotante no tapa la leyenda.
        <div className="space-y-5 pb-16">
          {esPasado ? (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <Warning size={20} weight="fill" className="mt-0.5 shrink-0" />
              <span>
                Este día ya pasó: la agenda se puede consultar, pero no se pueden agendar citas. Una cita en
                una fecha pasada no la va a registrar nadie en admisiones y solo ensucia la agenda.
              </span>
            </div>
          ) : null}

          {/*
            LA JORNADA SE ELIGE ARRIBA, junto al buscador. Se mira una a la vez
            y durante horas: la que toca se lleva la pantalla entera.
          */}
          <PanelDeJornada idBase="jornada" activa={jornadaActiva}>
            <ProveedorDeConsultoriosTemporales
              activo={puedeCambiarProfesional}
              fecha={fecha}
              hoy={hoyEnColombia()}
              soloLectura={esPasado}
              puedeCambiarHabitual={puedeCambiarConsultorioHabitual}
              version={horario}
              recargarAgenda={recargarAgenda}
            >
              <JornadaEnColumnas
                bloque={horario.bloques.find((bloque) => bloque.jornada === jornadaActiva) ?? null}
                tarjetas={agendaDeLaPestana.tarjetas}
                cargandoMas={cargandoMas}
                onCargarMas={cargarMas}
                filtrando={filtrando}
                horaDeCorte={horaDeCorte}
                otraJornada={otraJornada}
                onIrAJornada={setJornadaActiva}
                soloLectura={esPasado}
                onLibre={abrirNueva}
                onOcupada={setDetalle}
                puedeConfirmar={sePuedeConfirmar}
                onConfirmarLlegada={pedirConfirmacion}
                registrando={llegada.ocupado}
              />
            </ProveedorDeConsultoriosTemporales>
          </PanelDeJornada>

          <Leyenda />
        </div>
      )}

      {/* --- Alta de cita sobre la franja elegida: dos pasos, hora y paciente --- */}
      <Modal
        open={!!celda}
        onClose={() => setCelda(null)}
        title="Nueva cita"
        description={
          celda ? `${celda.profesionalNombre} · ${celda.fecha}` : undefined
        }
      >
        <PasosDeVentana pasos={['Hora de la cita', 'Datos del paciente']} actual={pasoDelAlta} className="mb-5" />
        <form
          onSubmit={(evento) => {
            // En el paso de la hora, Enter no envia la cita a medias: avanza.
            if (pasoDelAlta === 1) {
              evento.preventDefault()
              if (celda?.hora && !problemaDeLaHora) setPasoDelAlta(2)
              return
            }
            void agendar(evento)
          }}
          className="space-y-4"
        >
          {pasoDelAlta === 1 ? (
            /*
              La hora llega con la franja tocada (o la primera libre) y se puede
              cambiar a cualquier minuto de la jornada: decision del hospital.
              La fecha no se toca: viaja fijada con la celda (`cita-a-mano.ts`).

              Selector propio y no `<input type="time">`: el nativo, en Windows,
              mostraba columnas de a. m./p. m. Va fuera de `Campo` porque `Campo`
              es un `<label>`, y un label con varios botones dentro manda cada
              clic suyo al primero.
            */
            <div>
              <SelectorDeHora
                valor={celda?.hora ?? ''}
                onCambio={(hora) => setCelda((actual) => (actual ? { ...actual, hora } : actual))}
                jornada={opcionesDeHora?.jornada ?? { desde: '', hasta: '' }}
                ocupadas={opcionesDeHora?.ocupadas ?? SIN_HORAS_OCUPADAS}
                sugeridas={opcionesDeHora?.sugeridas}
                minimo={horaDeCorte ?? undefined}
                pasoDeMinutos={horario?.duracionCitaMinutos || undefined}
                id="hora-cita"
                invalido={!!problemaDeLaHora}
                descritoPor={problemaDeLaHora ? 'problema-hora-cita' : undefined}
              />
              {problemaDeLaHora ? (
                <p id="problema-hora-cita" role="alert" className="mt-1.5 text-xs font-medium leading-5 text-rose-700">
                  {problemaDeLaHora}
                </p>
              ) : null}
            </div>
          ) : (
            <>
              {/* Lo que ya se eligio, para no tener que recordarlo. */}
              <dl className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <dt className="text-xs text-slate-500">Cita con</dt>
                  <dd className="truncate font-medium text-slate-900">{celda?.profesionalNombre}</dd>
                </div>
                <div className="text-right">
                  <dt className="text-xs text-slate-500">Hora</dt>
                  <dd className="font-semibold tabular-nums text-slate-900">{celda ? horaEn12(celda.hora) : ''}</dd>
                </div>
              </dl>

              <div className="grid gap-4 sm:grid-cols-2">
                <Campo etiqueta="Documento del paciente">
                  <Entrada
                    inputMode="numeric"
                    value={documento}
                    onChange={(e) => setDocumento(e.target.value)}
                    placeholder="1067890123"
                    required
                    minLength={4}
                    autoFocus
                  />
                </Campo>

                <Campo etiqueta="Nombre del paciente">
                  <Entrada
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Juan Carlos Pérez"
                    required
                    minLength={3}
                  />
                </Campo>
              </div>

              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs leading-5 text-slate-500">
                El turno no se genera todavía: sale cuando se confirma la llegada del paciente. Si la cita es para
                hoy, al agendarla se pregunta si ya llegó.
              </p>
            </>
          )}

          <PieDeVentana>
            {pasoDelAlta === 1 ? (
              <>
                <Button type="button" variant="secondary" onClick={() => setCelda(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={!celda?.hora || !!problemaDeLaHora}>
                  Siguiente
                  <CaretRight size={16} weight="bold" aria-hidden="true" />
                </Button>
              </>
            ) : (
              <>
                <Button type="button" variant="secondary" onClick={() => setPasoDelAlta(1)}>
                  <CaretLeft size={16} weight="bold" aria-hidden="true" />
                  Atrás
                </Button>
                <Button type="submit" loading={guardando} disabled={!!problemaDeLaHora}>
                  Agendar cita
                </Button>
              </>
            )}
          </PieDeVentana>
        </form>
      </Modal>

      {/* --- Detalle de una cita ya agendada --- */}
      <Modal
        open={!!detalle}
        onClose={() => setDetalle(null)}
        size="xl"
        title={detalle?.nombrePaciente ?? ''}
        description={detalle ? `Cita ${aLaHora(detalle.hora)}` : undefined}
        footer={
          detalle && (detalle.estado === 'PROGRAMADA' || puedeCambiarProfesional || detalle.turno?.id) ? (
            // Spec §6: "Cambiar profesional" (secundaria) a la izquierda; cancelar
            // y confirmar llegada, las dos del mostrador, a la derecha.
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              {puedeCambiarProfesional ? (
                // Con `cannotMoveReason` (p. ej. ya lo llamaron) el boton se ve
                // pero no se usa, y el motivo va en el `title` y en la ventana.
                <Button
                  variant="ghost"
                  onClick={() => setAMover(detalle)}
                  disabled={!!detalle.noSeMuevePorque}
                  title={detalle.noSeMuevePorque ?? undefined}
                >
                  <ArrowsLeftRight size={16} weight="bold" />
                  Cambiar profesional
                </Button>
              ) : (
                <span />
              )}
              {detalle.turno?.id ? (
                <Button
                  variant="secondary"
                  loading={llegada.ocupado === detalle.turno.id}
                  onClick={() => detalle.turno?.id && void llegada.verComprobante(detalle.turno.id)}
                >
                  Ver comprobante
                </Button>
              ) : null}
              {detalle.estado === 'PROGRAMADA' ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="secondary" onClick={() => setAReprogramar(detalle)}>
                    <Clock size={16} weight="bold" />
                    Cambiar fecha u hora
                  </Button>
                  <Button variant="secondary" className="text-red-700 hover:border-red-200 hover:bg-red-50 hover:text-red-700" onClick={() => setACancelar(detalle)}>
                    <Trash size={16} weight="bold" />
                    Cancelar cita
                  </Button>
                  {sePuedeConfirmar(detalle) ? (
                    <Button
                      onClick={() => pedirConfirmacion(detalle)}
                      disabled={!!detalle.noSeAdmisionaPorque}
                      title={detalle.noSeAdmisionaPorque ?? undefined}
                      loading={llegada.ocupado === detalle.id}
                    >
                      <CheckCircle size={16} weight="bold" />
                      Registrar llegada
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : undefined
        }
      >
        {detalle ? (
          <div className="space-y-4">
            <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {detalle.documentoPaciente ? (
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-sm font-medium text-slate-500">Documento</dt>
                  <dd className="tabular-nums font-semibold text-slate-900">{detalle.documentoPaciente}</dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <dt className="text-sm font-medium text-slate-500">Hora</dt>
                <dd className="tabular-nums font-semibold text-slate-900">{horaEn12(detalle.hora)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <dt className="text-sm font-medium text-slate-500">Estado</dt>
                <dd>
                  <Badge tone={estilosEstado[detalle.estado].tono}>
                    {estilosEstado[detalle.estado].etiqueta}
                  </Badge>
                </dd>
              </div>
              {detalle.turno ? (
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-sm font-medium text-slate-500">Turno</dt>
                  <dd>
                    <TurnoDeLaCita turno={detalle.turno} />
                  </dd>
                </div>
              ) : null}
              {/* Solo aparece si la cita se ha movido: para una cita normal
                  seria ruido, y para una que ya lleva tres cambios es el dato
                  que quien la vuelve a mover tiene que ver antes. */}
              {detalle.vecesReprogramada ? (
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-sm font-medium text-slate-500">Reprogramada</dt>
                  <dd className="text-right">
                    <span className="font-semibold text-amber-700">
                      {detalle.vecesReprogramada}{' '}
                      {detalle.vecesReprogramada === 1 ? 'vez' : 'veces'}
                    </span>
                    {detalle.horaCitaOriginal ? (
                      <span className="mt-0.5 block text-xs font-semibold text-slate-500">
                        Originalmente: {fechaYHora(detalle.horaCitaOriginal)}
                      </span>
                    ) : null}
                  </dd>
                </div>
              ) : null}
              {detalle.reasignadaEn ? (
                <div className="flex items-start justify-between gap-4 px-4 py-3">
                  <dt className="text-sm font-medium text-slate-500">Cambiado de profesional</dt>
                  <dd className="text-right text-sm">
                    <span className="block font-semibold text-slate-900">
                      Antes con {detalle.profesionalAnteriorNombre ?? 'otro profesional'}
                    </span>
                    {detalle.motivoReasignacion ? (
                      <span className="mt-0.5 block text-slate-600">{detalle.motivoReasignacion}</span>
                    ) : null}
                    <span className="mt-0.5 block text-xs font-semibold text-slate-500">
                      {detalle.reasignadaPorNombre ? `${detalle.reasignadaPorNombre} · ` : ''}
                      {fechaYHora(detalle.reasignadaEn)}
                    </span>
                  </dd>
                </div>
              ) : null}
            </dl>

            {detalle.estado === 'PROGRAMADA' ? (
              <p className="text-sm leading-6 text-slate-600">
                Todavía no ha llegado. Si cambia de día u hora, muévela aquí con «Cambiar fecha u hora». Si el
                cambio se hizo en el sistema de donde traes la agenda, cancélala: la nueva fecha llega sola con la
                carga de ese día. Para pasarlo a otro médico no la canceles: usa «Cambiar profesional».
              </p>
            ) : (
              <p className="text-sm leading-6 text-slate-600">
                El paciente ya registró su llegada, así que la cita no se puede cancelar: su turno ya está
                en la fila del médico.
              </p>
            )}

            {/* Las acciones (cancelar, confirmar llegada, cambiar profesional)
                van en el pie de la ventana. Solo para quien tiene el permiso
                (el servidor lo vuelve a exigir). */}
            {puedeCambiarProfesional && detalle.noSeMuevePorque ? (
              <p className="text-sm text-slate-500">{detalle.noSeMuevePorque}</p>
            ) : null}
            {sePuedeConfirmar(detalle) && detalle.noSeAdmisionaPorque ? (
              <p className="text-sm font-medium text-amber-800">{detalle.noSeAdmisionaPorque}</p>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <CambiarProfesional
        cita={aMover}
        fecha={fecha}
        ahora={medicoDelHorario(horario?.bloques ?? [], aMover?.profesionalId) ?? { medico: 'Profesional actual', consultorio: null }}
        onClose={() => setAMover(null)}
        onMovida={(destino) => {
          toast.success('Paciente movido', `Movido a ${destino.nombre}${destino.consultorio ? ` · ${destino.consultorio}` : ''}`)
          setAMover(null)
          setDetalle(null)
          void recargarAgenda()
        }}
      />

      {aReprogramar ? (
        <ReprogramarCita
          key={aReprogramar.id}
          cita={aReprogramar}
          fecha={fecha}
          medico={nombreDelDoctor(aReprogramar.profesionalId)}
          horario={horario}
          onClose={() => setAReprogramar(null)}
          onMovida={(nueva) => {
            toast.success('Cita movida', `${aReprogramar.nombrePaciente}: ${fechaLarga(nueva.fecha)}, ${horaEn12(nueva.hora)}`)
            setAReprogramar(null)
            setDetalle(null)
            void recargarAgenda()
          }}
        />
      ) : null}

      <ConfirmModal
        open={!!aCancelar}
        onClose={() => {
          setACancelar(null)
          setMotivoCancelar('')
        }}
        onConfirm={confirmarCancelar}
        loading={cancelando}
        title="Cancelar esta cita"
        description={
          aCancelar
            ? `Se libera ese horario (${horaEn12(aCancelar.hora)}) y ${aCancelar.nombrePaciente} deja de aparecer en la agenda del médico.`
            : undefined
        }
        confirmLabel="Cancelar cita"
        cancelLabel="Volver"
        danger
      >
        <div className="space-y-3">
          <p className="text-sm leading-6 text-slate-600">
            Cancela también aquí la que el paciente canceló o reprogramó en el sistema de donde traes la agenda: el
            cupo queda libre y, si reprogramó, su nueva cita llega con la carga de ese día.
          </p>
          <Campo etiqueta="Motivo" ayuda="Queda guardado junto con quien cancela y a qué hora.">
            <Entrada
              value={motivoCancelar}
              onChange={(e) => setMotivoCancelar(e.target.value)}
              placeholder="El paciente avisó que no puede venir"
              maxLength={200}
            />
          </Campo>
        </div>
      </ConfirmModal>

      {/* --- Recien agendada para hoy: "¿ya llego?" --- */}
      <Modal
        open={!!confirmacion}
        onClose={() => {
          if (confirmacion) toast.info('Cita programada', `Registra la llegada de ${confirmacion.nombrePaciente} cuando esté aquí.`)
          setConfirmacion(null)
        }}
        title="Registrar la llegada"
        description={
          confirmacion
            ? `${confirmacion.nombrePaciente} · ${horaEn12(confirmacion.hora)}${confirmacion.profesionalNombre ? ` · ${confirmacion.profesionalNombre}` : ''}`
            : undefined
        }
        footer={
          confirmacion ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  toast.info('Cita programada', `Registra la llegada de ${confirmacion.nombrePaciente} cuando esté aquí.`)
                  setConfirmacion(null)
                }}
              >
                Todavía no ha llegado
              </Button>
              <Button onClick={confirmarLlegada}>Registrar llegada</Button>
            </div>
          ) : undefined
        }
      >
        {confirmacion ? (
          <div className="space-y-5">
            <PasosDeVentana pasos={['Cita agendada', 'Llegada registrada']} actual={2} />
            <p className="text-sm leading-6 text-slate-600">
              <strong className="font-semibold text-slate-900">¿{confirmacion.nombrePaciente} ya llegó?</strong>{' '}
              Al registrar la llegada entra a la fila de su médico y sale el comprobante para dictárselo.
            </p>
          </div>
        ) : null}
      </Modal>

      {llegada.ventana}
    </>
  )
}

/**
 * La jornada entera, en una tarjeta por doctor.
 *
 * POR QUE COLUMNAS Y NO UNA PARRILLA. Antes esto era una hoja de calculo:
 * filas de hora por columnas de doctor, con desplazamiento en los dos ejes.
 * Respondia bien a "quien esta libre a las 9:15", pero esa no es la pregunta
 * del mostrador. La pregunta es "como va este doctor", y en la parrilla eso se
 * contestaba leyendo una columna estrecha de arriba abajo mientras el resto de
 * la pantalla empujaba la vista de lado; con quince doctores, la mayoria de la
 * parrilla eran celdas vacias que solo servian para cuadrar la rejilla.
 *
 * Cada doctor tiene ahora su tarjeta con sus pacientes seguidos, en orden de
 * hora. Lo que se lee es una agenda, que es lo que es. Las tarjetas fluyen en
 * varias columnas y se reparten solas segun el ancho de la pantalla, asi que
 * ya no hay desplazamiento lateral: los doctores que no caben siguen debajo.
 *
 * LAS HORAS LIBRES NO SE PIERDEN. Agendar a mano sigue siendo cosa de esta
 * pantalla, asi que cada tarjeta guarda sus franjas libres al pie, plegadas:
 * no compiten con los pacientes del dia, pero estan a un clic.
 */
function JornadaEnColumnas({
  bloque,
  tarjetas,
  cargandoMas,
  onCargarMas,
  filtrando,
  horaDeCorte,
  otraJornada,
  onIrAJornada,
  soloLectura,
  onLibre,
  onOcupada,
  puedeConfirmar,
  onConfirmarLlegada,
  registrando,
}: {
  /** Las tarjetas de la jornada, con las citas cargadas hasta ahora (SPEC-16). */
  tarjetas: readonly TarjetaDeLaAgenda[]
  /** Tarjetas con una pagina en camino. */
  cargandoMas: ReadonlySet<string>
  onCargarMas: (profesionalId: string) => void
  /** Hoy, la hora actual: las franjas anteriores no se ofrecen. `null` otro dia. */
  horaDeCorte: string | null
  /** Con esta jornada en 0 y la otra no, la otra (o `null`). */
  otraJornada: Jornada | null
  onIrAJornada: (jornada: Jornada) => void
  /** La jornada elegida como bloque del horario: sus franjas y citas, para las horas libres. */
  bloque: BloqueHorario | null
  filtrando: boolean
  /** Dia ya pasado: se consulta, no se agenda. */
  soloLectura: boolean
  onLibre: (profesionalId: string, profesionalNombre: string, hora: string) => void
  onOcupada: (cita: CitaEnHorario) => void
  /** Cita de hoy que todavia no llego: se le confirma la llegada desde su tarjeta. */
  puedeConfirmar: (cita: CitaEnHorario) => boolean
  onConfirmarLlegada: (cita: CitaEnHorario) => void
  /** La cita con la llegada en curso. */
  registrando: string | null
}) {
  /** Al buscar un paciente, sus citas van en tarjetas propias (SPEC-17). */
  const { pacientes, medicos } = useMemo(() => separarPorCoincidencia(tarjetas), [tarjetas])

  // Un color por servicio, estable dentro de la jornada: sirve para leer la
  // pantalla por bloques ("estas son las de odontologia") cuando hay muchas
  // tarjetas. Se asigna por posicion del servicio, no al azar, para que no
  // cambie entre recargas.
  const colorDeServicio = useMemo(() => {
    const servicios = [...new Set(tarjetas.map((tarjeta) => tarjeta.columna.servicioNombre))]
    return (nombre: string) => COLORES_SERVICIO[servicios.indexOf(nombre) % COLORES_SERVICIO.length]
  }, [tarjetas])

  if (!bloque || tarjetas.length === 0) {
    return (
      <Card className="rounded-xl">
        <div className="flex flex-col items-center gap-3 px-1 py-6 text-center sm:flex-row sm:gap-4 sm:text-left">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-400">
            <CalendarPlus size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900">
              {filtrando ? (otraJornada ? 'Hay resultados en la otra jornada' : 'Nada coincide') : 'Sin citas en esta jornada'}
            </p>
            {/*
              Sin citas no hay a quien mostrar: el medico que no trae citas en
              el reporte solo sale si se le busca por nombre o consultorio, y
              entonces se le puede agendar a mano.
            */}
            <p className="mt-0.5 text-sm leading-6 text-slate-500">
              {filtrando
                  ? otraJornada
                    ? `En esta jornada no hay nada que coincida, pero sí en la jornada de ${nombreDeJornada(otraJornada)}.`
                    : 'En esta jornada no hay pacientes, médicos ni consultorios que coincidan con lo que buscas. Prueba con otro texto o quita el filtro.'
                  : soloLectura
                    ? 'Ese día ningún médico tuvo pacientes agendados en esta jornada.'
                    : `${otraJornada ? `Las citas de este día están en la jornada de ${nombreDeJornada(otraJornada)}. ` : ''}Para agendar aquí usa «Nueva cita», o «Cargar agenda» si traes el reporte del día.`}
            </p>
          </div>
          {otraJornada ? (
            <Button type="button" variant="secondary" size="sm" onClick={() => onIrAJornada(otraJornada)}>
              Ver la jornada de {nombreDeJornada(otraJornada)}
            </Button>
          ) : null}
        </div>
      </Card>
    )
  }

  const terminada = jornadaTerminada({ esPasado: soloLectura, horaDeCorte, hasta: bloque.hasta })

  return (
    <>
    {filtrando && otraJornada ? (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-medium text-brand-900">
        Hay resultados en la otra jornada.
        <Button type="button" variant="secondary" size="sm" onClick={() => onIrAJornada(otraJornada)}>
          Ver la jornada de {nombreDeJornada(otraJornada)}
        </Button>
      </div>
    ) : null}
    {pacientes.length > 0 ? (
      <section aria-label="Pacientes encontrados" className={cn(medicos.length > 0 && 'mb-6')}>
        {medicos.length > 0 ? <TituloDeGrupo>Pacientes</TituloDeGrupo> : null}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {pacientes.map(({ cita, tarjeta }) => (
            <TarjetaDePaciente
              key={cita.id}
              cita={cita}
              tarjeta={tarjeta}
              onAbrir={onOcupada}
              puedeConfirmar={puedeConfirmar(cita)}
              onConfirmarLlegada={onConfirmarLlegada}
              registrando={registrando === cita.id}
            />
          ))}
        </div>
      </section>
    ) : null}
    {medicos.length > 0 ? (
    <section aria-label="Médicos">
    {pacientes.length > 0 ? <TituloDeGrupo>Médicos</TituloDeGrupo> : null}
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {medicos.map((tarjeta) => (
        <ColumnaDoctor
          key={tarjeta.columna.profesionalId}
          tarjeta={tarjeta}
          cargandoMas={cargandoMas.has(tarjeta.columna.profesionalId)}
          onCargarMas={onCargarMas}
          filas={bloque.filas}
          citas={bloque.citas}
          color={colorDeServicio(tarjeta.columna.servicioNombre)}
          jornadaTerminada={terminada}
          horaDeCorte={horaDeCorte}
          soloLectura={soloLectura}
          onLibre={onLibre}
          onOcupada={onOcupada}
        />
      ))}
    </div>
    </section>
    ) : null}
    </>
  )
}

function TituloDeGrupo({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-2.5 px-1 text-[13px] font-semibold text-slate-500">{children}</h2>
}

/**
 * La cita del paciente buscado, en su propia tarjeta (SPEC-17).
 *
 * Antes el paciente salia como una fila dentro de la tarjeta de su medico:
 * lo primero que se leia era el medico, y el paciente buscado quedaba en
 * letra pequeña abajo. Aqui el paciente es el titulo, con su documento, la
 * hora y a donde va. "Registrar llegada" esta en la tarjeta: el paciente que
 * se busca en el mostrador casi siempre es el que acaba de llegar, y asi es
 * un clic en lugar de abrir la cita y buscar el boton.
 */
function TarjetaDePaciente({
  cita,
  tarjeta,
  onAbrir,
  puedeConfirmar,
  onConfirmarLlegada,
  registrando,
}: {
  cita: CitaEnHorario
  tarjeta: TarjetaDeLaAgenda
  onAbrir: (cita: CitaEnHorario) => void
  puedeConfirmar: boolean
  onConfirmarLlegada: (cita: CitaEnHorario) => void
  registrando: boolean
}) {
  const columna = tarjeta.columna
  const estilo = estilosEstado[cita.estado]
  return (
    <Card padded={false} className="flex flex-col overflow-hidden rounded-xl">
      <button
        type="button"
        onClick={() => onAbrir(cita)}
        className="group flex flex-1 flex-col gap-3 px-4 pb-3.5 pt-4 text-left transition-colors duration-[var(--suave)] ease-[var(--curva)] hover:bg-slate-50/70"
        title="Ver la cita"
      >
        <span className="flex w-full items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-brand-100 bg-brand-50 text-brand-600">
            <User size={18} weight="bold" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold leading-tight tracking-[-0.01em] text-slate-900">
              {cita.nombrePaciente}
            </span>
            {cita.documentoPaciente ? (
              <span className="mt-0.5 block text-xs font-medium tabular-nums text-slate-500">Doc. {cita.documentoPaciente}</span>
            ) : null}
          </span>
          <Badge tone={estilo.tono} className="shrink-0">
            {estilo.etiqueta}
          </Badge>
        </span>

        {cita.turno ? <TurnoDeLaCita turno={cita.turno} /> : null}

        <span className="grid w-full gap-1.5 rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2.5 text-xs font-medium text-slate-600">
          <span className="flex items-center gap-2">
            <Clock size={14} weight="bold" className="shrink-0 text-slate-400" aria-hidden="true" />
            <span className="text-sm font-semibold tabular-nums text-slate-900">{horaEn12(cita.hora)}</span>
          </span>
          <span className="flex min-w-0 items-center gap-2">
            <Stethoscope size={14} weight="bold" className="shrink-0 text-slate-400" aria-hidden="true" />
            <span className="truncate">
              {columna.profesionalNombre}
              {columna.servicioNombre ? <span className="text-slate-400"> · {columna.servicioNombre}</span> : null}
            </span>
          </span>
          {columna.moduloNombre ? (
            <span className="flex min-w-0 items-center gap-2">
              <MapPin size={14} weight="fill" className="shrink-0 text-slate-400" aria-hidden="true" />
              <span className="truncate">{columna.moduloNombre}</span>
              {columna.consultorioTemporal ? (
                <span className="shrink-0 rounded border border-amber-200 bg-amber-50 px-1.5 py-px text-[10px] font-semibold text-amber-800">
                  Temporal
                </span>
              ) : null}
            </span>
          ) : null}
        </span>
      </button>

      {puedeConfirmar && cita.noSeAdmisionaPorque ? (
        <p className="border-t border-slate-100 px-4 py-2 text-xs font-medium leading-5 text-amber-800">{cita.noSeAdmisionaPorque}</p>
      ) : null}
      <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-3 py-2.5">
        <Button variant="ghost" size="sm" onClick={() => onAbrir(cita)}>
          Ver cita
        </Button>
        {puedeConfirmar ? (
          <Button
            size="sm"
            onClick={() => onConfirmarLlegada(cita)}
            disabled={!!cita.noSeAdmisionaPorque}
            title={cita.noSeAdmisionaPorque ?? undefined}
            loading={registrando}
          >
            <CheckCircle size={15} weight="bold" aria-hidden="true" />
            Registrar llegada
          </Button>
        ) : null}
      </div>
    </Card>
  )
}

/** El chip de una hora libre; "Otra hora" usa el mismo para leerse como uno mas. */
const CLASES_CHIP_DE_HORA =
  'inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2 py-1 text-xs font-semibold tabular-nums text-slate-500 transition hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700 active:scale-95'

/** Agendar a cualquier minuto de la jornada, no solo en una franja sugerida. */
function BotonOtraHora({ doctor, onClick }: { doctor: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={CLASES_CHIP_DE_HORA} title={`Agendar a otra hora con ${doctor}`}>
      <Clock size={13} weight="bold" aria-hidden="true" />
      Otra hora…
    </button>
  )
}

/**
 * Barra fina de citas atendidas, en el verde de "Atendida".
 *
 * Es un `progressbar` con su etiqueta completa: el lector de pantalla dice
 * "18 de 26 citas atendidas", no un porcentaje suelto.
 */
function BarraDeAvance({ atendidas, total, className }: { atendidas: number; total: number; className?: string }) {
  const porcentaje = total > 0 ? Math.round((atendidas / total) * 100) : 0
  return (
    <span
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={atendidas}
      aria-label={`${atendidas} de ${total} ${total === 1 ? 'cita atendida' : 'citas atendidas'}`}
      className={cn('block h-1.5 overflow-hidden rounded-full bg-slate-100', className)}
    >
      <span
        className={cn(
          'block h-full rounded-full transition-[width] duration-[var(--suave)] ease-[var(--curva)] motion-reduce:transition-none',
          estilosEstado.ATENDIDA.barra,
        )}
        style={{ width: `${porcentaje}%` }}
      />
    </span>
  )
}

/** Un dato del avance con el punto del color de su estado. */
// El punto de cada dato, con los colores de los estados de la parrilla. "No
// respondio" va en el ambar fuerte de ausente (el de los reportes es
// `amber-400`, el mismo de "ya llego"): aqui los dos van juntos y tienen que
// distinguirse.
const PUNTO_DEL_AVANCE: Record<TonoDelAvance, string> = {
  EN_SALA: estilosEstado.PRESENTADO.barra,
  NO_RESPONDIO: 'bg-amber-700',
  SIN_LLEGAR: estilosEstado.PROGRAMADA.barra,
}

function DatoDeAvance({ dato }: { dato: DatoDelAvance }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', PUNTO_DEL_AVANCE[dato.tono])} aria-hidden="true" />
      {dato.texto}
    </span>
  )
}

/**
 * "18 de 26 atendidas", la barra y los que faltan (ver `datosDelAvance`: que
 * se dice y cuando).
 */
function AvanceDelDoctor({ avance, momento }: { avance: AvanceDeAtencion; momento: MomentoDelAvance }) {
  const datos = datosDelAvance(avance, momento)
  return (
    <div className="mt-3 space-y-1.5">
      <p className="flex items-baseline justify-between gap-2 text-xs font-semibold tabular-nums text-slate-900">
        <span>
          {avance.atendidas} de {avance.total} {avance.total === 1 ? 'atendida' : 'atendidas'}
        </span>
        <span className="font-medium text-slate-400">
          {avance.total} {avance.total === 1 ? 'cita' : 'citas'}
        </span>
      </p>
      <BarraDeAvance atendidas={avance.atendidas} total={avance.total} />
      {datos.length > 0 ? (
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-medium tabular-nums text-slate-500">
          {datos.map((dato) => (
            <DatoDeAvance key={dato.tono} dato={dato} />
          ))}
        </p>
      ) : null}
    </div>
  )
}

/**
 * Donde atiende el doctor: solo el consultorio. Lo que atiende (programas y
 * especialidades) ya va bajo su nombre, para no repetirlo.
 */
function LugarDelDoctor({ consultorio, temporal }: { consultorio: string | null; temporal: boolean }) {
  if (!consultorio) return null
  return (
    <p className="mt-1.5 flex items-center gap-1 truncate text-[11px] font-medium leading-tight text-slate-400">
      <MapPin size={12} weight="fill" className="shrink-0" />
      {consultorio}
      {temporal ? (
        <span className="ml-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-px text-[10px] font-semibold text-amber-800">
          Consultorio temporal
        </span>
      ) : null}
    </p>
  )
}

/** La agenda de un doctor en una jornada: sus pacientes, en orden de hora. */
const ColumnaDoctor = memo(function ColumnaDoctor({
  tarjeta,
  cargandoMas,
  onCargarMas,
  filas,
  citas,
  color,
  jornadaTerminada,
  horaDeCorte,
  soloLectura,
  onLibre,
  onOcupada,
}: {
  /** El medico, sus cuentas y las citas cargadas hasta ahora (SPEC-16). */
  tarjeta: TarjetaDeLaAgenda
  /** Hay una pagina de esta tarjeta en camino. */
  cargandoMas: boolean
  onCargarMas: (profesionalId: string) => void
  /** Dia pasado o jornada ya cerrada: "no llegaron" ya es un hecho. */
  jornadaTerminada: boolean
  /** Hoy, la hora actual: las franjas que ya pasaron no se ofrecen. */
  horaDeCorte: string | null
  filas: FilaHorario[]
  /** Citas de la jornada, indexadas por `${profesionalId}|${hora}`. */
  citas: Record<string, CitaEnHorario[]>
  /** Color del servicio, para el distintivo de la tarjeta. */
  color: string
  soloLectura: boolean
  onLibre: (profesionalId: string, profesionalNombre: string, hora: string) => void
  onOcupada: (cita: CitaEnHorario) => void
}) {
  const [verLibres, setVerLibres] = useState(false)
  const columna = tarjeta.columna
  /** Las citas cargadas, en el orden del Backend. Llegan de a 10 al bajar. */
  const agenda = tarjeta.citas

  /*
   * SCROLL INFINITO DENTRO DE LA TARJETA (SPEC-16). El cuerpo tiene alto fijo
   * y su propio scroll; cerca del final se pide la siguiente pagina. Si las
   * citas cargadas no llenan el alto (no hay scroll que mover), se pide sola.
   */
  const cuerpoRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const cuerpo = cuerpoRef.current
    if (cuerpo && tarjeta.hayMas && !cargandoMas && cercaDelFinal(cuerpo)) onCargarMas(columna.profesionalId)
  }, [agenda.length, tarjeta.hayMas, cargandoMas, onCargarMas, columna.profesionalId])

  // Como atajo, solo las franjas de la configuracion (las 7:09 de otro doctor
  // no se sugieren) y con la misma regla del alta: una cancelada deja libre.
  // Cualquier otro minuto de la jornada se escribe con "Otra hora".
  const libres = useMemo(
    () => franjasLibresDeLaTarjeta({ bloque: { filas, citas }, profesionalId: columna.profesionalId, horaDeCorte }),
    [filas, citas, columna.profesionalId, horaDeCorte],
  )

  /*
   * Las cuentas de la cabecera son las del Backend ("3 de 30 atendidas"):
   * con las citas a medio cargar, contarlas aqui daria numeros falsos. Lo de
   * "en sala / no respondio" solo se calcula con la tarjeta completa.
   */
  const avance = useMemo<AvanceDeAtencion>(() => {
    const cargado = avanceDeColumna(agenda)
    const sinDetalle = { enSala: 0, sinLlegar: 0, noSeAtendieron: 0 }
    return { ...(tarjeta.hayMas ? sinDetalle : cargado), total: tarjeta.total, atendidas: tarjeta.atendidas }
  }, [agenda, tarjeta.hayMas, tarjeta.total, tarjeta.atendidas])

  // Abre el alta con la primera franja libre ya puesta (o vacia si no queda
  // ninguna), para escribir encima cualquier minuto de la jornada.
  const agendarAOtraHora = () => onLibre(columna.profesionalId, columna.profesionalNombre, libres[0] ?? '')

  return (
    <Card
      padded={false}
      className={cn(
        'flex flex-col overflow-hidden rounded-xl',
      )}
    >
      {/*
        El distintivo del servicio es el disco del doctor, y nada mas.

        Antes habia ademas una linea de color de punta a punta arriba de la
        tarjeta: con doce tarjetas en pantalla, esas doce lineas saturadas eran
        lo primero que se veia, por encima de los nombres y de las horas. El
        color del servicio es una ayuda para agrupar, no un titular. El dia
        completo si tiñe la cabecera, suave: es lo que se busca de reojo al
        cargar la agenda.
      */}
      <div className="px-4 pb-3.5 pt-4">
        <div className="flex items-start gap-3">
          {/* Spec §3.5: icono neutro; el color del servicio queda solo en el glifo. */}
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-200 bg-slate-50 ${color.split(' ').find((clase) => clase.startsWith('text-')) ?? ''}`}>
            <User size={18} />
          </span>
          <div className="min-w-0 flex-1">
            {/* El nombre del doctor es el titulo de la tarjeta: sube de tamaño y
                aprieta el espaciado, como cualquier titulo de la casa. */}
            <p className="truncate text-sm font-semibold leading-tight tracking-[-0.01em] text-slate-900">
              {columna.profesionalNombre}
            </p>
            <p className="mt-0.5 truncate text-xs font-medium leading-tight text-slate-500" title={rotuloDeLoQueAtiende(columna.atiende)}>
              {rotuloDeLoQueAtiende(columna.atiende)}
            </p>
            <LugarDelDoctor consultorio={columna.moduloNombre} temporal={columna.consultorioTemporal === true} />
            <ConsultorioDeLaTarjeta columna={columna} />
          </div>
          {avance.total === 0 ? (
            <Badge tone="slate" className="shrink-0">
              Sin citas
            </Badge>
          ) : null}
        </div>
        {avance.total > 0 ? (
          <AvanceDelDoctor avance={avance} momento={{ jornadaTerminada, diaPasado: soloLectura }} />
        ) : null}
      </div>

      <div
        ref={cuerpoRef}
        onScroll={(evento) => {
          if (tarjeta.hayMas && !cargandoMas && cercaDelFinal(evento.currentTarget)) onCargarMas(columna.profesionalId)
        }}
        className={cn(
          'custom-scrollbar flex-1 overflow-y-auto overscroll-contain border-t border-slate-100 px-2.5 py-2.5',
          agenda.length > 0 && 'h-[22rem] flex-none',
        )}
      >
        {agenda.length === 0 ? (
          <p className="px-1 py-5 text-center text-xs font-medium leading-5 text-slate-400">
            Sin citas.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {agenda.map((cita) => (
              <li key={cita.id}>
                <button
                  type="button"
                  onClick={() => onOcupada(cita)}
                  className={cn(
                    'group flex w-full items-center gap-2.5 overflow-hidden rounded-lg border px-3 py-2 text-left transition-colors duration-[var(--suave)] ease-[var(--curva)] active:scale-[.99] active:transition-transform active:duration-[var(--toque)]',
                    estilosEstado[cita.estado].fila,
                  )}
                  title={`${cita.nombrePaciente} · ${estilosEstado[cita.estado].etiqueta}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold leading-none tabular-nums tracking-[-0.01em] text-slate-900">
                        {horaEn12(cita.hora)}
                      </span>
                      <Badge tone={estilosEstado[cita.estado].tono}>
                        {estilosEstado[cita.estado].etiqueta}
                      </Badge>
                    </span>
                    <span className="mt-1.5 flex items-center gap-1.5 text-xs font-medium leading-tight text-slate-500">
                      <User size={12} weight="fill" className="shrink-0 text-slate-300" />
                      <span className="truncate">{cita.nombrePaciente}</span>
                    </span>
                    {cita.turno ? (
                      <span className="mt-1.5 block">
                        <TurnoDeLaCita turno={cita.turno} />
                      </span>
                    ) : null}
                  </span>
                  {/*
                    La flecha aparece entera al pasar por encima. Presente
                    siempre y en gris palido era ruido repetido treinta veces
                    en la columna; al encenderse solo bajo el cursor, dice
                    "esta fila se abre" justo cuando hace falta saberlo.
                  */}
                  <CaretRight
                    size={14}
                    weight="bold"
                    className="shrink-0 text-slate-300 opacity-60 transition-opacity duration-[var(--suave)] group-hover:opacity-100"
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
        {cargandoMas ? (
          <p className="flex items-center justify-center gap-2 py-2 text-xs font-medium text-slate-400" role="status">
            <CircleNotch size={14} className="animate-spin" aria-hidden="true" />
            Cargando más citas…
          </p>
        ) : null}
      </div>

      {/*
        Las horas libres, al pie y plegadas.

        Van aqui y no mezcladas entre los pacientes porque son dos lecturas
        distintas: los pacientes del dia se miran a cada rato, y agendar a mano
        es lo que se hace de vez en cuando, cuando llega alguien sin cita. Con
        los huecos intercalados, una agenda de treinta pacientes se leia como
        sesenta filas y habia que ir saltandose la mitad.
      */}
      {/*
        "Otra hora" va siempre, plegada o no, y aunque no quede ninguna franja
        libre: el hospital agenda a cualquier minuto de la jornada, y las
        franjas son solo los atajos.
      */}
      {soloLectura ? null : (
        <div className="border-t border-slate-100 px-3 py-2.5">
          <div className="flex items-center gap-2">
            {libres.length > 0 ? (
              <button
                type="button"
                onClick={() => setVerLibres((antes) => !antes)}
                aria-expanded={verLibres}
                className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-1 py-1 text-left text-xs font-semibold text-slate-500 transition hover:text-brand-700"
              >
                <span className="flex items-center gap-1.5">
                  <Plus size={13} weight="bold" />
                  {libres.length} {libres.length === 1 ? 'horario libre' : 'horarios libres'}
                </span>
                <CaretDown size={13} weight="bold" className={cn('transition-transform', verLibres && 'rotate-180')} />
              </button>
            ) : (
              <span className="flex-1 px-1 py-1 text-xs font-medium text-slate-400">Sin franjas libres</span>
            )}
            {verLibres && libres.length > 0 ? null : (
              <BotonOtraHora doctor={columna.profesionalNombre} onClick={agendarAOtraHora} />
            )}
          </div>

          {verLibres && libres.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {libres.map((hora) => (
                <button
                  key={hora}
                  type="button"
                  onClick={() => onLibre(columna.profesionalId, columna.profesionalNombre, hora)}
                  className={CLASES_CHIP_DE_HORA}
                  title={`Agendar a las ${hora} con ${columna.profesionalNombre}`}
                >
                  {hora}
                </button>
              ))}
              <BotonOtraHora doctor={columna.profesionalNombre} onClick={agendarAOtraHora} />
            </div>
          ) : null}
        </div>
      )}
    </Card>
  )
})

/** "En espera", "Llamado"...: en que va quien ya llego (SPEC-18). */
function TurnoDeLaCita({ turno }: { turno: NonNullable<CitaEnHorario['turno']> }) {
  const estado = turno.estado ? ETIQUETA_DEL_TURNO[turno.estado] : 'Ya llegó'
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-xs font-semibold tabular-nums">
      <span className={cn('rounded-md border bg-white px-1.5 py-0.5', turno.estado === 'LLAMADO' ? 'border-brand-200 text-brand-700' : 'border-slate-200 text-slate-700')}>{estado}</span>
      {turno.tarde ? <span className="font-medium text-amber-700">· Llegó tarde</span> : null}
    </span>
  )
}

function Leyenda() {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-1 text-xs font-medium text-slate-500">
      <span className="flex items-center gap-2">
        <span className="h-3 w-3 rounded border border-dashed border-slate-300" />
        Hora libre para agendar
      </span>
      {/* La misma franja de color que lleva cada cita en su tarjeta, para que
          la leyenda se lea contra lo que hay en pantalla y no contra otra cosa. */}
      {(['PROGRAMADA', 'PRESENTADO', 'ATENDIDA'] as const).map((estado) => (
        <span key={estado} className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${estilosEstado[estado].barra}`} />
          {estilosEstado[estado].etiqueta}
        </span>
      ))}
    </div>
  )
}
