/**
 * Catalogo de secciones del sistema y reglas de acceso.
 *
 * Vive aparte de `components/layout/navigation.ts` porque ese archivo importa
 * los iconos de `@phosphor-icons/react`, que no se pueden evaluar en el bundle
 * de servidor. Estas funciones son puras y las necesitan tanto el servidor
 * (proteger paginas y APIs, decidir a donde redirigir) como el cliente
 * (dibujar el menu y el selector de permisos).
 *
 * PERMISOS (confirmado con el hospital): el administrador ve todo. A un
 * OPERADOR se le puede recortar el menu, y tambien se le puede dar cualquier
 * seccion de administracion que necesite, sin volverlo administrador. Por eso
 * `Usuario.secciones` guarda hrefs sueltos y no un rol:
 *
 *   - `null`  -> las secciones propias de su rol (comportamiento por defecto).
 *   - `[...]` -> exactamente esas, vengan del menu de operador o del de admin.
 *
 * Esta lista es la fuente unica: el menu, el selector de permisos y los guardas
 * de las paginas y las APIs salen de aqui. Al agregar una seccion, agregale
 * tambien su icono en `navigation.ts` (si se olvida, el menu la muestra con un
 * icono generico en lugar de romperse).
 *
 * Las reglas de acceso estan cubiertas en `tests/permisos-secciones.test.mjs`.
 */
import type { RolUsuario } from '@/lib/usuarios/types'
import type { ModoAccesoProfesional } from '@/lib/turnos/types'
import { direccionDeSeccion, type ParteDeLaSala } from '@/lib/ajustes/secciones'

/** Grupos del menu y del selector de permisos, con el texto que se muestra. */
export type GrupoDeSeccion =
  | 'Plataforma'
  | 'Operación'
  | 'Administración'
  | 'Seguridad'
  | 'Informes y registros'
  | 'Sistema'
  | 'Pruebas'
  | 'Atención'
  | 'Permisos especiales'

export type SeccionSistema = {
  href: string
  label: string
  /** Grupo con el que se muestra en el menu y en el selector de permisos. */
  grupo: GrupoDeSeccion
  /** Rol al que pertenece la seccion por defecto. */
  rol: RolUsuario
  /** Otros roles que tambien la tienen siempre, sin marcarsela (el `alsoRoles` del Backend). */
  tambienDe?: readonly RolUsuario[]
  /**
   * Solo la ve el USUARIO DE PRUEBA (SPEC-62, ver
   * `lib/simulacion/usuario-de-prueba.ts`), por mucho que su rol o su lista de
   * secciones la incluyan. Tampoco se reparte desde Usuarios.
   */
  soloUsuarioDePrueba?: boolean
  /**
   * Solo la ve quien administra VARIAS SEDES (SPEC-79, `managesSites` del
   * Backend), por mucho que otro la tenga en su lista. No se reparte ni sale
   * en el menu de una sede: se llega con «Todas las sedes».
   */
  soloVariasSedes?: boolean
  /**
   * Solo aparece con ESE modo de entrada de los medicos (ver
   * `accesoProfesionales`): con enlace se ven los enlaces, con PIN los PIN.
   */
  soloConAcceso?: ModoAccesoProfesional
  /**
   * Solo entra el ROL ADMINISTRADOR, aunque a un operador se le haya marcado
   * la seccion (decision del hospital: los ajustes le mueven la cartelera, la
   * agenda y la entrada de los medicos a todo el hospital). Tampoco se reparte
   * desde Usuarios.
   */
  soloAdministrador?: boolean
  /**
   * Se configura en una ventana DENTRO DE AJUSTES y no tiene item propio en el
   * menu de quien entra a Ajustes. La llave de permiso (`href`) no cambia: la
   * siguen usando `requireSeccion(...)` y `usuarios.secciones`, y quien tiene
   * la seccion pero no Ajustes la sigue viendo en su menu, con su ruta.
   */
  enAjustes?: VentanaDeAjustes
  /**
   * LLAVE DE ACCION, no pantalla: no sale en el menu ni es ruta de entrada.
   * Se guarda en `Usuario.secciones` como las demas y se reparte desde
   * Usuarios; el administrador la tiene siempre (ver `puedeHacerAccion`).
   */
  esAccion?: boolean
  /** Que permite, en una frase, para el selector de Usuarios. */
  descripcion?: string
}

