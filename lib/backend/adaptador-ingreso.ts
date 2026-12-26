/**
 * Traduce el inicio de sesion entre el Frontend y el Backend real (DigiTurno
 * API, NestJS). TypeScript puro: sin red, sin React, sin `server-only`, para
 * poder probarlo con `node --test`.
 *
 * Lo que pide el Backend (OpenAPI en `<TURNOS_API_URL>/api/docs`):
 *
 *   POST /api/auth/login        { username, password }  (SOLO esos dos: el
 *                               Backend rechaza cualquier otro campo con 400)
 *     200 -> { token, expiresAt, ...usuario (id, fullName, username, role,
 *              sections, businessId, business { id, name, code }) }
 *     401 -> usuario o contrasena incorrectos
 *     429 -> demasiados intentos: esperar hasta 15 minutos
 *   GET  /api/auth/check-status (Bearer) -> la misma forma, con un token nuevo
 *
 * El negocio sale de la cuenta: el usuario es unico en toda la plataforma.
 * La respuesta se lee con tolerancia (usuario plano o anidado en `user`) y,
 * si no se reconoce, se devuelve `null` para que la sesion NO se abra con
 * datos inventados.
 */
import type { RespuestaDeIngreso, UsuarioDeLaSesion } from '@/lib/contratos/autenticacion'
import type { RolUsuario } from '@/lib/usuarios/types'
import { LLAVES_RETIRADAS, RUTA_DE_LA_LLAVE } from '@/lib/ajustes-del-negocio/backend'

export interface CuerpoDeIngresoDelBackend {
  username: string
  password: string
}

export function cuerpoDeIngreso(usuario: string, password: string): CuerpoDeIngresoDelBackend {
  return { username: usuario, password }
}

type Objeto = Record<string, unknown>

const esObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)

function primerTexto(origen: Objeto, llaves: string[]): string | null {
  for (const llave of llaves) {
    const valor = origen[llave]
    if (typeof valor === 'string' && valor.trim()) return valor
    if (typeof valor === 'number') return String(valor)
  }
  return null
}

const ROLES: Record<string, RolUsuario> = {
  ADMIN: 'ADMINISTRADOR',
  ADMINISTRADOR: 'ADMINISTRADOR',
  // El dueño de una institucion: ve su plan y no administra sedes (SPEC-79).
  OWNER: 'DUENO',
  // Administra los negocios, no uno: no tiene turnos ni citas (SPEC-49).
  SUPER_ADMIN: 'PLATAFORMA',
  SUPERADMIN: 'PLATAFORMA',
  // SPEC-36 del Backend: los Operadores pasaron a Admisionistas. OPERATOR se
  // sigue leyendo por si llega una sesion vieja.
  ADMISSIONS: 'ADMISIONISTA',
  ADMISIONISTA: 'ADMISIONISTA',
  OPERATOR: 'ADMISIONISTA',
  OPERADOR: 'ADMISIONISTA',
  PORTER: 'PORTERO',
  PORTERO: 'PORTERO',
}

export function rolDelBackend(valor: unknown): RolUsuario | null {
  return typeof valor === 'string' ? (ROLES[valor.trim().toUpperCase()] ?? null) : null
}

/** Epoch ms del `exp` de un JWT, sin verificar la firma (eso lo hace el Backend). */
export function vencimientoDelJwt(token: string): number | null {
  const partes = token.split('.')
  if (partes.length !== 3) return null
  try {
    const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/')
    const datos: unknown = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')))
    return esObjeto(datos) && typeof datos.exp === 'number' ? datos.exp * 1000 : null
  } catch {
    return null
  }
}

function vencimiento(cuerpo: Objeto, token: string, ahora: number): number | null {
  const directo = cuerpo.expiraEn ?? cuerpo.expiresAt
  if (typeof directo === 'number') return directo
  if (typeof directo === 'string' && !Number.isNaN(Date.parse(directo))) return Date.parse(directo)
  const segundos = cuerpo.expiresIn ?? cuerpo.expires_in
  if (typeof segundos === 'number') return ahora + segundos * 1000
  return vencimientoDelJwt(token)
}

/**
 * El Backend manda LLAVES (`appointments`, `action:change-professional`) y el
 * menu del Frontend decide con RUTAS (`/admin/citas`). Sin traducirlas, un
 * operador con permisos no tenia ninguna pantalla permitida y el login lo
 * devolvia a la misma pagina. Las llaves que aun no se conocen pasan tal cual.
 */
