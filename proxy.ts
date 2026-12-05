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
 *    (ver `lib/auth.ts`).
 *
 * 2. Los cambios (POST, PUT, PATCH, DELETE) solo se aceptan desde el propio
 *    sistema (`lib/seguridad/origenes-permitidos.ts`). Es defensa en
 *    profundidad: el Backend valida lo mismo.
 *
 * 3. LOS ENLACES VIEJOS DE CONSULTORIO YA NO DAN ENTRADA: `/consultorio/<token>`
 *    manda a la pantalla del PIN y borra la cookie de consultorio que hubiera.
 *
 * SE LLAMA `proxy.ts` Y NO `middleware.ts` porque es el convenio de Next 16.
 */
import { NextResponse, type NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { useSecureAuthCookies } from '@/lib/auth-cookies'
import { CABECERA_SIN_AVISO_NGROK, rutaEnElBackend } from '@/lib/backend/config'
import { respaldoDeRutaPendiente } from '@/lib/backend/rutas-pendientes'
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

  const cabeceras = new Headers(request.headers)
  // El token lo pone solo esta puerta: el que trajera el navegador se descarta.
  cabeceras.delete('authorization')
  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET, secureCookie: useSecureAuthCookies })
  if (typeof token?.accessToken === 'string') cabeceras.set('authorization', `Bearer ${token.accessToken}`)
  cabeceras.set('x-forwarded-host', request.headers.get('host') ?? request.nextUrl.host)
  cabeceras.set('x-forwarded-proto', request.nextUrl.protocol.replace(':', ''))
  cabeceras.set(CABECERA_SIN_AVISO_NGROK, 'true')

  const destino = rutaEnElBackend(request.nextUrl.pathname, request.nextUrl.search)
  return NextResponse.rewrite(destino, { request: { headers: cabeceras } })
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