/** En que parte de "Sala de espera" de Ajustes vive una seccion movida alli (SPEC-27). */
export type VentanaDeAjustes = { parte: ParteDeLaSala }

/** Llave de accion: pasar una cita a otro profesional (ver `puedeHacerAccion`). */
export const ACCION_CAMBIAR_PROFESIONAL = '/acciones/cambiar-profesional'

/** Llave de accion: generar, eliminar y desactivar el PIN de un medico. */
export const ACCION_GESTIONAR_PINES = '/acciones/gestionar-pines'

/** Llave de accion: llamar a cualquier persona de la fila de admisiones, no solo a la primera (SPEC-39). */
export const ACCION_ADMISIONES_EN_CUALQUIER_ORDEN = '/acciones/admisiones-en-cualquier-orden'

/** «Admisión»: registrar a alguien que llega sin cita (portero, administrador, o admisionista que tambien registra). */
export const SECCION_ADMISION = '/operador/admision'

/** «Atención»: llamar desde una ventanilla de admisiones (admisionista). */
export const SECCION_ATENCION = '/operador/atencion'

/** Las ventanillas de cada sala, que hace cada una y quien la atiende (SPEC-50, SPEC-75). */
export const SECCION_VENTANILLAS = '/admin/ventanillas'

/** La pantalla de la sala con llamados inventados (SPEC-62). */
export const SECCION_SIMULACION = '/admin/simulacion'

/** Las pantallas del super administrador, el dueño de Turnetix (SPEC-66, SPEC-67). */
export const SECCION_RESUMEN = '/plataforma'
export const SECCION_CLIENTES = '/plataforma/clientes'
export const SECCION_PAGOS = '/plataforma/pagos'
export const SECCION_PLANES = '/plataforma/planes'
export const SECCION_CUENTAS = '/plataforma/usuarios'
export const SECCION_SOPORTE = '/plataforma/soporte'

/** El «Inicio» de quien administra varias sedes: como va cada una y cual abrir (SPEC-79). */
export const SECCION_MIS_SEDES = '/admin/sedes'

/** El plan de la institucion (SPEC-72). No es del catalogo: la abre todo administrador y no se reparte ni se renombra. */
export const PAGINA_DE_MI_PLAN = '/admin/plan'

/** Lo que es de toda la institucion y no de una sede: quien lleva varias lo ve con el menu de «Inicio». */
export const esDeTodasLasSedes = (ruta: string) => ruta === SECCION_MIS_SEDES || ruta === PAGINA_DE_MI_PLAN

