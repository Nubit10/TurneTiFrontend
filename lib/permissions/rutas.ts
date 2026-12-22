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
  /**
   * Solo la ve la CUENTA DE DEMOSTRACION (ver `lib/demostracion/mundo.ts`),
   * por mucho que su rol o su lista de secciones la incluyan. Tampoco se
   * reparte desde Usuarios.
   */
  soloDemostracion?: boolean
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

/** Llave de accion: escribir, eliminar, sortear y desactivar el PIN de un medico. */
export const ACCION_GESTIONAR_PINES = '/acciones/gestionar-pines'

/** Llave de accion: llamar a cualquier persona de la fila de admisiones, no solo a la primera (SPEC-39). */
export const ACCION_ADMISIONES_EN_CUALQUIER_ORDEN = '/acciones/admisiones-en-cualquier-orden'

/** Registrar a alguien que llega sin cita (portero, o admisionista que tambien registra). */
export const SECCION_REGISTRAR_PERSONA = '/operador/registrar'

/** Llamar desde un puesto de admision (admisionista). */
export const SECCION_ADMISIONES = '/operador/llamar'

/** Crear los modulos de admisiones, sus ventanillas y quien atiende cada una (SPEC-50). */
export const SECCION_MODULOS_DE_ADMISIONES = '/admin/admisiones'

/** La unica pantalla del super administrador (SPEC-49). */
export const SECCION_NEGOCIOS = '/plataforma/negocios'

