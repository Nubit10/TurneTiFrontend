/**
 * La sesion con los permisos que la cuenta tiene AHORA (SPEC-02 T-02.5).
 *
 * La cookie guarda el rol y las secciones del momento del ingreso. Si el
 * administrador los cambia despues, el Backend ya los niega, pero el menu
 * seguia ofreciendo la pantalla y al abrirla solo salia «No tienes acceso».
 * Toda pagina que decida con `rol` o `secciones` usa esto y no `auth()`.
 */
import 'server-only'
import { cache } from 'react'
import { auth } from '@/lib/auth'
import { leerRespuestaDeIngreso } from '@/lib/backend/adaptador-ingreso'
import { RUTA_RENOVAR_BACKEND } from '@/lib/contratos/autenticacion'
import { pedirAlBackend } from './servidor'

/**
 * Leida una vez por peticion. Si el Backend no contesta quedan los permisos de
 * la cookie: no da acceso a nada, porque el Backend los vuelve a exigir.
 */
export const sesionAlDia = cache(async () => {
  const sesion = await auth()
  if (!sesion?.user) return sesion
  const cuenta = await pedirAlBackend<unknown>(RUTA_RENOVAR_BACKEND)
    .then((cuerpo) => leerRespuestaDeIngreso(cuerpo)?.usuario ?? null)
    .catch(() => null)
  if (cuenta?.id !== sesion.user.id) return sesion
  const { nombre, rol, area, secciones, llevaVariasSedes } = cuenta
  return { ...sesion, user: { ...sesion.user, name: nombre, rol, area, secciones, llevaVariasSedes: llevaVariasSedes === true } }
})
