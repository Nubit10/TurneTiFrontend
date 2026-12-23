/**
 * Usuarios contra `/api/users` del Backend (SPEC-39; antes `/api/usuarios`
 * del monolito, T-03.2). TypeScript puro.
 *
 * El Backend habla en llaves de seccion (`admissions`, `action:...`) y el
 * Frontend en rutas del menu: aqui se traduce en los dos sentidos. Con
 * SPEC-44 cada cuenta dice como entra (`authSource`). Lo que no
 * se conoce pasa tal cual, para no perder secciones al guardar.
 */
import { RUTA_DE_LA_LLAVE } from '@/lib/ajustes-del-negocio/backend'
import { RUTA_DE_LA_ACCION, rolDelBackend, secciones as seccionesDesdeLlaves } from '@/lib/backend/adaptador-ingreso'
import type { RolDelNegocio } from '@/lib/contratos/admisiones'
import type { RolDelNegocioLocal, RolUsuario, SalaDelUsuario, Usuario } from './types'

type Objeto = Record<string, unknown>
const esObjeto = (v: unknown): v is Objeto => typeof v === 'object' && v !== null && !Array.isArray(v)
const texto = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null)

const LLAVE_DE_LA_RUTA: Readonly<Record<string, string>> = Object.fromEntries(
  [...Object.entries(RUTA_DE_LA_LLAVE), ...Object.entries(RUTA_DE_LA_ACCION)].map(([llave, ruta]) => [ruta, llave]),
)

/** La ruta del menu como llave del Backend (la desconocida, igual). */
export const llaveDeLaSeccion = (ruta: string) => LLAVE_DE_LA_RUTA[ruta] ?? ruta

export const ROL_PARA_EL_BACKEND: Readonly<Record<RolDelNegocioLocal, RolDelNegocio>> = {
  ADMINISTRADOR: 'ADMIN',
  ADMISIONISTA: 'ADMISSIONS',
  PORTERO: 'PORTER',
}

/** Un rol de las cuentas de un negocio; el super administrador no es una de ellas. */
function rolDelNegocio(v: unknown): RolDelNegocioLocal | null {
  const rol: RolUsuario | null = rolDelBackend(v)
  return rol === 'PLATAFORMA' ? null : rol
}

function salaDelUsuario(v: unknown): SalaDelUsuario | null {
  if (!esObjeto(v)) return null
  const id = texto(v.id)
  const nombre = texto(v.name)
  return id && nombre ? { id, nombre, piso: texto(v.floor) } : null
}

/** Un usuario de `GET /api/users`; sin id, usuario o rol conocido se descarta. */
export function usuarioDesdeBackend(v: unknown): Usuario | null {
  if (!esObjeto(v)) return null
  const id = texto(v.id)
  const usuario = texto(v.username) ?? texto(v.usuario)
  const rol = rolDelNegocio(v.role ?? v.rol)
  if (!id || !usuario || !rol) return null
  const sala = salaDelUsuario(v.room)
  const ventanilla = salaDelUsuario(v.desk)
  return {
    id,
    usuario,
    nombre: texto(v.fullName) ?? texto(v.nombre) ?? texto(v.name) ?? usuario,
    rol,
    area: texto(v.area),
    activo: v.isActive !== false && v.activo !== false,
    fechaCreacion: texto(v.createdAt) ?? texto(v.fechaCreacion) ?? '',
    secciones: seccionesDesdeLlaves(v.sections ?? v.secciones),
    sala: rol === 'ADMINISTRADOR' ? null : sala,
    admisiones: Array.isArray(v.admissionRooms) ? v.admissionRooms.map(salaDelUsuario).filter((s) => s !== null) : [],
    ventanilla: ventanilla ? { id: ventanilla.id, nombre: ventanilla.nombre } : null,
    entraCon: v.authSource === 'EXTERNAL' ? 'EXTERNAL' : 'LOCAL',
    usuarioExterno: texto(v.externalUsername),
    consultoriosQueEnvia: Array.isArray(v.referralOffices)
      ? v.referralOffices.flatMap((c) => (esObjeto(c) && texto(c.id) ? [{ id: c.id as string, nombre: texto(c.name) ?? 'Consultorio' }] : []))
      : [],
  }
}

/** `GET /api/users`: un arreglo, o envuelto en `{ users }` / `{ usuarios }`. */
export function usuariosDesdeBackend(v: unknown): Usuario[] {
  const arreglo = Array.isArray(v) ? v : esObjeto(v) ? (Array.isArray(v.users) ? v.users : Array.isArray(v.usuarios) ? v.usuarios : []) : []
  return arreglo.map(usuarioDesdeBackend).filter((u): u is Usuario => u !== null)
}

/** Una tarjeta de rol (`GET /api/users/roles`). */
export interface RolDisponible {
  rol: RolDelNegocioLocal
  etiqueta: string
  descripcion: string
  usaSala: boolean
  /** Se le eligen los consultorios a los que envia (SPEC-47). */
  enviaAConsultorios: boolean
  /** En rutas del menu. */
  seccionesPorDefecto: string[]
}