export const secciones: SeccionSistema[] = [
  // --- Super administrador ---
  // Administra los negocios (`/api/businesses`) y no pertenece a ninguno: no
  // ve lo de un negocio, ni nadie de un negocio ve esto (`puedeVerSeccion`).
  { href: SECCION_NEGOCIOS, label: 'Negocios', grupo: 'Plataforma', rol: 'PLATAFORMA' },

  // --- Administrador ---
  // El orden del catalogo es el del menu (pedido del hospital, nov. 2026). La
  // primera seccion es la entrada del administrador (`primeraRutaPermitida`).
  { href: '/admin/turnos', label: 'Turnos en curso', grupo: 'Operación', rol: 'ADMINISTRADOR' },
  { href: '/admin/citas', label: 'Citas', grupo: 'Operación', rol: 'ADMINISTRADOR' },
  { href: '/admin/servicios', label: 'Servicios', grupo: 'Administración', rol: 'ADMINISTRADOR' },
  { href: '/admin/modulos', label: 'Consultorios', grupo: 'Administración', rol: 'ADMINISTRADOR' },
  // Los modulos de admisiones con sus ventanillas y quien atiende cada una
  // (SPEC-50). Usa `/rooms` y `/desks` del Backend, que son del administrador.
  { href: SECCION_MODULOS_DE_ADMISIONES, label: 'Admisiones', grupo: 'Administración', rol: 'ADMINISTRADOR', soloAdministrador: true },
  { href: '/admin/profesionales', label: 'Profesionales', grupo: 'Administración', rol: 'ADMINISTRADOR' },
  { href: '/admin/usuarios', label: 'Usuarios', grupo: 'Administración', rol: 'ADMINISTRADOR' },
  // Los medicos entran SOLO con su PIN (decision del hospital, oct. 2026). Los
  // "Enlaces de consultorio" se retiraron: ni la pantalla ni sus APIs existen.
  { href: '/admin/pines', label: 'PIN de médicos', grupo: 'Seguridad', rol: 'ADMINISTRADOR' },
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
  { href: '/admin/reportes', label: 'Reportes', grupo: 'Informes y registros', rol: 'ADMINISTRADOR' },
  // Lo de dias anteriores en un solo lugar, de solo consulta: las citas con su
  // llegada y su llamado, y lo que trabajo cada medico cada dia (nov. 2026).
  // Sin `soloAdministrador`: se le puede activar a un operador desde Usuarios.
  { href: '/admin/historial', label: 'Historial de turnos', grupo: 'Informes y registros', rol: 'ADMINISTRADOR' },
  // Estadisticas de la atencion (SPEC-33, llave `statistics` del Backend): solo
  // cifras, sin pacientes. Se le puede activar a un operador desde Usuarios.
  { href: '/admin/estadisticas', label: 'Estadísticas', grupo: 'Informes y registros', rol: 'ADMINISTRADOR' },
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
    enAjustes: { parte: 'sonido' },
  },
  // Los televisores con la app de Android TV: crear el PIN para vincularlos y
  // desvincularlos. Solo el administrador: vincular un televisor es darle
  // acceso permanente a la cartelera. Tambien vive en Ajustes > Sala de espera.
  {
    href: '/admin/pantallas',
    label: 'Televisores',
    grupo: 'Sistema',
    rol: 'ADMINISTRADOR',
    soloAdministrador: true,
    enAjustes: { parte: 'televisores' },
  },
  // Solo en la cuenta de demostracion: con los datos reales rehacia la jornada.
  { href: '/admin/pruebas', label: 'Simulación de carga', grupo: 'Pruebas', rol: 'ADMINISTRADOR', soloDemostracion: true },

  // --- Operador ---
  // Admisiones sin cita (SPEC-39, SPEC-36 del Backend). Llamar es de la
  // admisionista; registrar es del portero, y a la admisionista se le da con
  // "Tambien registra personas" en Usuarios.
  {
    href: SECCION_ADMISIONES,
    label: 'Admisiones',
    grupo: 'Atención',
    rol: 'ADMISIONISTA',
    descripcion: 'Llama desde una ventanilla a quien llega sin cita y lo envía a su consultorio.',
  },
  {
    href: SECCION_REGISTRAR_PERSONA,
    label: 'Registrar persona',
    grupo: 'Atención',
    rol: 'PORTERO',
    descripcion: 'Registra con nombre y apellido a quien llega sin cita y lo manda a un módulo de admisiones.',
  },
  { href: '/operador/agenda', label: 'Agenda de citas', grupo: 'Atención', rol: 'ADMISIONISTA' },
  { href: '/operador/admisiones', label: 'Registro de llegada', grupo: 'Atención', rol: 'ADMISIONISTA' },
  // Solo poner en marcha el televisor: quien abre la sala en la mañana lo
  // enciende. La configuracion de la pantalla y de la agenda vive aparte, en
  // '/admin/pantalla', que es de administracion porque ahi se cambian
  // parametros que le mueven la agenda a todo el hospital.
  { href: '/operador/pantalla', label: 'Abrir pantalla', grupo: 'Atención', rol: 'ADMISIONISTA' },
  // Filas por orden de llegada (caja, facturacion, SIAU: servicios con
  // `queueMode: "SHARED"`, SPEC-32). Rol ADMINISTRADOR: el administrador la
  // tiene siempre y a un operador hay que marcarsela en Usuarios (llave del
  // Backend `counter`). "Entregar turno" se quito (SPEC-50, pedido del dueño):
  // a quien llega sin cita se le registra en Admisiones, y estas filas solo
  // reciben turnos de un sistema conectado por Integraciones.
  {
    href: '/operador/ventanilla',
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
    descripcion: 'Puede pasar un paciente a otro profesional desde Citas.',
    grupo: 'Permisos especiales',
    rol: 'ADMINISTRADOR',
    esAccion: true,
  },
  // Llamar a cualquier persona de la fila de admisiones (SPEC-39). Apagada,
  // la admisionista llama siempre por orden de llegada.
  {
    href: ACCION_ADMISIONES_EN_CUALQUIER_ORDEN,
    label: 'Llamar en cualquier orden',
    descripcion: 'En Admisiones puede llamar a cualquier persona de la fila, no solo a la primera.',
    grupo: 'Permisos especiales',
    rol: 'ADMINISTRADOR',
    esAccion: true,
  },
  // Escribir, eliminar, sortear y activar/desactivar el PIN de un medico: lo
  // deja fuera de su consultorio en el acto o elige la llave de su puerta. El
  // administrador siempre; un operador solo si el administrador se la da
  // (decision del hospital, nov. 2026). Ver la seccion '/admin/pines'.
  {
    href: ACCION_GESTIONAR_PINES,
    label: 'Gestionar PIN de medicos',
    descripcion: 'Puede escribir, sortear, desactivar y eliminar el PIN de un medico.',
    grupo: 'Permisos especiales',
    rol: 'ADMINISTRADOR',
    esAccion: true,
  },

  // RETIRADAS del menu por decision del hospital (no borradas). Al no estar en
  // este catalogo, `puedeVerSeccion` se las niega a todo el mundo: la pantalla
  // redirige y las APIs que las exigen responden 403. Para devolver cualquiera,
  // basta con volver a listarla aqui.
  //
  // Historico: fuera mientras se define de donde van a venir esos datos. Su
  // codigo sigue en `app/admin/historico` y `app/operador/historico`.
  // (Estadisticas volvio con SPEC-33, contra `/api/statistics`.)
  //   { href: '/admin/historico', label: 'Historico', grupo: 'Informes y registros', rol: 'ADMINISTRADOR' },
  //   { href: '/operador/historico', label: 'Historico', grupo: 'Atención', rol: 'ADMISIONISTA' },
  //
  // Llamado de turnos: EL OPERADOR NO PASA TURNOS. Cada medico llama a sus
  // propios pacientes desde el enlace de su consultorio, y el operador solo
  // agenda citas y registra llegadas. Esta pantalla servia para las filas por
  // orden de llegada (ventanilla), que el hospital no usa. Su codigo sigue en
  // `app/operador/page.tsx`, y las APIs de pasar turno exigen esta seccion
  // (ver los `requireSeccion('/operador')`), asi que hoy no las puede usar
  // nadie. Si algun dia se abre una ventanilla, se descomenta y todo vuelve.
  //   { href: '/operador', label: 'Llamado de turnos', grupo: 'Atención', rol: 'ADMISIONISTA' },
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

