'use client'

/**
 * Catalogo de profesionales (doctores).
 *
 * LOS DOCTORES NO SE CREAN AQUI: los trae la carga diaria del reporte del
 * hospital, que le abre la ficha a cada nombre que aparece en el archivo. Esta
 * pantalla es para CORREGIR esa ficha —el servicio, el consultorio, la jornada
 * habitual— y para desactivar a quien ya no atiende. Dar de alta uno a mano no
 * ayudaba y si hacia dano: el nombre tecleado casi nunca coincide letra por
 * letra con el del archivo, y en la siguiente carga el sistema no ve al mismo
 * doctor sino a dos, cada uno con la mitad de las citas.
 *
 * Dos reglas del dominio que esta pantalla hace cumplir:
 *
 * 1. Un doctor no se borra, se DESACTIVA: su nombre quedo escrito en los
 *    turnos que ya llamo y borrarlo dejaria ese rastro huerfano.
 * 2. Solo existe en servicios que atienden POR CITA. En los de ventanilla la
 *    fila es compartida y la toma quien este libre, asi que un doctor asignado
 *    ahi no tendria pacientes propios a quien llamar.
 *
 * LA LISTA ES LA DEL DIA, NO EL CATALOGO ENTERO. Esto es lo que cambio: antes
 * la tabla sacaba a todos los doctores registrados y a cada uno le ponia al
 * lado "no trabaja". Un dia sin agenda cargada se veia, entonces, como una
 * lista llena de doctores —veinte filas— cuando la respuesta correcta era que
 * hoy no atiende ninguno. El catalogo crece con cada carga y nunca se apaga
 * nada, asi que esa lista solo iba a ir a peor.
 *
 * Ahora la tabla arranca con los que HOY TIENEN citas, y el catalogo
 * completo esta a un boton. No se esconde en silencio: el boton dice cuantos
 * quedan fuera, porque quien busca a un doctor concreto para editarlo tiene
 * que poder llegar a el aunque hoy no venga.
 *
 * SOLO HOY (nov. 2026). La tabla ya no navega dias: lo que trabajo cada
 * doctor en dias anteriores se consulta en Historial (`/admin/historial`).
 *
 * El enlace con el que cada doctor entra a su consultorio NO se maneja aqui,
 * sino en "Enlaces de consultorio". Van separados a proposito: repartir
 * enlaces es trabajo del dia a dia y se le puede encargar al operador del
 * mostrador, mientras que tocar el catalogo (la jornada, sobre todo) le mueve
 * la agenda a todo el hospital.
 */

import { Paginacion, usePaginacion } from '@/components/ui/Paginacion'
import { createElement, useCallback, useEffect, useId, useMemo, useState } from 'react'
import { z } from 'zod'
import type { Icon } from '@phosphor-icons/react'
import {
  Broom,
  CalendarX,
  CaretLeft,
  CaretRight,
  Clock,
  Eye,
  EyeSlash,
  Faders,
  IdentificationCard,
  MagnifyingGlass,
  MapPin,
  MoonStars,
  Plus,
  Sun,
  User,
} from '@phosphor-icons/react/dist/ssr'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import Modal from '@/components/ui/Modal'
import { PasosDeVentana } from '@/components/ui/PasosDeVentana'
import EmptyState from '@/components/ui/EmptyState'
import { toast } from '@/components/ui/toast'
import { Campo, Entrada, InterruptorConAyuda, Seleccion, Tabla, TablaSkeleton } from '@/components/admin/Campos'
import { AvisoDeChoque, BotonesDeChoque, choqueDeLaRespuesta } from '@/components/citas/ChoqueDeConsultorio'
import { fijoAlElegirConsultorio } from '@/lib/turnos/consultorio-fijo'
import { ETIQUETA_CORTA_JORNADA } from '@/lib/turnos/tiempo'
import { EtiquetaDeHoy } from '@/components/admin/EtiquetaDeHoy'
import { TarjetasDeResumen } from '@/components/admin/TarjetasDeResumen'
import { ErrorApi, hoyEnColombia, mensajeDeError, pedir } from '@/lib/api/cliente'
import { useFechaQueSigueAHoy, useUltimaPeticion, useValorConRetraso } from '@/lib/hooks'
import { resumirCatalogo } from '@/lib/turnos/resumen-catalogo'
import { ordenarPorJornadaYConsultorio, ordenarModulos } from '@/lib/turnos/orden-consultorios'
import {
  jornadaDeAhora,
  jornadaQueUbica,
  repartirPorJornada,
  type JornadaDePestana,
  type RangoDePestana,
} from '@/lib/turnos/pestanas-de-jornada'
import { PanelDeJornada, PestanasDeJornada } from '@/components/ui/PestanasDeJornada'
import type { AlChocar, ChoqueDeConsultorio } from '@/lib/turnos/cupo-de-consultorio'
import {
  estadoDeLaLectura,
  hayQueLeerProgramas,
  programasAGuardar,
  programasElegibles,
  type LecturaDeLaFicha,
} from '@/lib/programas/eleccion'
import type { ElementoDelCatalogo as Programa } from '@/lib/catalogo-del-medico/elemento'
import { elementosDesdeBackend, serviciosDesdeBackend } from '@/lib/catalogo-del-medico/backend'
import { RUTA_PROGRAMAS, RUTA_SERVICIOS } from '@/lib/contratos/catalogo-de-servicios'
import {
  RUTA_CONSULTORIOS,
  RUTA_JORNADAS_DE_HOY,
  RUTA_PROFESIONALES,
  RUTA_PROGRAMAS_POR_MEDICO,
  rutaProgramasDelMedico,
} from '@/lib/contratos/agenda-y-consultorios'
import {
  cuerpoDeLaFicha,
  cuerpoNuevoProfesional,
  elementosPorMedicoDesdeBackend,
  jornadasDeHoyDesdeBackend,
  mensajeDelBackend,
  modulosDesdeBackend,
  profesionalDesdeBackend,
  profesionalesDesdeBackend,
} from '@/lib/citas/backend'
import type { ElementoDelCatalogo } from '@/lib/catalogo-del-medico/elemento'
import ProgramasDelMedico from './ProgramasDelMedico'
import { RecalcularJornadas } from './RecalcularJornadas'
import EspecialidadesDelMedico from './EspecialidadesDelMedico'
import { useEspecialidadesDeLaFicha } from './useEspecialidadesDeLaFicha'
import GrupoDeLaFicha, { ProgramasYEspecialidadesDeLaFicha } from './GrupoDeLaFicha'
import type {
  Jornada,
  JornadaDelDia,
  Modulo,
  Profesional,
  Servicio,
} from '@/lib/turnos/types'

/** Lo que responde la ficha: `mensaje` solo si cambio de consultorio ("Se movió a ..."). */
const edicionSchema = z.object({ mensaje: z.string().nullable(), conPacienteEnAtencion: z.boolean() })

