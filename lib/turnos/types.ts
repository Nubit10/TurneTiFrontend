/**
 * Tipos de dominio del Sistema de Gestion y Llamado de Turnos.
 *
 * Estos tipos representan NUESTRAS necesidades funcionales, no la estructura de
 * ninguna API externa. Cuando el hospital comparta su API, el adaptador en
 * `lib/hospital` traducira entre estos tipos y el formato real de esa API.
 *
 * Fuente: "Documento de Requerimientos del Sistema - Sistema de Gestion y
 * Llamado de Turnos, ESE Hospital San Rafael de Chinu, v1.0" mas las
 * precisiones del hospital sobre el flujo real (ver `flujo` mas abajo).
 *
 * FLUJO REAL (confirmado por el hospital, no esta en el documento v1.0):
 *   1. La API del hospital entrega las CITAS del dia (paciente, profesional,
 *      servicio, hora).
 *   2. El paciente llega y admisiones lo busca por documento y registra su
 *      llegada. La cita pasa a PRESENTADO.
 *   3. Solo las citas PRESENTADO generan un TURNO en espera.
 *   4. El profesional (doctor) ve unicamente sus turnos del dia y pulsa
 *      "siguiente" cuando se desocupa.
 *   5. El llamado se refleja en la pantalla de la sala de espera y se anuncia
 *      por audio.
 *
 * Los servicios de ventanilla (admisiones, facturacion, SIAU) no tienen cita:
 * su fila es compartida, como en el documento original. Por eso `Servicio`
 * lleva `modoFila`.
 */
import type { Abreviatura, ColumnaCartelera } from './columnas-cartelera'
import type { VozDelLlamado } from './voz-del-llamado'

/**
 * Estados del turno (requerimiento seccion 8).
 *
 * La lista es un valor, no solo un tipo, para que la validacion de las rutas
 * (`z.enum`) salga de aqui: un estado nuevo entra en todos lados a la vez en
 * vez de rechazarse con un 400 donde nadie se acordo de añadirlo.
 */
export const ESTADOS_TURNO = ['EN_ESPERA', 'LLAMADO', 'EN_ATENCION', 'ATENDIDO', 'AUSENTE', 'CANCELADO'] as const

export type EstadoTurno = (typeof ESTADOS_TURNO)[number]

/** Prioridad de atencion (requerimiento seccion 14). Reglas a definir luego. */
export type PrioridadTurno = 'NORMAL' | 'PRIORITARIO'

/**
 * Como se forma la fila de un servicio.
 *
 * - `COMPARTIDA`: una sola fila por orden de llegada; la toma cualquier
 *   ventanilla libre (admisiones, facturacion, SIAU, autorizaciones).
 * - `POR_PROFESIONAL`: cada paciente viene con cita asignada a un profesional
 *   y solo ese profesional lo llama (consulta externa, odontologia, pediatria).
 */
export type ModoFila = 'COMPARTIDA' | 'POR_PROFESIONAL'

/** Servicio o area de atencion (ej: Admisiones, Odontologia, Pediatria). */
export interface Servicio {
  id: string
  nombre: string
  /** Prefijo configurable del turno, ej: "O" para Odontologia (RF-002). */
  prefijo: string
  modoFila: ModoFila
  activo: boolean
}

/** Modulo, consultorio o ventanilla de atencion (seccion 15). */
export interface Modulo {
  id: string
  nombre: string
  /** Servicio al que esta asignado el modulo, si aplica. */
  servicioId?: string | null
  activo: boolean
  /**
   * Numero en pantalla puesto a mano; manda sobre el del nombre (ver
   * `numeroEfectivo` en `nombre-consultorio.ts`). La carga nunca lo pisa.
   */
  numero?: number | null
  /** Sala del consultorio (SPEC-43); null = sin sala. */
  salaId?: string | null
}

/**
 * Jornada en la que atiende un profesional (confirmado con el hospital: unos
 * doctores atienden en la mañana y otros en la tarde).
 *
 * De aqui sale en que franjas se le pueden agendar citas: un doctor de mañana
 * no acepta una cita de las 3 p. m. Las horas de cada jornada son las mismas
 * para todo el hospital y las fija el administrador en la configuracion; lo
 * que cambia por doctor es en cual de las dos trabaja.
 */
export type Jornada = 'MANANA' | 'TARDE' | 'COMPLETA'

/** El ultimo llamado de un turno antes de "Volver a llamar" (ver `reglas-recuperacion.ts`). */
export interface LlamadoAnterior {
  moduloId: string | null
  funcionarioId: string | null
  horaLlamado: string | null
}

/**
 * Lo que un doctor trabajo (o va a trabajar) UN DIA concreto.
 *
 * LA JORNADA NO ES UN DATO DEL DOCTOR, ES UN DATO DEL DOCTOR Y EL DIA. En el
 * hospital el mismo medico hace el lunes completo, el martes solo la mañana y
 * el miercoles no viene. Un unico campo en su ficha no puede decir eso: cada
 * carga lo machacaba con el veredicto del ultimo archivo y se perdia el resto.
 *
 * NO SE GUARDA EN NINGUNA TABLA, SE DEDUCE. Las citas de cada dia ya estan
 * guardadas y no se borran: de sus horas sale la jornada de ese dia, hacia
 * atras, para cualquier dia que se haya cargado. Guardarla aparte seria
 * duplicar un dato que ya existe y abrir la puerta a que las dos copias dejen
 * de coincidir, que es exactamente el problema que se esta arreglando.
 */
export interface JornadaDelDia {
  profesionalId: string
  /**
   * Lo que dicen sus citas de ese dia. `null` es "no trabaja": ese dia no
   * tiene ni un paciente, y eso es una respuesta, no un dato que falte.
   */
  jornada: Jornada | null
  /** Cuantos pacientes tiene ese dia. */
  citas: number
  /** Primera y ultima hora con paciente, para poder mirarlo y creerlo. */
  desde: string | null
  hasta: string | null
}

/**
 * Lo que un servicio o un consultorio movio UN DIA concreto.
 *
 * POR QUE HACE FALTA. En el catalogo todo esta "activo", porque ahi entra lo
 * que menciona el reporte del hospital y nada lo vuelve a apagar. "Activo"
 * quiere decir "existe", no "hoy atiende": el hospital puede tener registrados
 * seis servicios y veinte consultorios, y un martes cualquiera trabajar solo
 * odontologia en tres. Esto contesta lo segundo, y se deduce de las citas de
 * ese dia, que es el unico dato que lo sabe.
 */
