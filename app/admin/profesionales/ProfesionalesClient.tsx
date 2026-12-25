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
 * El PIN con el que cada doctor entra a su consultorio NO se maneja aqui, sino
 * en "PIN de médicos". Van separados a proposito: repartir los PIN es trabajo del dia a dia y se le puede encargar al operador del
 * mostrador, mientras que tocar el catalogo (la jornada, sobre todo) le mueve
 * la agenda a todo el hospital.
 */

import { Paginacion, usePaginacion } from '@/components/ui/Paginacion'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { z } from 'zod'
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
import EmptyState from '@/components/ui/EmptyState'
import { toast } from '@/components/ui/toast'
import { Entrada, Seleccion, Tabla, TablaSkeleton } from '@/components/admin/Campos'
import { AvisoDeChoque, BotonesDeChoque, choqueDeLaRespuesta } from '@/components/citas/ChoqueDeConsultorio'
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
import FichaDelProfesional, {
  formularioDe,
  PASO_DE_LOS_DATOS,
  PASO_DEL_CATALOGO,
  PASO_DEL_CONSULTORIO,
  pasosDeLaFicha,
  type FormularioDoctor,
} from './FichaDelProfesional'
import { RecalcularJornadas } from './RecalcularJornadas'
import { useEspecialidadesDeLaFicha } from './useEspecialidadesDeLaFicha'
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

/** El Backend aun no manda a que hora atiende cada uno: "Horario" sale solo si llega. */
const COLUMNAS = ['Profesional', 'Servicio', 'Jornada de hoy', 'Consultorio', 'Estado']
const COLUMNAS_CON_HORARIO = ['Profesional', 'Servicio', 'Jornada de hoy', 'Horario', 'Consultorio', 'Estado']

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

