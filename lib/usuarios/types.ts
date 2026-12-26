/**
 * Tipos de dominio de los usuarios internos del sistema.
 *
 * Fuente: "Documento de Requerimientos del Sistema - Sistema de Gestion y
 * Llamado de Turnos, ESE Hospital San Rafael de Chinu, v1.0", seccion 16
 * (Administracion de usuarios) y seccion 17 (Seguridad).
 *
 * El sistema NO almacena datos del paciente: solo funcionarios (seccion 17).
 */

/**
 * Roles del negocio (SPEC-39, SPEC-36 del Backend): `ADMIN`, `ADMISSIONS`
 * (Admisionista, antes Operador) y `PORTER` (Portero, solo registra personas).
 *
 * `PLATAFORMA` es el `SUPER_ADMIN`: administra los negocios y no pertenece a
 * ninguno (SPEC-49). No se reparte desde Usuarios.
 *
 * `DUENO` es el `OWNER`: el dueño de una institucion. No administra ninguna sede;
 * hoy solo ve «Mi plan» (SPEC-79). Lo crea la plataforma, no sale en Usuarios.
 */
export type RolUsuario = RolDelNegocioLocal | 'DUENO' | 'PLATAFORMA'

/** Los roles que tiene la cuenta de un negocio. */
export type RolDelNegocioLocal = 'ADMINISTRADOR' | 'ADMISIONISTA' | 'PORTERO'

/** La sala donde opera una admisionista o un portero (`room` de `GET /users`). */
export interface SalaDelUsuario {
  id: string
  nombre: string
  piso: number | null
}

/** Usuario interno tal como lo consume la aplicacion (sin credenciales). */
export interface Usuario {
  id: string
  /** Nombre completo del funcionario. */
  nombre: string
  /** Nombre de usuario para iniciar sesion (requerimiento seccion 17). */
  usuario: string
  rol: RolDelNegocioLocal
  /** Area a la que pertenece el funcionario (ej: Facturacion, SIAU). */
  area: string | null
  activo: boolean
  /** Administra mas de una sede: su cuenta es la misma en todas (SPEC-79). */
  llevaVariasSedes?: boolean
  /** `false`: lleva sedes que quien mira no administra, y el Backend no deja tocar su cuenta. */
  sePuedeCambiar?: boolean
  fechaCreacion: string
  /** Sala fija (admisionista y portero); `null` = sin sala fija. */
  sala?: SalaDelUsuario | null
  /** Admisiones a las que manda el portero (SPEC-53); vacio = todas. */
  admisiones?: SalaDelUsuario[]
  /** La ventanilla fija de la admisionista (SPEC-53); `null` = la elige al entrar. */
  ventanilla?: { id: string; nombre: string } | null
  /** Consultorios a los que envia la admisionista (SPEC-47); vacio = no puede enviar. */
  consultoriosQueEnvia?: { id: string; nombre: string }[]
  /**
   * Secciones del menu (hrefs) a las que puede entrar un OPERADOR. `null` o
   * `undefined` significa acceso a todas las secciones de su rol. Se ignora
   * para ADMINISTRADOR, que siempre ve todo.
   */
  secciones?: string[] | null
  /** Sube con cada cambio de contrasena; invalida las sesiones anteriores. */
  versionCredenciales?: number
  /**
   * Cuenta de DEMOSTRACION: todo lo que hace se lee y se escribe en el
   * hospital de mentira (`lib/demostracion/mundo.ts`), nunca en la base real.
   */
  esDemostracion?: boolean
}

/** Datos para crear o editar un usuario desde la administracion. */
export interface DatosUsuario {
  nombre: string
  usuario: string
  rol: RolDelNegocioLocal
  area?: string | null
  activo?: boolean
  /** Solo al crear o al cambiar la contrasena. */
  password?: string
  secciones?: string[] | null
  esDemostracion?: boolean
}