export interface ActividadDelDia {
  /** Cuantas citas tiene ese dia. Cero no aparece: se responde con ausencia. */
  citas: number
  /** Primera y ultima hora con paciente, para poder mirarlo y creerlo. */
  desde: string
  hasta: string
}

/** Actividad de un dia, por servicio y por consultorio. */
export interface ActividadCatalogo {
  fecha: string
  /** servicioId -> lo que movio. El que no esta, ese dia no atendio. */
  porServicio: Record<string, ActividadDelDia>
  /** moduloId -> lo que movio. El que no esta, ese dia no se uso. */
  porModulo: Record<string, ActividadDelDia>
}

/** Un doctor al que un recalculo le corrigio la jornada habitual. */
export interface AjusteDeJornada {
  nombre: string
  jornada: Jornada
  /** La que tenia antes, para que el registro de actividad diga el cambio entero. */
  anterior: Jornada
  /** En cuantos dias del periodo trabajo. Es lo que sostiene el veredicto. */
  diasTrabajados: number
}

/**
 * Lo que devuelve recalcular las jornadas habituales.
 *
 * Vive aqui y no junto al codigo que lo calcula porque es la forma de una
 * respuesta de la API: lo lee la pantalla de Profesionales, que corre en el
 * navegador y no puede importar nada que toque la base de datos.
 */
export interface ResumenRecalculo {
  desde: string
  hasta: string
  diasMirados: number
  doctoresRevisados: number
  /** Doctores sin ni una cita en el periodo. No se les toca. */
  sinCitas: number
  /** Doctores con "Siempre dia completo": la deduccion no los toca. */
  fijos: number
  ajustes: AjusteDeJornada[]
}

/**
 * Profesional que atiende: medico, odontologo, pediatra.
 *
 * Es distinto del usuario del sistema (`lib/usuarios/types.ts`): un profesional
 * existe en la agenda del hospital aunque todavia no tenga cuenta aqui. Cuando
 * la tenga, `usuarioId` los conecta y esa cuenta solo vera sus propios turnos.
 */
export interface Profesional {
  id: string
  nombre: string
  servicioId: string
  /**
   * Jornada habitual. Decide si tiene columna en la agenda y si se le acepta
   * cita en cada jornada; la carga diaria la deduce de sus citas.
   */
  jornada: Jornada
  /**
   * "Siempre dia completo": la carga de la agenda no le cambia la jornada y
   * queda COMPLETA (ver `jornada-fija.ts`). Ausente = no fija.
   */
  jornadaFija?: boolean
  /** Consultorio habitual. El profesional puede cambiarlo al iniciar su jornada. */
  moduloId?: string | null
  /**
   * El administrador fijo el consultorio: la carga de Salud Plus no se lo
   * cambia (ver `consultorio-fijo.ts`). Ausente = no fijo.
   */
  consultorioFijo?: boolean
  /** Cuenta del sistema asociada, si ya la tiene. */
  usuarioId?: string | null
  activo: boolean
  /**
   * Donde atiende el dia pedido (`dayOffice` del Backend): el temporal si hay,
   * si no el habitual. `moduloId` sigue siendo el habitual. Ausente = no se pidio.
   */
  consultorioDelDia?: { id: string; nombre: string; temporal: boolean; hasta: string | null } | null
}

/**
 * Acceso temporal de un profesional a su consultorio, sin usuario ni
 * contrasena (RF pendiente de codigo, confirmado por el hospital: mientras
 * no exista la cuenta de cada doctor, el administrador genera un enlace de
 * 24 horas).
 *
 * El token en claro NUNCA se guarda: el repositorio solo persiste su hash
 * (ver `in-memory-repository.ts`). Por eso este tipo no tiene campo `token`;
 * se devuelve una unica vez desde `crearAccesoProfesional`.
 */
export interface AccesoProfesional {
  id: string
  profesionalId: string
  creadoEn: string
  expiraEn: string
  revocadoEn: string | null
  ultimoUsoEn: string | null
}

/** Estado de la cita dentro de nuestro flujo. */
export type EstadoCita = 'PROGRAMADA' | 'PRESENTADO' | 'ATENDIDA' | 'CANCELADA'

/**
 * Cita del dia, tal como la necesitamos.
 *
 * Origen: la API del hospital [PENDIENTE DE CONFIRMACION]. Guardamos el minimo
 * indispensable para operar el turno (seccion 17: no almacenar datos del
 * paciente que no sean necesarios). Nada de diagnostico, EPS ni historia.
 */
export interface Cita {
  id: string
  /** Documento del paciente. Solo se usa para buscarlo en admisiones. */
  documentoPaciente: string
  /** Nombre completo. NUNCA sale hacia la pantalla publica sin enmascarar. */
  nombrePaciente: string
  profesionalId: string
  servicioId: string
  /** Hora programada, ISO 8601. */
  horaCita: string
  estado: EstadoCita

  // --- Trazabilidad de la cita ---
  //
  // Una cita de hospital no es un dato que solo se crea y se borra: se mueve y
  // se cancela, y de las dos cosas hay que poder responder despues quien,
  // cuando y por que. Antes cancelar dejaba el registro exactamente igual que
  // antes salvo el estado, asi que "¿quien cancelo la cita de este paciente?"
  // no tenia respuesta en ninguna parte.

  /** Quien creo la cita y cuando. */
  creadaEn?: string | null
  creadaPor?: string | null

  /**
   * Hora a la que se cito ORIGINALMENTE, si la cita se ha movido. Se conserva
   * la primera de todas, no la anterior: lo que se quiere poder reconstruir es
   * a que hora se le dijo al paciente que viniera la primera vez.
   */
  horaCitaOriginal?: string | null
  /** Cuantas veces se ha movido. Un numero alto es una queja esperando. */
  vecesReprogramada?: number
  reprogramadaEn?: string | null
  reprogramadaPor?: string | null
  motivoReprogramacion?: string | null

  canceladaEn?: string | null
  canceladaPor?: string | null
  motivoCancelacion?: string | null