export const secciones: SeccionSistema[] = [
  // --- Super administrador ---
  // Lleva los clientes de Turnetix (`/api/platform`) y no pertenece a ninguno:
  // no ve lo de un negocio, ni nadie de un negocio ve esto (`puedeVerSeccion`).
  { href: SECCION_RESUMEN, label: 'Resumen', grupo: 'Plataforma', rol: 'PLATAFORMA' },
  { href: SECCION_CLIENTES, label: 'Clientes', grupo: 'Plataforma', rol: 'PLATAFORMA' },
  { href: SECCION_PAGOS, label: 'Pagos', grupo: 'Plataforma', rol: 'PLATAFORMA' },
  { href: SECCION_PLANES, label: 'Planes', grupo: 'Plataforma', rol: 'PLATAFORMA' },
  { href: SECCION_CUENTAS, label: 'Usuarios', grupo: 'Plataforma', rol: 'PLATAFORMA' },
  { href: SECCION_SOPORTE, label: 'Soporte', grupo: 'Plataforma', rol: 'PLATAFORMA' },

  // --- Administrador ---
  // El orden del catalogo es el del menu (pedido del hospital, nov. 2026). La
  // primera seccion es la entrada del administrador (`primeraRutaPermitida`).
  { href: '/admin/turnos', label: 'Turnos en curso', grupo: 'Operación', rol: 'ADMINISTRADOR', descripcion: 'Ve en vivo quién espera y quién está siendo atendido en cada consultorio.' },
  { href: '/admin/citas', label: 'Citas', grupo: 'Operación', rol: 'ADMINISTRADOR', descripcion: 'Ve las citas de todos los médicos, las agenda, las cambia y carga el archivo de la agenda.' },
  // Va despues de lo del dia: la primera seccion es la entrada del administrador.
  { href: SECCION_MIS_SEDES, label: 'Inicio', grupo: 'Operación', rol: 'ADMINISTRADOR', soloVariasSedes: true },
  { href: '/admin/servicios', label: 'Servicios', grupo: 'Administración', rol: 'ADMINISTRADOR', descripcion: 'Crea y edita los servicios, sus programas y sus especialidades.' },
  { href: '/admin/consultorios', label: 'Consultorios', grupo: 'Administración', rol: 'ADMINISTRADOR', descripcion: 'Crea y edita los consultorios: su número, su servicio y su nombre en la pantalla.' },
  // Las ventanillas de cada sala y quien atiende cada una
  // (SPEC-50). Usa `/rooms` y `/desks` del Backend, que son del administrador.
  { href: SECCION_VENTANILLAS, label: 'Ventanillas', grupo: 'Administración', rol: 'ADMINISTRADOR', soloAdministrador: true },
  { href: '/admin/profesionales', label: 'Profesionales', grupo: 'Administración', rol: 'ADMINISTRADOR', descripcion: 'Crea y edita los médicos, con su consultorio y su jornada.' },
  { href: '/admin/usuarios', label: 'Usuarios', grupo: 'Administración', rol: 'ADMINISTRADOR', descripcion: 'Crea y edita las cuentas del personal, sin dar más permisos de los que tiene.' },
  // Los medicos entran SOLO con su PIN (decision del hospital, oct. 2026). Los
  // "Enlaces de consultorio" se retiraron: ni la pantalla ni sus APIs existen.
  { href: '/admin/pines', label: 'PIN de médicos', grupo: 'Seguridad', rol: 'ADMINISTRADOR', descripcion: 'Ve qué médicos tienen PIN para entrar a su consultorio.' },
  // Los navegadores de medico y televisores bloqueados por PIN equivocados, con
  // su historial y lo necesario para reconocer el equipo. Solo el administrador
  // (decision del hospital): lleva IP, ubicacion y nombres de medicos.
  {
    href: '/admin/equipos-bloqueados',
    label: 'Equipos bloqueados',
    grupo: 'Seguridad',
    rol: 'ADMINISTRADOR',
    soloAdministrador: true,
  },
  // Reportes vuelve al menu (pedido del hospital, sep. 2026): el PDF de turnos
  // por periodo, con su resumen. Historico sigue retirado.
  { href: '/admin/reportes', label: 'Reportes', grupo: 'Informes y registros', rol: 'ADMINISTRADOR', descripcion: 'Consulta los turnos de un periodo y los descarga en PDF.' },
  // Lo de dias anteriores en un solo lugar, de solo consulta: las citas con su
  // llegada y su llamado, y lo que trabajo cada medico cada dia (nov. 2026).
  // Sin `soloAdministrador`: se le puede activar a un operador desde Usuarios.
  { href: '/admin/historial', label: 'Historial de turnos', grupo: 'Informes y registros', rol: 'ADMINISTRADOR', descripcion: 'Consulta las citas y los llamados de días anteriores.' },
  // Estadisticas de la atencion (SPEC-33, llave `statistics` del Backend): solo
  // cifras, sin pacientes. Se le puede activar a un operador desde Usuarios.
  { href: '/admin/estadisticas', label: 'Estadísticas', grupo: 'Informes y registros', rol: 'ADMINISTRADOR', descripcion: 'Ve las cifras de la atención: tiempos de espera, asistencia y turnos por servicio.' },
  // La configuracion general: logo, columnas, abreviaturas, sonido, horarios y
  // la ventana de pantallas. Solo del administrador.
  { href: '/admin/ajustes', label: 'Ajustes', grupo: 'Sistema', rol: 'ADMINISTRADOR', soloAdministrador: true },
  // Conexiones con el sistema del negocio (Salud Plus u otro), SPEC-37: llave,
  // permisos y webhook. Solo el ADMIN (seccion `integrations`, `adminOnly`).
  { href: '/admin/integraciones', label: 'Integraciones', grupo: 'Sistema', rol: 'ADMINISTRADOR', soloAdministrador: true },
  // La pantalla de la sala y el volumen. Se configura en Ajustes > Sala de
  // espera > Sonido y voz (SPEC-27); se sigue repartiendo
  // desde Usuarios porque un operador puede tener el volumen sin tener Ajustes.
  {
    href: '/admin/pantalla',
    label: 'Pantalla',
    grupo: 'Sistema',
    rol: 'ADMINISTRADOR',
    descripcion: 'Cambia el volumen del sonido de la sala de espera.',
    enAjustes: { parte: 'sonido' },
  },
  // Los televisores con la app de Android TV: crear el PIN para vincularlos y
  // desvincularlos. Solo el administrador: vincular un televisor es darle
  // acceso permanente a la cartelera. Tambien vive en Ajustes > Sala de espera.
  {
    href: '/admin/pantallas',
    label: 'Salas y televisores',
    grupo: 'Sistema',
    rol: 'ADMINISTRADOR',
    soloAdministrador: true,
    enAjustes: { parte: 'televisores' },
  },
  // La pantalla de la sala con llamados inventados: todo pasa en el navegador.
  { href: SECCION_SIMULACION, label: 'Simulación', grupo: 'Pruebas', rol: 'ADMINISTRADOR', soloUsuarioDePrueba: true },

  // --- Operador ---
  // Admisiones sin cita (SPEC-39, SPEC-36 del Backend), en el orden en que pasa:
  // primero se registra (Admisión), despues se llama (Atención). Registrar es
  // del portero, y a la admisionista se le da con "Tambien registra personas" en
  // Usuarios. Las ven como pestañas en la barra de arriba (SPEC-57).
  {
    href: SECCION_ADMISION,
    label: 'Admisión',
    grupo: 'Atención',
    rol: 'PORTERO',
    // El dueño, 26-dic-2026: el administrador tambien registra a quien llega.
    tambienDe: ['ADMINISTRADOR'],
    descripcion: 'Registra con nombre y apellido a quien llega sin cita y elige a qué ventanilla va.',
  },
  {
    href: SECCION_ATENCION,
    label: 'Atención',
    grupo: 'Atención',
    rol: 'ADMISIONISTA',
    descripcion: 'Llama desde una ventanilla a quien llega sin cita y lo envía a su consultorio.',
  },
  { href: '/operador/agenda', label: 'Agenda de citas', grupo: 'Atención', rol: 'ADMISIONISTA', descripcion: 'Agenda citas, les cambia la fecha o la hora y las cancela.' },
  { href: '/operador/llegada', label: 'Registro de llegada', grupo: 'Atención', rol: 'ADMISIONISTA', descripcion: 'Confirma que el paciente con cita ya llegó y lo pasa a la fila de su médico.' },
  // Solo poner en marcha el televisor: quien abre la sala en la mañana lo
  // enciende. La configuracion de la pantalla y de la agenda vive aparte, en
  // '/admin/pantalla', que es de administracion porque ahi se cambian
  // parametros que le mueven la agenda a todo el hospital.
  { href: '/operador/pantalla', label: 'Abrir pantalla', grupo: 'Atención', rol: 'ADMISIONISTA', descripcion: 'Pone en marcha el televisor de la sala de espera.' },
  // Filas por orden de llegada (caja, facturacion, SIAU: servicios con
  // `queueMode: "SHARED"`, SPEC-32). Rol ADMINISTRADOR: el administrador la
  // tiene siempre y a un operador hay que marcarsela en Usuarios (llave del
  // Backend `counter`). "Entregar turno" se quito (SPEC-50, pedido del dueño):
  // a quien llega sin cita se le registra en Admisiones, y estas filas solo
  // reciben turnos de un sistema conectado por Integraciones.
  {
    href: '/operador/turnos-por-servicio',
    label: 'Turnos por servicio',
    grupo: 'Atención',
    rol: 'ADMINISTRADOR',
    descripcion: 'Atiende la fila de un servicio (caja, facturación…): llama, repite y cierra sus turnos.',
  },

  // --- Llaves de accion ---
  // Pasar una cita (y su turno, si espera) a otro medico. El administrador
  // siempre; admisiones/operador solo si el administrador se la da (nov. 2026).
  {
    href: ACCION_CAMBIAR_PROFESIONAL,
    label: 'Cambiar paciente de profesional',
    descripcion: 'Puede pasar la cita de un paciente a otro profesional.',
    grupo: 'Permisos especiales',
    rol: 'ADMINISTRADOR',
    esAccion: true,
  },
  // Llamar a cualquier persona de la fila de admisiones (SPEC-39). Apagada,
  // la admisionista llama siempre por orden de llegada.
  {
    href: ACCION_ADMISIONES_EN_CUALQUIER_ORDEN,
    label: 'Llamar en cualquier orden',
    descripcion: 'En Atención puede llamar a cualquier persona de la fila, no solo a la primera.',
    grupo: 'Permisos especiales',
    rol: 'ADMINISTRADOR',
    esAccion: true,
  },
  // Generar, eliminar y activar/desactivar el PIN de un medico: lo
  // deja fuera de su consultorio en el acto o elige la llave de su puerta. El
  // administrador siempre; un operador solo si el administrador se la da
  // (decision del hospital, nov. 2026). Ver la seccion '/admin/pines'.
  {
    href: ACCION_GESTIONAR_PINES,
    label: 'Gestionar PIN de médicos',
    descripcion: 'Puede generar, desactivar y eliminar el PIN de un médico.',
    grupo: 'Permisos especiales',
    rol: 'ADMINISTRADOR',
    esAccion: true,
  },

  // Una direccion que no esta en este catalogo no la ve nadie: `puedeVerSeccion`
  // la niega. «Llamado de turnos» (`/operador`) y los dos «Historico» se borraron
  // (SPEC-52): repetian Turnos por servicio e Historial de turnos.
]

