import type { EstadoDeCierre } from './reglas-cierre'
import type { MedicoParecido } from './pin-parecido'
import type { RedHospitalRegistrada } from './redes-hospital'
import type { AsignacionTemporalConsultorio, NuevaAsignacionTemporal, TemporalCancelada } from './consultorio-temporal'
import type {
  PinProfesional,
  AccionSobreTurno,
  ActividadCatalogo,
  AccesoProfesional,
  CambioDeProfesional,
  Cita,
  LlamadoHecho,
  ComprobanteLlegada,
  ConfiguracionGuardada,
  ConfiguracionSistema,
  EstadisticasDia,
  EstadoPantalla,
  FiltroCitas,
  FiltroHistorico,
  FiltroTurnoAbierto,
  PeticionDeLlamado,
  PeticionDeRellamado,
  RellamadoHecho,
  HorarioDia,
  ItemAgendaProfesional,
  Jornada,
  JornadaDelDia,
  LlegadaRegistrada,
  Modulo,
  Profesional,
  Servicio,
  Turno,
} from './types'

/**
 * Contrato de acceso a datos del sistema de turnos.
 *
 * La interfaz de usuario y los servicios de dominio SIEMPRE hablan con este
 * contrato, nunca directamente con una base de datos ni con una API concreta.
 * Esto permite cambiar la fuente de datos sin reescribir la aplicacion.
 *
 * Implementaciones:
 *   - En memoria (actual, temporal, para desarrollo sin persistencia).
 *   - API del hospital -> `lib/hospital`  [PENDIENTE DE CONFIRMACION]
 *
 * NOTA: los metodos reflejan las operaciones funcionales del flujo acordado
 * (citas -> llegada -> turno -> llamado -> cierre). NO representan endpoints
 * reales del hospital: esos aun no se conocen.
 */
/** Lo que el medico dice de un paciente que quedo "Sin confirmar". */
export interface ConfirmacionDeCierre {
  turnoId: string
  resultado: EstadoDeCierre
  /** El medico de la pantalla: solo confirma a sus pacientes, y queda como quien cerro. */
  profesionalId: string
}

export interface TurnoRepository {
  // --- Catalogos (administracion, secciones 15 y 16) ---
  /**
   * Servicios y modulos. Por defecto solo los ACTIVOS, que es lo que consumen
   * la pantalla, la agenda y el llamado. La administracion pide tambien los
   * inactivos, que es la unica forma de volver a activarlos.
   */
  listarServicios(incluirInactivos?: boolean): Promise<Servicio[]>
  listarModulos(servicioId?: string, incluirInactivos?: boolean): Promise<Modulo[]>
  /**
   * Profesionales. Por defecto solo los activos, que es lo que necesitan la
   * agenda y el llamado; la administracion pide tambien los inactivos para
   * poder volver a activarlos.
   */
  listarProfesionales(servicioId?: string, incluirInactivos?: boolean): Promise<Profesional[]>
  /**
   * Todos los medicos (tambien los inactivos) con el consultorio en el que
   * atienden ESE dia: el temporal si tienen uno (ver `consultorio-temporal.ts`),
   * si no el habitual. Copias: la ficha no cambia.
   */
  listarProfesionalesDelDia(fecha: string): Promise<Profesional[]>
  /** Profesional asociado a una cuenta del sistema, si la tiene. */
  profesionalDeUsuario(usuarioId: string): Promise<Profesional | null>

