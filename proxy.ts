/**
 * La puerta del Frontend hacia el Backend externo.
 *
 * 1. `/api/*` SE REENVIA AL BACKEND (`TURNOS_API_URL`), con el token de la
 *    sesion como `Authorization: Bearer`. Las pantallas siguen llamando a
 *    `/api/...` en su propio origen: no necesitan CORS, el token nunca llega
 *    al JavaScript del navegador, y las cookies que pone el Backend (PIN del
 *    medico, televisor) quedan en este mismo dominio. Los canales en vivo
 *    (SSE) pasan igual, en streaming.
 *
 *    `/api/auth/*` NO se reenvia: es la sesion de Auth.js de este Frontend
 *    (ver `lib/auth.ts`). Por eso cambiar la contrasena propia, que en el
 *    Backend es `/api/auth/password`, entra aqui por `/api/account/password`.
 *
 * 2. Los cambios (POST, PUT, PATCH, DELETE) solo se aceptan desde el propio
 *    sistema (`lib/seguridad/origenes-permitidos.ts`). Es defensa en
 *    profundidad: el Backend valida lo mismo.
 *
 * 3. EL MEDICO (SPEC-19) entra con su PIN y el Backend le da un token propio.
 *    `POST /api/doctor/session` lo hace esta puerta: guarda el token en la
 *    cookie `turnos_medico` (`HttpOnly`, solo `/api/doctor`) y al navegador
 *    le devuelve la respuesta sin el. Las demas `/api/doctor/*` salen con ese
 *    token como Bearer, nunca con el del personal.
 *
 * 4. EL TELEVISOR (SPEC-40) muestra un codigo de 6 digitos y pregunta
 *    `GET /api/screens/pairing/:id` hasta que lo vinculan: esa pregunta la
 *    hace esta puerta y, con `linked`, guarda el token en la cookie
 *    `turnos_televisor` (`HttpOnly`, solo `/api/screens`) y al navegador le
 *    da la respuesta sin el. `POST /api/screens/pairing` sale sin token. La
 *    entrada vieja `POST /api/screens/link` (SPEC-23) se guarda igual. `GET /api/screens/board` y
 *    `/api/screens/stream` salen con ese token; sin cookie, 401
 *    `screen_not_linked` sin llamar al Backend. `DELETE /api/screens/link` lo
 *    responde esta puerta: borra la cookie (el televisor vuelve al PIN).
 *
 * 5. LOS ENLACES VIEJOS DE CONSULTORIO YA NO DAN ENTRADA: `/consultorio/<token>`
 *    manda a la pantalla del PIN y borra la cookie de consultorio que hubiera.
 *
 * SE LLAMA `proxy.ts` Y NO `middleware.ts` porque es el convenio de Next 16.
 */
import { NextResponse, type NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { useSecureAuthCookies } from '@/lib/auth-cookies'
import { CABECERA_SIN_AVISO_NGROK, rutaEnElBackend } from '@/lib/backend/config'
import { respaldoDeRutaPendiente } from '@/lib/backend/rutas-pendientes'
import { RUTA_CAMBIAR_MI_CONTRASENA, RUTA_CONTRASENA_BACKEND } from '@/lib/contratos/autenticacion'
import { COOKIE_DEL_MEDICO, RUTA_SESION_DEL_MEDICO } from '@/lib/contratos/consultorio-del-medico'
import { SEGUNDOS_DE_LA_SESION_DEL_MEDICO, sinToken, tokenDeLaSesion } from '@/lib/consultorio/sesion-del-medico'
import {
  CODIGO_TELEVISOR_SIN_VINCULAR,
  COOKIE_DEL_TELEVISOR,
  RUTA_EMPAREJAR_TELEVISOR,
  RUTA_VINCULAR_TELEVISOR,
  esRutaConTokenDelTelevisor,
  esRutaDeUnEmparejamiento,
  SEGUNDOS_DE_LA_COOKIE_DEL_TELEVISOR,
} from '@/lib/contratos/televisores'
import { VERSION_DEL_SISTEMA } from '@/lib/version/version-del-sistema'
import { esMetodoQueCambiaEstado, esOrigenAceptado, origenesDeclarados } from '@/lib/seguridad/origenes-permitidos'

/** El mismo nombre que pone el Backend al acertar el PIN del medico. */
const COOKIE_CONSULTORIO = 'turnos_consultorio'

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (pathname.startsWith('/api/auth/')) return NextResponse.next()
  if (pathname.startsWith('/api/')) return responderRutaPendiente(request) ?? reenviarAlBackend(request)
  return retirarEnlaceDeConsultorio(request)
}

