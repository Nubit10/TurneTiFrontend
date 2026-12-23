import { MODO_ACCESO_PUBLICO } from '@/lib/backend/configuracion'
import { permitePin } from '@/lib/turnos/types'
import LoginClient from './LoginClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Iniciar sesión' }

/**
 * El inicio de sesion. Con la entrada de medicos por PIN encendida EN EL
 * HOSPITAL REAL, arriba sale "¿Eres medico?": un toque y el medico escribe su
 * PIN, sin usuario ni contrasena.
 *
 * Solo el real, no la demostracion: este login lo ve el personal del
 * hospital, y no puede aparecerle un boton que el hospital no encendio solo
 * porque alguien puso la demostracion en PIN. Para mostrar la demo, se entra
 * directo a /medico, que si acepta los PIN de prueba.
 *
 * Sin sesion no se puede leer la configuracion del Backend: se usa el modo
 * publico (ver `lib/backend/configuracion.ts`).
 */
export default function LoginPage() {
  return <LoginClient conPin={permitePin(MODO_ACCESO_PUBLICO)} />
}