/**
 * Si la seccion se muestra con el modo de entrada de medicos que esta en uso.
 * Sin modo conocido (una pantalla de carga), se muestran todas.
 */
export function seccionDelModo(href: string, modo?: ModoAccesoProfesional | string): boolean {
  if (!modo) return true
  // Un valor que ya no existe (el "AMBOS" de una version anterior) cuenta como
  // "con enlace", el de partida: nunca puede dejar el menu sin ninguno de los dos.
  const vigente = modo === 'PIN' ? 'PIN' : 'ENLACE'
  const seccion = secciones.find((s) => s.href === href)
  return !seccion?.soloConAcceso || seccion.soloConAcceso === vigente
}

/** Las que se pueden repartir desde Usuarios: todas menos las del usuario de prueba, la de quien lleva varias sedes, las del administrador y las del super administrador. */
export const seccionesRepartibles: SeccionSistema[] = secciones.filter(
  (seccion) => !seccion.soloUsuarioDePrueba && !seccion.soloVariasSedes && !seccion.soloAdministrador && seccion.rol !== 'PLATAFORMA',
)

const esDelRol = (seccion: SeccionSistema, rol: RolUsuario) => seccion.rol === rol || seccion.tambienDe?.includes(rol) === true

/** Secciones que le corresponden a un rol cuando no se le recorta el acceso. */
export function seccionesDelRol(rol: RolUsuario): SeccionSistema[] {
  return secciones.filter((seccion) => esDelRol(seccion, rol))
}