  /**
   * Cambio de profesional (ver `cambio-de-profesional.ts`). `profesionalReporteId`
   * es el medico tal como lo trajo Salud Plus: no se pisa en cambios
   * posteriores, y la carga reconoce la cita por el.
   */
  profesionalReporteId?: string | null
  /** Con quien estaba justo antes del ultimo cambio, para poder decirlo. */
  profesionalAnteriorId?: string | null
  reasignadaEn?: string | null
  reasignadaPor?: string | null
  motivoReasignacion?: string | null

  /**
   * Codigo del turno que genero la llegada, si ya la registro. Solo lo trae la
   * busqueda de admisiones: sin el, una cita PRESENTADO no le decia al
   * funcionario que turno dictarle al paciente que pregunta otra vez.
   */
  codigoTurno?: string | null

  /**
   * Por que esta cita no se puede admisionar (medico, consultorio o servicio
   * desactivado; ver `profesional-atiende.ts`), o `null` si se puede. Solo lo
   * trae la busqueda de admisiones, para no ofrecer un boton que el servidor
   * va a rechazar.
   */
  noSeAdmisionaPorque?: string | null
}

// ---------------------------------------------------------------------------
// EL HORARIO DEL DIA
//
// La agenda no es una lista de citas sueltas: es una parrilla. Cada doctor
// tiene una columna y cada franja de `duracionCitaMinutos` una fila, asi que
// una celda es "este doctor, a esta hora". Esa forma es la que evita el
// problema real de una agenda de hospital, que es agendar dos pacientes a la
// misma hora con el mismo doctor: en una parrilla la celda ya esta ocupada y
// se ve.
//
// El horario se arma en el servidor (`horarioDelDia`) y no en la pantalla,
// porque depende de la configuracion y de la jornada de cada doctor, que son
// reglas del dominio y no de la vista.
// ---------------------------------------------------------------------------

/** El turno de una cita que ya llego (SPEC-18): codigo, estado y si llego tarde. */
export interface TurnoDeLaCita {
  /** Para volver a pedir el comprobante; la agenda puede no traerlo. */
  id: string | null
  codigo: string
  estado: EstadoTurno | null
  tarde: boolean
}

/** Una cita colocada en su franja de la parrilla. */
export interface CitaEnHorario {
  id: string
  documentoPaciente: string
  nombrePaciente: string
  profesionalId: string
  /** Franja a la que pertenece, "HH:MM" en hora de Colombia. */
  hora: string
  /** Hora programada completa, ISO 8601. */
  horaCita: string
  estado: EstadoCita
  /**
   * Como va el turno vigente de la cita (ver `turno-vigente.ts`); `null` si no
   * tiene turno. Hace falta porque la cita sigue en PRESENTADO aunque su turno
   * haya terminado AUSENTE o CANCELADO, y la tarjeta del doctor no puede
   * contar como "en sala" a quien ya no respondio.
   */
  estadoTurno?: EstadoTurno | null
  /**
   * Cuantas veces se ha movido esta cita. Se lleva hasta la parrilla para poder
   * avisarlo al abrir el detalle: un paciente al que ya le movieron la cita
   * tres veces es una queja esperando, y quien la vuelve a mover tiene que
   * saberlo antes de hacerlo.
   */
  vecesReprogramada?: number
  /** Hora a la que se le cito la primera vez, si se ha movido. */
  horaCitaOriginal?: string | null
  /** El turno de la llegada (`ticket` del Backend, SPEC-18), o `null` si no ha llegado. */
  turno?: TurnoDeLaCita | null
  /** `cannotAdmitReason`: por que no se le puede registrar la llegada. */
  noSeAdmisionaPorque?: string | null
  /** Con quien estaba antes del ultimo cambio de profesional, si lo hubo. */
  profesionalAnteriorId?: string | null
  /** El ultimo cambio de profesional: cuando, por que y quien (id de usuario). */
  reasignadaEn?: string | null
  motivoReasignacion?: string | null
  reasignadaPor?: string | null
  /** El nombre de quien la cambio; lo pone la ruta del horario (el repositorio de turnos no conoce usuarios). */
  reasignadaPorNombre?: string | null
  /** El nombre del medico de antes; lo pone la ruta del horario (puede no tener columna ese dia). */
  profesionalAnteriorNombre?: string | null
  /**
   * Por que esta cita no se puede pasar a otro profesional (ya llamado,
   * atendida...), o null si se puede. Lo decide `cambio-de-profesional.ts`.
   */
  noSeMuevePorque?: string | null
}

/** Una columna de la parrilla: el doctor que atiende esa jornada. */
export interface ColumnaHorario {
  profesionalId: string
  profesionalNombre: string
  servicioNombre: string
  /** Consultorio donde atiende ESE dia (el temporal, si hay). */
  moduloId?: string | null
  moduloNombre: string | null
  /** Atiende ese dia en un consultorio temporal, no en el habitual (SPEC-14). */
  consultorioTemporal?: boolean
  /**
   * Servicio del consultorio donde atiende ese dia (habitual o temporal), que
   * puede no ser el de su ficha: un medico de Consulta Externa prestado a un
   * consultorio de Odontologia. El filtro de servicio de Citas mira los dos.
   */
  servicioDelConsultorio?: string | null
  /**
   * Sus especialidades y programas vigentes. No lo arma el repositorio: lo
   * agrega la ruta del horario desde la cache en memoria
   * (`lib/catalogo-del-medico/lo-que-atiende-del-servidor.ts`). Sin el dato,
   * se muestra "Consulta general".
   */
  atiende?: { especialidades: string[]; programas: string[] }
  /**
   * Citas que tiene ese doctor en esa jornada.
   *
   * NO HAY "CUPOS TOTALES", y no es un olvido. Cada doctor lleva su propio
   * ritmo —uno cita cada diez minutos, otro cada trece, otro mete treinta
   * pacientes donde el de al lado mete veintisiete— y eso lo decide la agenda
   * del hospital, no este sistema. Dividir la jornada entre la duracion de la
   * consulta daba un "27/30" inventado: ni los 30 existian ni sobraban 3.
   */
  citas: number
}

/**
 * Una fila de la parrilla: una hora.
 *
 * LAS FILAS SALEN DE LAS CITAS DEL DIA, no solo de la configuracion. Antes la
 * parrilla era una rejilla fija (7:00, 7:10, 7:20...) y todo lo que no caia
 * justo ahi se iba a "fuera de horario": con la agenda real del hospital, que
 * trae citas a las 7:09 y a las 7:13, eso dejaba columnas enteras en blanco con
 * sus pacientes amontonados en una lista al pie. El doctor con mas trabajo del
 * dia se veia igual que uno que no vino.
 */