  // --- Admisiones: de la cita al turno ---
  // --- Agenda de citas ---
  // TEMPORAL: en produccion las citas las trae la API del hospital. Estos
  // metodos permiten cargarlas a mano durante el demo.
  listarCitas(filtro?: FiltroCitas): Promise<Cita[]>
  /**
   * Citas no canceladas de cada medico entre dos dias (AAAA-MM-DD, inclusive):
   * medicoId -> cuantas. El que no aparece no tiene. Lo usa el cambio de
   * consultorio: solo ocupa la puerta el medico que ese plazo atiende.
   */
  contarCitasPorProfesional(rango: { desde: string; hasta: string }): Promise<Record<string, number>>
  crearCita(datos: {
    documentoPaciente: string
    nombrePaciente: string
    profesionalId: string
    horaCita: string
    usuarioId?: string
  }): Promise<Cita>
  /**
   * Cancela una cita dejando constancia de quien y por que. Los dos datos son
   * lo que permite responderle despues al paciente que viene a reclamar.
   */
  cancelarCita(citaId: string, datos?: { usuarioId?: string; motivo?: string }): Promise<Cita>
  /**
   * Mueve una cita de hora (y opcionalmente de doctor) conservando el mismo
   * registro, con su historial de cuantas veces se ha movido.
   *
   * Es distinto de cancelar y volver a crear: asi quedaban dos citas sueltas
   * sin nada que dijera que son el mismo paciente reubicado. La hora nueva pasa
   * por las mismas reglas de la parrilla que una cita nueva.
   */
  reprogramarCita(
    citaId: string,
    datos: { horaCita: string; profesionalId?: string; motivo?: string; usuarioId?: string },
  ): Promise<Cita>
  /**
   * Pasa la cita (y su turno, si el paciente espera sin haber sido llamado) a
   * otro profesional que atienda, conservando la hora (ver
   * `cambio-de-profesional.ts`). Devuelve la cita como queda.
   */
  cambiarProfesionalDeCita(citaId: string, datos: CambioDeProfesional): Promise<Cita>
  /**
   * El horario de un dia: la parrilla de jornada de la mañana y jornada de la
   * tarde, con una columna por doctor y una fila por franja.
   *
   * Es la vista con la que se trabaja la agenda (ver `HorarioDia` en
   * `types.ts`). Se arma en el servidor porque depende de la configuracion y
   * de la jornada de cada doctor, que son reglas del dominio.
   */
  horarioDelDia(fecha: string): Promise<HorarioDia>

  /**
   * Que trabajo cada doctor UN DIA concreto, deducido de sus citas de ese dia.
   *
   * Es la trazabilidad de jornadas: el mismo medico hace el lunes completo, el
   * martes solo la mañana y el miercoles no viene, y con un solo campo en su
   * ficha eso no se puede ni ver ni consultar hacia atras. Aqui se responde
   * por dia, para cualquier dia que ya este cargado.
   *
   * Solo devuelve a los doctores que ese dia TIENEN citas. El que no aparece
   * no trabajo: ver `JornadaDelDia` en `types.ts`.
   */
  jornadasDelDia(fecha: string): Promise<JornadaDelDia[]>

  /**
   * Que servicios y que consultorios atendieron UN DIA concreto.
   *
   * La misma idea que `jornadasDelDia`, para el resto del catalogo: el campo
   * `activo` dice que algo existe en el hospital, no que hoy este funcionando,
   * y las pantallas de administracion necesitan poder distinguirlo para
   * cualquier dia, no solo para hoy.
   */
  actividadDelCatalogo(fecha: string): Promise<ActividadCatalogo>

  /**
   * TEMPORAL (solo pruebas): borra las citas y los turnos de hoy para que el
   * panel de simulacion de carga pueda arrancar de cero. Sin esto, las citas
   * ya usadas quedan como PRESENTADO/ATENDIDA y la siguiente corrida se queda
   * sin pacientes (y ademas topa el maximo de citas por profesional).
   */
  reiniciarDatosDeHoy(): Promise<void>

  /**
   * TEMPORAL (solo pruebas): si HOY no hay citas, pasa a hoy las del ultimo dia
   * que tenga, a la misma hora y como PROGRAMADA. No crea ninguna cita: la
   * simulacion de carga reusa las que ya existen. Devuelve de que dia vinieron
   * y cuantas eran (`desde: null` si no hay ninguna en dias anteriores).
   */
  traerCitasDelUltimoDia(hoy: string, excluirProfesionales?: string[]): Promise<{ desde: string | null; movidas: number }>

  /**
   * TEMPORAL (solo pruebas): borra los consultorios que la simulacion crea
   * para poder mostrar mas consultorios de los que hay (los que empiezan por
   * `prefijo`). Devuelve cuantos borro.
   */
  eliminarConsultoriosDeSimulacion(prefijo: string): Promise<number>

