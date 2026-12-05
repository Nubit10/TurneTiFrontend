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
  MagnifyingGlass,
  MapPin,
  Plus,
  User,
  Warning,
  CaretDown,
  CaretLeft,
  CaretRight,
  CheckCircle,
  Clock,
  IdentificationCard,
  Stethoscope,
  SunHorizon,
  Trash,
  ArrowsLeftRight,
} from '@phosphor-icons/react/dist/ssr'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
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
import { SelectorDeHora } from './SelectorDeHora'
import CambiarProfesional from './CambiarProfesional'
import ConsultorioDeLaTarjeta from './ConsultorioDeLaTarjeta'
import { ProveedorDeConsultoriosTemporales } from './ConsultoriosTemporales'
import { estilosEstado } from './estilos-de-cita'
import NuevaCitaDeHoy from './NuevaCitaDeHoy'
import { hoyEnColombia, mensajeDeError, pedir } from '@/lib/api/cliente'
import { rotuloDeConsultorio } from '@/lib/turnos/nombre-consultorio'
import { rotuloDeLoQueAtiende } from '@/lib/catalogo-del-medico/lo-que-atiende'
import { compararServicios } from '@/lib/turnos/orden-consultorios'
import {
  celdaDeAgenda,
  franjasLibresDeLaTarjeta,
  horasOcupadasDelDoctor,
  instanteDeFranja,
  opcionesDelSelectorDeHora,
  problemaConLaHora,
  solicitudDeCita,
  type CeldaDeAgenda,
} from '@/lib/citas/cita-a-mano'
import {
  avanceDeColumna,
  citasDeLaColumna,
  datosDelAvance,
  jornadaTerminada,
  jornadasDondeCoincide,
  jornadasSoloConCitas,
  jornadasVisibles,
  medicoDelHorario,
  resumenDeCitas,
  serviciosDelFiltro,
  type AvanceDeAtencion,
  type DatoDelAvance,
  type MomentoDelAvance,
  type TonoDelAvance,
} from '@/lib/citas/agenda-del-dia'
import { citasDelHorario, conSuMedico, type CitaConMedico } from '@/lib/citas/nueva-cita-de-hoy'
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
import { esFechaValida, horaColombia, horaEn12 } from '@/lib/turnos/tiempo'
import type {
  BloqueHorario,
  CitaEnHorario,
  ColumnaHorario,
  ComprobanteLlegada,
  FilaHorario,
  HorarioDia,
} from '@/lib/turnos/types'

/** Texto comparable: sin tildes ni mayusculas ("Pérez" encuentra "perez"). */
function normalizar(texto: string) {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}

/**
 * La confirmacion de llegada, en dos pasos.
 *
 * `origen` dice de donde viene: de una cita recien agendada a mano (paso 1 ya
 * hecho: "Cita agendada") o de una que ya existia (paso 1: "Cita encontrada").
 * `comprobante` llega al confirmar: es el turno que se le dicta al paciente.
 */
interface Confirmacion {
  citaId: string
  nombrePaciente: string
  hora: string
  profesionalNombre: string
  origen: 'nueva' | 'existente'
  comprobante: ComprobanteLlegada | null
}

type PacienteDeLaCita = Parameters<typeof solicitudDeCita>[1]