export interface FilaHorario {
  /** "HH:MM" en hora de Colombia. */
  hora: string
  /**
   * Si esta hora se SUGIERE como atajo para agendar a mano.
   *
   * Lo son las franjas de la configuracion. Las horas que entraron porque
   * alguien tiene una cita ahi (las 7:09) se ven, pero no se sugieren. Ya no
   * es la unica hora valida: el servidor acepta cualquier minuto dentro de la
   * jornada (ver `jornadaParaAgendar` en `tiempo.ts`), que se escribe con
   * "Otra hora" en la tarjeta del doctor.
   */
  agendable: boolean
}

/** La parrilla de una jornada (la de la mañana o la de la tarde). */
export interface BloqueHorario {
  jornada: 'MANANA' | 'TARDE'
  etiqueta: string
  /** Rango de la jornada, "HH:MM", para mostrarlo en el encabezado. */
  desde: string
  hasta: string
  /** Filas de la jornada: las franjas configuradas mas las horas con cita. */
  filas: FilaHorario[]
  /** Doctores que atienden en esta jornada, en el orden del catalogo. */
  columnas: ColumnaHorario[]
  /**
   * Citas del bloque, indexadas por `${profesionalId}|${hora}`.
   *
   * Es una LISTA y no una cita suelta porque el hospital puede citar a dos
   * pacientes con el mismo doctor a la misma hora. Pasa, y guardando una sola
   * el otro paciente desapareceria de la agenda sin que nadie se entere, hasta
   * que se presenta en la ventanilla.
   */
  citas: Record<string, CitaEnHorario[]>
}

/** El horario completo de un dia. */
export interface HorarioDia {
  /** Dia AAAA-MM-DD en hora de Colombia. */
  fecha: string
  duracionCitaMinutos: number
  bloques: BloqueHorario[]
  /**
   * Citas del dia que no tienen columna donde caer.
   *
   * Ya no son las que "no encajan en la rejilla" —eso lo resolvio que las filas
   * salgan de las propias citas—, sino las del doctor que no esta en la
   * parrilla: se le dio de baja, o se le paso a un servicio que atiende por
   * orden de llegada, despues de haberle agendado. NO se descartan en silencio:
   * un paciente que desaparece de la agenda igual se presenta en el hospital.
   */
  fueraDeHorario: CitaEnHorario[]
}

/** Turno de atencion (requerimiento RF-001). */
export interface Turno {
  id: string
  /** Codigo visible del turno, ej: "O-025". */
  codigo: string
  servicioId: string
  estado: EstadoTurno
  prioridad: PrioridadTurno
  fechaGeneracion: string
  /**
   * El puesto del turno en la fila de su doctor, fijado al registrar la
   * llegada (ver `claveFilaDeLlegada` en `reglas-fila.ts`). Null en los turnos
   * de ventanilla y en los anteriores a la regla: esos cuentan por
   * `fechaGeneracion`. Se guarda para que releer la fila nunca la reordene.
   */
  claveFila?: string | null
  /**
   * Hora del ULTIMO llamado. Es la que ordena la pantalla, asi que se actualiza
   * cada vez que se repite: la casilla que acaba de sonar tiene que quedar
   * arriba.
   */
  horaLlamado?: string | null
  /**
   * Hora del PRIMER llamado, que ya no se toca nunca mas.
   *
   * Existe porque `horaLlamado` se sobrescribe al repetir, y con eso se perdia
   * el dato con el que se mide la espera del paciente: repetir el llamado
   * alargaba, en el informe, el tiempo que el paciente habia esperado. La
   * espera se mide SIEMPRE contra este campo.
   */
  horaPrimerLlamado?: string | null
  horaAtencion?: string | null
  /** Modulo/consultorio/ventanilla asignado al llamar. */
  moduloId?: string | null
  /** Usuario del sistema que llamo el turno. */
  funcionarioId?: string | null
  /** Numero de veces que el turno fue llamado (seccion 12). */
  vecesLlamado: number

  // --- Quien y como se cerro ---

  /**
   * Quien cerro el turno (lo dio por atendido o por ausente). Puede ser un
   * usuario del sistema o el id del profesional, que entra por enlace y no
   * tiene cuenta.
   *
   * Antes solo se guardaba `funcionarioId`, que es quien LLAMO: "¿quien dio por
   * ausente a este paciente?" no se podia responder.
   */
  cerradoPor?: string | null
  /** Cuando se cerro, para atendidos Y para ausentes. */
  cerradoEn?: string | null
  /**
   * El turno no lo cerro nadie: se cerro solo al pulsar el doctor "siguiente"
   * sin haber cerrado al anterior.
   *
   * Importa distinguirlo. Un cierre automatico se veia en el historico igual
   * que uno explicito, asi que un paciente que se levanto y se fue quedaba
   * registrado como atendido, con una hora de atencion que nadie vivio.
   */
  cierreAutomatico?: boolean

  // --- "Volver a llamar" (ver `reglas-recuperacion.ts`) ---
  // Las escribe el rellamado; cerrar el turno no las borra. Las usaba
  // "Retroceder" (quitado en nov. 2026) para deshacer el rellamado; se siguen
  // escribiendo como rastro, sin migrar ni borrar columnas.

  /** De que estado se recupero. */
  origenRellamado?: OrigenDeRecuperacion | null
  /**
   * Donde, quien y cuando se le habia llamado antes del rellamado. Null si no
   * se guardo (en PostgreSQL vive en otra tabla, y sin migrarla no hay).
   */
  llamadoAnterior?: LlamadoAnterior | null
  /** `cerradoEn` y `cerradoPor` que tenia antes del rellamado. */
  cerradoEnAnterior?: string | null
  cerradoPorAnterior?: string | null
  /**
   * Cuando se rellamo: el llamado que cerro al paciente que estaba en atencion.
   */
  horaRellamado?: string | null