  /**
   * Busca las citas de UN DIA (por defecto hoy) por documento del paciente,
   * para que admisiones registre su llegada. Origen real: API del hospital
   * [PENDIENTE].
   */
  buscarCitasPorDocumento(documento: string, fecha?: string): Promise<Cita[]>
  /**
   * Citas del paciente en otros dias, solo para informarle cuando le toca. No
   * se les registra la llegada.
   */
  otrasCitasDelPaciente(documento: string, fecha?: string): Promise<Cita[]>
  /**
   * Registra que el paciente llego: la cita pasa a PRESENTADO y se genera su
   * turno EN_ESPERA en la fila del profesional correspondiente.
   *
   * IDEMPOTENTE. Si la cita ya registro su llegada hoy, devuelve el turno que
   * genero (`yaRegistrada: true`) en vez de fallar: con la red lenta la
   * respuesta de la primera vez se pierde, y sin esto admisiones nunca veia el
   * comprobante que tiene que dictarle al paciente. Dos registros simultaneos
   * de la misma cita generan un solo turno.
   */
  registrarLlegada(citaId: string): Promise<LlegadaRegistrada>
  /**
   * Turno, consultorio y doctor de un turno ya generado, para que admisiones
   * se lo dicte al paciente. Ver `ComprobanteLlegada`.
   */
  comprobanteDeLlegada(turnoId: string): Promise<ComprobanteLlegada>
  /** Turnos sin cita, para los servicios de ventanilla (fila compartida). */
  generarTurnoDeVentanilla(servicioId: string): Promise<Turno>
  /**
   * Agenda completa de un profesional para un dia (formato AAAA-MM-DD): TODAS
   * sus citas de ese dia, hayan generado turno o no. A diferencia de
   * `listarPendientes` (solo EN_ESPERA), esto le permite al doctor ver por
   * que un paciente todavia no aparece para llamar: porque no ha registrado
   * su llegada en admisiones.
   */
  agendaProfesional(profesionalId: string, fecha: string): Promise<ItemAgendaProfesional[]>