/** El chip de una jornada en la tabla; el fijo lo dice, para no confundirlo con lo deducido de hoy. */
function ChipDeJornada({ jornada, fija = false }: { jornada: Jornada; fija?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700">
      <IconoDeJornada jornada={jornada} />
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

/** El aviso al guardar: si se movio de consultorio, el mismo mensaje que en Citas. */
function avisarEdicionHecha(respuesta: unknown, nombre: string) {
  const leida = edicionSchema.safeParse(respuesta)
  const mensaje = leida.success ? leida.data.mensaje : mensajeDelBackend(respuesta)
  toast.success(mensaje ? 'Consultorio cambiado' : 'Profesional actualizado', mensaje ?? nombre)
  if (leida.success && leida.data.conPacienteEnAtencion) {
    toast.info('Tiene un paciente adentro', 'Termina con él; los próximos llamados salen con el consultorio nuevo.')
  }
}

/** "07:00" → "7:00 a. m.", que es como se dice y como se lee en el horario. */
function enDoceHoras(hhmm: string) {
  const [hora, minuto] = hhmm.split(':').map(Number)
  return new Intl.DateTimeFormat('es-CO', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(2000, 0, 1, hora, minuto)))
}

const MEDICOS_CONTADOS = { singular: 'médico', plural: 'médicos' }

type ProfesionalesProps = {
  /** Titulo y horario de cada pestaña de jornada, leidos de la configuracion por la pagina. */
  jornadas: readonly RangoDePestana[]
  /** El medico cuya ficha se abre al entrar (`?ficha=<id>`). */
  fichaPedida?: string | null
}

export default function ProfesionalesClient({ jornadas, fichaPedida = null }: ProfesionalesProps) {
  const [profesionales, setProfesionales] = useState<Profesional[]>([])
  const [servicios, setServicios] = useState<Servicio[]>([])
  const [modulos, setModulos] = useState<Modulo[]>([])
  const [cargando, setCargando] = useState(true)

  const [abierto, setAbierto] = useState(false)
  /** Paso visible de la ficha (1 = Datos). */
  const [paso, setPaso] = useState(PASO_DE_LOS_DATOS)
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

  const buscando = busquedaDiferida.trim() !== ''
  const filtrando = buscando || servicioFiltro !== ''

  const filtrados = useMemo(() => {
    const texto = busquedaDiferida.trim().toLowerCase()

    return profesionales.filter((profesional) => {
      const delDia = jornadasDelDia.get(profesional.id)

      // Quien escribe un nombre busca a esa persona, atienda hoy o no: el medico recien creado decia "ninguno coincide".
      if (puedeFiltrarPorAgenda && !verSinAgenda && !texto && !delDia?.jornada) return false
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

  /** Lo que ofrece el filtro: una ventanilla no tiene profesionales y daria una lista vacia. */
  const serviciosConMedicos = useMemo(() => {
    const conMedicos = new Set(profesionales.map((p) => p.servicioId))
    return servicios.filter((s) => conMedicos.has(s.id))
  }, [servicios, profesionales])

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
      toast.error('La ficha se guardó, pero los programas no', mensajeDeError(error))
    }
  }

  function abrirEdicion(profesional: Profesional, pasoInicial: number = PASO_DE_LOS_DATOS) {
    setEditando(profesional)
    setChoques(null)
    setLecturaDeProgramas(null)
    especialidades.olvidarLectura()
    setPaso(pasoInicial)
    setFormulario(formularioDe(profesional))
    setAbierto(true)
  }

  // Llego por el enlace de un medico sin consultorio (el resultado de la carga):
  // su ficha se abre una vez, en ese paso, con la lista ya leida. Sale de la
  // direccion para que recargar no la vuelva a abrir.
  const fichaPendiente = useRef(fichaPedida)
  useEffect(() => {
    // Lista vacia: aun no llega, o fallo y ya se aviso.
    if (cargando || profesionales.length === 0 || !fichaPendiente.current) return
    const pedido = profesionales.find((p) => p.id === fichaPendiente.current)
    fichaPendiente.current = null
    window.history.replaceState(null, '', window.location.pathname)
    if (pedido) abrirEdicion(pedido, PASO_DEL_CONSULTORIO)
    else toast.info('No se encontró ese profesional', 'Búscalo en la lista.')
  }, [cargando, profesionales])

  /**
   * La misma ficha, vacia, para un doctor que no viene en el reporte de Salud
   * Plus. Sale de una vez en PIN "Sin PIN". Programas y especialidades
   * necesitan que el doctor ya exista: la ficha sigue abierta al crearlo.
   */
  function abrirNuevo() {
    setEditando(null)
    setChoques(null)
    setLecturaDeProgramas(null)
    especialidades.olvidarLectura()
    setPaso(PASO_DE_LOS_DATOS)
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
    toast.info('Se guardó solo una parte', aviso)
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

  /** El recien creado queda abierto como edicion, en sus programas y especialidades. */
  function seguirConElCatalogo(creado: Profesional) {
    setEditando(creado)
    setPaso(PASO_DEL_CATALOGO)
  }

  /**
   * Doctor nuevo: se crea con sus datos y, si se eligio consultorio, se le
   * asigna con la MISMA edicion de siempre, para que el aviso de consultorio
   * ocupado sea el de la ficha. Si ese paso choca, el doctor ya existe y la
   * ventana sigue como edicion suya. Si hay programas o especialidades que
   * ofrecerle, la ficha no se cierra: se marcan de una vez.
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
      if (!creado) throw new Error('El servidor creó el profesional, pero no lo devolvió completo. Recarga la página.')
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
      if (hayCatalogoQueOfrecer) seguirConElCatalogo(creado)
      else setAbierto(false)
      await cargar()
    }
  }

  async function guardar(alChocar?: AlChocar, creado?: Profesional) {
    const objetivo = creado ?? editando
    if (!objetivo) return void crear(alChocar)

    setGuardando(true)
    try {
      // Tras el 409 se reenvia la MISMA ficha con `onConflict`; un 400 (cambiar
      // de servicio con citas desde hoy) se muestra con el mensaje del Backend.
      const respuesta = await pedir<unknown>(`${RUTA_PROFESIONALES}/${objetivo.id}`, {
        method: 'PATCH',
        body: JSON.stringify(cuerpoDeLaFicha({ ...formulario, moduloId: formulario.moduloId || null }, alChocar)),
      })
      // Al crearlo ya salio «Profesional creado».
      if (!creado) avisarEdicionHecha(respuesta, formulario.nombre)
      await guardarProgramas(objetivo.id)
      await especialidades.guardar(objetivo.id)
      if (creado && hayCatalogoQueOfrecer) {
        seguirConElCatalogo({ ...objetivo, moduloId: formulario.moduloId || null, consultorioFijo: formulario.consultorioFijo })
      } else setAbierto(false)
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

  const hayCatalogoQueOfrecer = programasOfrecidos.length > 0 || especialidades.casillas.ofrecidos.length > 0

  /** Hay algo por guardar en la ficha abierta: si no, «Guardar cambios» solo la cierra. */
  const sinGuardar =
    editando === null ||
    JSON.stringify(formulario) !== JSON.stringify(formularioDe(editando)) ||
    programasAGuardar(programasOfrecidos, lecturaDeProgramas, editando.id) !== null ||
    especialidades.sinGuardar

  const pasos = pasosDeLaFicha(hayCatalogoQueOfrecer)
  // Al cambiar a un servicio sin catalogo, el tercer paso deja de existir.
  const pasoVisible = Math.min(paso, pasos.length)
  /** Al nuevo se le crea en el segundo paso: el del catalogo necesita que ya exista. */
  const ultimoPaso = editando ? pasos.length : PASO_DEL_CATALOGO - 1
  const haySiguiente = pasoVisible < ultimoPaso

  /** Enter o el boton principal: el nuevo avanza hasta crearse; al editar, guarda lo que cambio y sin cambios cierra. */
  function enviarFicha() {
    if (haySiguiente && !editando) setPaso(pasoVisible + 1)
    else if (sinGuardar) void guardar()
    else setAbierto(false)
  }

  const hayHorario = visibles.some((p) => jornadasDelDia.get(p.id)?.desde)
  const columnas = hayHorario ? COLUMNAS_CON_HORARIO : COLUMNAS

  return (
    <>
      <TarjetasDeResumen
        resumen={resumen}
        detalles={{ total: 'Profesionales registrados', inactivos: 'No se les puede agendar' }}
      />

      {/* Un solo renglon, como en Citas: el dia, a quien se busca, la jornada y el servicio. */}
      <Card padded={false} className="mb-5 overflow-hidden rounded-xl">
        <div className="flex flex-wrap items-end gap-3 px-4 py-4 md:px-5">
          <EtiquetaDeHoy fecha={fecha} />

          <label className="block min-w-[15rem] flex-1">
            <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Buscar</span>
            <Entrada
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Nombre, servicio o consultorio"
              aria-label="Buscar profesional"
            />
          </label>

          <div className="w-full sm:w-auto">
            <span className="mb-1.5 block text-[13px] font-medium text-slate-700" aria-hidden="true">
              Jornada
            </span>
            <PestanasDeJornada
              idBase="profesionales-jornada"
              compacta
              pestanas={pestanas}
              activa={jornadaActiva}
              alCambiar={setJornadaActiva}
              queSeCuenta={MEDICOS_CONTADOS}
            />
          </div>

          <label className="block w-full sm:w-56">
            <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Servicio</span>
            <span className="relative block">
              <Faders
                size={17}
                weight="bold"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <Seleccion value={servicioFiltro} onChange={(e) => setServicioFiltro(e.target.value)} aria-label="Servicio" className="pl-9">
                <option value="">Todos los servicios</option>
                {serviciosConMedicos.map((servicio) => (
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

      <PanelDeJornada idBase="profesionales-jornada" activa={jornadaActiva}>
        <Card padded={false} className="rounded-xl">
          <CardHeader>
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-500">
                <IdentificationCard size={20} weight="fill" />
              </span>
              <div className="min-w-0">
                <CardTitle>
                  {jornadaActiva === 'MANANA' ? 'Profesionales de la mañana' : 'Profesionales de la tarde'} ({deLaJornada.length})
                </CardTitle>
                <p className="mt-0.5 text-xs font-medium text-slate-500">
                  {verSinAgenda || buscando || !puedeFiltrarPorAgenda
                    ? 'Todos los registrados, atiendan hoy o no.'
                    : 'Solo los que tienen citas hoy.'}{' '}
                  Toca uno para editar su ficha.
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
            {ocultosSinAgenda > 0 && !buscando ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setVerSinAgenda((antes) => !antes)
                }}
                aria-pressed={verSinAgenda}
                title={
                  verSinAgenda
                    ? 'Dejar en la lista solo a los médicos que atienden hoy'
                    : 'Traer a la lista los médicos que hoy no tienen citas'
                }
              >
                {verSinAgenda ? (
                  <EyeSlash size={16} weight="bold" className="text-slate-500" />
                ) : (
                  <Eye size={16} weight="bold" className="text-slate-500" />
                )}
                {verSinAgenda ? 'Ocultar' : 'Mostrar'} {ocultosSinAgenda} sin citas hoy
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
              <TablaSkeleton columnas={columnas} />
            ) : profesionales.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={IdentificationCard}
                  title="Sin profesionales"
                  description="Crea el primer médico para poder agendarle citas."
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
                  title={filtrando ? 'Ningún profesional coincide' : 'Hoy no atiende nadie'}
                  description={
                    filtrando
                      ? 'Prueba con otro nombre, otro servicio o quita algún filtro.'
                      : 'No hay citas cargadas para hoy. Carga la agenda del día en Citas o mira todos los profesionales.'
                  }
                  action={
                    filtrando ? (
                      <Button variant="secondary" onClick={limpiarFiltros}>
                        Limpiar filtros
                      </Button>
                    ) : ocultosSinAgenda > 0 ? (
                      <Button variant="secondary" onClick={() => setVerSinAgenda(true)}>
                        <Eye size={16} weight="bold" className="text-slate-500" />
                        Ver todos los profesionales ({ocultosSinAgenda})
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
                <Tabla columnas={columnas}>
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
                        className="group cursor-pointer outline-none transition-colors duration-[var(--suave)] ease-[var(--curva)] hover:bg-slate-50 focus-visible:bg-slate-50"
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
                              <p className="flex items-center gap-1.5 font-medium tracking-[-0.01em] text-slate-900">
                                <span className="truncate">{profesional.nombre}</span>
                                <CaretRight
                                  size={14}
                                  weight="bold"
                                  aria-hidden="true"
                                  className="shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-brand-600 motion-reduce:transition-none"
                                />
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3 text-slate-600">
                          {nombreServicio(profesional.servicioId)}
                          <EtiquetasDelCatalogo elementos={programasVigentes[profesional.id]} />
                          <EtiquetasDelCatalogo elementos={especialidades.vigentes[profesional.id]} />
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
                              Sin citas hoy
                            </Badge>
                          )}
                          {/* La de su ficha, solo si hoy hace otra: repetirla en cada fila no decia nada. */}
                          {!profesional.jornadaFija && jornada !== profesional.jornada ? (
                            <p className="mt-1 text-xs font-medium text-slate-500">Habitual: {etiquetaJornada[profesional.jornada].toLowerCase()}</p>
                          ) : null}
                        </td>

                        {hayHorario ? (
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
                        ) : null}

                        <td className="px-4 py-3">
                          {consultorio ? (
                            <span className="flex items-center gap-1.5 text-slate-600">
                              <MapPin size={14} weight="fill" className="shrink-0 text-slate-300" />
                              {consultorio}
                            </span>
                          ) : (
                            <span className="text-sm text-slate-500">Sin asignar</span>
                          )}
                          {profesional.consultorioDelDia?.temporal ? (
                            <span className="mt-1 block text-xs font-medium text-amber-700">
                              Hoy en {profesional.consultorioDelDia.nombre}
                              {profesional.consultorioDelDia.hasta
                                ? ` hasta el ${profesional.consultorioDelDia.hasta.slice(8, 10)}/${profesional.consultorioDelDia.hasta.slice(5, 7)}`
                                : ''}
                            </span>
                          ) : null}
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
        La jornada de hoy sale de las citas cargadas. El PIN con el que cada profesional entra a su consultorio está en{' '}
        <strong className="font-semibold text-slate-600">PIN de médicos</strong>.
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
            ? `${nombreServicio(editando.servicioId)} · ${nombreModulo(editando.moduloId) ?? 'Sin consultorio'}`
            : 'Para quien no viene en la agenda que se carga. Si después llega con el mismo nombre, se une a este.'
        }
        footer={
          choques ? undefined : (
            <>
              {pasoVisible > 1 ? (
                <Button type="button" variant="secondary" onClick={() => setPaso(pasoVisible - 1)} disabled={guardando}>
                  <CaretLeft size={16} weight="bold" aria-hidden="true" />
                  Atrás
                </Button>
              ) : (
                <Button type="button" variant="secondary" onClick={() => setAbierto(false)} disabled={guardando}>
                  Cancelar
                </Button>
              )}
              {/* Al editar se guarda desde cualquier paso, sin llegar al ultimo. En el celular no caben tres botones: se avanza con los pasos de arriba. */}
              {editando && haySiguiente ? (
                <Button type="button" variant="secondary" className="max-sm:hidden" onClick={() => setPaso(pasoVisible + 1)} disabled={guardando}>
                  Siguiente
                  <CaretRight size={16} weight="bold" aria-hidden="true" />
                </Button>
              ) : null}
              <Button type="submit" form={idFormularioFicha} loading={guardando}>
                {editando ? 'Guardar cambios' : haySiguiente ? 'Siguiente' : 'Crear profesional'}
                {haySiguiente && !editando ? <CaretRight size={16} weight="bold" aria-hidden="true" /> : null}
              </Button>
            </>
          )
        }
      >
        {choques ? (
          <div className="space-y-4">
            <AvisoDeChoque choques={choques} destino={nombreModulo(formulario.moduloId) ?? 'consultorio elegido'} plazo="de aquí en adelante" />
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <BotonesDeChoque enviando={guardando} onCancelar={() => setChoques(null)} onDecidir={(alChocar) => void guardar(alChocar)} />
            </div>
          </div>
        ) : (
          <FichaDelProfesional
            id={idFormularioFicha}
            editando={editando}
            pasos={pasos}
            paso={pasoVisible}
            onPaso={setPaso}
            formulario={formulario}
            servicios={serviciosConCita}
            consultorios={modulosDelServicio}
            programas={{
              ofrecidos: programasOfrecidos,
              elegidos: programasElegidos,
              estado: estadoProgramas,
              onReintentar: () => setLecturaDeProgramas(null),
              onChange: (elegidos) => setLecturaDeProgramas((f) => (f ? { ...f, elegidos } : f)),
            }}
            especialidades={especialidades.casillas}
            onChange={(cambio) => setFormulario((f) => ({ ...f, ...cambio }))}
            onSubmit={enviarFicha}
          />
        )}
      </Modal>
    </>
  )
}

/** Sus programas o especialidades vigentes, discretos bajo su servicio. Sin ninguno, nada. */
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

/** El sol, la luna o el reloj: en la columna se reconocen antes que la palabra. */
function IconoDeJornada({ jornada }: { jornada: Jornada }) {
  if (jornada === 'MANANA') return <Sun size={13} weight="fill" aria-hidden="true" className="text-amber-500" />
  if (jornada === 'TARDE') return <MoonStars size={13} weight="fill" aria-hidden="true" className="text-brand-500" />
  return <Clock size={13} weight="fill" aria-hidden="true" className="text-emerald-600" />
}