/**
 * Si un usuario puede entrar a una seccion.
 *
 * `secciones` en `null`/`undefined` significa "las de su rol"; una lista
 * explicita manda sobre el rol y puede incluir secciones de administracion.
 */
export function puedeVerSeccion(
  rol: RolUsuario,
  seccionesDelUsuario: string[] | null | undefined,
  href: string,
  usuarioDePrueba = false,
  llevaVariasSedes = false,
) {
  // El dueño no trabaja en ninguna sede: solo tiene «Mi plan», que no es una seccion.
  if (rol === 'DUENO') return false
  // El super administrador y las cuentas de un negocio no comparten ninguna
  // pantalla: el Backend le respondería 403 a uno en las del otro.
  const esDeLaPlataforma = secciones.some((seccion) => seccion.href === href && seccion.rol === 'PLATAFORMA')
  if ((rol === 'PLATAFORMA') !== esDeLaPlataforma) return false
  if (secciones.some((seccion) => seccion.href === href && seccion.soloUsuarioDePrueba)) return usuarioDePrueba && rol === 'ADMINISTRADOR'
  if (secciones.some((seccion) => seccion.href === href && seccion.soloVariasSedes)) return llevaVariasSedes && rol === 'ADMINISTRADOR'
  // Va antes que la lista del usuario: una lista vieja que la incluya no basta.
  if (secciones.some((seccion) => seccion.href === href && seccion.soloAdministrador)) return rol === 'ADMINISTRADOR'
  if (seccionesDelUsuario) return seccionesDelUsuario.includes(href)
  return secciones.some((seccion) => seccion.href === href && esDelRol(seccion, rol))
}