  // --- Operacion (secciones 9, 12 y 13) ---
  /**
   * Turnos en espera. Se filtra por servicio (fila compartida) o por
   * profesional (cada doctor ve solo los suyos).
   */
  listarPendientes(filtro: { servicioId?: string; profesionalId?: string }): Promise<Turno[]>
  /**
   * Si el turno pertenece a ese profesional. Es lo que impide que un doctor
   * cierre el turno de otro cambiando el id en la URL de su enlace.
   */
  turnoEsDelProfesional(turnoId: string, profesionalId: string): Promise<boolean>
  /**
   * Si el turno es de una fila COMPARTIDA y lo llamo ese funcionario. Es lo que
   * impide que una cuenta con la seccion del operador cierre o repita, por id,
   * el turno de un doctor o el de otra ventanilla.
   */
  turnoEsDeLaVentanilla(turnoId: string, funcionarioId: string): Promise<boolean>
  /**
   * El turno abierto (LLAMADO o EN_ATENCION) de ese dia que cumple el filtro,
   * el ultimo llamado si hubiera varios, o null.
   *
   * Con `profesionalId` es el paciente que el doctor tiene al frente; con
   * `moduloId` + `funcionarioId`, el de esa ventanilla. Es lo que deja a la
   * pantalla recuperarlo si se perdio la respuesta del llamado o se recargo la
   * pagina, en vez de que el siguiente llamado lo cierre solo.
   */
  turnoAbierto(filtro: FiltroTurnoAbierto, fecha: string): Promise<Turno | null>
  /**
   * Llama el siguiente turno y lo asigna a un modulo (seccion 9), cerrando el
   * anterior de quien llama (ver `alcanceDelLlamado`).
   *
   * `turnoAbiertoEsperado` es el turno que la pantalla cree tener abierto (null
   * si ninguno). Si el real es otro, lanza `ConflictoDeTurno` (409) con el real
   * y no toca nada: es el doble clic o el reintento tras una respuesta perdida.
   * El modulo ocupado por otra persona tambien es 409. Una ventanilla solo
   * puede llamar filas compartidas desde un modulo compatible.
   *
   * Reclamar, cerrar el anterior y marcar el llamado van en una sola operacion
   * atomica; el aviso a la pantalla se publica despues, y si falla no deshace
   * el llamado.
   */
  llamarSiguiente(params: PeticionDeLlamado): Promise<Turno | null>
  /**
   * Lo mismo que `llamarSiguiente`, diciendo si ya estaba aplicado (doble toque
   * sobre la fila): quien llama no lo vuelve a auditar ni a anunciar.
   */
  llamar(params: PeticionDeLlamado): Promise<LlamadoHecho | null>
  /**
   * Repite el llamado, incrementando el contador (seccion 12).
   *
   * `vecesLlamadoVisto` es el conteo que tenia la pantalla: si el servidor ya
   * va por delante, la repeticion ya se hizo y no vuelve a sonar.
   */
  repetirLlamado(turnoId: string, opciones?: { vecesLlamadoVisto?: number }): Promise<AccionSobreTurno>
  /**
   * "Volver a llamar" a un paciente de HOY del doctor que no respondio (ver
   * `reglas-recuperacion.ts`): reabre EL MISMO turno como LLAMADO en el
   * consultorio del doctor, sin crear cita ni turno.
   *
   * Cierra el turno abierto del doctor exactamente como `llamarSiguiente`
   * (validado contra `turnoAbiertoEsperado`: si no coincide, 409 sin tocar
   * nada). Si el turno ya es el abierto, responde `yaAplicada`. Un ATENDIDO
   * cerrado a mano o un EN_ESPERA se rechazan. Serializado con los llamados del
   * mismo doctor; la pantalla lo recibe como un llamado (`turno.llamado`).
   */
  llamarPaciente(params: PeticionDeRellamado): Promise<RellamadoHecho>
  /**
   * Cierra el turno. `cerradoPor` es quien lo cierra (usuario del sistema, o el
   * id del profesional cuando entra por su enlace): sin el no se podia
   * responder quien dio por atendido o por ausente a un paciente.
   *
   * Condicionado al estado e idempotente: si ya esta en el estado pedido,
   * responde `yaAplicada`; si se cerro de otra forma, `ConflictoDeTurno`. El
   * turno y su cita cambian en la misma operacion atomica.
   */
  marcarAtendido(turnoId: string, cerradoPor?: string): Promise<AccionSobreTurno>
  marcarAusente(turnoId: string, cerradoPor?: string): Promise<AccionSobreTurno>
  /**
   * Los turnos LLAMADO / EN_ATENCION desde ese dia (AAAA-MM-DD, Colombia)
   * hasta hoy. Consulta liviana para el barrido de fin de jornada: son pocos.
   */
  turnosAbiertosDesde(fecha: string): Promise<Turno[]>
  /**
   * Cierra el turno como "Sin confirmar" por fin de jornada (ATENDIDO
   * automatico, ver `esCierrePorFinDeJornada`) SOLO si sigue abierto, y avisa
   * `modulo.liberado` como cualquier cierre. `null` si ya no estaba abierto:
   * un cierre a mano que llego antes manda.
   */
  cerrarPorFinDeJornada(turnoId: string): Promise<Turno | null>
  /**
   * Confirma un "Sin confirmar": el ATENDIDO automatico de hoy de ese medico
   * pasa a ATENDIDO a mano o a AUSENTE, con sus mismas horas de cierre (ver
   * `reglas-confirmacion-cierre.ts`). Idempotente (`yaAplicada`); lo que ya no
   * esta sin confirmar es `ConflictoDeTurno`. Al corregir devuelve
   * `corrigioCierreAutomatico` para que la ruta avise a la fila.
   */
  confirmarCierreAutomatico(params: ConfirmacionDeCierre): Promise<AccionSobreTurno>

  // --- Pantalla de la sala de espera (seccion 10) ---
  /**
   * Estado completo de la pantalla: una casilla por consultorio o ventanilla
   * activa, con el turno que esta atendiendo, mas la configuracion con la que
   * se pinta y se suena. Ya viene enmascarado, porque la pantalla no tiene
   * sesion.
   */
  estadoPantalla(): Promise<EstadoPantalla>

  // --- Historico / estadisticas (secciones 18 y 19) ---
  historico(filtro: FiltroHistorico): Promise<Turno[]>
  estadisticas(fecha: string): Promise<EstadisticasDia>