  // --- Solo en servicios POR_PROFESIONAL ---
  /** Cita que origino el turno, si vino de la agenda. */
  citaId?: string | null
  /** Profesional al que le corresponde este paciente. */
  profesionalId?: string | null
  /**
   * Hora programada de la cita (no la hora de llegada), para que el
   * profesional ordene su fila del dia. Solo presente si el turno vino de
   * una cita.
   */
  horaCita?: string | null
  /**
   * Nombre completo del paciente. Solo para las pantallas CON sesion
   * (admisiones, consultorio). Para la pantalla publica se envia enmascarado;
   * ver `lib/turnos/privacidad.ts`.
   */
  nombrePaciente?: string | null
  /**
   * Documento del paciente, su tipo (CC, TI, RC) y el procedimiento de la cita.
   * Solo los trae el HISTORICO (reportes del administrador): es lo que hace
   * falta para saber a quien se atendio. Nunca viajan a la pantalla publica.
   */
  documentoPaciente?: string | null
  tipoDocumento?: string | null
  procedimiento?: string | null
}

/**
 * Situacion de una cita dentro de la agenda del doctor, mezclando el estado
 * de la CITA (aun no genera turno) con el del TURNO que genera cuando el
 * paciente ya llego. Existe para que el doctor entienda POR QUE no puede
 * llamar a alguien que ve en su lista: si sigue en PROGRAMADA es porque
 * admisiones todavia no registro su llegada, no porque el sistema falle.
 */
export type EstadoAgendaItem =
  | 'PROGRAMADA'
  | 'EN_ESPERA'
  | 'LLAMADO'
  | 'EN_ATENCION'
  | 'ATENDIDA'
  | 'AUSENTE'

/**
 * Una fila de la agenda del dia de un profesional: la cita, y si ya genero
 * turno, su situacion actual. `citaId` siempre esta presente porque toda fila
 * de la agenda parte de una cita; `turnoId` solo existe desde que el paciente
 * registro su llegada.
 */
export interface ItemAgendaProfesional {
  citaId: string
  turnoId: string | null
  documentoPaciente: string
  nombrePaciente: string
  /** Hora programada de la cita, ISO 8601. */
  horaCita: string
  estado: EstadoAgendaItem
  /** Codigo del turno, si ya existe (desde que el paciente llego). */
  codigo: string | null
  vecesLlamado: number
  /**
   * El turno se cerro solo al pasar al siguiente paciente, sin que el doctor lo
   * diera por atendido. Se lleva hasta la agenda para poder mostrarlo distinto:
   * si no, un paciente que se levanto y se fue se ve exactamente igual que uno
   * atendido, y el doctor no tiene como notar la diferencia.
   */
  cierreAutomatico?: boolean
  /** Ese cierre automatico lo hizo el fin de la jornada, no "Siguiente" (ver `esCierrePorFinDeJornada`). */
  cierrePorFinDeJornada?: boolean
  /** Cuando registro su llegada en admisiones, o null si no ha llegado. */
  horaLlegada: string | null
  /** Su lugar en la fila (1 es el proximo). Solo los EN_ESPERA; null el resto. */
  puestoEnFila: number | null
  prioridad: PrioridadTurno | null
  horaPrimerLlamado: string | null
  /** El llamado mas reciente (el repetido o el rellamado), para "Pendientes de confirmar". */
  horaUltimoLlamado: string | null
  /** Cuando se marco atendido; con ella el doctor confirma antes de rellamarlo. */
  horaAtencion: string | null
  /** Llego despues de la hora de su cita: por eso quedo al final de la fila. */
  llegoTarde: boolean
  /**
   * Se le puede "Volver a llamar" (ver `esRecuperable` en
   * `reglas-recuperacion.ts`). Lo decide el servidor para que la pantalla no
   * repita la regla.
   */
  recuperable: boolean
  /**
   * "HH:MM" en que termino la jornada del medico, si es lo unico que impide
   * volver a llamar a este paciente cerrado (ver `jornadaTerminadaPara`); null
   * si no aplica. La fila lo dice en vez de quedarse sin accion en silencio.
   */
  jornadaTerminoA: string | null
}

/** Filtros para consultar el historico (requerimiento seccion 18). */
/**
 * Que citas listar. `fecha` es un dia; `fechaDesde`/`fechaHasta` un periodo
 * (ambos incluidos), para leerlo en UNA consulta y no dia por dia. `limite`
 * corta el resultado (ordenado por hora de la cita): quien lo pone debe pedir
 * una de mas para saber si quedo algo fuera.
 */
/** La peticion de pasar una cita a otro profesional. */
export interface CambioDeProfesional {
  profesionalId: string
  /** Obligatorio: queda en la cita y en el registro de actividad. */
  motivo: string
  usuarioId?: string
}

export interface FiltroCitas {
  fecha?: string
  fechaDesde?: string
  fechaHasta?: string
  profesionalId?: string
  servicioId?: string
  limite?: number
  /**
   * Solo las citas de medicos que atienden (ver `profesional-atiende.ts`). Lo
   * pide la seccion Citas, que no muestra consultorios ni servicios
   * desactivados; el historial y los avisos no lo piden, porque ocultar no es
   * borrar.
   */
  soloDeMedicosQueAtienden?: boolean
}

export interface FiltroHistorico {
  fecha?: string
  /** Rango de fechas (inclusive), alternativo a `fecha`. Usado en reportes. */
  fechaDesde?: string
  fechaHasta?: string
  servicioId?: string
  codigo?: string
  estado?: EstadoTurno
  funcionarioId?: string
  profesionalId?: string
  moduloId?: string
  /** Cuantas filas como maximo (las mas recientes). Ver `MAXIMO_FILAS_HISTORICO`. */
  limite?: number
}

/**
 * Una casilla de la pantalla de la sala de espera: que se esta atendiendo en
 * cada consultorio o ventanilla ahora mismo.
 *
 * NO LLEVA NINGUN DATO DEL PACIENTE, ni siquiera enmascarado (decision del
 * hospital). La pantalla de la sala de espera no tiene sesion y la ve todo el
 * que pase por el pasillo, asi que lo unico que sale hacia alla es a que
 * consultorio va cada turno. Antes viajaba el nombre abreviado ("JUAN P.");
 * quitarlo del tipo convierte esa regla en algo que el codigo no puede
 * saltarse por descuido, en vez de una norma que hay que recordar.
 *
 * Al paciente se le identifica por su TURNO, que es justo para lo que sirve:
 * se lo entrega admisiones al registrar su llegada, junto con el consultorio y
 * el nombre del doctor (requerimiento secciones 6.3 y 17).
 */