function retirarEnlaceDeConsultorio(request: NextRequest) {
  const respuesta = NextResponse.redirect(new URL('/medico', request.url))
  respuesta.cookies.set(COOKIE_CONSULTORIO, '', { path: '/api/consultorio', maxAge: 0 })
  return respuesta
}

/** Lo que el Backend aun no tiene se responde aqui (ver `lib/backend/rutas-pendientes.ts`). */
function responderRutaPendiente(request: NextRequest) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null
  const respaldo = respaldoDeRutaPendiente(request.nextUrl.pathname, request.nextUrl.searchParams, VERSION_DEL_SISTEMA)
  if (!respaldo) return null
  if (respaldo.tipo === 'redirigir') return NextResponse.redirect(new URL(respaldo.destino, request.url))
  return NextResponse.json(respaldo.cuerpo, { headers: { 'Cache-Control': 'no-store' } })
}

async function reenviarAlBackend(request: NextRequest) {
  if (esMetodoQueCambiaEstado(request.method) && !esOrigenAceptado(cabecerasDeOrigen(request), declarados())) {
    return NextResponse.json(
      { error: 'Esta accion solo se puede hacer desde el propio sistema de turnos. Abre el sistema y vuelve a intentarlo.' },
      { status: 403 },
    )
  }

  const { pathname } = request.nextUrl
  const esDelMedico = pathname.startsWith('/api/doctor/')
  if (esDelMedico && pathname === RUTA_SESION_DEL_MEDICO && request.method === 'POST') return abrirSesionDelMedico(request)
  if (pathname === RUTA_VINCULAR_TELEVISOR && request.method === 'POST') return vincularTelevisor(request)
  if (pathname === RUTA_VINCULAR_TELEVISOR && request.method === 'DELETE') return olvidarTelevisor()
  if (esRutaDeUnEmparejamiento(pathname) && request.method === 'GET') return preguntarPorElEmparejamiento(request)
  const esElEmparejamiento = pathname === RUTA_EMPAREJAR_TELEVISOR

  const esDelTelevisor = esRutaConTokenDelTelevisor(pathname)
  const cabeceras = cabecerasHaciaElBackend(request)
  // El televisor sin vincular pide su codigo sin ningun token.
  const token = esElEmparejamiento
    ? undefined
    : esDelMedico
      ? request.cookies.get(COOKIE_DEL_MEDICO)?.value
      : esDelTelevisor
        ? request.cookies.get(COOKIE_DEL_TELEVISOR)?.value
        : await tokenDelPersonal(request)
  if (esDelTelevisor && !token) {
    return NextResponse.json(
      { statusCode: 401, code: CODIGO_TELEVISOR_SIN_VINCULAR, message: 'Este televisor no esta vinculado. Vinculalo con el codigo que muestra.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  if (token) cabeceras.set('authorization', `Bearer ${token}`)

  const destino = rutaEnElBackend(pathname === RUTA_CAMBIAR_MI_CONTRASENA ? RUTA_CONTRASENA_BACKEND : pathname, request.nextUrl.search)
  const respuesta = NextResponse.rewrite(destino, { request: { headers: cabeceras } })
  if (pathname === RUTA_SESION_DEL_MEDICO && request.method === 'DELETE') borrarCookieDelMedico(respuesta)
  return respuesta
}

async function tokenDelPersonal(request: NextRequest) {
  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET, secureCookie: useSecureAuthCookies })
  return typeof token?.accessToken === 'string' ? token.accessToken : undefined
}

function cabecerasHaciaElBackend(request: NextRequest) {
  const cabeceras = new Headers(request.headers)
  // El token lo pone solo esta puerta: el que trajera el navegador se descarta.
  cabeceras.delete('authorization')
  cabeceras.set('x-forwarded-host', request.headers.get('host') ?? request.nextUrl.host)
  cabeceras.set('x-forwarded-proto', request.nextUrl.protocol.replace(':', ''))
  cabeceras.set(CABECERA_SIN_AVISO_NGROK, 'true')
  return cabeceras
}

const SIN_CONEXION_CON_EL_BACKEND = 'Sin conexion con el servidor. Revisa el internet e intenta de nuevo.'

interface CookieDelToken {
  nombre: string
  ruta: string
  segundos: number
  /** Lo que dice el 502 si el Backend respondio bien pero sin token. */
  sinToken: string
  /** `GET` sin cuerpo (la pregunta del emparejamiento); por defecto `POST`. */
  metodo?: 'GET' | 'POST'
  /** Una respuesta buena sin token se pasa tal cual (el emparejamiento que sigue esperando). */
  tokenOpcional?: boolean
}

/**
 * El ingreso del medico lo pide esta puerta para quedarse con el token: el
 * navegador recibe la misma respuesta sin el, y la cookie `HttpOnly`.
 */
function abrirSesionDelMedico(request: NextRequest) {
  return ingresarYGuardarElToken(request, {
    nombre: COOKIE_DEL_MEDICO,
    ruta: '/api/doctor',
    segundos: SEGUNDOS_DE_LA_SESION_DEL_MEDICO,
    sinToken: 'El servidor no entrego la sesion del medico. Vuelve a intentarlo.',
  })
}

/** Igual con el televisor: la cookie vive lo mas que deja el navegador, hasta que lo desvinculen. */
function vincularTelevisor(request: NextRequest) {
  return ingresarYGuardarElToken(request, {
    nombre: COOKIE_DEL_TELEVISOR,
    ruta: '/api/screens',
    segundos: SEGUNDOS_DE_LA_COOKIE_DEL_TELEVISOR,
    sinToken: 'El servidor no entrego la vinculacion del televisor. Vuelve a intentarlo.',
  })
}

/** `GET /api/screens/pairing/:id`: con `linked` trae el token del televisor (una sola vez). */
function preguntarPorElEmparejamiento(request: NextRequest) {
  return ingresarYGuardarElToken(request, {
    nombre: COOKIE_DEL_TELEVISOR,
    ruta: '/api/screens',
    segundos: SEGUNDOS_DE_LA_COOKIE_DEL_TELEVISOR,
    sinToken: 'El servidor no entrego la vinculacion del televisor. Vuelve a intentarlo.',
    metodo: 'GET',
    tokenOpcional: true,
  })
}

function olvidarTelevisor() {
  const respuesta = new NextResponse(null, { status: 204 })
  respuesta.cookies.set(COOKIE_DEL_TELEVISOR, '', { path: '/api/screens', maxAge: 0 })
  return respuesta
}

async function ingresarYGuardarElToken(request: NextRequest, cookie: CookieDelToken) {
  const cabeceras = cabecerasHaciaElBackend(request)
  cabeceras.delete('cookie')
  cabeceras.delete('content-length')
  let respuesta: Response
  try {
    const metodo = cookie.metodo ?? 'POST'
    respuesta = await fetch(rutaEnElBackend(request.nextUrl.pathname), {
      method: metodo,
      headers: cabeceras,
      body: metodo === 'POST' ? await request.text() : undefined,
      cache: 'no-store',
    })
  } catch {
    return NextResponse.json({ statusCode: 503, message: SIN_CONEXION_CON_EL_BACKEND }, { status: 503 })
  }
  const cuerpo: unknown = await respuesta.json().catch(() => null)
  if (!respuesta.ok) {
    const reintento = respuesta.headers.get('retry-after')
    return NextResponse.json(cuerpo ?? { statusCode: respuesta.status, message: SIN_CONEXION_CON_EL_BACKEND }, {
      status: respuesta.status,
      headers: reintento ? { 'retry-after': reintento } : undefined,
    })
  }
  const token = tokenDeLaSesion(cuerpo)
  if (!token && cookie.tokenOpcional) {
    return NextResponse.json(cuerpo, { status: respuesta.status, headers: { 'Cache-Control': 'no-store' } })
  }
  if (!token) {
    return NextResponse.json({ statusCode: 502, message: cookie.sinToken }, { status: 502 })
  }
  const salida = NextResponse.json(sinToken(cuerpo), { status: respuesta.status, headers: { 'Cache-Control': 'no-store' } })
  salida.cookies.set(cookie.nombre, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: useSecureAuthCookies,
    path: cookie.ruta,
    maxAge: cookie.segundos,
  })
  return salida
}

function borrarCookieDelMedico(respuesta: NextResponse) {
  respuesta.cookies.set(COOKIE_DEL_MEDICO, '', { path: '/api/doctor', maxAge: 0 })
}

function declarados() {
  return origenesDeclarados(process.env.TURNOS_ORIGENES_PERMITIDOS)
}

function cabecerasDeOrigen(request: NextRequest) {
  return {
    origen: request.headers.get('origin'),
    sitioFetch: request.headers.get('sec-fetch-site'),
    host: request.headers.get('host'),
  }
}

export const config = {
  matcher: ['/consultorio/:token', '/api/:path*'],
}
