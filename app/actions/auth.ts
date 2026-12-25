'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { actualizarSesion, auth, signOut } from '@/lib/auth'
import { isAuthSessionCookie, isSecureCookieName } from '@/lib/auth-cookies'

/**
 * `signOut` dispara `events.signOut` en `lib/auth.ts`, que revoca el id de la
 * sesion: una copia del token deja de valer aunque nadie borre esa cookie.
 */
async function cerrarSesionActual() {
  await signOut({ redirect: false })

  const cookieStore = await cookies()
  for (const cookie of cookieStore.getAll()) {
    if (!isAuthSessionCookie(cookie.name)) continue

    // `delete(name)` does not include Secure. Browsers reject that deletion for
    // __Secure- cookies, leaving a production JWT alive after the redirect.
    cookieStore.set(cookie.name, '', {
      expires: new Date(0),
      httpOnly: true,
      maxAge: 0,
      path: '/',
      sameSite: 'lax',
      secure: isSecureCookieName(cookie.name),
    })
  }
}

export async function logoutAction() {
  await cerrarSesionActual()
  redirect('/auth/login')
}

/** El computador quedo quieto: se cierra y el login dice por que (ver `VigiaDeInactividad`). */
export async function cerrarSesionPorInactividad() {
  await cerrarSesionActual()
  redirect('/auth/login?sesion=inactiva')
}

/**
 * El funcionario toco algo: corre la ultima actividad (trigger `update` del
 * callback `jwt`). Devuelve hasta cuando vale la sesion, o null si ya cayo.
 */
export async function registrarActividad(): Promise<number | null> {
  const sesion = await actualizarSesion({})
  return sesion?.vigenteHasta ?? null
}

/** Hasta cuando vale la sesion SIN contarlo como actividad (otra pestaña pudo moverla). */
export async function consultarVigencia(): Promise<number | null> {
  const sesion = await auth()
  return sesion?.vigenteHasta ?? null
}

/** Cambio su propio usuario: la sesion vuelve a leer la cuenta del Backend (SPEC-49). */
export async function releerMiCuenta(): Promise<void> {
  await actualizarSesion({ releerLaCuenta: true } as Parameters<typeof actualizarSesion>[0])
}

/** El dueño entra a otra de sus sedes con su misma cuenta (SPEC-68). `false` = el Backend no lo dejo. */
export async function entrarASede(sedeId: string): Promise<boolean> {
  const sesion = await actualizarSesion({ entrarASede: sedeId } as unknown as Parameters<typeof actualizarSesion>[0])
  return sesion?.user.negocioId === sedeId
}

/** Cambio su contrasena: el Backend cerro todas sus sesiones, esta incluida (SPEC-49). */
export async function salirTrasCambiarLaContrasena() {
  await cerrarSesionActual()
  redirect('/auth/login?sesion=contrasena')
}