/** El 409 de una ficha que SI se guardo, pero sin el cambio de consultorio (o sin el fijo). */
const aMediasSchema = z.object({ aviso: z.string().min(1) })

function avisoDeGuardadoAMedias(falla: unknown): string | null {
  if (!(falla instanceof ErrorApi) || falla.status !== 409) return null
  const leido = aMediasSchema.safeParse(falla.cuerpo)
  return leido.success ? leido.data.aviso : null
}

const SIN_PROGRAMAS: string[] = []

/** Lee los programas guardados de un medico; un fallo se devuelve como lectura fallida, no se lanza. */
async function leerProgramasDe(profesionalId: string): Promise<LecturaDeLaFicha> {
  try {
    const ids = elementosDesdeBackend(await pedir<unknown>(rutaProgramasDelMedico(profesionalId))).map((p) => p.id)
    return { profesionalId, estado: 'lista', antes: ids, elegidos: ids }
  } catch {
    return { profesionalId, estado: 'fallida', antes: SIN_PROGRAMAS, elegidos: SIN_PROGRAMAS }
  }
}

const COLUMNAS = ['Profesional', 'Servicio', 'Jornada', 'Horario', 'Consultorio', 'Estado']

type FormularioDoctor = {
  nombre: string
  servicioId: string
  jornada: Jornada
  moduloId: string
  consultorioFijo: boolean
  jornadaFija: boolean
  activo: boolean
}

const DOCTOR_VACIO: FormularioDoctor = {
  nombre: '',
  servicioId: '',
  jornada: 'MANANA',
  moduloId: '',
  consultorioFijo: false,
  jornadaFija: false,
  activo: true,
}

/**
 * La jornada HABITUAL del doctor. Las horas concretas de cada una son las
 * mismas para todo el hospital y se configuran en "Ajustes"; aqui
 * solo se elige en cual trabaja normalmente.
 *
 * NO ES LA JORNADA DE UN DIA. El mismo medico hace el lunes completo, el
 * martes solo la mañana y el miercoles no viene, y eso no cabe en un campo.
 * La de cada dia sale de las citas de ese dia y es la que manda en la tabla.
 * La de la ficha decide si tiene columna en la agenda y si se le acepta cita
 * en cada jornada. La carga diaria la deduce de sus citas, salvo que tenga
 * "Siempre dia completo" (`jornadaFija`).
 */
const etiquetaJornada: Record<Jornada, string> = ETIQUETA_CORTA_JORNADA

/** Los pasos de la ficha del medico (ver el modal de edicion). */
type PasoDeLaFicha = 'datos' | 'consultorio' | 'catalogo' | 'estado'
const TITULO_DEL_PASO_DE_LA_FICHA: Record<PasoDeLaFicha, string> = {
  datos: 'Datos',
  consultorio: 'Consultorio',
  catalogo: 'Programas y especialidades',
  estado: 'Estado',
}

/**
 * Como se ve cada jornada.
 *
 * El sol y la luna no son adorno: la jornada se busca recorriendo la columna
 * de arriba abajo, y a ese ritmo la forma del icono se reconoce antes que la
 * palabra. El dia completo lleva reloj porque no es "ni mañana ni tarde", es
 * las dos.
 */
const estiloJornada: Record<Jornada, { icono: Icon; chip: string }> = {
  MANANA: { icono: Sun, chip: 'bg-amber-50 text-amber-700 ring-amber-100' },
  TARDE: { icono: MoonStars, chip: 'bg-brand-50 text-brand-700 ring-brand-100' },
  COMPLETA: { icono: Clock, chip: 'bg-emerald-50 text-emerald-700 ring-emerald-100' },
}

/**
 * El icono de una jornada, ya pintado.
 *
 * Devuelve el elemento y no el componente: guardar un componente en una
 * variable durante el render es lo que prohibe la regla de React que vigila
 * este proyecto, porque un componente que nace en cada render pierde su estado.
 */
function iconoDeJornada(jornada: Jornada, size: number) {
  return createElement(estiloJornada[jornada].icono, { size, weight: 'fill' })
}

/** El chip de una jornada en la tabla; el fijo lo dice, para no confundirlo con lo deducido de hoy. */
function ChipDeJornada({ jornada, fija = false }: { jornada: Jornada; fija?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700">
      {iconoDeJornada(jornada, 13)}
      {etiquetaJornada[jornada]}
      {fija ? ' · fijo' : null}
    </span>
  )
}

/**
 * Color del disco de cada doctor, por su servicio.
 *
 * Se asigna por posicion del servicio en el catalogo, no al azar, para que el
 * mismo doctor tenga siempre el mismo color: en una tabla larga, el color es
 * lo que deja ver de un golpe que tres filas seguidas son del mismo servicio.
 */
const COLORES_SERVICIO = [
  'bg-brand-50 text-brand-600',
  'bg-emerald-50 text-emerald-600',
  'bg-violet-50 text-violet-600',
  'bg-rose-50 text-rose-600',
  'bg-amber-50 text-amber-600',
  'bg-cyan-50 text-cyan-600',
]

/** "07:00" → "07:00 a. m.", que es como se dice y como se lee en el horario. */
/** El aviso al guardar: si se movio de consultorio, el mismo mensaje que en Citas. */
function avisarEdicionHecha(respuesta: unknown, nombre: string) {
  const leida = edicionSchema.safeParse(respuesta)
  const mensaje = leida.success ? leida.data.mensaje : mensajeDelBackend(respuesta)
  toast.success(mensaje ? 'Consultorio cambiado' : 'Profesional actualizado', mensaje ?? nombre)
  if (leida.success && leida.data.conPacienteEnAtencion) {
    toast.info('Tiene un paciente adentro', 'Termina con el; los proximos llamados salen con el consultorio nuevo.')
  }
}

