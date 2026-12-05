'use client'

/**
 * Pantalla del doctor (acceso por enlace temporal, sin usuario ni contrasena).
 *
 * Pensada para usarse rapido entre paciente y paciente: las acciones son
 * grandes porque el doctor la usa de pie o entre dos consultas, no sentado
 * revisando un formulario. El nombre completo del paciente SI se muestra
 * aqui (es el medico tratante, no la pantalla publica).
 *
 * El doctor NO elige consultorio ni fecha: atiende en el consultorio que trae
 * asignado en la agenda del hospital, y siempre ve el dia de hoy. Lo que se
 * hace con cada paciente de la lista (llamar, confirmar si vino, volver a
 * llamar) sale al tocar su fila (ver `lib/consultorio/acciones-de-la-fila.ts`).
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from '@/components/ui/toast'
import { esRechazoDeAcceso, esSesionInactiva, horaCorta, hoyEnColombia, mensajeDeError, pedir } from '@/lib/api/cliente'
import { rotuloDeConsultorio } from '@/lib/turnos/nombre-consultorio'
import {
  clasificarFallo,
  estaPendiente,
  mismoDuenio,
  puedeCambiarDeMedico,
  puedeLlamarPacientes,
  type DuenioDeCola,
  type TipoCierre,
} from '@/lib/consultorio/cola-sin-red'
import type { ResultadoDeCarga } from '@/lib/api/reintento'
import {
  useCargaConReintento,
  useComprobacionPeriodica,
  useFechaQueSigueAHoy,
  useRecargaEnVivo,
  useUltimaPeticion,
} from '@/lib/hooks'
import {
  avisoDePacienteYaLlamado,
  avisoDeRellamadoConOtroAbierto,
  confirmacionDelError,
  llamarSiguienteDesde,
} from '@/lib/api/llamado-cliente'
import { MS_MAXIMO_POR_ACCION } from '@/lib/consultorio/tiempos'
import { afectaALaFila } from '@/lib/realtime/canal'
import {
  cambioDeDoctor,
  minutosParaVencer,
  resumenDelDia,
  type CambioDeDoctor,
} from '@/lib/consultorio/presentacion'
import type { ItemAgendaProfesional, Modulo, Profesional, Servicio, Turno } from '@/lib/turnos/types'
import { NADA_EN_PARTICULAR, rotuloDeLoQueAtiende, type LoQueAtiende } from '@/lib/catalogo-del-medico/lo-que-atiende'
import { EncabezadoConsultorio } from './EncabezadoConsultorio'
import { TarjetaPaciente } from './TarjetaPaciente'
import { BotonesDeAtencion, type AccionDoctor } from './BotonesDeAtencion'
import { anotarPacienteEnAtencion } from '@/lib/version/actividad'
import { AgendaDeHoy } from './AgendaDeHoy'
import { ConfirmarRellamado } from './ConfirmarRellamado'
import { ConfirmarAntesDeHora } from './ConfirmarAntesDeHora'
import type { ConfirmacionAntesDeHora } from '@/lib/turnos/llamado-de-la-fila'
import type { AccionDeLaFila } from '@/lib/consultorio/acciones-de-la-fila'
import type { EstadoDeCierre } from '@/lib/turnos/reglas-cierre'

/** A donde va el llamado: "Llamar siguiente" o el paciente tocado en la fila. */
interface DestinoDelLlamado {
  url: string
}
import {
  Aviso,
  AvisoAPantallaCompleta,
  AvisoDeCambioDeDoctor,
  AvisoDeCierresPendientes,
  AvisoSinRed,
  ComprobarDeNuevo,
} from './AvisosConsultorio'
import { useCierresSinRed, useEstadoDeRed } from './useConsultorioSinRed'
import { useAvisoDeActividad, volverAlPinPorInactividad } from './useAvisoDeActividad'

const AVISO_LLAMAR_SIN_RED = 'Sin conexion: no se puede llamar pacientes hasta que vuelva el internet.'

type Accion = AccionDoctor | null

/**
 * Esta pantalla no entra con sesion sino con un enlace temporal, asi que un 401
 * significa "el enlace vencio", no "vuelve a entrar". Mandar al doctor a un
 * login donde no tiene cuenta lo dejaria atascado; el aviso de enlace no valido
 * que ya muestra abajo es lo correcto.
 */
const SIN_LOGIN = { sinRedirigirAlLogin: true } as const