/** Si el Backend no las da, las tres de siempre con textos propios. */
export const ROLES_DE_RESPALDO: readonly RolDisponible[] = [
  { rol: 'ADMINISTRADOR', etiqueta: 'Administrador', descripcion: 'Configura el negocio y ve todo el sistema.', usaSala: false, enviaAConsultorios: false, seccionesPorDefecto: [] },
  { rol: 'ADMISIONISTA', etiqueta: 'Admisionista', descripcion: 'Llama desde una ventanilla de admisiones a quien llega sin cita.', usaSala: true, enviaAConsultorios: false, seccionesPorDefecto: [] },
  { rol: 'PORTERO', etiqueta: 'Portero', descripcion: 'Registra con nombre y apellido a quien llega y elige a qué admisión va.', usaSala: true, enviaAConsultorios: false, seccionesPorDefecto: ['/operador/registrar'] },
]

export function rolesDesdeBackend(v: unknown): RolDisponible[] {
  const arreglo = Array.isArray(v) ? v : esObjeto(v) && Array.isArray(v.roles) ? v.roles : []
  const leidos = arreglo
    .map((r): RolDisponible | null => {
      if (!esObjeto(r)) return null
      const rol = rolDelNegocio(r.role)
      if (!rol) return null
      const respaldo = ROLES_DE_RESPALDO.find((x) => x.rol === rol)!
      return {
        rol,
        etiqueta: texto(r.label) ?? respaldo.etiqueta,
        descripcion: texto(r.description) ?? respaldo.descripcion,
        usaSala: typeof r.usesRoom === 'boolean' ? r.usesRoom : respaldo.usaSala,
        enviaAConsultorios: r.usesReferralOffices === true,
        seccionesPorDefecto: seccionesDesdeLlaves(r.defaultSections) ?? respaldo.seccionesPorDefecto,
      }
    })
    .filter((r): r is RolDisponible => r !== null)
  // Sin repetidos y en el orden de siempre.
  return ROLES_DE_RESPALDO.map((base) => leidos.find((r) => r.rol === base.rol)).filter((r): r is RolDisponible => r !== undefined)
}

export interface DatosDelFormulario {
  nombre: string
  usuario: string
  rol: RolDelNegocioLocal
  area: string
  password: string
  /** Rutas del menu; `null` = las de su rol. */
  secciones: string[] | null
  /** `null` = sin sala fija. */
  salaId: string | null
  /** Portero: a que admisiones puede mandar; `[]` = todas. Sin ella, el Backend conserva las que tenia. */
  admisionIds?: string[]
  /** Admisionista: su ventanilla fija; `null` = la elige al entrar. Sin ella, sigue como estaba. */
  ventanillaId?: string | null
  /** La lista completa de consultorios a los que envia; sin ella, el Backend conserva los que tenia. */
  consultorioIds?: string[]
  /** SPEC-44: de fabrica `LOCAL`. */
  entraCon?: 'LOCAL' | 'EXTERNAL'
  /** Solo con `EXTERNAL`; vacio = el mismo usuario de DigiTurno. */
  usuarioExterno?: string
}

/**
 * El cuerpo de `POST|PATCH /api/users`. El portero va sin secciones (el
 * Backend rechaza cualquier otra que no sea registrar); el administrador, sin
 * sala ni secciones.
 */
export function cuerpoDeUsuario(datos: DatosDelFormulario, alCrear: boolean): Record<string, unknown> {
  const cuerpo: Record<string, unknown> = {
    fullName: datos.nombre.trim(),
    username: datos.usuario.trim(),
    role: ROL_PARA_EL_BACKEND[datos.rol],
    area: datos.area.trim() || null,
    roomId: datos.rol === 'ADMINISTRADOR' ? null : datos.salaId,
  }
  // SPEC-53: el portero lleva su lista de admisiones, y la admisionista su
  // ventanilla; con ellas la sala no se manda (la pone el Backend).
  if (datos.rol === 'PORTERO') {
    delete cuerpo.roomId
    if (datos.admisionIds) cuerpo.admissionRoomIds = [...new Set(datos.admisionIds)]
  }
  if (datos.rol === 'ADMISIONISTA' && datos.ventanillaId !== null) {
    delete cuerpo.roomId
    if (datos.ventanillaId) cuerpo.deskId = datos.ventanillaId
  } else if (datos.rol === 'ADMISIONISTA') cuerpo.deskId = null
  if (datos.rol === 'ADMISIONISTA') cuerpo.sections = datos.secciones ? datos.secciones.map(llaveDeLaSeccion) : null
  else if (!alCrear) cuerpo.sections = datos.rol === 'PORTERO' ? [] : null
  if (datos.rol === 'ADMISIONISTA' && datos.consultorioIds) cuerpo.referralOfficeIds = [...new Set(datos.consultorioIds)]
  // SPEC-44: la cuenta EXTERNAL no lleva contrasena de DigiTurno; la LOCAL no
  // lleva `externalUsername` (el Backend lo rechaza).
  const entraCon = datos.entraCon ?? 'LOCAL'
  cuerpo.authSource = entraCon
  if (entraCon === 'EXTERNAL') cuerpo.externalUsername = datos.usuarioExterno?.trim() || null
  else if (datos.password) cuerpo.password = datos.password
  return cuerpo
}

/** Cuantos porteros activos hay: decide si "Tambien registra personas" nace encendido. */
export function porterosActivos(usuarios: readonly Usuario[]): number {
  return usuarios.filter((u) => u.rol === 'PORTERO' && u.activo).length
}

/** "Hay 2 porteros registrando: esta cuenta solo llamará." */
export function motivoDeRegistrar(porteros: number): string {
  if (porteros === 0) return 'No hay porteros activos: alguien tiene que registrar a quien llega.'
  return porteros === 1 ? 'Hay 1 portero registrando: esta cuenta solo llamará.' : `Hay ${porteros} porteros registrando: esta cuenta solo llamará.`
}