/** Las que se pueden repartir desde Usuarios: todas menos las de la demostracion, las del administrador y las del super administrador. */
export const seccionesRepartibles: SeccionSistema[] = secciones.filter(
  (seccion) => !seccion.soloDemostracion && !seccion.soloAdministrador && seccion.rol !== 'PLATAFORMA',
)

/** Secciones que le corresponden a un rol cuando no se le recorta el acceso. */
export function seccionesDelRol(rol: RolUsuario): SeccionSistema[] {
  return secciones.filter((seccion) => seccion.rol === rol)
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
  demostracion = false,
) {
  // El super administrador y las cuentas de un negocio no comparten ninguna
  // pantalla: el Backend le respondería 403 a uno en las del otro.
  const esDeLaPlataforma = secciones.some((seccion) => seccion.href === href && seccion.rol === 'PLATAFORMA')
  if ((rol === 'PLATAFORMA') !== esDeLaPlataforma) return false
  if (!demostracion && secciones.some((seccion) => seccion.href === href && seccion.soloDemostracion)) return false
  // Va antes que la lista del usuario: una lista vieja que la incluya no basta.
  if (secciones.some((seccion) => seccion.href === href && seccion.soloAdministrador)) return rol === 'ADMINISTRADOR'
  if (seccionesDelUsuario) return seccionesDelUsuario.includes(href)
  return secciones.some((seccion) => seccion.rol === rol && seccion.href === href)
}

export const SECCION_AJUSTES = '/admin/ajustes'


/** Si el href es una llave de accion y no una pantalla. */
export function esLlaveDeAccion(href: string): boolean {
  return secciones.some((seccion) => seccion.href === href && seccion.esAccion === true)
}

/** Si el usuario puede hacer una accion con llave propia. El administrador, siempre. */
export function puedeHacerAccion(
  usuario: { rol: RolUsuario; secciones: string[] | null | undefined; demostracion?: boolean },
  accion: string,
): boolean {
  if (usuario.rol === 'ADMINISTRADOR') return true
  return puedeVerSeccion(usuario.rol, usuario.secciones, accion, usuario.demostracion) || tieneLlaveDelBackend(usuario.secciones, accion)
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
  demostracion?: boolean
}): boolean {
  const veProfesionales =
    puedeVerSeccion(usuario.rol, usuario.secciones, '/admin/profesionales', usuario.demostracion) ||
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
  demostracion?: boolean
}): boolean {
  return puedeVerSeccion(usuario.rol, usuario.secciones, SECCION_AJUSTES, usuario.demostracion)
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
 * Las que viven en Ajustes no salen para quien entra a Ajustes.
 */
export function seccionesDelMenu(
  rol: RolUsuario,
  seccionesDelUsuario?: string[] | null,
  demostracion = false,
  modoAcceso?: ModoAccesoProfesional,
): SeccionSistema[] {
  const usuario = { rol, secciones: seccionesDelUsuario, demostracion }
  return secciones.filter(
    (seccion) =>
      !seccion.esAccion &&
      puedeVerSeccion(rol, seccionesDelUsuario, seccion.href, demostracion) &&
      seccionDelModo(seccion.href, modoAcceso) &&
      destinoEnAjustes(usuario, seccion.href) === null,
  )
}

/** Primera seccion a la que el usuario si tiene acceso; su pantalla de entrada. */
export function primeraRutaPermitida(rol: RolUsuario, seccionesDelUsuario?: string[] | null) {
  // Se recorre el catalogo (no la lista del usuario) para respetar el orden del
  // menu: la entrada deberia ser la primera seccion que ve, no la primera que
  // marcaron al crearlo.
  const permitida = secciones.find(
    (seccion) => !seccion.esAccion && puedeVerSeccion(rol, seccionesDelUsuario, seccion.href),
  )
  return permitida?.href ?? '/auth/login'
}

/**
 * "Mi cuenta" es SOLO del administrador (decision del hospital): ahi cambia su
 * usuario y su contrasena. Las cuentas de los operadores las cambia el
 * administrador desde Usuarios, y la de demostracion no se toca. El super
 * administrador tambien la tiene, solo para su contrasena (SPEC-49).
 */
export function tieneMiCuenta(rol: RolUsuario, demostracion = false): boolean {
  return (rol === 'ADMINISTRADOR' || rol === 'PLATAFORMA') && !demostracion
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
