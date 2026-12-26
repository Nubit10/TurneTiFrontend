/**
 * Cliente REST del Backend para el SERVIDOR del Frontend (Server Components,
 * Server Actions y Auth.js). Los componentes de cliente no lo usan: llaman a
 * `/api/*` con `lib/api/cliente.ts` y el proxy hace el resto.
 *
 * Patron tomado de VibetelFrontEnd (token del Backend dentro de la sesion de
 * Auth.js, enviado como `Authorization: Bearer`), centralizado aqui en vez de
 * repetirlo en cada pantalla.
 */
import 'server-only'
import { headers } from 'next/headers'
import { getToken } from 'next-auth/jwt'
import { COOKIE_DE_LA_SESION, useSecureAuthCookies } from '@/lib/auth-cookies'
import { CABECERA_SIN_AVISO_NGROK, MS_ESPERA_BACKEND, rutaEnElBackend } from './config'

/** El Backend contesto con un error HTTP. Conserva el codigo y el cuerpo. */
export class ErrorDelBackend extends Error {
  readonly status: number
  readonly cuerpo: unknown

  constructor(mensaje: string, status: number, cuerpo: unknown = null) {
    super(mensaje)
    this.name = 'ErrorDelBackend'
    this.status = status
    this.cuerpo = cuerpo
  }
}

/** El Backend no respondio (caido, red o tiempo agotado). */
export class BackendNoDisponible extends Error {
  constructor(causa?: unknown) {
    super('El Backend no respondió.', { cause: causa })
    this.name = 'BackendNoDisponible'
  }
}

export interface OpcionesDePeticion extends Omit<RequestInit, 'body'> {
  /** Token del Backend. Sin indicar: el de la sesion de quien hace la peticion. */
  token?: string | null
  /** Se envia como JSON. */
  cuerpo?: unknown
  busqueda?: string
}

/** El token del Backend guardado en la sesion de Auth.js (cookie cifrada). */
export async function tokenDeLaSesion(): Promise<string | null> {
  const token = await getToken({
    req: { headers: await headers() },
    secret: process.env.NEXTAUTH_SECRET,
    secureCookie: useSecureAuthCookies,
    cookieName: COOKIE_DE_LA_SESION,
  })
  return typeof token?.accessToken === 'string' ? token.accessToken : null
}

function mensajeDelCuerpo(cuerpo: unknown, status: number): string {
  // NestJS: `{ message: string | string[], error, statusCode }`. `message` es el
  // texto util ("Usuario o contraseña incorrectos."); `error` es solo "Unauthorized".
  if (cuerpo && typeof cuerpo === 'object' && 'message' in cuerpo) {
    const { message } = cuerpo
    if (typeof message === 'string') return message
    if (Array.isArray(message) && message.every((m) => typeof m === 'string')) return message.join(' ')
  }
  if (cuerpo && typeof cuerpo === 'object' && 'error' in cuerpo && typeof cuerpo.error === 'string') return cuerpo.error
  return `El Backend respondió ${status}.`
}

/**
 * De quien es la peticion: la direccion que escribe nginx. Sin ella, para el
 * Backend todos los ingresos vienen de este servidor, y unos cuantos intentos
 * fallidos de cualquiera frenaban la entrada de todos los hospitales (SPEC-69).
 * Fuera de una peticion (al compilar, en una prueba) no hay cabeceras.
 */
async function direccionDelCliente(): Promise<string | null> {
  try {
    return (await headers()).get('x-forwarded-for')
  } catch {
    return null
  }
}

export async function pedirAlBackend<T>(ruta: string, opciones: OpcionesDePeticion = {}): Promise<T> {
  const { token: tokenIndicado, cuerpo, busqueda, headers: cabecerasExtra, ...init } = opciones
  const token = tokenIndicado === undefined ? await tokenDeLaSesion() : tokenIndicado
  const cabeceras = new Headers(cabecerasExtra)
  cabeceras.set('Accept', 'application/json')
  cabeceras.set(CABECERA_SIN_AVISO_NGROK, 'true')
  if (cuerpo !== undefined) cabeceras.set('Content-Type', 'application/json')
  if (token) cabeceras.set('Authorization', `Bearer ${token}`)
  const cliente = await direccionDelCliente()
  if (cliente) cabeceras.set('X-Forwarded-For', cliente)

  let respuesta: Response
  try {
    respuesta = await fetch(rutaEnElBackend(ruta, busqueda), {
      ...init,
      headers: cabeceras,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      cache: 'no-store',
      signal: init.signal ?? AbortSignal.timeout(MS_ESPERA_BACKEND),
    })
  } catch (error) {
    throw new BackendNoDisponible(error)
  }

  const texto = await respuesta.text()
  let datos: unknown = null
  try {
    datos = texto ? JSON.parse(texto) : null
  } catch {
    datos = texto
  }
  if (!respuesta.ok) throw new ErrorDelBackend(mensajeDelCuerpo(datos, respuesta.status), respuesta.status, datos)
  return datos as T
}