export interface CasillaPantalla {
  moduloId: string
  /** Numero del consultorio ya resuelto en el servidor (`numeroEfectivo`); null si no tiene. */
  moduloNumero?: number | null
  /** Ventanilla (servicio de fila compartida o sin servicio): en la cuadricula no se llama "Consultorio". */
  esVentanilla?: boolean
  /**
   * El PUESTO que ocupa la casilla en el televisor: el consultorio y, si hay
   * doctor, el doctor (ver `puestoDe`). Un consultorio puede ser un salon con
   * varios doctores atendiendo a la vez; cada uno tiene su fila. Si falta, el
   * puesto es el consultorio.
   */
  puesto?: string
  moduloNombre: string
  servicioId: string
  servicioNombre: string
  /**
   * Puesto de ADMISION (SPEC-39): la casilla trae su sala y se pinta con el
   * nombre de la persona en grande y "Admisiones · Puesto 1" debajo.
   */
  esAdmision?: boolean
  salaId?: string
  /**
   * Lo que va en la columna "Servicio" tal como lo resolvio el Backend (ya
   * abreviado o cambiado por programa/especialidad, SPEC-22). Si viene, la
   * cartelera no lo recalcula.
   */
  servicioEnLaSala?: string
  /** Lo que va en la columna "N.º" segun el Backend (numero, o nombre si no tiene). */
  consultorioEnLaSala?: string
  profesionalNombre?: string | null
  // NO lleva `turnoId`: esta ruta no tiene sesion (la abre el televisor de la
  // sala de espera) y la pantalla identifica cada casilla por su `moduloId`.
  // Mandar el identificador interno del turno era exponer sin necesidad la
  // unica pieza que permite encadenar lo que se ve en el televisor con un
  // paciente concreto (minimizacion de datos, requerimiento seccion 17).
  codigo?: string | null
  /**
   * Nombre completo del paciente en atencion. SOLO viaja si la columna
   * "Paciente" de la cartelera esta activa (ver `datosDelPacienteParaPantalla`):
   * si no, la clave ni aparece, para que el nombre no salga por la ruta publica
   * cuando la pantalla no lo va a mostrar.
   */
  nombrePaciente?: string | null
  /**
   * Los ULTIMOS CUATRO DIGITOS del documento del paciente, nunca el documento
   * entero. Solo viaja si la columna "Documento" esta activa (ver
   * `datosDelPacienteParaPantalla`).
   */
  documentoParcial?: string | null
  /**
   * El programa del medico (PYM, Cronicos...) SOLO si tiene UNO vigente, y solo
   * si la voz lo dice o la columna "Programa" esta activa: si no, la clave ni
   * aparece. No lo pone el repositorio: lo agrega el servidor desde memoria
   * (ver `lib/catalogo-del-medico/en-llamados.ts`).
   */
  programa?: string | null
  /**
   * La especialidad del medico (Pediatria...), con la MISMA regla que
   * `programa`: solo si tiene UNA vigente y la voz la dice o la columna
   * "Especialidad" esta activa. La agrega el servidor desde memoria.
   */
  especialidad?: string | null
  horaLlamado?: string | null
  /** Cuantas veces se llamo; la pantalla lo usa para repetir la animacion. */
  vecesLlamado?: number

  /**
   * El turno que este consultorio llamara DESPUES del que esta atendiendo, para
   * que ese paciente se vaya acercando.
   *
   * ES UNA PREVISION, NO UNA PROMESA, y la pantalla tiene que decirlo asi. Sale
   * de aplicar el mismo criterio que usa `llamarSiguiente` —el primero de la
   * cola de ESE profesional, prioritarios delante (ver `ordenAtencion`)—, pero
   * la cola se mueve: si entretanto llega un paciente prioritario, se cuela
   * delante y el que se habia preparado ya no es el siguiente.
   *
   * SOLO VIENE EN LAS CASILLAS DE UN PROFESIONAL. En una ventanilla de fila
   * compartida, el que esta primero en la cola se lo puede llevar cualquiera de
   * las ventanillas que pulse antes, asi que anunciarlo en una casilla concreta
   * seria mandar al paciente a la ventanilla equivocada. Ahi viaja `null`.
   *
   * Es el codigo del turno, como `codigo`: ningun dato del paciente.
   */
  siguienteCodigo?: string | null
  /**
   * El `voice.id` del ultimo llamado de la casilla (SPEC-26, `voiceId` de la
   * foto): para no volver a decirlo al recargar. Sin texto.
   */
  vozId?: string | null
}

/**
 * Los aspectos con los que se puede dibujar el televisor de la sala de espera.
 *
 * La lista vive aqui y no en la base (la columna es un texto libre): agregar un
 * diseño nuevo no deberia costar una migracion. Lo que SI valida el servidor al
 * guardar es que el valor este en esta lista.
 */
/**
 * - `CARTELERA_PACIENTE`: el NOMBRE DEL PACIENTE y el consultorio, sin turno ni
 *   medico, sobre la imagen de fondo.
 *
 * ES EL UNICO DISEÑO (decision del hospital, oct. 2026): la cartelera con
 * pacientes es la pantalla publica de turnos y ya no se elige entre varias.
 * La cuadricula y la cartelera con turno (`CARTELERA`) se retiraron; una
 * configuracion guardada con cualquiera de ellas se lee como
 * `CARTELERA_PACIENTE` (ver `esDisenoPantalla` y el respaldo al leer la
 * configuracion). La lista se conserva para que agregar un diseño vuelva a ser
 * una entrada nueva.
 */
export const DISENOS_PANTALLA = ['CARTELERA_PACIENTE'] as const

export type DisenoPantalla = (typeof DISENOS_PANTALLA)[number]

/**
 * Como entran los medicos a su consultorio: SOLO con su PIN de 6 digitos (ver
 * `app/medico` y `app/api/medico/pin`). Decision del hospital, oct. 2026.
 *
 * Los enlaces de consultorio ("ENLACE") se retiraron: no hay pantalla ni API
 * que los genere, `proxy.ts` ya no canjea los viejos y los accesos que dejaron
 * se revocaron. Un valor guardado "ENLACE" se lee como "PIN" (ver
 * `esModoAccesoProfesional` y el respaldo al leer la configuracion).
 */
export const MODOS_ACCESO_PROFESIONAL = ['PIN'] as const

export type ModoAccesoProfesional = (typeof MODOS_ACCESO_PROFESIONAL)[number]