  // --- Administracion de catalogos (secciones 6.1 y 15) ---
  crearServicio(datos: Omit<Servicio, 'id'>): Promise<Servicio>
  actualizarServicio(id: string, datos: Partial<Omit<Servicio, 'id'>>): Promise<Servicio>
  /**
   * Borra un servicio del catalogo.
   *
   * Solo se puede borrar un servicio que no haya llegado a operar: si tiene
   * turnos, citas o profesionales, se rechaza y el camino es desactivarlo.
   * Borrarlo dejaria el historico apuntando a un servicio inexistente, que es
   * justo lo que el requerimiento (seccion 18) no permite perder.
   */
  eliminarServicio(id: string): Promise<void>
  crearModulo(datos: Omit<Modulo, 'id'>): Promise<Modulo>
  actualizarModulo(id: string, datos: Partial<Omit<Modulo, 'id'>>): Promise<Modulo>
  /**
   * Alta de un doctor en el catalogo. Mientras no exista la API del hospital,
   * los profesionales se cargan a mano desde administracion.
   */
  crearProfesional(datos: {
    nombre: string
    servicioId: string
    jornada: Jornada
    /** "Siempre dia completo": con el, la jornada queda COMPLETA. */
    jornadaFija?: boolean
    moduloId?: string | null
  }): Promise<Profesional>
  actualizarProfesional(
    id: string,
    datos: Partial<{
      nombre: string
      servicioId: string
      jornada: Jornada
      moduloId: string | null
      /** Sin indicar: queda fijo si se cambio el consultorio (ver `consultorioFijoTrasEditar`). */
      consultorioFijo: boolean
      /** Activarlo deja la jornada en COMPLETA; mientras siga, no se le cambia. */
      jornadaFija: boolean
      activo: boolean
    }>,
  ): Promise<Profesional>

  // --- Parametros generales (secciones 6.1 y 11) ---
  configuracion(): Promise<ConfiguracionGuardada>
  /**
   * Guarda los parametros generales.
   *
   * `visto` es la marca `actualizadoEn` que tenia la configuracion cuando el
   * administrador abrio la pantalla. Si ya no coincide, alguien guardo en
   * medio y la escritura se rechaza en vez de revertirle el cambio al otro.
   * Es opcional para los usos sin pantalla (siembra, scripts), que no compiten
   * con nadie.
   */
  guardarConfiguracion(
    datos: Partial<ConfiguracionSistema>,
    opciones?: { visto?: string },
  ): Promise<ConfiguracionGuardada>

  /**
   * Las redes publicas del hospital registradas por el administrador (ver
   * `redes-hospital.ts`). Van aparte de `configuracion()` a proposito: esa la
   * lee tambien el televisor, y la IP del hospital no tiene por que salir en
   * una pantalla publica. Guardarlas tampoco mueve la marca `actualizadoEn`,
   * para no invalidar la pantalla de Ajustes que el administrador tiene abierta.
   */
  redesHospital(): Promise<RedHospitalRegistrada[]>
  guardarRedesHospital(redes: RedHospitalRegistrada[]): Promise<RedHospitalRegistrada[]>