export const RUTA_DE_LA_ACCION: Readonly<Record<string, string>> = {
  'action:change-professional': '/acciones/cambiar-profesional',
  'action:admissions-free-order': '/acciones/admisiones-en-cualquier-orden',
  'action:manage-pins': '/acciones/gestionar-pines',
}

function rutaDeLaLlave(llave: string): string {
  return RUTA_DE_LA_LLAVE[llave] ?? RUTA_DE_LA_ACCION[llave] ?? llave
}

export function secciones(valor: unknown): string[] | null {
  if (!Array.isArray(valor) || !valor.every((s) => typeof s === 'string')) return null
  return [...new Set(valor.filter((llave) => !LLAVES_RETIRADAS.has(llave)).map(rutaDeLaLlave))]
}

/**
 * Lee la respuesta 200 del login. El usuario puede venir anidado (`user` o
 * `usuario`) o en la raiz junto al token.
 */
export function leerRespuestaDeIngreso(cuerpo: unknown, ahora = Date.now()): RespuestaDeIngreso | null {
  if (!esObjeto(cuerpo)) return null
  const token = primerTexto(cuerpo, ['token', 'accessToken', 'access_token'])
  if (!token) return null

  const anidado = [cuerpo.user, cuerpo.usuario].find(esObjeto)
  const datos: Objeto = anidado ?? cuerpo

  const id = primerTexto(datos, ['id', 'userId', 'sub'])
  const usuario = primerTexto(datos, ['username', 'usuario'])
  const rol = rolDelBackend(datos.role ?? datos.rol)
  const expiraEn = vencimiento(cuerpo, token, ahora)
  if (!id || !usuario || !rol || expiraEn === null) return null

  const area = datos.area
  const sesion: UsuarioDeLaSesion = {
    id,
    usuario,
    nombre: primerTexto(datos, ['fullName', 'nombre', 'name']) ?? usuario,
    rol,
    area: typeof area === 'string' && area.trim() ? area : null,
    secciones: secciones(datos.sections ?? datos.secciones),
    esDemostracion: datos.isDemo === true || datos.esDemostracion === true,
    negocio: nombreDelNegocio(cuerpo),
    negocioId: typeof datos.businessId === 'string' ? datos.businessId : null,
    llevaVariasSedes: rol === 'ADMINISTRADOR' && datos.managesSites === true,
  }
  return { token, expiraEn, usuario: sesion }
}

function negocioDelCuerpo(cuerpo: unknown): Objeto | null {
  if (!esObjeto(cuerpo)) return null
  const datos = [cuerpo.user, cuerpo.usuario].find(esObjeto) ?? cuerpo
  return [datos.business, cuerpo.business].find(esObjeto) ?? null
}

/** `business.code` del usuario (plano o anidado en `user`). */
export function codigoDelNegocio(cuerpo: unknown): string | null {
  const negocio = negocioDelCuerpo(cuerpo)
  return negocio && typeof negocio.code === 'string' ? negocio.code : null
}

/** `business.name`: el negocio de la cuenta. El super administrador no tiene. */
export function nombreDelNegocio(cuerpo: unknown): string | null {
  const negocio = negocioDelCuerpo(cuerpo)
  return negocio ? primerTexto(negocio, ['name']) : null
}

/** Con cuanta anticipacion se pide un token nuevo (`GET /api/auth/check-status`). */
export const MS_ANTES_DE_RENOVAR = 15 * 60 * 1000

/** El token del Backend sigue vivo pero esta por vencer: toca renovarlo. */
export function debeRenovarElToken(expiraEn: number, ahora = Date.now()): boolean {
  return expiraEn > ahora && expiraEn - ahora <= MS_ANTES_DE_RENOVAR
}

/** Solo los nombres de las llaves (nunca valores): para diagnosticar sin filtrar el token. */
export function formaDelCuerpo(cuerpo: unknown): string {
  if (!esObjeto(cuerpo)) return typeof cuerpo
  return Object.entries(cuerpo)
    .map(([llave, valor]) => (esObjeto(valor) ? `${llave}{${Object.keys(valor).join(',')}}` : llave))
    .join(', ')
}