export function esModoAccesoProfesional(valor: unknown): valor is ModoAccesoProfesional {
  return typeof valor === 'string' && (MODOS_ACCESO_PROFESIONAL as readonly string[]).includes(valor)
}

/** Si con este modo se entra con PIN (hoy, siempre). */
export const permitePin = (modo: ModoAccesoProfesional) => modo === 'PIN'

/**
 * El PIN de un medico, tal como lo ve el administrador.
 *
 * El PIN SE PUEDE VOLVER A VER (decision del hospital: el administrador se lo
 * dicta al medico que lo olvido). Por eso se guarda cifrado y no solo su
 * huella; la huella es lo que se busca al entrar.
 */
export interface PinProfesional {
  profesionalId: string
  /** El PIN, o null si no se pudo descifrar (cambio la clave del servidor). */
  pin: string | null
  activo: boolean
  actualizadoEn: string
}

export function esDisenoPantalla(valor: unknown): valor is DisenoPantalla {
  return typeof valor === 'string' && (DISENOS_PANTALLA as readonly string[]).includes(valor)
}

/**
 * Lo que admisiones le entrega al paciente cuando registra su llegada.
 *
 * Es la contraparte de `CasillaPantalla`: como la pantalla ya no dice nombres,
 * el paciente tiene que salir de admisiones sabiendo tres cosas — su turno, a
 * que consultorio va y quien lo atiende. El consultorio es el habitual del
 * doctor; puede cambiar si ese dia se mueve de consultorio, y por eso en la
 * pantalla manda siempre lo que diga la casilla.
 */
/**
 * Que turnos abiertos se buscan: los de un doctor, o los que llamo UN
 * funcionario en UNA ventanilla. Nunca una mezcla ni un filtro vacio, que
 * devolveria turnos de cualquiera: el tipo no deja escribirlos.
 */
export type FiltroTurnoAbierto =
  | { profesionalId: string; moduloId?: never; funcionarioId?: never }
  | { moduloId: string; funcionarioId: string; profesionalId?: never }

/**
 * Quien pide llamar al siguiente: un doctor (su fila) o una ventanilla (la
 * fila compartida de un servicio). Nunca las dos cosas a la vez.
 */
export type SolicitudDeLlamado =
  | { profesionalId: string; servicioId?: never; moduloId: string; funcionarioId: string }
  | { servicioId: string; profesionalId?: never; moduloId: string; funcionarioId: string }

/**
 * La solicitud, con el turno que la pantalla cree tener abierto (null si
 * ninguno). OBLIGATORIO: sin el, un doble clic o un reintento tras una
 * respuesta perdida cerraria a un paciente por detras.
 */
export type PeticionDeLlamado = SolicitudDeLlamado & {
  turnoAbiertoEsperado: string | null
  /**
   * Llamar a ESTE paciente en espera (tocando su fila) en vez del primero de la
   * fila. Los demas conservan su puesto (ver `llamado-de-la-fila.ts`).
   */
  turnoId?: string
  /** El medico ya confirmo que llama a alguien cuya cita aun no llega. */
  confirmadoAntesDeHora?: boolean
  /**
   * Por QUIEN confirmo. Si al reintentar el primero de la fila ya es otro (y
   * tambien es antes de su hora), se vuelve a preguntar por ese.
   */
  confirmadoParaTurnoId?: string
}

/** El llamado hecho, y si ya estaba aplicado (doble toque): entonces no se audita ni se anuncia. */
export interface LlamadoHecho {
  turno: Turno
  yaAplicada: boolean
}

/**
 * Resultado de una accion sobre un turno (repetir, atendido, ausente).
 *
 * `yaAplicada` dice que la accion ya estaba hecha: es el reintento de un clic
 * cuya respuesta se perdio. Se responde exito igual, pero quien llama no debe
 * volver a auditarla ni a anunciarla.
 */
export interface AccionSobreTurno {
  turno: Turno
  yaAplicada: boolean
  /** El cierre corrigio uno automatico (ver `decidirCierre`): la ruta lo audita y lo avisa. */
  corrigioCierreAutomatico?: boolean
}

/**
 * "Volver a llamar" a un paciente de la agenda del doctor que no respondio
 * (ver `reglas-recuperacion.ts`). Lleva el turno que la pantalla cree tener
 * abierto por lo mismo que `PeticionDeLlamado`: ese paciente se cierra solo.
 */
export interface PeticionDeRellamado {
  turnoId: string
  profesionalId: string
  moduloId: string
  funcionarioId: string
  turnoAbiertoEsperado: string | null
}

/** De que estado se recupero el turno: lo que queda en el historial. */
export const ORIGENES_DE_RECUPERACION = ['AUSENTE', 'CIERRE_AUTOMATICO', 'ATENDIDO_MANUAL'] as const
export type OrigenDeRecuperacion = (typeof ORIGENES_DE_RECUPERACION)[number]

/** Para leer la columna de texto de la base sin confiar en lo que traiga. */
export function esOrigenDeRecuperacion(valor: unknown): valor is OrigenDeRecuperacion {
  return ORIGENES_DE_RECUPERACION.some((origen) => origen === valor)
}

/** Resultado de volver a llamar. `anterior` es null si ya estaba hecho. */
export interface RellamadoHecho extends AccionSobreTurno {
  anterior: OrigenDeRecuperacion | null
}

/** Resultado de registrar una llegada. `yaRegistrada`: ver `AccionSobreTurno`. */
export interface LlegadaRegistrada {
  turno: Turno
  yaRegistrada: boolean
}

export interface ComprobanteLlegada {
  turnoId: string
  codigo: string
  servicioNombre: string
  profesionalNombre: string | null
  /**
   * El medico del turno, para que el precalentado de la voz ponga su programa
   * y especialidad igual que el llamado. Opcional: un adaptador que no lo
   * tenga solo precalienta sin ellos.
   */
  profesionalId?: string | null
  /**
   * El consultorio donde lo llamaran (el del turno o el del doctor HOY). Para
   * que la voz precalentada en la llegada diga el consultorio como lo escribio
   * el administrador (`consultorioDicho`), igual que el llamado. Opcional: sin
   * el se precalienta con el numero.
   */
  moduloId?: string | null
  moduloNombre: string | null
  /** Numero del consultorio ya resuelto (`numeroEfectivo`), el mismo que ve el televisor. */
  moduloNumero?: number | null
  /** Hora programada de la cita, ISO 8601. */
  horaCita: string | null
  /** Solo para la pantalla de admisiones, que si tiene sesion. */
  nombrePaciente: string | null
  /**
   * En que va ese turno. Al volver a pedir el comprobante de un paciente que
   * ya llego, el turno puede estar cerrado: admisiones tiene que poder decirle
   * "ya fue atendido" o "se le marco ausente" en vez de dictarle un turno
   * que ya no lo van a llamar.
   */
  estadoTurno: EstadoTurno
}