function enDoceHoras(hhmm: string) {
  const [hora, minuto] = hhmm.split(':').map(Number)
  return new Intl.DateTimeFormat('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(2000, 0, 1, hora, minuto)))
}

const MEDICOS_CONTADOS = { singular: 'médico', plural: 'médicos' }

/** Titulo y horario de cada pestaña de jornada, leidos de la configuracion por la pagina. */
export default function ProfesionalesClient({ jornadas }: { jornadas: readonly RangoDePestana[] }) {
  const [profesionales, setProfesionales] = useState<Profesional[]>([])
  const [servicios, setServicios] = useState<Servicio[]>([])
  const [modulos, setModulos] = useState<Modulo[]>([])
  const [cargando, setCargando] = useState(true)

  const [abierto, setAbierto] = useState(false)
  /** Paso visible de la ficha (1 = Datos). */
  const [pasoDeLaFicha, setPasoDeLaFicha] = useState(1)
  const [editando, setEditando] = useState<Profesional | null>(null)
  const [formulario, setFormulario] = useState<FormularioDoctor>(DOCTOR_VACIO)
  const [guardando, setGuardando] = useState(false)
  const idFormularioFicha = useId()
  /** El consultorio elegido ya tiene medico con citas: se pregunta antes de guardar nada. */
  const [choques, setChoques] = useState<ChoqueDeConsultorio[] | null>(null)
  const [catalogoProgramas, setCatalogoProgramas] = useState<Programa[]>([])
  const [programasVigentes, setProgramasVigentes] = useState<Record<string, Programa[]>>({})
  // Los del medico abierto, con su id: la respuesta de otro medico abierto
  // antes no se mezcla con la ficha actual. `null` = aun no se han leido.
  const [lecturaDeProgramas, setLecturaDeProgramas] = useState<LecturaDeLaFicha | null>(null)

  /**
   * Hoy, y solo hoy (decision del hospital, nov. 2026).
   *
   * Esta pantalla es para corregir la ficha de los doctores con la jornada de
   * hoy al lado. "¿Que trabajo este doctor el lunes?" ya no se responde aqui
   * sino en Historial, que reune todo lo de dias anteriores. La fecha solo
   * existe para pasar sola al dia siguiente a medianoche y volver a pedir.
   */
  const [fecha, setFecha] = useState(hoyEnColombia())
  useFechaQueSigueAHoy(setFecha)
  const [jornadasDelDia, setJornadasDelDia] = useState<Map<string, JornadaDelDia>>(new Map())
  const [cargandoJornadas, setCargandoJornadas] = useState(true)
  const [errorJornadas, setErrorJornadas] = useState(false)

  // Filtros de la tabla.
  const [busqueda, setBusqueda] = useState('')
  const [servicioFiltro, setServicioFiltro] = useState('')
  const [jornadaActiva, setJornadaActiva] = useState<JornadaDePestana>(jornadaDeAhora)
  const busquedaDiferida = useValorConRetraso(busqueda, 250)

  /**
   * Si se muestra tambien a quien ese dia NO tiene agenda.
   *
   * Apagado a proposito: ver la cabecera del archivo. Se puede encender porque
   * editar la ficha de un doctor —o volver a activarlo— hay que poder hacerlo
   * cualquier dia, trabaje o no.
   */
  const [verSinAgenda, setVerSinAgenda] = useState(false)

  const cargar = useCallback(async () => {
    try {
      // `todos=1`: la administracion tambien ve a los inactivos, que es la
      // unica forma de volver a activarlos.
      // `date`: cada uno trae `dayOffice`, donde atiende hoy (temporal o habitual).
      const [p, s, m] = await Promise.all([
        pedir<unknown>(`${RUTA_PROFESIONALES}?all=true&date=${hoyEnColombia()}`),
        pedir<unknown>(`${RUTA_SERVICIOS}?all=true`),
        pedir<unknown>(`${RUTA_CONSULTORIOS}?all=true`),
      ])
      const lista = serviciosDesdeBackend(s)
      setProfesionales(profesionalesDesdeBackend(p))
      setServicios(lista)
      setModulos(ordenarModulos(modulosDesdeBackend(m), lista))
    } catch (error) {
      toast.error('No se pudieron cargar los profesionales', mensajeDeError(error))
    } finally {
      setCargando(false)
    }
  }, [])

  // Al cambiar de dia a medianoche, la respuesta lenta de la consulta anterior
  // no puede pintar sus jornadas bajo la fecha nueva.
  const consultasDeJornadas = useUltimaPeticion()

  /** Lo que cada doctor trabaja hoy. El dia lo decide el servidor. */
  const cargarJornadasDeHoy = useCallback(async () => {
    const consulta = consultasDeJornadas.iniciar()
    setCargandoJornadas(true)
    try {
      const jornadas = jornadasDeHoyDesdeBackend(await pedir<unknown>(RUTA_JORNADAS_DE_HOY, { signal: consulta.signal }))
      if (!consulta.esVigente()) return
      setJornadasDelDia(new Map(jornadas.map((j) => [j.profesionalId, j])))
      setErrorJornadas(false)
    } catch (error) {
      if (!consulta.esVigente()) return
      toast.error('No se pudo cargar lo que trabajan hoy', mensajeDeError(error))
      // Se marca el error en vez de dejar el mapa vacio: vacio significa
      // "nadie trabajo", y eso seria afirmar algo que no se sabe.
      setJornadasDelDia(new Map())
      setErrorJornadas(true)
    } finally {
      if (consulta.esVigente()) setCargandoJornadas(false)
    }
  }, [consultasDeJornadas])

  // Sin programas (o sin las tablas aun) ambas lecturas vienen vacias y la
  // pantalla queda igual que antes; por eso un fallo aqui no avisa.
  const cargarProgramas = useCallback(async () => {
    try {
      const [catalogo, vigentes] = await Promise.all([pedir<unknown>(RUTA_PROGRAMAS), pedir<unknown>(RUTA_PROGRAMAS_POR_MEDICO)])
      setCatalogoProgramas(elementosDesdeBackend(catalogo))
      setProgramasVigentes(elementosPorMedicoDesdeBackend(vigentes))
    } catch {
      setCatalogoProgramas([])
      setProgramasVigentes({})
    }
  }, [])

  useEffect(() => {
    cargar()
    cargarProgramas()
  }, [cargar, cargarProgramas])

  // `fecha` no viaja en la peticion: esta en las dependencias para volver a
  // pedir cuando cambia el dia a medianoche.
  useEffect(() => {
    cargarJornadasDeHoy()
  }, [cargarJornadasDeHoy, fecha])

  const nombreServicio = useMemo(() => {
    const mapa = new Map(servicios.map((s) => [s.id, s.nombre]))
    return (id: string) => mapa.get(id) ?? '—'
  }, [servicios])

  const nombreModulo = useMemo(() => {
    const mapa = new Map(modulos.map((m) => [m.id, m.nombre]))
    return (id?: string | null) => (id ? (mapa.get(id) ?? null) : null)
  }, [modulos])

  /** El color del disco de un doctor, estable por servicio. */
  const colorDeServicio = useMemo(() => {
    const orden = new Map(servicios.map((servicio, indice) => [servicio.id, indice]))
    return (servicioId: string) =>
      COLORES_SERVICIO[(orden.get(servicioId) ?? 0) % COLORES_SERVICIO.length]
  }, [servicios])

  /**
   * Cuando la consulta del dia falla no se puede filtrar por agenda.
   *
   * El mapa vacio significaria "no trabaja nadie" y esconderia el catalogo
   * entero por un corte de red. Ante la duda se muestra todo y cada fila lo
   * dice en su columna.
   */
  const puedeFiltrarPorAgenda = !errorJornadas && !cargandoJornadas

  const tieneAgenda = useCallback(
    (profesional: Profesional) => Boolean(jornadasDelDia.get(profesional.id)?.jornada),
    [jornadasDelDia],
  )

  /** Las cuatro cifras de la cabecera, siempre sobre el catalogo completo. */
  const resumen = useMemo(
    () => resumirCatalogo(profesionales, tieneAgenda),
    [profesionales, tieneAgenda],
  )

  /** Cuantos quedan fuera por no tener agenda ese dia. */
  const ocultosSinAgenda = useMemo(
    () => (puedeFiltrarPorAgenda ? profesionales.filter((p) => !tieneAgenda(p)).length : 0),
    [profesionales, tieneAgenda, puedeFiltrarPorAgenda],
  )

  const filtrando = busquedaDiferida.trim() !== '' || servicioFiltro !== ''

  const filtrados = useMemo(() => {
    const texto = busquedaDiferida.trim().toLowerCase()

    return profesionales.filter((profesional) => {
      const delDia = jornadasDelDia.get(profesional.id)

      if (puedeFiltrarPorAgenda && !verSinAgenda && !delDia?.jornada) return false
      if (servicioFiltro && profesional.servicioId !== servicioFiltro) return false

      if (!texto) return true
      // Se busca tambien por servicio y consultorio: al mostrador le llega
      // "el de odontologia" o "el del consultorio 3" antes que el apellido.
      const donde = `${profesional.nombre} ${nombreServicio(profesional.servicioId)} ${
        nombreModulo(profesional.moduloId) ?? ''
      }`
      return donde.toLowerCase().includes(texto)
    })
  }, [
    profesionales,
    jornadasDelDia,
    puedeFiltrarPorAgenda,
    verSinAgenda,
    servicioFiltro,
    busquedaDiferida,
    nombreServicio,
    nombreModulo,
  ])

  /** En el orden en que el dia transcurre: mañana, completa, tarde; dentro, por consultorio. */
  const ordenados = useMemo(
    () => ordenarPorJornadaYConsultorio(filtrados, (id) => jornadasDelDia.get(id)?.jornada, { servicios, modulos }),
    [filtrados, jornadasDelDia, servicios, modulos],
  )

  /**
   * Cada pestaña con los suyos: manda la jornada de hoy y, a quien hoy no
   * tiene agenda, lo ubica su jornada habitual. Los inactivos, al final.
   */
  const porJornada = useMemo(
    () =>
      repartirPorJornada(ordenados, {
        jornadaDe: (p) => jornadaQueUbica(jornadasDelDia.get(p.id)?.jornada, p.jornada, p.jornadaFija === true),
        estaActivo: (p) => p.activo,
      }),
    [ordenados, jornadasDelDia],
  )
  const deLaJornada = porJornada[jornadaActiva]
  const listos = !cargando && !cargandoJornadas
  const pestanas = jornadas.map((rango) => ({ ...rango, contador: listos ? porJornada[rango.jornada].length : null }))

  // Paginacion. El catalogo del hospital pasa de sesenta doctores y la tabla
  // entera de una vez obliga a recorrer la pagina con la rueda buscando un
  // apellido. Al cambiar el dia o un filtro, vuelve a la primera pagina.
  const pagina = usePaginacion(deLaJornada, [
    fecha,
    verSinAgenda,
    servicioFiltro,
    jornadaActiva,
    busquedaDiferida,
  ])
  const visibles = pagina.visibles

  function limpiarFiltros() {
    setBusqueda('')
    setServicioFiltro('')
  }

  /**
   * Servicios a los que se puede asignar un doctor: solo los que atienden por
   * cita. Los de ventanilla tienen fila compartida y no llevan profesional; el
   * servidor tambien lo rechaza, pero ofrecerlos aqui seria mandar al
   * administrador a un error evitable.
   */
  // El catalogo se pide con los inactivos (para poder resolver el nombre de un
  // servicio apagado al lado de un doctor que sigue existiendo), pero ASIGNAR
  // solo se puede a uno activo: mandar un doctor a un servicio apagado lo deja
  // sin fila y sin pantalla.
  const serviciosConCita = useMemo(
    () => servicios.filter((s) => s.activo && s.modoFila === 'POR_PROFESIONAL'),
    [servicios],
  )

  /**
   * Consultorios del servicio elegido, mas los que no estan asignados a
   * ninguno.
   *
   * Se muestran solo los ACTIVOS, salvo el que el doctor ya tenga puesto: si su
   * consultorio se desactivo, dejarlo fuera de la lista se lo borraba en
   * silencio la proxima vez que alguien le editara el nombre.
   */
  const modulosDelServicio = useMemo(
    () =>
      modulos.filter(
        (m) =>
          (!m.servicioId || m.servicioId === formulario.servicioId) &&
          (m.activo || m.id === formulario.moduloId),
      ),
    [modulos, formulario.servicioId, formulario.moduloId],
  )

  const idEnEdicion = editando?.id ?? null
  const especialidades = useEspecialidadesDeLaFicha(idEnEdicion, formulario.servicioId)
  const estadoProgramas = estadoDeLaLectura(lecturaDeProgramas, idEnEdicion ?? '')
  const lecturaLista = estadoProgramas === 'lista' ? lecturaDeProgramas : null
  const programasAntes = lecturaLista?.antes ?? SIN_PROGRAMAS
  const programasElegidos = lecturaLista?.elegidos ?? SIN_PROGRAMAS
  const hayCatalogoDeProgramas = catalogoProgramas.length > 0

  const programasOfrecidos = useMemo(
    () => programasElegibles(catalogoProgramas, { servicioId: formulario.servicioId, actuales: programasAntes }),
    [catalogoProgramas, formulario.servicioId, programasAntes],
  )

  // Aqui y no al abrir la ficha: si el catalogo llega despues, la lectura sale
  // entonces. Sin catalogo no hay nada que ofrecer y no se pide.
  //
  // `vigente` descarta la respuesta tardia de un medico que ya se cerro: sin
  // esto, la lectura de A llegaba con B abierto, pisaba la de B y lo que el
  // administrador marco en B se perdia sin aviso.
  useEffect(() => {
    const pedido = { hayCatalogo: hayCatalogoDeProgramas, profesionalId: idEnEdicion, lectura: lecturaDeProgramas }
    if (!idEnEdicion || !hayQueLeerProgramas(pedido)) return
    let vigente = true
    void leerProgramasDe(idEnEdicion).then((lectura) => {
      if (vigente) setLecturaDeProgramas(lectura)
    })
    return () => {
      vigente = false
    }
  }, [hayCatalogoDeProgramas, idEnEdicion, lecturaDeProgramas])

  /** Solo si la eleccion cambio: un fallo aqui no deshace la ficha, ya guardada. */
  async function guardarProgramas(profesionalId: string) {
    const programaIds = programasAGuardar(programasOfrecidos, lecturaDeProgramas, profesionalId)
    if (programaIds === null) return
    try {
      await pedir(rutaProgramasDelMedico(profesionalId), { method: 'PUT', body: JSON.stringify({ programIds: programaIds }) })
      setLecturaDeProgramas({ profesionalId, estado: 'lista', antes: programaIds, elegidos: programaIds })
    } catch (error) {
      toast.error('La ficha se guardo, pero los programas no', mensajeDeError(error))
    }
  }

  function abrirEdicion(profesional: Profesional) {
    setEditando(profesional)
    setChoques(null)
    setLecturaDeProgramas(null)
    especialidades.olvidarLectura()
    setFormulario({
      nombre: profesional.nombre,
      servicioId: profesional.servicioId,
      jornada: profesional.jornada,
      moduloId: profesional.moduloId ?? '',
      consultorioFijo: profesional.consultorioFijo === true,
      jornadaFija: profesional.jornadaFija === true,
      activo: profesional.activo,
    })
    setAbierto(true)
  }

  /**
   * La misma ficha, vacia, para un doctor que no viene en el reporte de Salud
   * Plus. Sale de una vez en PIN "Sin PIN". Programas y especialidades se le
   * ponen despues desde su ficha: necesitan que el doctor ya exista.
   */
  function abrirNuevo() {
    setEditando(null)
    setChoques(null)
    setLecturaDeProgramas(null)
    especialidades.olvidarLectura()
    setFormulario({ ...DOCTOR_VACIO, servicioId: servicioFiltro || serviciosConCita[0]?.id || '', jornada: jornadaActiva })
    setAbierto(true)
  }

  /** Recien creado: se le ve en la lista aunque hoy no tenga citas. */
  function mostrarAlCreado(profesional: Profesional) {
    setVerSinAgenda(true)
    setBusqueda(profesional.nombre)
    if (profesional.jornada === 'MANANA' || profesional.jornada === 'TARDE') setJornadaActiva(profesional.jornada)
  }

  /**
   * La ficha se guardo, pero el consultorio no (otro lo ocupo o lo saco de uso
   * en ese instante). Se dice tal cual y se recarga la lista: lo guardado ya
   * esta. Si fue un choque, la pregunta sigue abierta para decidir de nuevo.
   */
  async function avisarGuardadoAMedias(aviso: string, choquesNuevos: ChoqueDeConsultorio[] | null) {
    toast.info('Se guardo solo una parte', aviso)
    if (choquesNuevos?.length) setChoques(choquesNuevos)
    else {
      setAbierto(false)
      setChoques(null)
    }
    await cargar()
  }

  /** La ficha si se guardo: sus programas tambien, sin tocar el flujo del 409. */
  async function guardarProgramasYAvisarAMedias(profesionalId: string, aviso: string, choquesNuevos: ChoqueDeConsultorio[] | null) {
    await guardarProgramas(profesionalId)
    await especialidades.guardar(profesionalId)
    await Promise.all([avisarGuardadoAMedias(aviso, choquesNuevos), cargarProgramas(), especialidades.recargar()])
  }

  /**
   * Doctor nuevo: se crea con sus datos y, si se eligio consultorio, se le
   * asigna con la MISMA edicion de siempre, para que el aviso de consultorio
   * ocupado sea el de la ficha. Si ese paso choca, el doctor ya existe y la
   * ventana sigue como edicion suya.
   */
  async function crear(alChocar?: AlChocar) {
    setGuardando(true)
    let creado: Profesional | null = null
    try {
      const respuesta = await pedir<unknown>(RUTA_PROFESIONALES, {
        method: 'POST',
        body: JSON.stringify(cuerpoNuevoProfesional(formulario)),
      })
      creado = profesionalDesdeBackend(respuesta)
      if (!creado) throw new Error('El servidor creo el profesional, pero no lo devolvio completo. Recarga la pagina.')
      setEditando(creado)
      toast.success('Profesional creado', `${creado.nombre} ya aparece en PIN, sin PIN asignado.`)
      mostrarAlCreado(creado)
      void cargar()
    } catch (error) {
      toast.error('No se pudo crear', mensajeDeError(error))
    } finally {
      setGuardando(false)
    }
    if (!creado) return
    if (formulario.moduloId) await guardar(alChocar, creado)
    else {
      setAbierto(false)
      await cargar()
    }
  }

  async function guardar(alChocar?: AlChocar, recienCreado?: Profesional) {
    const objetivo = recienCreado ?? editando
    if (!objetivo) return void crear(alChocar)

    setGuardando(true)
    try {
      // Tras el 409 se reenvia la MISMA ficha con `onConflict`; un 400 (cambiar
      // de servicio con citas desde hoy) se muestra con el mensaje del Backend.
      const respuesta = await pedir<unknown>(`${RUTA_PROFESIONALES}/${objetivo.id}`, {
        method: 'PATCH',
        body: JSON.stringify(cuerpoDeLaFicha({ ...formulario, moduloId: formulario.moduloId || null }, alChocar)),
      })
      avisarEdicionHecha(respuesta, formulario.nombre)
      await guardarProgramas(objetivo.id)
      await especialidades.guardar(objetivo.id)
      setAbierto(false)
      setChoques(null)
      await Promise.all([cargar(), cargarProgramas(), especialidades.recargar()])
    } catch (error) {
      const aviso = avisoDeGuardadoAMedias(error)
      const enChoque = choqueDeLaRespuesta(error)
      if (aviso) await guardarProgramasYAvisarAMedias(objetivo.id, aviso, enChoque)
      else if (enChoque) setChoques(enChoque)
      else toast.error('No se pudo guardar', mensajeDeError(error))
    } finally {
      setGuardando(false)
    }
  }

  // Los pasos de la ficha: el catalogo solo si hay algo que ofrecer, y el
  // estado solo al editar (igual que antes se mostraban esos bloques). Un
  // doctor nuevo no tiene catalogo todavia: se le pone desde su ficha.
  const pasosDeLaFicha: PasoDeLaFicha[] = [
    'datos',
    'consultorio',
    ...(editando && (programasOfrecidos.length > 0 || especialidades.casillas.ofrecidos.length > 0) ? (['catalogo'] as const) : []),
    ...(editando ? (['estado'] as const) : []),
  ]
  // Ventana cerrada: la proxima vez abre en "Datos". Se ajusta al pintar.
  if (!abierto && pasoDeLaFicha !== 1) setPasoDeLaFicha(1)
  const pasoVisible: PasoDeLaFicha = pasosDeLaFicha[Math.min(pasoDeLaFicha, pasosDeLaFicha.length) - 1] ?? 'datos'

  return (
    <>
      <TarjetasDeResumen
        resumen={resumen}
        detalles={{ total: 'Profesionales registrados', inactivos: 'No se les puede agendar' }}
      />

      {/*
        LA BARRA EN DOS FRANJAS, COMO LA DE CITAS.

        Arriba el DIA (siempre hoy), que manda sobre todo lo demas de esta
        pantalla: decide quien sale en la tabla, que jornada se le pone al lado
        y que horario.
        Abajo los FILTROS, cada uno con su etiqueta y del mismo alto, en una
        sola linea que se parte ordenada cuando no cabe.
      */}
      <Card padded={false} className="mb-5 overflow-hidden rounded-xl">
        <div className="flex flex-wrap items-center gap-2.5 px-4 py-4 md:px-5">
          <EtiquetaDeHoy fecha={fecha} />
        </div>

        {/*
          Cada filtro con el ancho de lo que dice: un desplegable que no deja
          leer la opcion que tiene puesta no informa de nada. El ancho va en el
          contenedor y no en el campo, porque las clases base de `Seleccion`
          traen `w-full`.
        */}
        <div className="flex flex-wrap items-end gap-3 border-t border-slate-100 bg-slate-50/70 px-4 py-3.5 md:px-5">
          <label className="block min-w-[15rem] flex-1">
            <span className="mb-1.5 block text-[13px] font-medium text-slate-700">
              Profesional
            </span>
            <span className="relative block">
              <Entrada
                type="search"
                value={busqueda}
                onChange={(e) => {
                  setBusqueda(e.target.value)
                }}
                placeholder="Nombre, servicio o consultorio"
                aria-label="Buscar profesional"
                className="pl-9"
              />
            </span>
          </label>

          <label className="block w-full sm:w-[16.5rem]">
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
                onChange={(e) => {
                  setServicioFiltro(e.target.value)
                }}
                aria-label="Servicio"
                className="pl-9"
              >
                <option value="">Todos los servicios</option>
                {servicios.map((servicio) => (
                  <option key={servicio.id} value={servicio.id}>
                    {servicio.nombre}
                  </option>
                ))}
              </Seleccion>
            </span>
          </label>

          {filtrando ? (
            <Button variant="ghost" onClick={limpiarFiltros}>
              <Broom size={16} weight="bold" className="text-slate-500" />
              Limpiar filtros
            </Button>
          ) : null}
        </div>
      </Card>

      {/*
        LAS DOS JORNADAS COMO EN CITAS: una pestaña por jornada, con su
        horario y su cuenta. Quien hace el dia completo sale en las dos.
      */}
      <div className="mb-5">
        <PestanasDeJornada
          idBase="profesionales-jornada"
          pestanas={pestanas}
          activa={jornadaActiva}
          alCambiar={setJornadaActiva}
          queSeCuenta={MEDICOS_CONTADOS}
        />
      </div>

      <PanelDeJornada idBase="profesionales-jornada" activa={jornadaActiva}>
        <Card padded={false} className="rounded-xl">
          <CardHeader>
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-500">
                <IdentificationCard size={20} weight="fill" />
              </span>
              <div className="min-w-0">
                <CardTitle>Lista de profesionales ({deLaJornada.length})</CardTitle>
                <p className="mt-0.5 text-xs font-medium text-slate-500">
                  {verSinAgenda || !puedeFiltrarPorAgenda
                    ? 'Todo el catalogo, con lo que cada uno trabaja hoy'
                    : 'Solo quienes tienen citas hoy'}
                </p>
              </div>
            </div>

            {/*
              Los doctores sin agenda ese dia estan fuera, pero se dice cuantos
              son y se pueden traer. Esconderlos en silencio haria que quien
              busca a uno concreto creyera que no esta registrado y lo diera de
              alta otra vez, duplicando el catalogo.
            */}
            <div className="flex flex-wrap items-center gap-2">
            {ocultosSinAgenda > 0 ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setVerSinAgenda((antes) => !antes)
                }}
                aria-pressed={verSinAgenda}
                title={
                  verSinAgenda
                    ? 'Dejar en la lista solo a los doctores que atienden hoy'
                    : 'Traer a la lista los doctores que hoy no tienen citas'
                }
              >
                {verSinAgenda ? (
                  <EyeSlash size={16} weight="bold" className="text-slate-500" />
                ) : (
                  <Eye size={16} weight="bold" className="text-slate-500" />
                )}
                {verSinAgenda ? 'Ocultar' : 'Mostrar'} {ocultosSinAgenda} sin agenda
              </Button>
            ) : null}
            <RecalcularJornadas alTerminar={() => void cargar()} />
            <Button size="sm" onClick={abrirNuevo}>
              <Plus size={16} weight="bold" aria-hidden="true" />
              Nuevo profesional
            </Button>
            </div>
          </CardHeader>

          <CardContent padded={false}>
            {/*
              Se espera TAMBIEN a las jornadas del dia, no solo al catalogo.

              Es lo que decide que filas hay: pintando antes, la tabla aparecia
              con los veinte doctores del catalogo y medio segundo despues se
              quedaba en tres, o en ninguno. Ese salto se lee como un fallo, y
              quien va rapido alcanza a creerse la lista equivocada.
            */}
            {cargando || cargandoJornadas ? (
              <TablaSkeleton columnas={COLUMNAS} />
            ) : profesionales.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={IdentificationCard}
                  title="Sin profesionales"
                  description="Crea el primer doctor para poder agendarle citas."
                />
              </div>
            ) : filtrados.length === 0 ? (
              <div className="p-5">
                {/*
                  EL VACIO TIENE DOS CAUSAS Y NO SE PARECEN EN NADA. O ese dia no
                  atiende nadie —y entonces la respuesta correcta es justamente
                  una lista vacia—, o los filtros son demasiado estrechos. Cada
                  una lleva a una salida distinta, asi que se distinguen.
                */}
                <EmptyState
                  icon={filtrando ? MagnifyingGlass : CalendarX}
                  title={filtrando ? 'Ningun profesional coincide' : 'Hoy no atiende nadie'}
                  description={
                    filtrando
                      ? 'Prueba con otro nombre, otro servicio o quita algun filtro.'
                      : 'No hay ni una cita cargada para hoy, asi que ningun doctor tiene jornada. Carga la agenda del dia en Citas, o mira el catalogo completo.'
                  }
                  action={
                    filtrando ? (
                      <Button variant="secondary" onClick={limpiarFiltros}>
                        Limpiar filtros
                      </Button>
                    ) : ocultosSinAgenda > 0 ? (
                      <Button variant="secondary" onClick={() => setVerSinAgenda(true)}>
                        <Eye size={16} weight="bold" className="text-slate-500" />
                        Ver el catalogo completo ({ocultosSinAgenda})
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : deLaJornada.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={filtrando ? MagnifyingGlass : CalendarX}
                  title={filtrando ? 'Ningún profesional coincide en esta jornada' : 'Nadie en esta jornada'}
                  description="Mira la otra pestaña: ahí están los de la otra jornada."
                />
              </div>
            ) : (
              <>
                <Tabla columnas={COLUMNAS}>
                  {visibles.map((profesional) => {
                    const delDia = jornadasDelDia.get(profesional.id)
                    const consultorio = nombreModulo(profesional.moduloId)
                    const jornada = delDia?.jornada

                    return (
                      <tr
                        key={profesional.id}
                        tabIndex={0}
                        onClick={() => abrirEdicion(profesional)}
                        onKeyDown={(evento) => {
                          // La fila entera es el boton de editar —no hay columna
                          // de acciones—, asi que tiene que poder pulsarse
                          // tambien con el teclado o queda fuera del alcance de
                          // quien no usa raton.
                          if (evento.key === 'Enter' || evento.key === ' ') {
                            evento.preventDefault()
                            abrirEdicion(profesional)
                          }
                        }}
                        aria-label={`Editar ${profesional.nombre}`}
                        className="cursor-pointer outline-none transition-colors duration-[var(--suave)] ease-[var(--curva)] hover:bg-slate-50 focus-visible:bg-slate-50"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <span
                              className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-200 bg-slate-50 ${
                                colorDeServicio(profesional.servicioId).split(' ').find((clase) => clase.startsWith('text-')) ?? ''
                              }`}
                            >
                              <User size={16} />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-medium tracking-[-0.01em] text-slate-900">
                                {profesional.nombre}
                              </p>
                              {/*
                                Debajo del nombre va la jornada HABITUAL, que es
                                el dato de su ficha. En la maqueta aqui se repetia
                                la especialidad, que ya tiene su propia columna al
                                lado; asi el hueco dice algo que no esta en
                                ninguna otra parte de la fila.
                              */}
                              <p className="truncate text-xs font-medium text-slate-400">
                                Habitual: {etiquetaJornada[profesional.jornada].toLowerCase()}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3 text-slate-600">
                          {nombreServicio(profesional.servicioId)}
                        </td>

                        <td className="px-4 py-3">
                          {/* Sin rama de "cargando": mientras las jornadas del
                              dia estan en camino, la tabla entera es el esqueleto
                              de arriba y aqui no se llega. */}
                          {errorJornadas ? (
                            // UN FALLO DE LA CONSULTA NO ES UNA RESPUESTA. Con el
                            // mapa vacio, la ausencia se pintaba como "no
                            // trabaja": ante un corte de red la tabla afirmaba,
                            // fila por fila, que ese dia no vino nadie.
                            <Badge tone="amber">Sin dato</Badge>
                          ) : profesional.jornadaFija ? (
                            // Lo puso el administrador y la carga no lo cambia:
                            // manda sobre lo que se deduce de las citas de hoy.
                            <ChipDeJornada jornada={profesional.jornada} fija />
                          ) : jornada ? (
                            <ChipDeJornada jornada={jornada} />
                          ) : (
                            <Badge tone="slate">
                              No trabaja hoy
                            </Badge>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          {delDia?.desde && delDia.hasta ? (
                            <>
                              <p className="text-sm font-medium tabular-nums text-slate-700">
                                <span className="whitespace-nowrap">{enDoceHoras(delDia.desde)}</span> –{' '}
                                <span className="whitespace-nowrap">{enDoceHoras(delDia.hasta)}</span>
                              </p>
                              <p className="text-xs font-medium text-slate-400">
                                {delDia.citas} {delDia.citas === 1 ? 'cita' : 'citas'}
                              </p>
                            </>
                          ) : (
                            <span className="text-sm text-slate-300">—</span>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          {consultorio ? (
                            <span className="flex items-center gap-1.5 text-slate-600">
                              <MapPin size={14} weight="fill" className="shrink-0 text-slate-300" />
                              {consultorio}
                            </span>
                          ) : (
                            <span className="text-sm text-slate-300">Sin asignar</span>
                          )}
                          {profesional.consultorioDelDia?.temporal ? (
                            <span className="mt-1 block text-xs font-medium text-amber-700">
                              Hoy en {profesional.consultorioDelDia.nombre}
                              {profesional.consultorioDelDia.hasta
                                ? ` hasta el ${profesional.consultorioDelDia.hasta.slice(8, 10)}/${profesional.consultorioDelDia.hasta.slice(5, 7)}`
                                : ''}
                            </span>
                          ) : null}
                          <EtiquetasDelCatalogo elementos={programasVigentes[profesional.id]} />
                          <EtiquetasDelCatalogo elementos={especialidades.vigentes[profesional.id]} />
                        </td>

                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium ${
                              profesional.activo ? 'text-slate-700' : 'text-rose-700'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full ${
                                profesional.activo ? 'bg-emerald-500' : 'bg-rose-500'
                              }`}
                            />
                            {profesional.activo ? 'Activo' : 'Inactivo'}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </Tabla>

                <Paginacion {...pagina} />
              </>
            )}
          </CardContent>
        </Card>
      </PanelDeJornada>

      <p className="mt-4 text-sm leading-6 text-slate-500">
        <strong className="font-semibold text-slate-600">Jornada</strong> y{' '}
        <strong className="font-semibold text-slate-600">horario</strong> son lo que dicen las citas
        de hoy; la jornada habitual de la ficha solo decide a que horas se le agenda el
        primer paciente de un dia vacio, y la carga del reporte la reajusta sola. El enlace con el
        que cada doctor entra a su consultorio se genera en{' '}
        <strong className="font-semibold text-slate-600">Enlaces de consultorio</strong>.
      </p>

      <Modal
        open={abierto}
        onClose={() => {
          if (!guardando) setAbierto(false)
        }}
        size="xl"
        title={editando ? editando.nombre : 'Nuevo profesional'}
        description={
          editando
            ? 'Los doctores entran solos con la carga del reporte; aqui se corrige su ficha.'
            : 'Para un doctor que no viene en Salud Plus. Si despues llega en el reporte con el mismo nombre, se une a este.'
        }
        footer={
          choques ? undefined : (
            // Spec §6: atras/cancelar a la izquierda; siguiente y guardar a la
            // derecha. Guardar esta en todos los pasos: es una ficha que se edita.
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              {pasoDeLaFicha > 1 ? (
                <Button type="button" variant="secondary" onClick={() => setPasoDeLaFicha((paso) => paso - 1)} disabled={guardando}>
                  <CaretLeft size={16} weight="bold" aria-hidden="true" />
                  Atras
                </Button>
              ) : (
                <Button type="button" variant="secondary" onClick={() => setAbierto(false)} disabled={guardando}>
                  Cancelar
                </Button>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {pasoDeLaFicha < pasosDeLaFicha.length ? (
                  <Button type="button" variant="ghost" onClick={() => setPasoDeLaFicha((paso) => paso + 1)}>
                    Siguiente
                    <CaretRight size={16} weight="bold" aria-hidden="true" />
                  </Button>
                ) : null}
                <Button type="submit" form={idFormularioFicha} loading={guardando}>
                  {editando ? 'Guardar cambios' : 'Crear profesional'}
                </Button>
              </div>
            </div>
          )
        }
      >
        {choques ? (
          <div className="space-y-4">
            <AvisoDeChoque choques={choques} destino={nombreModulo(formulario.moduloId) ?? 'consultorio elegido'} plazo="de aqui en adelante" />
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <BotonesDeChoque enviando={guardando} onCancelar={() => setChoques(null)} onDecidir={(alChocar) => void guardar(alChocar)} />
            </div>
          </div>
        ) : (
          <form
            id={idFormularioFicha}
            onSubmit={(evento) => {
              evento.preventDefault()
              void guardar()
            }}
            // Los campos obligatorios viven en "Datos": si falta uno, se vuelve
            // a ese paso para que el navegador lo pueda señalar.
            onInvalidCapture={() => setPasoDeLaFicha(1)}
            className="space-y-6"
          >
            <PasosDeVentana
              pasos={pasosDeLaFicha.map((paso) => TITULO_DEL_PASO_DE_LA_FICHA[paso])}
              actual={pasoDeLaFicha}
              alElegir={setPasoDeLaFicha}
            />
            <div hidden={pasoVisible !== 'datos'}>
            <GrupoDeLaFicha titulo="Datos del profesional">
            <Campo etiqueta="Nombre">
              <Entrada
                value={formulario.nombre}
                onChange={(e) => setFormulario((f) => ({ ...f, nombre: e.target.value }))}
                placeholder="Dra. Maria Gomez"
                required
                minLength={3}
              />
            </Campo>

            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Servicio">
                <Seleccion
                  value={formulario.servicioId}
                  onChange={(e) =>
                    // Al cambiar de servicio, el consultorio anterior puede no
                    // pertenecerle: se limpia en vez de dejar una pareja invalida.
                    setFormulario((f) => ({ ...f, servicioId: e.target.value, moduloId: '' }))
                  }
                  required
                >
                  {serviciosConCita.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nombre}
                    </option>
                  ))}
                </Seleccion>
              </Campo>

              <Campo
                etiqueta="Jornada habitual"
                ayuda="En un día sin citas, solo se le puede agendar en esta jornada. Si atiende mañana y tarde, activa Siempre día completo."
              >
                <Seleccion
                  value={formulario.jornadaFija ? 'COMPLETA' : formulario.jornada}
                  onChange={(e) => setFormulario((f) => ({ ...f, jornada: e.target.value as Jornada }))}
                  disabled={formulario.jornadaFija}
                  required
                >
                  <option value="MANANA">{etiquetaJornada.MANANA}</option>
                  <option value="TARDE">{etiquetaJornada.TARDE}</option>
                  <option value="COMPLETA">{etiquetaJornada.COMPLETA}</option>
                </Seleccion>
              </Campo>
            </div>

            <InterruptorConAyuda
              titulo="Siempre día completo"
              ayuda="La carga de la agenda no le cambia la jornada."
              activo={formulario.jornadaFija}
              etiqueta="Siempre día completo"
              onChange={(valor) =>
                setFormulario((f) => ({ ...f, jornadaFija: valor, jornada: valor ? 'COMPLETA' : f.jornada }))
              }
            />
            </GrupoDeLaFicha>
            </div>

            <div hidden={pasoVisible !== 'consultorio'}>
            <GrupoDeLaFicha titulo="Consultorio">
            <Campo etiqueta="Consultorio" ayuda="Opcional. El doctor puede cambiarlo al iniciar su jornada.">
              <Seleccion
                value={formulario.moduloId}
                // Cambiarlo a mano es corregir al reporte: queda fijo por defecto
                // (ver `fijoAlElegirConsultorio`); se puede desmarcar abajo.
                onChange={(e) => {
                  const elegido = e.target.value
                  const consultorioFijo = fijoAlElegirConsultorio({
                    elegido,
                    original: editando?.moduloId ?? null,
                    fijoOriginal: editando?.consultorioFijo === true,
                  })
                  setFormulario((f) => ({ ...f, moduloId: elegido, consultorioFijo }))
                }}
              >
                <option value="">Sin asignar</option>
                {modulosDelServicio.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre}
                  </option>
                ))}
              </Seleccion>
            </Campo>

            {formulario.moduloId ? (
              <InterruptorConAyuda
                titulo="Consultorio fijo"
                ayuda="La carga de Salud Plus no lo cambia."
                activo={formulario.consultorioFijo}
                etiqueta="Consultorio fijo"
                onChange={(valor) => setFormulario((f) => ({ ...f, consultorioFijo: valor }))}
              />
            ) : null}
            </GrupoDeLaFicha>
            </div>

            <div hidden={pasoVisible !== 'catalogo'}>
            <ProgramasYEspecialidadesDeLaFicha hayAlgo={programasOfrecidos.length > 0 || especialidades.casillas.ofrecidos.length > 0}>
            <ProgramasDelMedico
              ofrecidos={programasOfrecidos}
              elegidos={programasElegidos}
              estado={estadoProgramas}
              onReintentar={() => setLecturaDeProgramas(null)}
              onChange={(elegidos) => setLecturaDeProgramas((f) => (f ? { ...f, elegidos } : f))}
            />

            <EspecialidadesDelMedico {...especialidades.casillas} />
            </ProgramasYEspecialidadesDeLaFicha>
            </div>

            {editando ? (
              <div hidden={pasoVisible !== 'estado'}>
              <GrupoDeLaFicha titulo="Estado">
              <InterruptorConAyuda
                titulo="Activo"
                ayuda="Al desactivarlo deja de aparecer para agendarle citas. No se borra: su nombre sigue en los turnos que ya llamo."
                activo={formulario.activo}
                onChange={(valor) => setFormulario((f) => ({ ...f, activo: valor }))}
                etiqueta={`Activar ${formulario.nombre}`}
              />
              </GrupoDeLaFicha>
              </div>
            ) : null}
          </form>
        )}
      </Modal>
    </>
  )
}

/** Sus programas o especialidades vigentes, discretos bajo su consultorio. Sin ninguno, nada. */
function EtiquetasDelCatalogo({ elementos }: { elementos?: ElementoDelCatalogo[] }) {
  if (!elementos?.length) return null
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {elementos.map((elemento) => (
        <Badge key={elemento.id} tone="slate">
          {elemento.nombre}
        </Badge>
      ))}
    </span>
  )
}
