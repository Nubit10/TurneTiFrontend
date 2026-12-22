/**
 * CONTRATO CON EL BACKEND: inicio y cierre de sesion de funcionarios.
 * NO CAMBIAR EL CONTRATO SOLO AQUI (ver `docs/specs/SPEC-03-contrato-backend.md`).
 *
 *   POST /api/auth/login   { username, password }  (solo esos dos campos)
 *     200 -> RespuestaDeIngreso (traducida por `lib/backend/adaptador-ingreso.ts`:
 *            el Backend real responde en ingles y con roles ADMIN/OPERATOR)
 *     401 -> usuario o contrasena incorrectos
 *     429 -> demasiados intentos fallidos: esperar hasta 15 minutos
 *     503 -> la fuente de usuarios no responde, o el sistema del negocio
 *            (SPEC-44) no valido al usuario: `message` se muestra tal cual
 *
 *   GET  /api/auth/check-status (Bearer) -> la misma respuesta con un token
 *     nuevo. El token dura 2 h; se renueva hasta 12 h desde el login.
 *
 *   GET  /api/auth/sections (Bearer) -> catalogo de secciones del menu.
 *     `sections === null` en el usuario = las de su rol (ADMIN ve todo).
 *
 *   POST /api/auth/logout  (Authorization: Bearer <token>)
 *     204 -> el token deja de valer en el Backend
 *
 * Cualquier otra ruta privada responde 401 si el token vencio, se revoco o la
 * cuenta se desactivo: el Frontend lo trata como "sesion caida".
 */
import type { RolUsuario } from '@/lib/usuarios/types'
import type { FuenteDeIngreso } from '@/lib/contratos/inicio-de-sesion-externo'

export interface UsuarioDeLaSesion {
  id: string
  nombre: string
  usuario: string
  rol: RolUsuario
  area: string | null
  /** Secciones del menu permitidas para OPERADOR; `null` = todas. */
  secciones: string[] | null
  esDemostracion: boolean
  /** SPEC-44: `EXTERNAL` = entra con el usuario del sistema del negocio (sin contrasena de DigiTurno). */
  entraCon: FuenteDeIngreso
  /** El usuario en el sistema del negocio, si no es el mismo. */
  usuarioExterno: string | null
  /** Nombre del negocio de la cuenta (`business.name`); `null` = super administrador. */
  negocio: string | null
}

export interface RespuestaDeIngreso {
  /** Token de acceso del Backend (Bearer). */
  token: string
  /** Epoch ms en que el token vence. */
  expiraEn: number
  usuario: UsuarioDeLaSesion
}

export type CodigoDeEspera = 'cuenta_en_espera' | 'origen_en_espera'

export const RUTA_LOGIN_BACKEND = '/api/auth/login'
export const RUTA_LOGOUT_BACKEND = '/api/auth/logout'
export const RUTA_RENOVAR_BACKEND = '/api/auth/check-status'

/** `PATCH { currentPassword, newPassword }` -> 204. Cierra las sesiones abiertas de la cuenta, esta incluida. */
export const RUTA_CONTRASENA_BACKEND = '/api/auth/password'

/**
 * La misma ruta como la pide el navegador. Lo que empieza por `/api/auth/` es
 * de Auth.js y no sale del Frontend, asi que `proxy.ts` la traduce.
 */
export const RUTA_CAMBIAR_MI_CONTRASENA = '/api/account/password'