/**
 * Parametros generales del sistema, configurables por el administrador
 * (requerimiento secciones 6.1 y 11).
 */
export interface ConfiguracionSistema {
  /**
   * Activa o desactiva el sonido del llamado. Apagado, la pantalla sigue
   * mostrando los turnos, en silencio.
   */
  audioActivo: boolean
  /** Volumen de la campanita del llamado, 0 a 1. */
  volumen: number
  /** Mensaje institucional que corre al pie de la pantalla. */
  mensajePie: string
  /** La voz del llamado en el televisor (ver `lib/turnos/voz-del-llamado.ts`). */
  vozLlamado: VozDelLlamado

  /**
   * Con que aspecto se dibuja el televisor de la sala de espera. Hoy hay uno
   * solo, la cartelera con pacientes (ver `DISENOS_PANTALLA`).
   */
  disenoPantalla: DisenoPantalla
  /** Como entran los medicos: con enlace o con PIN (ver `MODOS_ACCESO_PROFESIONAL`). */
  accesoProfesionales: ModoAccesoProfesional
  /**
   * Imagen de fondo de la cartelera, como ruta servida desde `public/`
   * (por ejemplo "/img/fondo-sala.jpg"). Vacio = la foto por defecto;
   * "ninguno" = fondo liso (ver `lib/turnos/fondo-pantalla.ts`).
   */
  fondoPantalla: string

  /**
   * Las columnas de la tabla de la cartelera: cuales, en que orden y con que
   * titulo (ver `lib/turnos/columnas-cartelera.ts`).
   */
  columnasCartelera: ColumnaCartelera[]
  /** Como se abrevia cada especialidad en la cartelera ("Consulta externa" -> "C. EXT."). */
  abreviaturas: Abreviatura[]
  /**
   * Como se llama cada seccion en la interfaz, solo las renombradas
   * (`{ [href]: nombre }`). Vacio = nombres de fabrica. Ver
   * `lib/permissions/nombres-secciones.ts`; aqui va como mapa de textos para
   * no atar el dominio de turnos al catalogo de permisos.
   */
  nombresSecciones: Record<string, string>

  // --- Agenda ---
  //
  // Estos cuatro parametros son los que dibujan la parrilla del horario. Aqui
  // esta el tope de citas por doctor: no hace falta un numero aparte, porque
  // el cupo del dia es exactamente cuantas franjas caben en su jornada.

  /**
   * Cuanto dura cada consulta, en minutos. Es el alto de cada franja: con 15
   * minutos, una jornada de 7:00 a 12:00 da 20 citas por doctor.
   */
  duracionCitaMinutos: number
  /** Comienzo de la jornada de la mañana, "HH:MM" en hora de Colombia. */
  jornadaMananaInicio: string
  /** Fin de la jornada de la mañana (exclusivo: no se agenda a esta hora). */
  jornadaMananaFin: string
  /** Comienzo de la jornada de la tarde, "HH:MM". */
  jornadaTardeInicio: string
  /** Fin de la jornada de la tarde (exclusivo). */
  jornadaTardeFin: string
}

/**
 * La configuracion tal como esta guardada, firmada con la hora de su ultimo
 * cambio.
 *
 * La firma existe para que dos administradores no se pisen en silencio. La
 * pantalla manda el objeto entero al guardar, asi que sin ella el segundo en
 * pulsar guardar revierte lo que acababa de cambiar el primero —incluidas las
 * jornadas, que le mueven la agenda a todo el hospital— sin que ninguno de los
 * dos se entere. Quien guarda declara que version vio; si ya no es esa, se le
 * pide que vuelva a mirar.
 */
export interface ConfiguracionGuardada extends ConfiguracionSistema {
  /** Instante ISO de la ultima escritura. */
  actualizadoEn: string
}

/**
 * Todo lo que el televisor de la sala de espera necesita, en una sola lectura.
 *
 * Van juntos porque se piden juntos SIEMPRE: la pantalla no puede pintar las
 * casillas sin saber a que volumen suena la campana ni que mensaje va al pie.
 * Separados, la ruta mas consultada del sistema —cada televisor encendido la
 * resincroniza sola, y el monitor del administrador con cada evento— cargaba
 * dos veces la misma configuracion en cada peticion.
 */
export interface EstadoPantalla {
  casillas: CasillaPantalla[]
  configuracion: ConfiguracionGuardada
}

/** Indicadores de atencion (requerimiento seccion 19). */
export interface EstadisticasServicio {
  servicioId: string
  servicioNombre: string
  generados: number
  atendidos: number
  ausentes: number
  pendientes: number
  /**
   * Turnos que nadie cerro: se cerraron solos cuando el doctor paso al
   * siguiente paciente. Se cuentan aparte de `atendidos` porque no consta que
   * esa atencion ocurriera; un numero alto aqui quiere decir que en ese
   * servicio no se esta cerrando la atencion y los tiempos no son de fiar.
   */
  cerradosAutomaticamente: number
  /**
   * Citas de ese dia que nunca registraron llegada: el paciente NO ASISTIO.
   *
   * No es lo mismo que `ausentes`, que son los que si llegaron y luego no
   * respondieron al llamado. La inasistencia a la cita no se media en ninguna
   * parte porque, al no haber turno, esos pacientes no existian en el
   * historico; es justo el indicador que pide un hospital.
   */
  inasistencias: number
  /** Citas agendadas ese dia, para poder leer la inasistencia como porcentaje. */
  citasAgendadas: number
  /** Minutos promedio entre generar el turno y el PRIMER llamado. */
  minutosEsperaPromedio: number | null
  /** Minutos promedio entre el llamado y el cierre de la atencion. */
  minutosAtencionPromedio: number | null
}

export interface EstadisticasDia {
  fecha: string
  total: EstadisticasServicio
  porServicio: EstadisticasServicio[]
  porFuncionario: Array<{ funcionarioId: string; atendidos: number }>
}