/** "11/09, 09:00" — para mostrar de donde venia una cita que se movio. */
function fechaYHora(iso: string) {
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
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

/** Las citas que quedan a la vista en una jornada, con el filtro puesto: el contador de su pestaña. */
function citasDeLaJornada(bloques: readonly BloqueHorario[], jornada: Jornada): number {
  const bloque = bloques.find((visible) => visible.jornada === jornada)
  return bloque?.columnas.reduce((suma, columna) => suma + columna.citas, 0) ?? 0
}

export default function AgendaCitasClient({
  puedeCambiarProfesional = false,
  puedeCambiarConsultorioHabitual = false,
}: {
  /** Tiene la llave `ACCION_CAMBIAR_PROFESIONAL` (el servidor la vuelve a exigir). */
  puedeCambiarProfesional?: boolean
  /** Ademas ve Profesionales: puede el cambio "Definitivo" de consultorio. */
  puedeCambiarConsultorioHabitual?: boolean
}) {
  const [fecha, setFecha] = useState(hoyEnColombia)
  // La cita que se esta pasando a otro profesional (segunda ventana).
  const [aMover, setAMover] = useState<CitaEnHorario | null>(null)
  // Si se estaba mirando hoy, pasa solo al dia siguiente a medianoche.
  useFechaQueSigueAHoy(setFecha)
  const [horario, setHorario] = useState<HorarioDia | null>(null)
  const [cargando, setCargando] = useState(true)

  // Filtros de la parrilla. Con pocos doctores sobran, pero el hospital puede
  // llegar a tener veinte o treinta en una jornada, y entonces buscar una
  // columna a punta de desplazamiento lateral es inviable.
  const [busqueda, setBusqueda] = useState('')
  const [servicioFiltro, setServicioFiltro] = useState('')
  const busquedaDiferida = useValorConRetraso(busqueda, 250)

  /**
   * La jornada que se esta mirando. Arranca con la que corresponde a la hora.
   *
   * ES UNA SOLA, Y ESO ES EL CAMBIO. Antes las dos jornadas se apilaban una
   * debajo de la otra y se plegaban a mano: la de la tarde empezaba fuera del
   * borde de la pantalla y habia que desplazarse dos veces para mirar una
   * agenda. En el mostrador se trabaja sobre UNA jornada durante horas —la de
   * la mañana hasta el almuerzo, la de la tarde despues—, asi que la pantalla
   * muestra esa entera y la otra queda a un clic en la pestaña de al lado.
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
  const [aCancelar, setACancelar] = useState<CitaEnHorario | null>(null)
  const [cancelando, setCancelando] = useState(false)
  const [motivoCancelar, setMotivoCancelar] = useState('')

  /*
   * EL PACIENTE QUE ESTA EN EL MOSTRADOR.
   *
   * Cuando llega, el operador sabe su cedula o su nombre, no su doctor ni su
   * hora: buscarlo columna por columna es lo que hace lenta la fila. Con esto
   * escribe la cedula y ve SOLO sus citas del dia, con el boton para confirmar
   * la llegada ahi mismo.
   */
  const [buscarPaciente, setBuscarPaciente] = useState('')
  const pacienteDiferido = useValorConRetraso(buscarPaciente, 200)
  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null)
  const [registrandoLlegada, setRegistrandoLlegada] = useState(false)

  /**
   * Ultimo dia que se pidio. Sirve para descartar la respuesta de una consulta
   * que el operador ya reemplazo al cambiar de fecha.
   *
   * Sin esto, pasar dias rapido dejaba la parrilla de un dia pintada mientras
   * el selector marcaba otro: la respuesta mas lenta llegaba la ultima y
   * ganaba. El operador veia entonces los cupos libres de un dia y agendaba en
   * OTRO, porque la cita se crea con la fecha del selector. El servidor no deja
   * pisar un cupo ocupado, asi que no se llegaba a duplicar un paciente, pero
   * si a citar a alguien un dia que nadie miro.
   */
  const diaPedidoRef = useRef('')

  const [falloLaCarga, setFalloLaCarga] = useState(false)

  // Hasta que hora ya paso el dia cuando se cargo (solo HOY; otro dia, null):
  // las franjas anteriores no se ofrecen como atajo. Se toma al cargar, y no
  // al pintar, para que la pantalla no dependa del reloj en cada render; la
  // recarga en vivo la mantiene al dia.
  const [horaDeCorte, setHoraDeCorte] = useState<string | null>(null)

  const cargar = useCallback(async (dia: string): Promise<ResultadoDeCarga> => {
    // Las recargas en vivo del mismo dia no tapan la parrilla con el esqueleto.
    if (diaPedidoRef.current !== dia) setCargando(true)
    diaPedidoRef.current = dia
    try {
      const { horario: datos } = await pedir<{ horario: HorarioDia }>(
        `/api/turnos/agenda/horario?fecha=${dia}`,
      )
      if (diaPedidoRef.current !== dia) return 'reemplazada'
      setHorario(datos)
      setHoraDeCorte(dia === hoyEnColombia() ? horaColombia(new Date()) : null)
      setFalloLaCarga(false)
    } catch (error) {
      if (diaPedidoRef.current !== dia) return 'reemplazada'
      // Un fallo en una recarga en vivo no borra lo que ya se veia de ESE dia.
      setHorario((previo) => (previo?.fecha === dia ? previo : null))
      setFalloLaCarga(true)
      throw error
    } finally {
      // Solo la consulta vigente apaga el indicador: si lo apagara una que
      // llego tarde, la pantalla diria "listo" con la siguiente aun en camino.
      if (diaPedidoRef.current === dia) setCargando(false)
    }
  }, [])

  const cargarDiaElegido = useCallback(() => cargar(fecha), [cargar, fecha])
  const recargarAgenda = useCargaConReintento(cargarDiaElegido)
  useRecargaEnVivo(() => void recargarAgenda())

  useEffect(() => {
    void recargarAgenda()
  }, [recargarAgenda, fecha])

  /**
   * Al cambiar de dia se vuelve a la jornada que toca por la hora.
   *
   * Cambiar de fecha es empezar a mirar otra cosa, y arrastrar ahi la pestaña
   * que se hubiera elegido para el dia anterior deja la pantalla en un estado
   * que nadie pidio. En un dia que no es hoy la hora no dice nada, asi que se
   * abre la mañana, que es por donde se empieza a leer una agenda.
   */
  useEffect(() => {
    setJornadaActiva(fecha === hoyEnColombia() ? jornadaDeAhora() : 'MANANA')
  }, [fecha])

  /**
   * Las jornadas con SOLO los medicos que tienen citas ese dia.
   *
   * Decision del hospital: sin buscar, el medico que no trae citas en el
   * reporte no aparece. Antes habia un interruptor para traerlos, y con el
   * catalogo creciendo cada dia llenaba la pantalla de tarjetas vacias que se
   * veian igual que la del medico que si atiende. Buscandolo por nombre o
   * consultorio si aparece, para agendarle a mano (ver `agenda-del-dia.ts`).
   */
  const bloquesConCitas = useMemo(() => (horario ? jornadasSoloConCitas(horario.bloques) : []), [horario])

  /**
   * Servicios presentes hoy, para el selector.
   *
   * Salen de las columnas que la parrilla muestra, no del catalogo: un
   * servicio cuyos doctores hoy no atienden dejaria la parrilla en blanco al
   * elegirlo, y el operador pensaria que se rompio algo.
   */
  const servicios = useMemo(() => serviciosDelFiltro(bloquesConCitas).sort(compararServicios), [bloquesConCitas])

  const filtrando = busquedaDiferida.trim() !== '' || servicioFiltro !== ''
  // Un dia que ya paso se consulta, pero no se agenda: el servidor tambien lo
  // rechaza, y ofrecer el boton solo lleva al operador a un error evitable.
  const esPasado = fecha < hoyEnColombia()

  /** La parrilla con solo las columnas que pasan el filtro (ver `jornadasVisibles`). */
  const filtro = useMemo(() => ({ texto: busquedaDiferida, servicio: servicioFiltro }), [busquedaDiferida, servicioFiltro])
  const bloquesVisibles = useMemo(() => jornadasVisibles(horario?.bloques ?? [], filtro), [horario, filtro])

  /** La otra jornada donde SI esta lo buscado, para no dejar "Ningun doctor coincide" sin pista. */
  const otraJornadaConCoincidencia = useMemo(
    () => (filtrando ? (jornadasDondeCoincide(horario?.bloques ?? [], filtro).find((j) => j !== jornadaActiva) ?? null) : null),
    [filtrando, horario, filtro, jornadaActiva],
  )

  /** Medicos con al menos una cita en el dia: el resto, si se le busca, dice "Sin citas hoy". */
  const conCitasHoy = useMemo(
    () => new Set(bloquesConCitas.flatMap((b) => b.columnas.map((c) => c.profesionalId))),
    [bloquesConCitas],
  )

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

  /**
   * Cuantas citas hay y cuantos medicos las atienden: el dia entero y lo que
   * deja ver el filtro.
   *
   * Ya no se dice "64 de 546 cupos ocupados". Ese 546 salia de partir la
   * jornada entre la duracion de la consulta, y era un numero inventado: cada
   * doctor lleva su propio ritmo y su propia cantidad de pacientes, eso lo
   * decide la agenda del hospital. Lo que se puede afirmar es cuantas citas
   * hay y quien las atiende, y es lo que se muestra.
   */
  const resumenDelDia = useMemo(() => resumenDeCitas(bloquesConCitas), [bloquesConCitas])
  const resumenVisible = useMemo(() => resumenDeCitas(bloquesVisibles), [bloquesVisibles])

  /**
   * Doctores de DIA COMPLETO: los que tienen pacientes en la mañana Y en la
   * tarde. Se marcan en su tarjeta de las dos jornadas para reconocerlos de un
   * vistazo al cargar la agenda.
   *
   * Sale del horario entero, no de lo filtrado: buscar a un doctor no le quita
   * la otra jornada. Cuenta citas y no la jornada configurada del doctor,
   * porque lo que importa en el mostrador es si HOY atiende las dos.
   */
  const diaCompleto = useMemo(() => {
    const porDoctor = new Map<string, { manana: number; tarde: number }>()
    for (const bloque of horario?.bloques ?? []) {
      for (const columna of bloque.columnas) {
        if (columna.citas === 0) continue
        const cuenta = porDoctor.get(columna.profesionalId) ?? { manana: 0, tarde: 0 }
        if (bloque.jornada === 'MANANA') cuenta.manana += columna.citas
        else cuenta.tarde += columna.citas
        porDoctor.set(columna.profesionalId, cuenta)
      }
    }
    for (const [id, cuenta] of porDoctor) {
      if (cuenta.manana === 0 || cuenta.tarde === 0) porDoctor.delete(id)
    }
    return porDoctor
  }, [horario])

  /**
   * Las citas del dia de ese paciente, por cedula o por nombre.
   *
   * Recorre el horario ya cargado (las dos jornadas y las citas sin columna):
   * no pide nada al servidor, asi que filtra mientras se escribe.
   */
  const buscandoPaciente = pacienteDiferido.trim().length >= 2
  const citasDelPaciente = useMemo<CitaConMedico[]>(() => {
    if (!horario || !buscandoPaciente) return []
    const texto = normalizar(pacienteDiferido)
    const soloDigitos = texto.replace(/\D/g, '')
    const coinciden = citasDelHorario(horario).filter((cita) => {
      const porDocumento = soloDigitos.length >= 3 && cita.documentoPaciente.replace(/\D/g, '').includes(soloDigitos)
      return porDocumento || normalizar(cita.nombrePaciente).includes(texto)
    })
    return conSuMedico(horario, coinciden).sort((a, b) => a.horaCita.localeCompare(b.horaCita))
  }, [horario, buscandoPaciente, pacienteDiferido])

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

  /** Abre el paso a paso para una cita que ya estaba en la agenda. */
  const pedirConfirmacion = useCallback(
    (cita: CitaEnHorario) => {
      setDetalle(null)
      setConfirmacion({
        citaId: cita.id,
        nombrePaciente: cita.nombrePaciente,
        hora: cita.hora,
        profesionalNombre: nombreDelDoctor(cita.profesionalId),
        origen: 'existente',
        comprobante: null,
      })
    },
    [nombreDelDoctor],
  )

  /**
   * Registra la llegada: la cita pasa a "Ya llego" y el paciente entra a la
   * fila de su doctor. Es la misma operacion de Registro de llegada (idempotente:
   * si se repite, devuelve el mismo turno).
   */
  async function confirmarLlegada() {
    if (!confirmacion) return
    setRegistrandoLlegada(true)
    try {
      const { comprobante } = await pedir<{ comprobante: ComprobanteLlegada }>('/api/turnos/citas/llegada', {
        method: 'POST',
        body: JSON.stringify({ citaId: confirmacion.citaId }),
      })
      setConfirmacion((actual) => (actual ? { ...actual, comprobante } : actual))
      await recargarAgenda()
    } catch (error) {
      toast.error('No se pudo confirmar la llegada', mensajeDeError(error))
    } finally {
      setRegistrandoLlegada(false)
    }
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
      const { cita } = await pedir<{ cita: { id: string } }>('/api/turnos/agenda', {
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
      toast.success('Cita agendada', `${nombrePaciente} a las ${horaEn12(elegida.hora)} con ${elegida.profesionalNombre}.`)
      return
    }
    setConfirmacion({
      citaId,
      nombrePaciente: nombrePaciente.trim(),
      hora: elegida.hora,
      profesionalNombre: elegida.profesionalNombre,
      origen: 'nueva',
      comprobante: null,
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
      await pedir(`/api/turnos/agenda/${aCancelar.id}`, {
        method: 'DELETE',
        body: JSON.stringify({ motivo: motivoCancelar }),
      })
      toast.info('Cita cancelada', `${aCancelar.nombrePaciente}, ${aCancelar.hora}.`)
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
          horario={horario?.fecha === hoyEnColombia() ? horario : null}
          falloLaCarga={falloLaCarga && !cargando && fecha === hoyEnColombia()}
          onReintentar={() => void recargarAgenda()}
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
                aria-label="Dia anterior"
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
                  aria-label="Dia de la agenda"
                  className="h-full w-[11.75rem] rounded-none border-0 bg-transparent shadow-none hover:bg-slate-50"
                />
              </span>
              <button
                type="button"
                onClick={() => moverDia(1)}
                aria-label="Dia siguiente"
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
              <span className="block text-sm font-semibold capitalize leading-tight tracking-[-0.012em] text-slate-900">
                {fechaLarga(fecha)}
              </span>
              {esPasado ? (
                <span className="block text-xs font-medium text-amber-600">Dia pasado: solo consulta</span>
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
              boton={{ variant: 'secondary', className: 'w-full sm:w-auto' }}
            />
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

        <div className="flex flex-wrap items-end gap-3 border-t border-slate-100 bg-slate-50/70 px-4 py-3.5 md:px-5">
          {/* El paciente que llega: por cedula o nombre, sin buscar su columna. */}
          <label className="block min-w-[15rem] flex-[1.4]">
            <span className="mb-1.5 block text-[13px] font-medium text-slate-700">
              Paciente
            </span>
            <span className="relative block">
              <User
                size={17}
                weight="bold"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <Entrada
                value={buscarPaciente}
                onChange={(e) => setBuscarPaciente(e.target.value)}
                placeholder="Cedula o nombre del paciente"
                aria-label="Buscar paciente por cedula o nombre"
                className="pl-9"
                maxLength={60}
              />
            </span>
          </label>

          {/*
            Los filtros de doctores solo aparecen cuando de verdad hacen falta.
            Con cuatro doctores estorban; con veinte son la unica forma practica
            de llegar a la tarjeta que se busca sin recorrer la pantalla entera.
          */}
          {horario && resumenDelDia.medicos > 6 ? (
            <>
              <label className="block min-w-[13rem] flex-1">
                <span className="mb-1.5 block text-[13px] font-medium text-slate-700">
                  Medico o consultorio
                </span>
                <span className="relative block">
                  <MagnifyingGlass
                    size={17}
                    weight="bold"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <Entrada
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Dr. Arango, Consultorio 3..."
                    aria-label="Buscar doctor o consultorio"
                    className="pl-9"
                  />
                </span>
              </label>

              {servicios.length > 1 ? (
                <label className="block w-full sm:w-60">
                  <span className="mb-1.5 block text-[13px] font-medium text-slate-700">
                    Servicio
                  </span>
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
                      {servicios.map((servicio) => (
                        <option key={servicio} value={servicio}>
                          {servicio}
                        </option>
                      ))}
                    </Seleccion>
                  </span>
                </label>
              ) : null}

              {filtrando ? (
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
            </>
          ) : null}
        </div>

        {horario ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-100 px-4 py-3 md:px-5">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Stethoscope size={16} className="text-slate-400" />
              {resumenVisible.citas} {resumenVisible.citas === 1 ? 'cita agendada' : 'citas agendadas'}
            </span>
            {resumenVisible.citas > 0 ? (
              <span className="inline-flex items-center gap-2 text-sm font-medium tabular-nums text-slate-500">
                · {resumenVisible.atendidas} {resumenVisible.atendidas === 1 ? 'atendida' : 'atendidas'}
                <BarraDeAvance atendidas={resumenVisible.atendidas} total={resumenVisible.citas} className="w-16" />
              </span>
            ) : null}
            <span className="h-3.5 w-px bg-slate-200" aria-hidden="true" />
            <span className="text-sm font-medium text-slate-500">
              {filtrando
                ? `${resumenVisible.medicos} de ${resumenDelDia.medicos} medicos con citas`
                : `${resumenDelDia.medicos} ${resumenDelDia.medicos === 1 ? 'medico atiende' : 'medicos atienden'}`}
            </span>
            {diaCompleto.size > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700">
                <SunHorizon size={13} weight="fill" className="text-violet-500" />
                {diaCompleto.size} con dia completo
              </span>
            ) : null}
          </div>
        ) : null}
      </Card>

      {cargando ? (
        <div className="space-y-5" aria-busy="true" aria-label="Cargando el horario">
          <div className="flex gap-4 border-b border-slate-200 pb-3">
            <Skeleton className="h-10 w-56" />
            <Skeleton className="h-10 w-56" />
          </div>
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
      ) : !horario ? (
        falloLaCarga ? (
          <Card>
            <EmptyState
              icon={Warning}
              title="No se pudo cargar el horario"
              description="Revisa la conexion. Se sigue intentando solo; tambien puedes reintentar ahora."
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
                Este dia ya paso: la agenda se puede consultar, pero no se pueden agendar citas. Una cita en
                una fecha pasada no la va a registrar nadie en admisiones y solo ensucia la agenda.
              </span>
            </div>
          ) : null}

          {buscandoPaciente ? (
            <ResultadosDePaciente
              citas={citasDelPaciente}
              busqueda={pacienteDiferido.trim()}
              fecha={fecha}
              onElegir={setDetalle}
              onLimpiar={() => setBuscarPaciente('')}
            />
          ) : (
          <>
          {/*
            LAS DOS JORNADAS SON DOS PESTAÑAS, NO DOS LISTAS APILADAS.

            Se mira una jornada a la vez y durante horas, asi que la que toca
            se lleva la pantalla entera y la otra espera aqui arriba con su
            horario y su cuenta de citas escritos: se ve lo que hay al otro
            lado sin tener que cambiar para averiguarlo.

            Son pestañas subrayadas con su contador, no dos tarjetas grandes:
            dicen lo mismo en la mitad de alto y le dejan esa altura a la agenda.

            Sin `overflow-x-auto`: el subrayado de cada pestaña baja 1 px
            (`-mb-px`) para tapar la linea gris, y con el scroll ese pixel
            sacaba una barra vertical en Windows. Son dos pestañas: si no caben,
            se parten en dos renglones.
          */}
          <PestanasDeJornada
            idBase="jornada"
            pestanas={horario.bloques.map((bloque) => ({
              jornada: bloque.jornada,
              etiqueta: bloque.etiqueta,
              desde: bloque.desde,
              hasta: bloque.hasta,
              contador: citasDeLaJornada(bloquesVisibles, bloque.jornada),
            }))}
            activa={jornadaActiva}
            alCambiar={setJornadaActiva}
            queSeCuenta={CITAS_CONTADAS}
          />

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
                bloque={bloquesVisibles.find((bloque) => bloque.jornada === jornadaActiva) ?? null}
                filtrando={filtrando}
                diaCompleto={diaCompleto}
                conCitasHoy={conCitasHoy}
                horaDeCorte={horaDeCorte}
                otraJornada={otraJornadaConCoincidencia}
                onIrAJornada={setJornadaActiva}
                soloLectura={esPasado}
                onLibre={abrirNueva}
                onOcupada={setDetalle}
              />
            </ProveedorDeConsultoriosTemporales>
          </PanelDeJornada>

          <FueraDeHorario citas={horario.fueraDeHorario} onCita={setDetalle} />

          <Leyenda />
          </>
          )}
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
                pasoDeMinutos={horario?.duracionCitaMinutos}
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
                    placeholder="Juan Carlos Perez"
                    required
                    minLength={3}
                  />
                </Campo>
              </div>

              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs leading-5 text-slate-500">
                El turno no se genera todavia: sale cuando se confirma la llegada del paciente. Si la cita es para
                hoy, al agendarla se pregunta si ya llego.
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
                  Atras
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
        description={detalle ? `Cita de las ${detalle.hora}` : undefined}
        footer={
          detalle && (detalle.estado === 'PROGRAMADA' || (puedeCambiarProfesional && !detalle.noSeMuevePorque)) ? (
            // Spec §6: "Cambiar profesional" (secundaria) a la izquierda; cancelar
            // y confirmar llegada, las dos del mostrador, a la derecha.
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              {puedeCambiarProfesional && !detalle.noSeMuevePorque ? (
                <Button variant="ghost" onClick={() => setAMover(detalle)}>
                  <ArrowsLeftRight size={16} weight="bold" />
                  Cambiar profesional
                </Button>
              ) : (
                <span />
              )}
              {detalle.estado === 'PROGRAMADA' ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="secondary" className="text-red-700 hover:border-red-200 hover:bg-red-50 hover:text-red-700" onClick={() => setACancelar(detalle)}>
                    <Trash size={16} weight="bold" />
                    Cancelar cita
                  </Button>
                  {sePuedeConfirmar(detalle) ? (
                    <Button onClick={() => pedirConfirmacion(detalle)}>
                      <CheckCircle size={16} weight="bold" />
                      Confirmar llegada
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
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <dt className="text-sm font-medium text-slate-500">Documento</dt>
                <dd className="tabular-nums font-semibold text-slate-900">{detalle.documentoPaciente}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <dt className="text-sm font-medium text-slate-500">Hora</dt>
                <dd className="tabular-nums font-semibold text-slate-900">{detalle.hora}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <dt className="text-sm font-medium text-slate-500">Estado</dt>
                <dd>
                  <Badge tone={estilosEstado[detalle.estado].tono}>
                    {estilosEstado[detalle.estado].etiqueta}
                  </Badge>
                </dd>
              </div>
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
                Todavia no ha llegado. Si el paciente cancelo o cambio de fecha en Salud Plus, cancela la cita
                aqui para liberar el cupo: la nueva fecha llega sola con la carga de ese dia. Si solo hay que
                pasarlo a otro medico, no la canceles: se cambia el profesional.
              </p>
            ) : (
              <p className="text-sm leading-6 text-slate-600">
                El paciente ya registro su llegada, asi que la cita no se puede cancelar: su turno ya esta
                en la fila del doctor.
              </p>
            )}

            {/* Las acciones (cancelar, confirmar llegada, cambiar profesional)
                van en el pie de la ventana. Solo para quien tiene el permiso
                (el servidor lo vuelve a exigir). */}
            {puedeCambiarProfesional && detalle.noSeMuevePorque ? (
              <p className="text-sm text-slate-500">{detalle.noSeMuevePorque}</p>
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
          void cargar(fecha)
        }}
      />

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
            ? `Se libera la franja de las ${aCancelar.hora} y ${aCancelar.nombrePaciente} deja de aparecer en la agenda del doctor.`
            : undefined
        }
        confirmLabel="Cancelar cita"
        danger
      >
        <div className="space-y-3">
          <p className="text-sm leading-6 text-slate-600">
            Cancela tambien aqui la cita que el paciente cancelo o reprogramo en Salud Plus: el cupo queda
            libre y, si reprogramo, su nueva cita llega con la carga de ese dia.
          </p>
          <Campo etiqueta="Motivo" ayuda="Queda guardado junto con quien cancela y a que hora.">
            <Entrada
              value={motivoCancelar}
              onChange={(e) => setMotivoCancelar(e.target.value)}
              placeholder="El paciente aviso que no puede venir"
              maxLength={200}
            />
          </Campo>
        </div>
      </ConfirmModal>

      {/* --- Confirmar la llegada, paso a paso --- */}
      <Modal
        open={!!confirmacion}
        onClose={() => {
          if (confirmacion && !confirmacion.comprobante) {
            toast.info('Cita programada', `Confirma la llegada de ${confirmacion.nombrePaciente} cuando este aqui.`)
          }
          setConfirmacion(null)
        }}
        title={confirmacion?.comprobante ? 'Llegada confirmada' : 'Confirmar la llegada'}
        description={
          confirmacion
            ? `${confirmacion.nombrePaciente} · ${horaEn12(confirmacion.hora)}${confirmacion.profesionalNombre ? ` · ${confirmacion.profesionalNombre}` : ''}`
            : undefined
        }
        footer={
          confirmacion ? (
            confirmacion.comprobante ? (
              <Button onClick={() => setConfirmacion(null)}>Listo</Button>
            ) : (
              <div className="flex w-full flex-wrap items-center justify-between gap-2">
                <Button
                  variant="secondary"
                  onClick={() => {
                    toast.info('Cita programada', `Confirma la llegada de ${confirmacion.nombrePaciente} cuando este aqui.`)
                    setConfirmacion(null)
                  }}
                >
                  Todavia no ha llegado
                </Button>
                <Button loading={registrandoLlegada} onClick={() => void confirmarLlegada()}>
                  Si, confirmar llegada
                </Button>
              </div>
            )
          ) : undefined
        }
      >
        {confirmacion ? (
          <div className="space-y-5">
            <PasosDeVentana
              pasos={[confirmacion.origen === 'nueva' ? 'Cita agendada' : 'Cita encontrada', 'Llegada confirmada']}
              actual={confirmacion.comprobante ? 3 : 2}
            />

            {confirmacion.comprobante ? (
              <>
                {/*
                  SIN NUMERO DE TURNO. La cartelera del televisor ya no muestra
                  turnos: muestra el NOMBRE del paciente con su consultorio. Lo
                  que el paciente necesita saber es a que puerta va y con quien.
                */}
                <div className="rounded-lg border border-slate-200 px-5 py-5 text-center">
                  <p className="text-[13px] font-medium text-emerald-700">Debe dirigirse a</p>
                  <p className="mt-1 text-3xl font-semibold tracking-[-0.02em] text-slate-900">
                    {confirmacion.comprobante.moduloNombre
                      ? rotuloDeConsultorio({ nombre: confirmacion.comprobante.moduloNombre, numero: confirmacion.comprobante.moduloNumero })
                      : 'Consultorio por asignar'}
                  </p>
                  {confirmacion.comprobante.profesionalNombre ? (
                    <p className="mt-2 flex items-center justify-center gap-1.5 text-sm font-semibold capitalize text-slate-700">
                      <Stethoscope size={15} weight="bold" className="text-emerald-600" />
                      {confirmacion.comprobante.profesionalNombre.toLowerCase()}
                    </p>
                  ) : null}
                  <p className="mt-1 text-xs font-medium text-slate-500">{confirmacion.comprobante.servicioNombre}</p>
                </div>
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700">
                  Indicale al paciente:{' '}
                  <strong className="font-semibold text-slate-900">
                    &ldquo;Este atento al televisor: cuando lo llamen, aparecera su nombre con el consultorio al que
                    debe pasar.&rdquo;
                  </strong>
                </p>
              </>
            ) : (
              <>
                <p className="text-sm leading-6 text-slate-600">
                  <strong className="font-semibold text-slate-900">¿{confirmacion.nombrePaciente} ya esta en el hospital?</strong>{' '}
                  Al confirmar, la cita pasa a &quot;Ya llego&quot; y el paciente entra a la fila de su doctor.
                </p>
              </>
            )}
          </div>
        ) : null}
      </Modal>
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
  filtrando,
  diaCompleto,
  conCitasHoy,
  horaDeCorte,
  otraJornada,
  onIrAJornada,
  soloLectura,
  onLibre,
  onOcupada,
}: {
  /** Doctores con pacientes en las dos jornadas, con sus citas de cada una. */
  diaCompleto: Map<string, { manana: number; tarde: number }>
  /** Medicos con alguna cita en el dia; los demas solo salen si se les busca. */
  conCitasHoy: Set<string>
  /** Hoy, la hora actual: las franjas anteriores no se ofrecen. `null` otro dia. */
  horaDeCorte: string | null
  /** Con la busqueda sin resultados aqui, la otra jornada donde si coincide (o `null`). */
  otraJornada: Jornada | null
  onIrAJornada: (jornada: Jornada) => void
  /** La jornada elegida, ya filtrada (ver `jornadasVisibles`). `null` si el dia no la trae. */
  bloque: BloqueHorario | null
  filtrando: boolean
  /** Dia ya pasado: se consulta, no se agenda. */
  soloLectura: boolean
  onLibre: (profesionalId: string, profesionalNombre: string, hora: string) => void
  onOcupada: (cita: CitaEnHorario) => void
}) {
  // Un color por servicio, estable dentro de la jornada: sirve para leer la
  // pantalla por bloques ("estas son las de odontologia") cuando hay muchas
  // tarjetas. Se asigna por posicion del servicio, no al azar, para que no
  // cambie entre recargas.
  const colorDeServicio = useMemo(() => {
    const servicios = [...new Set(bloque?.columnas.map((columna) => columna.servicioNombre) ?? [])]
    return (nombre: string) => COLORES_SERVICIO[servicios.indexOf(nombre) % COLORES_SERVICIO.length]
  }, [bloque])

  if (!bloque || bloque.columnas.length === 0 || bloque.filas.length === 0) {
    const sinFranjas = !bloque || bloque.filas.length === 0

    return (
      <Card className="rounded-xl">
        <div className="flex flex-col items-center gap-3 px-1 py-6 text-center sm:flex-row sm:gap-4 sm:text-left">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-400">
            <CalendarPlus size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900">
              {sinFranjas
                ? 'Jornada sin franjas'
                : filtrando
                  ? 'Ningun doctor coincide'
                  : 'Sin citas en esta jornada'}
            </p>
            {/*
              Sin citas no hay a quien mostrar: el medico que no trae citas en
              el reporte solo sale si se le busca por nombre o consultorio, y
              entonces se le puede agendar a mano.
            */}
            <p className="mt-0.5 text-sm leading-6 text-slate-500">
              {sinFranjas
                ? 'Las horas configuradas para esta jornada no dejan espacio para ninguna consulta. Revisalas en Ajustes.'
                : filtrando
                  ? otraJornada
                    ? `En esta jornada no hay doctores que coincidan, pero si en la jornada de ${nombreDeJornada(otraJornada)}.`
                    : 'En esta jornada no hay doctores que coincidan con lo que buscas. Prueba con otro nombre o quita el filtro.'
                  : soloLectura
                    ? 'Ese dia ningun medico tuvo pacientes agendados en esta jornada.'
                    : 'Ningun medico tiene pacientes agendados aqui. Las citas llegan con el reporte del hospital: usa "Cargar agenda del hospital", arriba.'}
            </p>
          </div>
          {filtrando && otraJornada && !sinFranjas ? (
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
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {bloque.columnas.map((columna) => (
        <ColumnaDoctor
          key={columna.profesionalId}
          columna={columna}
          filas={bloque.filas}
          citas={bloque.citas}
          color={colorDeServicio(columna.servicioNombre)}
          jornadas={diaCompleto.get(columna.profesionalId) ?? null}
          sinCitasHoy={!conCitasHoy.has(columna.profesionalId)}
          jornadaTerminada={terminada}
          horaDeCorte={horaDeCorte}
          soloLectura={soloLectura}
          onLibre={onLibre}
          onOcupada={onOcupada}
        />
      ))}
    </div>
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
function LugarDelDoctor({ consultorio }: { consultorio: string | null }) {
  if (!consultorio) return null
  return (
    <p className="mt-1.5 flex items-center gap-1 truncate text-[11px] font-medium leading-tight text-slate-400">
      <MapPin size={12} weight="fill" className="shrink-0" />
      {consultorio}
    </p>
  )
}

/** La agenda de un doctor en una jornada: sus pacientes, en orden de hora. */
const ColumnaDoctor = memo(function ColumnaDoctor({
  columna,
  filas,
  citas,
  color,
  jornadas,
  sinCitasHoy,
  jornadaTerminada,
  horaDeCorte,
  soloLectura,
  onLibre,
  onOcupada,
}: {
  columna: ColumnaHorario
  /** No tiene ninguna cita en el dia: esta en pantalla porque se le busco. */
  sinCitasHoy: boolean
  /** Dia pasado o jornada ya cerrada: "no llegaron" ya es un hecho. */
  jornadaTerminada: boolean
  /** Hoy, la hora actual: las franjas que ya pasaron no se ofrecen. */
  horaDeCorte: string | null
  filas: FilaHorario[]
  /** Citas de la jornada, indexadas por `${profesionalId}|${hora}`. */
  citas: Record<string, CitaEnHorario[]>
  /** Color del servicio, para el distintivo de la tarjeta. */
  color: string
  /** Si el doctor tiene dia completo: sus citas de cada jornada. `null` si no. */
  jornadas: { manana: number; tarde: number } | null
  soloLectura: boolean
  onLibre: (profesionalId: string, profesionalNombre: string, hora: string) => void
  onOcupada: (cita: CitaEnHorario) => void
}) {
  const [verLibres, setVerLibres] = useState(false)

  /**
   * Los pacientes del doctor y sus huecos, en el orden del dia.
   *
   * Se recorren las FILAS y no las citas porque las filas ya vienen ordenadas
   * por hora desde el servidor; ordenar aqui por el texto "HH:MM" volveria a
   * plantear el mismo problema que alli y por nada.
   */
  const agenda = useMemo(
    // Pueden ser dos en la misma hora: el hospital a veces cita a dos
    // pacientes con el mismo doctor a la misma hora. Se ven los dos; esconder
    // uno seria perder a alguien que igual se presenta.
    () => filas.flatMap((fila) => citas[`${columna.profesionalId}|${fila.hora}`] ?? []),
    [filas, citas, columna.profesionalId],
  )

  // Como atajo, solo las franjas de la configuracion (las 7:09 de otro doctor
  // no se sugieren) y con la misma regla del alta: una cancelada deja libre.
  // Cualquier otro minuto de la jornada se escribe con "Otra hora".
  const libres = useMemo(
    () => franjasLibresDeLaTarjeta({ bloque: { filas, citas }, profesionalId: columna.profesionalId, horaDeCorte }),
    [filas, citas, columna.profesionalId, horaDeCorte],
  )

  const avance = useMemo(() => avanceDeColumna(citasDeLaColumna({ citas }, columna.profesionalId)), [citas, columna.profesionalId])

  // Abre el alta con la primera franja libre ya puesta (o vacia si no queda
  // ninguna), para escribir encima cualquier minuto de la jornada.
  const agendarAOtraHora = () => onLibre(columna.profesionalId, columna.profesionalNombre, libres[0] ?? '')

  return (
    <Card
      padded={false}
      className={cn(
        'flex flex-col overflow-hidden rounded-xl',
        // Dia completo: un violeta que no usa ningun estado de cita, para que
        // no se confunda con "programada", "ya llego" ni "atendida".
        jornadas && 'border-violet-200',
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
      <div className={cn('px-4 pb-3.5 pt-4', jornadas && '')}>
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
            <LugarDelDoctor consultorio={columna.moduloNombre} />
            <ConsultorioDeLaTarjeta columna={columna} />
            {jornadas ? (
              <span
                className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-700"
                title={`Atiende las dos jornadas: ${jornadas.manana} por la mañana y ${jornadas.tarde} por la tarde`}
              >
                <SunHorizon size={13} weight="fill" aria-hidden="true" />
                Día completo
                <span className="font-medium tabular-nums text-violet-500">
                  · {jornadas.manana} + {jornadas.tarde}
                </span>
              </span>
            ) : null}
          </div>
          {avance.total === 0 ? (
            <Badge tone="slate" className="shrink-0">
              {sinCitasHoy ? 'Sin citas hoy' : '0 citas'}
            </Badge>
          ) : null}
        </div>
        {avance.total > 0 ? (
          <AvanceDelDoctor avance={avance} momento={{ jornadaTerminada, diaPasado: soloLectura }} />
        ) : null}
      </div>

      <div className="flex-1 border-t border-slate-100 px-2.5 py-2.5">
        {agenda.length === 0 ? (
          <p className="px-1 py-5 text-center text-xs font-medium leading-5 text-slate-400">
            Sin pacientes agendados en esta jornada.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {agenda.map((cita) => (
              <li key={cita.id}>
                <button
                  type="button"
                  onClick={() => onOcupada(cita)}
                  className={`group flex w-full items-center gap-2.5 overflow-hidden rounded-lg border px-3 py-2 text-left transition-colors duration-[var(--suave)] ease-[var(--curva)] active:scale-[.99] active:transition-transform active:duration-[var(--toque)] ${
                    estilosEstado[cita.estado].fila
                  }`}
                  title={`${cita.nombrePaciente} · ${estilosEstado[cita.estado].etiqueta}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold leading-none tabular-nums tracking-[-0.01em] text-slate-900">
                        {cita.hora}
                      </span>
                      <Badge tone={estilosEstado[cita.estado].tono}>
                        {estilosEstado[cita.estado].etiqueta}
                      </Badge>
                    </span>
                    <span className="mt-1.5 flex items-center gap-1.5 text-xs font-medium leading-tight text-slate-500">
                      <User size={12} weight="fill" className="shrink-0 text-slate-300" />
                      <span className="truncate">{cita.nombrePaciente}</span>
                    </span>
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
                  {libres.length} {libres.length === 1 ? 'hora libre' : 'horas libres'}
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

/**
 * Citas del dia que no tienen columna donde caer.
 *
 * Ya no son las que "no encajan en la rejilla" —eso lo arreglo que las filas
 * salgan de las propias citas—, sino las del doctor que no esta en la parrilla:
 * se le dio de baja, o se le paso a un servicio de ventanilla, despues de
 * haberle agendado. No se esconden: un paciente que desaparece de la agenda
 * igual se presenta en el hospital.
 */
function FueraDeHorario({
  citas,
  onCita,
}: {
  citas: CitaEnHorario[]
  onCita: (cita: CitaEnHorario) => void
}) {
  if (citas.length === 0) return null

  return (
    <Card padded={false} className="rounded-xl">
      <CardHeader>
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-amber-200 bg-amber-50 text-amber-600">
            <Warning size={18} weight="fill" />
          </span>
          <div className="min-w-0">
            <CardTitle>Citas sin doctor en la agenda ({citas.length})</CardTitle>
            <p className="mt-0.5 text-[13px] text-slate-500">
              Su doctor ya no aparece en la agenda del dia: esta inactivo o cambio a un servicio que
              atiende por orden de llegada. Reasignalas a otro doctor.
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {citas.map((cita) => (
          <button
            key={cita.id}
            type="button"
            onClick={() => onCita(cita)}
            className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-left transition-colors hover:bg-amber-100"
          >
            <span className="block text-xs font-medium text-amber-900">
              {cita.hora} · {cita.nombrePaciente}
            </span>
            <span className="block text-[11px] font-semibold text-amber-700">
              {estilosEstado[cita.estado].etiqueta}
            </span>
          </button>
        ))}
      </CardContent>
    </Card>
  )
}

function Leyenda() {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-1 text-xs font-medium text-slate-500">
      <span className="flex items-center gap-2">
        <span className="h-3 w-3 rounded border border-dashed border-slate-300" />
        Hora libre para agendar
      </span>
      <span className="flex items-center gap-2">
        <SunHorizon size={13} weight="fill" className="text-violet-500" />
        Doctor con dia completo (mañana y tarde)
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

/**
 * Las citas del dia del paciente que se busco por cedula o nombre. Reemplaza
 * a la agenda mientras se busca: el operador ve solo lo que necesita para
 * atender al que tiene delante.
 */
function ResultadosDePaciente({
  citas,
  busqueda,
  fecha,
  onElegir,
  onLimpiar,
}: {
  citas: CitaConMedico[]
  busqueda: string
  fecha: string
  /** Abre el detalle de la cita: ahi estan Cancelar cita y Confirmar llegada. */
  onElegir: (cita: CitaEnHorario) => void
  onLimpiar: () => void
}) {
  return (
    <section className="space-y-3" aria-label="Citas del paciente">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <MagnifyingGlass size={19} weight="bold" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold tracking-[-0.02em] text-slate-900">
            Resultados para &ldquo;{busqueda}&rdquo;
          </p>
          <p className="text-xs font-medium capitalize text-slate-500">
            {citas.length} {citas.length === 1 ? 'cita' : 'citas'} · {fechaLarga(fecha)}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={onLimpiar}>
          <CaretLeft size={15} weight="bold" />
          Volver a la agenda
        </Button>
      </div>

      {citas.length === 0 ? (
        <Card>
          <EmptyState
            icon={User}
            title="No hay citas para ese paciente"
            description="Revisa la cedula o el nombre. Si la cita es de otro dia, cambia la fecha arriba."
          />
        </Card>
      ) : (
        <ul className="space-y-3">
          {citas.map((cita) => {
            const estilo = estilosEstado[cita.estado]
            return (
              <li key={cita.id}>
                {/*
                  TODA LA FILA ES EL BOTON. Se resalta al pasar el mouse y al
                  pulsarla abre el detalle, con Cancelar cita y Confirmar llegada:
                  las mismas acciones, en el mismo sitio, que desde la agenda.
                */}
                <button
                  type="button"
                  onClick={() => onElegir(cita)}
                  aria-label={`${cita.nombrePaciente}, ${cita.hora}: abrir la cita`}
                  className="group relative flex w-full items-center gap-4 overflow-hidden rounded-xl border border-slate-200/70 bg-white p-4 pl-5 text-left shadow-[0_1px_2px_rgba(10,38,52,.04)] outline-none transition-[border-color,background-color,box-shadow] duration-[var(--suave)] ease-[var(--curva)] hover:border-brand-300 hover:bg-brand-50/40 hover:shadow-[0_6px_20px_rgba(11,59,122,.10)] focus-visible:ring-4 focus-visible:ring-brand-100 active:scale-[.995]"
                >
                  {/* La franja del estado, como en la agenda. */}
                  <span aria-hidden className={`absolute inset-y-0 left-0 w-1.5 ${estilo.barra}`} />

                  <span className="flex w-20 shrink-0 flex-col items-center justify-center rounded-2xl bg-slate-50 py-2.5 ring-1 ring-slate-100 transition-colors group-hover:bg-white">
                    <Clock size={15} weight="bold" className="text-brand-500" />
                    <span className="mt-1 text-xl font-bold tabular-nums tracking-[-0.03em] text-slate-900">{cita.hora}</span>
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-base font-semibold capitalize tracking-[-0.02em] text-slate-900">
                        {cita.nombrePaciente.toLowerCase()}
                      </span>
                      <Badge tone={estilo.tono}>{estilo.etiqueta}</Badge>
                    </span>
                    <span className="mt-2 flex flex-wrap gap-2 text-xs font-medium text-slate-600">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1 tabular-nums">
                        <IdentificationCard size={14} weight="bold" className="text-slate-400" />
                        {cita.documentoPaciente}
                      </span>
                      <span className="inline-flex min-w-0 items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1">
                        <Stethoscope size={14} weight="bold" className="shrink-0 text-slate-400" />
                        <span className="truncate capitalize">{cita.profesionalNombre.toLowerCase()}</span>
                      </span>
                      {cita.moduloNombre ? (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1">
                          <MapPin size={14} weight="bold" className="text-slate-400" />
                          {cita.moduloNombre}
                        </span>
                      ) : null}
                    </span>
                  </span>

                  <CaretRight
                    size={20}
                    weight="bold"
                    className="shrink-0 text-slate-300 transition-[color,transform] duration-[var(--suave)] group-hover:translate-x-0.5 group-hover:text-brand-500"
                  />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