  // --- Acceso temporal de profesionales (enlace de 24h, sin usuario/clave) ---
  /**
   * Genera un enlace nuevo para el profesional, vigente por `duracionMinutos`
   * desde ahora (el hospital tiene turnos de manana, tarde y noche: la
   * vigencia la elige el administrador, no es fija). Revoca cualquier acceso
   * vigente que tuviera: un doctor, un enlace activo a la vez, y la copia
   * cifrada del anterior se borra en la misma operacion.
   *
   * Lo que valida la entrada sigue siendo el hash. Ademas se guarda una copia
   * CIFRADA del token para poder volver a mostrarlo mientras esta vigente (ver
   * `tokenVigenteDeProfesional`).
   */
  crearAccesoProfesional(
    profesionalId: string,
    duracionMinutos: number,
  ): Promise<{ acceso: AccesoProfesional; token: string }>
  /**
   * Valida el token del enlace. Devuelve null si no existe, ya vencio o fue
   * revocado. Si es valido, registra `ultimoUsoEn`.
   */
  validarAccesoProfesional(token: string): Promise<Profesional | null>
  /**
   * Cuando vence el enlace de este token (ISO), o `null` si no existe o fue
   * revocado. Solo lee: no apunta uso ni limpia nada.
   */
  expiracionDelAcceso(token: string): Promise<string | null>
  /**
   * El token EN CLARO del enlace vigente de un doctor, o `null` si no tiene
   * ninguno vivo (o si su copia cifrada ya no se puede leer).
   *
   * EXISTE PARA NO TENER QUE REGENERAR. En el mostrador se pierde el mensaje
   * con el enlace, o lo genero otro equipo, y hasta ahora la unica salida era
   * crear uno nuevo: eso revoca el anterior y expulsa al doctor que en ese
   * momento esta llamando pacientes.
   *
   * NUNCA devuelve el token de un acceso revocado o vencido, y de paso limpia
   * la copia cifrada del que encuentre vencido: la tabla no tiene por que
   * seguir guardando una llave que ya no abre nada.
   */
  tokenVigenteDeProfesional(profesionalId: string): Promise<string | null>
  listarAccesosProfesional(): Promise<AccesoProfesional[]>
  /** Revoca el acceso y borra su copia cifrada: deja de poder mostrarse. */
  revocarAccesoProfesional(id: string): Promise<AccesoProfesional>

  // --- Sesion del medico que entra con su PIN (ver `lib/consultorio/sesion-pin.ts`) ---

  /**
   * Abre la sesion del medico, SIN VENCIMIENTO (`expiraEn` es
   * `ACCESO_SIN_VENCIMIENTO`). Como `crearAccesoProfesional`, revoca cualquier
   * otra que tuviera abierta: una sesion por medico, entrar en otro equipo
   * saca al anterior.
   */
  abrirSesionDeMedico(profesionalId: string): Promise<{ token: string }>
  /**
   * "Cambiar de medico": revoca la sesion de ese token. Devuelve de que medico
   * era (para cortar sus canales en vivo), o null si ya no valia.
   */
  cerrarSesionDeMedico(token: string): Promise<string | null>
  /**
   * La ultima vez que el medico de esa sesion hizo algo (ISO), o null si no
   * hay registro. Respaldo de la memoria para el cierre por 3 h sin uso (ver
   * `lib/consultorio/actividad-del-medico.ts`).
   */
  ultimaActividadDeMedico(token: string): Promise<string | null>
  apuntarActividadDeMedico(token: string, cuando: Date): Promise<void>

  // --- PIN de los medicos (ver `lib/turnos/reglas-pin.ts`) ---

  /** Los PIN de todos los medicos que tienen uno, descifrados para el administrador. */
  listarPines(): Promise<PinProfesional[]>
  /**
   * Le sortea un PIN nuevo al medico (unico entre todos) y lo deja activo. Si
   * ya tenia uno, el anterior deja de servir en el acto Y SE CIERRAN LAS
   * SESIONES que el medico tenga abiertas: quien entro con el PIN viejo no
   * sigue dentro.
   */
  asignarPin(profesionalId: string): Promise<{ pin: string }>
  /**
   * Le pone al medico el PIN que escribio el administrador y lo deja activo,
   * con las mismas consecuencias que `asignarPin`. Rechaza (error de negocio)
   * el PIN que no pasa `motivoQueImpideElegirPin` o que ya tiene otro medico.
   */
  escribirPin(profesionalId: string, pin: string): Promise<void>
  /** Desactivarlo cierra en el acto las sesiones abiertas del medico; activarlo no abre ninguna. */
  cambiarEstadoPin(profesionalId: string, activo: boolean): Promise<PinProfesional>
  /** Borrarlo cierra en el acto las sesiones abiertas del medico. */
  eliminarPin(profesionalId: string): Promise<void>
  /** El medico de ese PIN, o null si no existe, esta desactivado o el medico esta dado de baja. */
  profesionalPorPin(pin: string): Promise<Profesional | null>
  /**
   * El UNICO medico activo con PIN activo PARECIDO al intento (una cifra
   * distinta o dos vecinas cambiadas, ver `lib/turnos/pin-parecido.ts`), o
   * null si no hay ninguno, si hay varios o si el intento es un PIN de
   * demostracion. Para el panel de equipos bloqueados: es una pista, no una
   * prueba. Los PIN descifrados no salen del repositorio: solo id y nombre.
   */
  medicoConPinParecido(pin: string): Promise<MedicoParecido | null>