export const SECCION_AJUSTES = '/admin/ajustes'


/** Si el href es una llave de accion y no una pantalla. */
export function esLlaveDeAccion(href: string): boolean {
  return secciones.some((seccion) => seccion.href === href && seccion.esAccion === true)
}

/** Si el usuario puede hacer una accion con llave propia. El administrador, siempre. */
export function puedeHacerAccion(
  usuario: { rol: RolUsuario; secciones: string[] | null | undefined },
  accion: string,
): boolean {
  if (usuario.rol === 'ADMINISTRADOR') return true
  return puedeVerSeccion(usuario.rol, usuario.secciones, accion) || tieneLlaveDelBackend(usuario.secciones, accion)
}

/**
 * Las secciones del Backend llegan como llaves (`professionals`,
 * `action:change-professional`), no como rutas del menu (T-03.1). Mientras se
 * mapean todas, estas valen igual que su ruta (SPEC-14).
 */
const LLAVE_DEL_BACKEND: Readonly<Record<string, string>> = {
  '/acciones/cambiar-profesional': 'action:change-professional',
  '/admin/profesionales': 'professionals',
  '/acciones/admisiones-en-cualquier-orden': 'action:admissions-free-order',
}

function tieneLlaveDelBackend(seccionesDelUsuario: string[] | null | undefined, href: string): boolean {
  const llave = LLAVE_DEL_BACKEND[href]
  return Boolean(llave && seccionesDelUsuario?.includes(llave))
}

/**
 * "Definitivo" en Cambiar consultorio: es editar la ficha del medico (seccion
 * Profesionales) Y mover a sus pacientes (la llave de Citas). Se exigen las
 * dos, lo mismo que `app/api/turnos/profesionales/[id]/consultorio-habitual`.
 */
export function puedeCambiarConsultorioHabitual(usuario: {
  rol: RolUsuario
  secciones: string[] | null | undefined
}): boolean {
  const veProfesionales =
    puedeVerSeccion(usuario.rol, usuario.secciones, '/admin/profesionales') ||
    tieneLlaveDelBackend(usuario.secciones, '/admin/profesionales')
  return veProfesionales && puedeHacerAccion(usuario, ACCION_CAMBIAR_PROFESIONAL)
}

/**
 * Quien puede cambiar la configuracion completa (fondo, sonido, horarios...).
 * Un solo criterio para el servidor, que descarta lo demas, y para la
 * interfaz, que no ofrece lo que se descartaria.
 */
export function puedeCambiarAjustes(usuario: {
  rol: RolUsuario
  secciones: string[] | null | undefined
}): boolean {
  return puedeVerSeccion(usuario.rol, usuario.secciones, SECCION_AJUSTES)
}

type UsuarioConSecciones = Parameters<typeof puedeCambiarAjustes>[0]

/**
 * A donde se lleva a quien abre una seccion que vive en Ajustes; `null` si se
 * queda en su propia ruta (no es de Ajustes, o el usuario no entra a Ajustes:
 * redirigirlo lo dejaria sin la pantalla que si tiene permitida).
 */