/*
  YA NO RECIBE EL TOKEN, Y NO PUEDE RECIBIRLO.

  Lo tenia como propiedad y lo pegaba en la ruta de cada llamada, que es como
  acababa escrito en el registro de peticiones del servidor. Ahora el token
  vive en una cookie `HttpOnly` que pone `proxy.ts` al canjear el enlace: el
  navegador la manda sola en cada peticion a `/api/consultorio` y este codigo
  ni la ve ni puede verla. Si algun dia alguien quisiera volver a mandarlo por
  la URL, tendria que ir a buscarlo a otra parte, que es justo la friccion que
  se busca.
*/
export default function ConsultorioClient() {
  const [cargando, setCargando] = useState(true)
  const [tokenInvalido, setTokenInvalido] = useState(false)
  // Sin red: avisa desde cuando, bloquea llamar y deja los cierres en cola.
  const red = useEstadoDeRed()
  const { senal } = red
  // De quien es la cola de cierres sin red (medico, sesion y mundo).
  const [duenioCola, setDuenioCola] = useState<DuenioDeCola | null>(null)

  const [profesional, setProfesional] = useState<Profesional | null>(null)
  // El doctor que esta pantalla ya mostraba, para darse cuenta si al recargar
  // es otro (ver `cambioDeDoctor`); y el cambio, hasta que se lea el aviso.
  const profesionalVisto = useRef<Profesional | null>(null)
  const [doctorCambiado, setDoctorCambiado] = useState<CambioDeDoctor | null>(null)
  // El consultorio ASIGNADO en la agenda del hospital. No se elige aqui.
  const [consultorio, setConsultorio] = useState<Modulo | null>(null)
  const [servicio, setServicio] = useState<Servicio | null>(null)
  // Sus especialidades y programas vigentes: lo que lo distingue dentro del servicio.
  const [atiende, setAtiende] = useState<LoQueAtiende>(NADA_EN_PARTICULAR)
  const [fueraDeUso, setFueraDeUso] = useState<string | null>(null)
  const [pendientes, setPendientes] = useState<Turno[]>([])
  const [turnoActual, setTurnoActual] = useState<Turno | null>(null)
  // Para el aviso de version: con un paciente adentro sugiere actualizar al terminar.
  useEffect(() => anotarPacienteEnAtencion(turnoActual !== null), [turnoActual])
  // Con la cartelera de nombres el codigo no sale en ninguna parte.
  const [salaConNombres, setSalaConNombres] = useState(false)
  // Con la entrada por PIN, el equipo es compartido: se ofrece "Cambiar de medico".
  const [entradaConPin, setEntradaConPin] = useState(false)

  /*
   * EL MEDICO ESTA SALIENDO por su cuenta. Al cerrar la sesion, el servidor lo
   * avisa por el canal a este mismo equipo y la recarga en curso recibe un 401:
   * ambos llegaban antes de que el navegador terminara de ir al PIN y la
   * pantalla mostraba "Tu sesion se cerro" como si fuera un error. Mientras
   * sale, nada de eso se pinta.
   */
  const [saliendo, setSaliendo] = useState(false)
  const saliendoRef = useRef(false)

  /** Sale este medico y deja el equipo en el PIN para el siguiente. */
  async function cambiarDeMedico() {
    saliendoRef.current = true
    setSaliendo(true)
    await pedir('/api/consultorio/sesion', { method: 'DELETE', sinRedirigirAlLogin: true }).catch(() => {})
    window.location.replace('/medico')
  }
  const [agenda, setAgenda] = useState<ItemAgendaProfesional[]>([])
  // El paciente que el doctor eligio para "Volver a llamar", hasta confirmar.
  const [porRellamar, setPorRellamar] = useState<ItemAgendaProfesional | null>(null)
  // "Aun no es su hora": la pregunta del servidor y a donde se repite el llamado.
  const [porConfirmar, setPorConfirmar] = useState<{ confirmacion: ConfirmacionAntesDeHora; destino: DestinoDelLlamado } | null>(null)
  // Minutos que le quedan al enlace, solo cuando ya toca avisar.
  const [minutosDelEnlace, setMinutosDelEnlace] = useState<number | null>(null)
  // Siempre hoy: el doctor no elige dia. Pasa solo al siguiente a medianoche.
  const [fecha, setFecha] = useState(hoyEnColombia())
  useFechaQueSigueAHoy(setFecha)
  const [accion, setAccion] = useState<Accion>(null)
  // El refresco automatico lee la accion en curso desde una ref: si dependiera
  // del estado, el intervalo se recrearia en cada clic.
  const accionRef = useRef<Accion>(null)

  // SOLO el consultorio asignado. Sin el no se llama a nadie: caer en otro (el
  // primero de la lista, como se hizo alguna vez) mandaba a los pacientes a la
  // puerta de otro doctor y le cerraba al paciente que ese tuviera adentro.
  const moduloId = consultorio?.id ?? ''

  useEffect(() => {
    accionRef.current = accion
  }, [accion])

  // Solo cuenta la ultima recarga: el canal en vivo, el final de cada accion y
  // el cambio de dia recargan a la vez, y una respuesta vieja que llegara
  // tarde pintaria "sin paciente" encima del paciente real.
  const recargas = useUltimaPeticion()

  const cargarEstado = useCallback(async (): Promise<ResultadoDeCarga> => {
    const recarga = recargas.iniciar()
    try {
      const data = await pedir<{
        profesional: Profesional
        consultorio: Modulo | null
        servicio: Servicio | null
        atiende?: LoQueAtiende
        /** Por que su consultorio o servicio esta fuera de uso, o null. */
        fueraDeUso?: string | null
        pendientes: Turno[]
        turnoActual: Turno | null
        agenda: ItemAgendaProfesional[]
        expiraEn?: string | null
        salaConNombres?: boolean
        entradaConPin?: boolean
        demostracion?: boolean
        sesion?: string
      }>(`/api/consultorio?fecha=${fecha}`, { ...SIN_LOGIN, signal: recarga.signal })
      if (!recarga.esVigente()) return 'reemplazada'

      // Otro doctor en la cookie (se abrio su enlace en este navegador): la
      // pantalla se reinicia con lo suyo y se tapa con el aviso hasta leerlo.
      const cambio = cambioDeDoctor(profesionalVisto.current, data.profesional)
      profesionalVisto.current = data.profesional
      if (cambio) {
        setDoctorCambiado(cambio)
        setPorRellamar(null)
      }

      setProfesional(data.profesional)
      setSalaConNombres(data.salaConNombres === true)
      setEntradaConPin(data.entradaConPin === true)
      setConsultorio(data.consultorio)
      setServicio(data.servicio)
      setAtiende(data.atiende ?? NADA_EN_PARTICULAR)
      setFueraDeUso(data.fueraDeUso ?? null)
      setPendientes(data.pendientes)
      setTurnoActual(data.turnoActual)
      setAgenda(data.agenda)
      setMinutosDelEnlace(minutosParaVencer(data.expiraEn, Date.now()))
      setTokenInvalido(false)
      senal('peticion-ok')
      const duenio: DuenioDeCola = {
        mundo: data.demostracion ? 'demo' : 'real',
        profesionalId: data.profesional.id,
        sesion: data.sesion ?? '',
      }
      setDuenioCola((antes) => (antes && mismoDuenio(antes, duenio) ? antes : duenio))
    } catch (error) {
      if (!recarga.esVigente()) return 'reemplazada'
      // SOLO un rechazo real de acceso vence el enlace. Antes cualquier fallo
      // lo daba por vencido: un microcorte de wifi le mostraba al doctor "este
      // enlace ya no es valido" y ademas apagaba el refresco para siempre, con
      // el enlace bueno en la mano y pacientes esperando.
      // 3 horas sin uso: la sesion ya se cerro en el servidor; se vuelve al PIN.
      if (esSesionInactiva(error)) volverAlPinPorInactividad()
      else if (esRechazoDeAcceso(error)) setTokenInvalido(true)
      else senal('peticion-caida')
      // Se relanza para que `useCargaConReintento` decida si reintentar: un
      // fallo pasajero se reintenta solo y enseguida; un rechazo no se martilla,
      // lo vuelve a comprobar `useComprobacionPeriodica`, mas espaciado.
      throw error
    } finally {
      if (recarga.esVigente()) setCargando(false)
    }
  }, [fecha, recargas, senal])

  // La carga se reintenta sola con espera creciente si falla (429, 500, sin
  // red), sin esperar a que llegue un evento que interese a este doctor.
  const recargar = useCargaConReintento(cargarEstado, {
    // Durante una accion del doctor no se reintenta: la accion recarga al
    // terminar, y una recarga en medio le pisaria la pantalla.
    omitirReintento: () => accionRef.current !== null,
  })

  useEffect(() => {
    void recargar()
  }, [cargarEstado, recargar])

  /*
    EL ENLACE RECHAZADO NO ES UN FINAL. Un 401 o un 403 tambien llegan por un
    freno pasajero del servidor o por un intermediario (nginx, un WAF), y antes
    la pantalla se quedaba en rojo, sin canal en vivo y sin volver a intentarlo,
    hasta que alguien pulsara F5: todos los consultorios caidos por un rato de
    rechazo. Ahora lo sigue comprobando sola; un enlace revocado de verdad sigue
    rechazado y el aviso se queda.
  */
  useComprobacionPeriodica(tokenInvalido, recargar)
  const [comprobando, setComprobando] = useState(false)
  const comprobarAhora = async () => {
    setComprobando(true)
    try {
      await recargar()
    } finally {
      setComprobando(false)
    }
  }

  const refrescarSiNoHayAccion = useCallback(() => {
    // No mientras el doctor esta ejecutando una accion: pisarle el estado a
    // media operacion lo unico que hace es parpadear la pantalla. No se pierde:
    // al terminar, `ejecutar` recarga siempre.
    if (accionRef.current !== null) return
    void recargar()
  }, [recargar])

  /**
   * Refresco automatico, en vivo.
   *
   * Al doctor le interesa un solo evento, el de SU fila: el paciente que acaba
   * de registrar su llegada en admisiones tiene que aparecerle al instante. No
   * hay refresco por reloj a proposito (ver `useRecargaEnVivo`): la pantalla se
   * pone al dia sola al reconectar, al volver al frente y al volver la red, y
   * mientras tanto el indicador dice si lo que se ve sigue siendo cierto.
   */
  /*
   * EL SERVIDOR CERRO LA SESION (PIN cambiado o quitado, entrada en otro equipo,
   * "Cambiar de medico"): llega por el canal y se obedece en el acto. La fila se
   * VACIA: en un equipo que ya no tiene permiso no puede quedar ni un nombre
   * de paciente a la vista.
   */
  const alCerrarseLaSesion = useCallback(() => {
    // La cerro el propio medico al salir: no es un aviso para nadie.
    if (saliendoRef.current) return
    setPendientes([])
    setTurnoActual(null)
    setAgenda([])
    setPorRellamar(null)
    setTokenInvalido(true)
    // Se pregunta en el acto por que: si fue por inactividad, la recarga vuelve al PIN.
    void recargar()
  }, [recargar])

  // Clics, teclas y toques mantienen viva la sesion; al volver a la pestana se comprueba.
  useAvisoDeActividad(refrescarSiNoHayAccion)

  const conexion = useRecargaEnVivo(refrescarSiNoHayAccion, {
    activo: !tokenInvalido,
    alSesionCerrada: alCerrarseLaSesion,
    // Si el canal no abre (p. ej. 401 tras un reinicio), se comprueba la sesion.
    alRechazarse: refrescarSiNoHayAccion,
    // El canal del medico: el de los funcionarios exige una sesion que el no tiene.
    ruta: '/api/consultorio/stream',
    // Con el consultorio declarado, los llamados de los demas consultorios ya
    // no obligan a recargar: no mueven la fila de este doctor (ver
    // `afectaALaFila`). Sus propias acciones si recargan, por su propio camino.
    interesa: (evento) =>
      afectaALaFila(evento, {
        profesionalId: profesional?.id,
        moduloId: moduloId || null,
        moduloDelTurnoAbierto: turnoActual?.moduloId ?? null,
      }),
  })

  const cierres = useCierresSinRed({ red, conexion, recargar })
  const { fijarDuenio, descartarPorSesionCerrada } = cierres
  useEffect(() => {
    if (duenioCola) fijarDuenio(duenioCola)
  }, [duenioCola, fijarDuenio])
  // Sesion cerrada (canal o 401): lo encolado no se reenvia con otra sesion.
  useEffect(() => {
    if (tokenInvalido) descartarPorSesionCerrada()
  }, [tokenInvalido, descartarPorSesionCerrada])
  const colaDeCierres = cierres.cola
  // Salir con cierres sin enviar los perderia: la sesion del siguiente medico no puede reenviarlos.
  const salirDelEquipo = () => {
    if (puedeCambiarDeMedico(colaDeCierres)) return void cambiarDeMedico()
    toast.warning(
      'Todavia hay cierres sin enviar',
      'Espera a que se guarden (se reintentan solos) antes de cambiar de medico. Si sales ahora, se perderian.',
    )
  }
  const llamadosHabilitados = colaDeCierres
    ? puedeLlamarPacientes({ sinRed: red.sinRed, cola: colaDeCierres })
    : !red.sinRed
  // Un turno con su cierre en cola ya no esta "en atencion" para el medico:
  // no se puede volver a cerrar ni repetir, aunque el servidor aun no lo sepa.
  const turnoMostrado =
    turnoActual && colaDeCierres && estaPendiente(colaDeCierres, turnoActual.id) ? null : turnoActual

  async function ejecutar(nombre: Accion, tarea: () => Promise<void>) {
    // Una recarga que salio ANTES de la accion trae el estado de antes: no
    // puede aterrizar despues y tapar lo que la accion acaba de cambiar.
    recargas.cancelar()
    setAccion(nombre)
    // Una accion colgada no puede congelar el refresco: se suelta sola.
    const soltar = setTimeout(() => setAccion(null), MS_MAXIMO_POR_ACCION)
    try {
      await tarea()
    } catch (error) {
      toast.error('No se pudo completar la accion', mensajeDeError(error))
    } finally {
      clearTimeout(soltar)
      setAccion(null)
      // SIEMPRE, salga bien o mal. Con la red lenta el servidor puede haber
      // llamado al paciente y perderse solo la respuesta: si la pantalla no se
      // pone al dia, el doctor ve el error sobre el estado viejo, vuelve a
      // pulsar "Llamar siguiente", y el primer paciente queda cerrado como
      // atendido sin haber entrado. Esta recarga tambien recoge los eventos
      // que llegaron mientras la accion estaba en curso.
      void recargar()
    }
  }

  // A QUIEN muestra esta pantalla. Viaja en cada accion: si en este navegador
  // se abrio el enlace de otro doctor, la cookie ya es de ese otro y el
  // servidor responde 409 sin tocar nada (ver `exigirMismoProfesional`).
  const profesionalId = profesional?.id

  // Se manda el paciente que el doctor VE abierto: si el servidor ya habia
  // llamado a otro (se perdio la respuesta), no llama a nadie mas ni cierra a
  // ese paciente por detras; devuelve el real y la pantalla se pone al dia.
  // El consultorio ya lo pone el servidor (el asignado); `moduloId` se sigue
  // mandando solo para que un servidor de la version anterior, si se vuelve
  // atras un despliegue, no rechace el llamado.
  // Llamar (siguiente, repetir, volver a llamar) NO se encola: un llamado que
  // sonara minutos despues en la sala confundiria a los pacientes.
  const siHayRed = (accionDeLlamado: () => Promise<void>) => () => {
    if (!llamadosHabilitados) {
      toast.warning(AVISO_LLAMAR_SIN_RED)
      return Promise.resolve()
    }
    return accionDeLlamado()
  }

  /**
   * Llamar: al siguiente de la fila o, tocando la fila, a ese paciente
   * (urgencias). Si aun no es su hora, el servidor responde 409 con la pregunta
   * y se abre "¿Seguro...?"; "Llamarlo igual" repite el mismo pedido confirmado.
   */
  const llamarA = (destino: DestinoDelLlamado, confirmadoPara?: string) =>
    ejecutar('llamar', async () => {
      // Lo pendiente sale primero, en orden; si no entra, se llama igual.
      await cierres.enviarAhora()
      try {
        const desenlace = await llamarSiguienteDesde(
          destino.url,
          {
            moduloId,
            profesionalId,
            cierresPendientes: cierres.pendientesParaReportar(),
            confirmadoAntesDeHora: confirmadoPara ? true : undefined,
            confirmadoParaTurnoId: confirmadoPara,
          },
          { ...SIN_LOGIN, turnoVisto: turnoActual },
        )
        setPorConfirmar(null)
        setTurnoActual(desenlace.turno)
        if (desenlace.tipo === 'llamado') {
          toast.success('Paciente llamado', desenlace.turno.nombrePaciente ?? desenlace.turno.codigo)
        } else {
          toast.warning('Ya tenias un paciente llamado', avisoDePacienteYaLlamado(desenlace.turno))
        }
      } catch (error) {
        const confirmacion = confirmacionDelError(error)
        if (!confirmacion) throw error
        setPorConfirmar({ confirmacion, destino })
      }
    })

  const llamarSiguiente = siHayRed(() => llamarA({ url: '/api/consultorio/llamar-siguiente' }))
  const llamarDeLaFila = (item: ItemAgendaProfesional) =>
    siHayRed(() => llamarA({ url: `/api/consultorio/turnos/${item.turnoId}/llamar-de-la-fila` }))()
  const llamarIgual = () => (porConfirmar ? siHayRed(() => llamarA(porConfirmar.destino, porConfirmar.confirmacion.turnoId))() : Promise.resolve())

  // El conteo visto evita que el reintento de una repeticion cuya respuesta se
  // perdio vuelva a sonar en la sala.
  const repetirLlamado = siHayRed(() =>
    ejecutar('repetir', async () => {
      if (!turnoMostrado) return
      const { turno } = await pedir<{ turno: Turno }>(`/api/consultorio/turnos/${turnoMostrado.id}/repetir`, {
        method: 'POST', ...SIN_LOGIN,
        body: JSON.stringify({ vecesLlamadoVisto: turnoMostrado.vecesLlamado, profesionalId }),
      })
      setTurnoActual(turno)
      toast.info('Llamado repetido', turno.nombrePaciente ?? turno.codigo)
    }),
  )

  /**
   * "Volver a llamar" al paciente que no respondio (ver
   * `lib/turnos/reglas-recuperacion.ts`). Mismo camino que "Llamar siguiente":
   * se manda el paciente que el doctor VE abierto, porque ese se cierra solo;
   * si el servidor ya tenia otro (409), la pantalla adopta el real y avisa, y
   * los 503 se reintentan solos. `ejecutar` recarga siempre al terminar.
   */
  const volverALlamar = siHayRed(() =>
    ejecutar('volver_a_llamar', async () => {
      const elegido = porRellamar
      if (!elegido?.turnoId) return
      try {
        const desenlace = await llamarSiguienteDesde(
          `/api/consultorio/turnos/${elegido.turnoId}/llamar`,
          { profesionalId },
          { ...SIN_LOGIN, turnoVisto: turnoActual },
        )
        setTurnoActual(desenlace.turno)
        if (desenlace.tipo === 'llamado') {
          toast.success('Paciente llamado de nuevo', desenlace.turno.nombrePaciente ?? desenlace.turno.codigo)
        } else {
          toast.warning('Tu pantalla no estaba al dia', avisoDeRellamadoConOtroAbierto(desenlace.turno))
        }
      } finally {
        setPorRellamar(null)
      }
    }),
  )

  /** Sin red (o con el servidor fallando) el cierre no se pierde: queda en la cola y se reintenta solo. */
  const dejarCierreEnCola = (turno: Turno, tipo: TipoCierre, conRed = false) => {
    cierres.encolar({ turnoId: turno.id, tipo, codigo: turno.codigo, encoladoEn: new Date().toISOString() })
    if (conRed) toast.info('Cierre guardado en este equipo', 'No se pudo guardar todavia; se reintenta solo.')
    else toast.warning('Sin conexion: cierre guardado', 'Se enviara solo en cuanto vuelva el internet.')
  }

  const cerrarTurno = (tipo: TipoCierre) => {
    const turno = turnoMostrado
    if (!turno) return
    if (red.sinRed) return dejarCierreEnCola(turno, tipo)
    return ejecutar(tipo, async () => {
      try {
        await pedir(`/api/consultorio/turnos/${turno.id}/${tipo}`, {
          method: 'POST',
          ...SIN_LOGIN,
          body: JSON.stringify({ profesionalId }),
        })
      } catch (error) {
        const desenlace = clasificarFallo(error)
        if (desenlace === 'reintentar') {
          senal('peticion-caida')
          return dejarCierreEnCola(turno, tipo)
        }
        if (desenlace === 'fallo-del-servidor') return dejarCierreEnCola(turno, tipo, true)
        if (desenlace !== 'enviado') throw error
      }
      toast[tipo === 'atendido' ? 'success' : 'warning'](
        tipo === 'atendido' ? 'Atencion finalizada' : 'Paciente ausente',
        turno.nombrePaciente ?? turno.codigo,
      )
      setTurnoActual(null)
    })
  }

  /**
   * "Si vino" / "No vino" sobre un "Sin confirmar" (ver
   * `lib/turnos/reglas-confirmacion-cierre.ts`). No se encola sin red: no
   * cierra a nadie abierto, y el doctor lo puede confirmar cuando vuelva.
   */
  const confirmarCierre = (item: ItemAgendaProfesional, resultado: EstadoDeCierre) =>
    ejecutar('confirmar_cierre', async () => {
      await pedir(`/api/consultorio/turnos/${item.turnoId}/confirmar-cierre`, {
        method: 'POST',
        ...SIN_LOGIN,
        body: JSON.stringify({ resultado, profesionalId }),
      })
      if (resultado === 'ATENDIDO') toast.success('Quedó como atendido', item.nombrePaciente)
      else toast.warning('Quedó como no se presentó', item.nombrePaciente)
    })

  /** Lo que hace cada boton del panel de una fila. Una accion nueva es una linea aqui. */
  const alElegirEnLaFila = (accion: AccionDeLaFila, item: ItemAgendaProfesional) => {
    const hacer: Record<AccionDeLaFila, () => unknown> = {
      llamar: () => llamarDeLaFila(item),
      volver_a_llamar: () => setPorRellamar(item),
      confirmar_atendido: () => confirmarCierre(item, 'ATENDIDO'),
      confirmar_ausente: () => confirmarCierre(item, 'AUSENTE'),
    }
    void hacer[accion]()
  }

  const resumen = resumenDelDia(agenda)
  // El documento del paciente en atencion sale de su cita en la agenda de hoy.
  const documentoActual = turnoMostrado
    ? (agenda.find((item) => item.turnoId === turnoMostrado.id)?.documentoPaciente ?? null)
    : null
  // Sin consultorio asignado, sin pacientes en espera o sin red no hay a quien
  // llamar: el boton se apaga en vez de dejar que el doctor reciba un error.
  // Consultorio o servicio fuera de uso: ni llamar ni repetir (el servidor
  // tambien lo rechaza). Atendido y Ausente siguen, para cerrar al que esta.
  const llamarPermitido = llamadosHabilitados && !fueraDeUso
  const puedeLlamar = Boolean(moduloId) && pendientes.length > 0 && llamarPermitido
  // Los pendientes de enviar, nombrados como el medico los ve en su agenda.
  const cierresEnEspera = (colaDeCierres?.cierres ?? []).map((cierre) => ({
    turnoId: cierre.turnoId,
    tipo: cierre.tipo,
    codigo: cierre.codigo,
    paciente: salaConNombres
      ? (agenda.find((item) => item.turnoId === cierre.turnoId)?.nombrePaciente ?? cierre.codigo)
      : cierre.codigo,
  }))

  // Saliendo hacia el PIN: la pantalla queda en blanco, sin pacientes ni avisos.
  if (saliendo) return <main className="min-h-screen bg-[var(--turnos-bg)]" />

  if (cargando) {
    return (
      <main className="grid min-h-screen place-items-center bg-[var(--turnos-bg)] px-6">
        <p className="animate-pulse text-sm font-semibold text-slate-500 motion-reduce:animate-none">
          Cargando tu consultorio...
        </p>
      </main>
    )
  }

  if (tokenInvalido) {
    return (
      <AvisoAPantallaCompleta
        tono="rojo"
        titulo="Tu sesion se cerro"
        descripcion="Se cambio o desactivo tu PIN, entraste con el en otro equipo o se pulso Cambiar de medico. Vuelve a entrar con tu PIN."
      >
        <ComprobarDeNuevo comprobando={comprobando} alComprobar={() => void comprobarAhora()} />
        <a
          href="/medico"
          className="mt-3 inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-brand-800 transition hover:bg-slate-50"
        >
          Entrar con mi PIN
        </a>
      </AvisoAPantallaCompleta>
    )
  }

  if (doctorCambiado) {
    return <AvisoDeCambioDeDoctor cambio={doctorCambiado} alContinuar={() => setDoctorCambiado(null)} />
  }

  // Sin datos y sin rechazo del servidor: el enlace sirve, lo que fallo fue la
  // conexion. Se sigue reintentando solo.
  if (!profesional) {
    return (
      <AvisoAPantallaCompleta
        tono="ambar"
        titulo="Sin conexion con el servidor"
        descripcion="No se pudieron cargar tus pacientes. Tu enlace sigue siendo valido: en cuanto vuelva la conexion se carga solo, no hace falta que recargues."
      />
    )
  }

  return (
    <main className="min-h-screen bg-[var(--turnos-bg)]">
      <EncabezadoConsultorio
        doctor={profesional.nombre}
        especialidad={rotuloDeLoQueAtiende(atiende)}
        consultorio={consultorio ? rotuloDeConsultorio(consultorio) : null}
        conexion={conexion}
        alCambiarDeMedico={entradaConPin ? salirDelEquipo : undefined}
      />

      <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6 sm:py-7">
        <AvisoSinRed
          sinRed={red.sinRed}
          desde={red.desde === null ? null : horaCorta(new Date(red.desde).toISOString())}
          cierres={cierresEnEspera}
        />
        {red.sinRed ? null : (
          <AvisoDeCierresPendientes
            cierres={cierresEnEspera}
            enviando={cierres.enviando}
            alReintentar={() => void cierres.enviarAhora()}
          />
        )}

        {minutosDelEnlace !== null ? (
          <Aviso tono="ambar" icono="alerta">
            Tu enlace de acceso vence en {minutosDelEnlace} {minutosDelEnlace === 1 ? 'minuto' : 'minutos'}. Pide a
            sistemas o a admisiones uno nuevo para no quedarte sin pantalla a media consulta.
          </Aviso>
        ) : null}

        {fueraDeUso ? (
          <Aviso tono="rojo" icono="alerta">
            {fueraDeUso}
          </Aviso>
        ) : null}

        {!moduloId ? (
          <Aviso tono="rojo" icono="alerta">
            No tienes consultorio asignado en la agenda, asi que todavia no puedes llamar pacientes. Pide en admisiones
            o en sistemas que te lo asignen: es el que ve el paciente en la pantalla de la sala.
          </Aviso>
        ) : null}

        {/*
          Sin esto, un doctor con citas programadas pero sin nadie EN_ESPERA
          ve el boton apagado y cree que el sistema esta roto. El aviso explica
          que falta el paso de admisiones (registrar la llegada).
        */}
        {!turnoMostrado && pendientes.length === 0 && resumen.sinLlegar > 0 ? (
          <Aviso tono="azul" icono="info">
            Tienes {resumen.sinLlegar} {resumen.sinLlegar === 1 ? 'paciente' : 'pacientes'} en agenda para hoy;{' '}
            {resumen.sinLlegar === 1 ? 'aparecera' : 'apareceran'} para llamar cuando{' '}
            {resumen.sinLlegar === 1 ? 'registre' : 'registren'} su llegada en admisiones.
          </Aviso>
        ) : null}

        <TarjetaPaciente
          turno={turnoMostrado}
          sinCodigo={salaConNombres}
          documento={documentoActual}
          especialidad={servicio?.nombre ?? null}
          atiende={atiende}
          consultorio={consultorio ? rotuloDeConsultorio(consultorio) : null}
          enEspera={pendientes.length}
        />

        <BotonesDeAtencion
          accion={accion}
          hayPaciente={Boolean(turnoMostrado)}
          puedeLlamar={puedeLlamar}
          puedeRepetir={llamarPermitido}
          enEspera={pendientes.length}
          alLlamar={llamarSiguiente}
          alAtender={() => cerrarTurno('atendido')}
          alRepetir={repetirLlamado}
          alAusente={() => cerrarTurno('ausente')}
        />

        <AgendaDeHoy
          agenda={agenda}
          resumen={resumen}
          turnoActualId={turnoMostrado?.id ?? null}
          sinCodigo={salaConNombres}
          acciones={{ puedeLlamar: llamarPermitido && Boolean(moduloId), ocupado: accion !== null, alElegir: alElegirEnLaFila }}
        />
      </div>

      <ConfirmarAntesDeHora
        confirmacion={porConfirmar?.confirmacion ?? null}
        cargando={accion === 'llamar'}
        alEsperar={() => setPorConfirmar(null)}
        alLlamarIgual={() => void llamarIgual()}
      />

      <ConfirmarRellamado
        item={porRellamar}
        hayPacienteEnAtencion={turnoActual !== null}
        cargando={accion === 'volver_a_llamar'}
        alCerrar={() => setPorRellamar(null)}
        alConfirmar={volverALlamar}
      />
    </main>
  )
}