  // --- Consultorio temporal (ver `consultorio-temporal.ts`) ---

  /** Las asignaciones sin cancelar que tocan algun dia entre `desde` y `hasta`, inclusive. */
  listarAsignacionesConsultorio(rango: { desde: string; hasta: string }): Promise<AsignacionTemporalConsultorio[]>
  /**
   * Guarda todas o ninguna (el intercambio son dos). No valida choques: eso ya
   * lo decidio `planearAsignacion`. Si rechaza un medico o un consultorio que
   * no existen. El aviso en vivo lo da la ruta (ver `lib/realtime/avisos.ts`).
   */
  crearAsignacionesConsultorio(nuevas: readonly NuevaAsignacionTemporal[], usuarioId: string): Promise<AsignacionTemporalConsultorio[]>
  /**
   * El medico vuelve a su consultorio habitual de `hoy` en adelante (ver
   * `decidirCancelacionTemporal`). Cancelar dos veces no falla: la segunda
   * devuelve `cambio: 'ninguno'` y no hay nada que auditar.
   */
  cancelarAsignacionConsultorio(id: string, usuarioId: string, hoy: string): Promise<TemporalCancelada>
  /**
   * "Definitivo" (ver `cambiar-consultorio-habitual.ts`): todo o nada. Los
   * habituales nuevos y las cancelaciones elegidas se guardan juntos o no se
   * guarda ninguno.
   */
  cambiarHabituales(pedido: PedidoDeHabituales): Promise<HabitualesCambiados>
}

export interface CambioDeHabitual {
  profesionalId: string
  moduloId: string
}

export interface PedidoDeHabituales {
  /**
   * Se evalua DENTRO de la operacion, con los medicos activos leidos en ella:
   * asi otro cambio no se cuela entre la comprobacion del choque y la
   * escritura. Puede lanzar (choque o error de negocio) y no se guarda nada.
   */
  planear: (profesionales: readonly Profesional[]) => readonly CambioDeHabitual[]
  /** Los temporales que el administrador eligio cancelar. */
  cancelar: readonly string[]
  usuarioId: string
  hoy: string
}

/** La ficha de antes y la de despues de cada medico movido, para la auditoria. */
export interface FichaCambiada {
  antes: Profesional
  despues: Profesional
}

export interface HabitualesCambiados {
  fichas: FichaCambiada[]
  temporales: TemporalCancelada[]
}

/**
 * Rango permitido para la vigencia del enlace temporal del profesional (RF
 * pendiente, confirmado por el hospital). El minimo evita enlaces
 * inservibles por error de dedo; el maximo evita dejar una llave viva
 * indefinidamente, que es el riesgo real de este mecanismo.
 *
 * Viven en el contrato y no en una implementacion porque son la REGLA, no un
 * detalle de donde se guarden los accesos: las dos implementaciones tienen que
 * rechazar exactamente las mismas vigencias.
 */
export const MINUTOS_ACCESO_MINIMO = 15

/**
 * El `expiraEn` de una sesion de medico que no vence por tiempo (ver
 * `abrirSesionDeMedico`). Una fecha y no `null` para no tocar la tabla: la
 * columna es obligatoria, y asi todas las comprobaciones de vencimiento siguen
 * valiendo sin un caso aparte.
 */
export const ACCESO_SIN_VENCIMIENTO = '9999-12-31T23:59:59.000Z'

/**
 * Cada cuanto se apunta el `ultimoUsoEn` de un enlace de consultorio.
 *
 * Se escribia en cada peticion del doctor, y su pantalla recarga con cada
 * evento del hospital: una escritura en la base por recarga y por consultorio
 * para un dato que la pantalla de enlaces muestra con precision de minutos.
 * Las dos implementaciones espacian igual.
 */
export const MS_ENTRE_APUNTES_DE_USO = 5 * 60 * 1000
export const MINUTOS_ACCESO_MAXIMO = 72 * 60