export function destinoEnAjustes(usuario: UsuarioConSecciones, href: string): string | null {
  const destino = secciones.find((seccion) => seccion.href === href)?.enAjustes
  if (!destino || !puedeCambiarAjustes(usuario)) return null
  return direccionDeSeccion('sala', destino.parte)
}

/**
 * Las secciones del menu principal de un usuario, en el orden del catalogo.
 * Las que viven en Ajustes no salen para quien entra a Ajustes. Al administrador,
 * Atención le va justo despues de Operación (SPEC-77): es lo del dia, y al final
 * de su menu quedaba fuera de la vista.
 */
export function seccionesDelMenu(
  rol: RolUsuario,
  seccionesDelUsuario?: string[] | null,
  usuarioDePrueba = false,
  modoAcceso?: ModoAccesoProfesional,
): SeccionSistema[] {
  const usuario = { rol, secciones: seccionesDelUsuario }
  const suyas = secciones.filter(
    (seccion) =>
      !seccion.esAccion &&
      puedeVerSeccion(rol, seccionesDelUsuario, seccion.href, usuarioDePrueba) &&
      seccionDelModo(seccion.href, modoAcceso) &&
      destinoEnAjustes(usuario, seccion.href) === null,
  )
  if (rol !== 'ADMINISTRADOR') return suyas
  const lugar = (s: SeccionSistema) => (s.grupo === 'Operación' ? 0 : s.grupo === 'Atención' ? 1 : 2)
  return [...suyas].sort((a, b) => lugar(a) - lugar(b))
}

/**
 * Quien opera (admisionista y portero) trabaja sin menu lateral (SPEC-57,
 * pedido del dueño): tiene una o pocas pantallas y van en la barra de arriba.
 * El medico tampoco lo tiene; su vista no pasa por aqui. El dueño solo tiene «Mi plan».
 */
export function sinMenuLateral(rol: RolUsuario): boolean {
  return rol === 'ADMISIONISTA' || rol === 'PORTERO' || rol === 'DUENO'
}

/** Las pantallas de la barra de arriba: primero las de Atención, que son su trabajo, y despues las que le hayan dado de administracion. */
export function seccionesDeLaBarra(...usuario: Parameters<typeof seccionesDelMenu>): SeccionSistema[] {
  const suyas = seccionesDelMenu(...usuario)
  return [...suyas.filter((s) => s.grupo === 'Atención'), ...suyas.filter((s) => s.grupo !== 'Atención')]
}

/** Primera seccion a la que el usuario si tiene acceso; su pantalla de entrada. */
export function primeraRutaPermitida(rol: RolUsuario, seccionesDelUsuario?: string[] | null) {
  if (rol === 'DUENO') return PAGINA_DE_MI_PLAN
  // Se recorre el catalogo (no la lista del usuario) para respetar el orden del
  // menu: la entrada deberia ser la primera seccion que ve, no la primera que
  // marcaron al crearlo.
  const permitida = secciones.find(
    (seccion) => !seccion.esAccion && puedeVerSeccion(rol, seccionesDelUsuario, seccion.href),
  )
  // La admisionista que tambien registra entra a su ventanilla, no al registro (SPEC-55).
  if (permitida?.href === SECCION_ADMISION && puedeVerSeccion(rol, seccionesDelUsuario, SECCION_ATENCION)) return SECCION_ATENCION
  return permitida?.href ?? '/auth/login'
}

/**
 * Secciones agrupadas como en el menu, en el orden del catalogo. La usan el
 * menu, el selector de Usuarios y la lista de nombres de Ajustes. Los grupos
 * vacios no aparecen.
 */
export function agruparSecciones<T extends Pick<SeccionSistema, 'grupo'>>(lista: readonly T[]): { grupo: T['grupo']; items: T[] }[] {
  const grupos: { grupo: T['grupo']; items: T[] }[] = []
  for (const seccion of lista) {
    const grupo = grupos.find((g) => g.grupo === seccion.grupo)
    if (grupo) grupo.items.push(seccion)
    else grupos.push({ grupo: seccion.grupo, items: [seccion] })
  }
  return grupos
}
