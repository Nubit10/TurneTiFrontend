'use client'

/**
 * La pantalla donde el ADMINISTRADOR cambia SU usuario y SU contrasena.
 *
 * No administra cuentas: no lista, no crea y no toca la de nadie mas. Para eso
 * esta `/admin/usuarios`, donde el administrador tambien cambia el usuario y
 * la clave de los operadores (ellos no tienen esta pantalla).
 */

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Key, SignIn, UserCircle } from '@phosphor-icons/react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Campo, Entrada } from '@/components/admin/Campos'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
// El nombre legible del rol sale del mismo sitio que el del menu; `navigation`
// arrastra iconos y solo se puede evaluar en el navegador, asi que se lee aqui
// y no en la pagina (que corre en el servidor).
import { releerMiCuenta, salirTrasCambiarLaContrasena } from '@/app/actions/auth'
import { RUTA_CAMBIAR_MI_CONTRASENA } from '@/lib/contratos/autenticacion'
import { rutaDelUsuario } from '@/lib/contratos/admisiones'
import { rolLabels } from '@/components/layout/navigation'
import type { RolUsuario } from '@/lib/usuarios/types'
import type { FuenteDeIngreso } from '@/lib/contratos/inicio-de-sesion-externo'
import { nombreDelSistema } from '@/lib/integraciones/inicio-de-sesion'
import { useProveedorDeIngreso } from '@/app/admin/integraciones/useInicioDeSesionExterno'

/** El mismo minimo que pide la administracion de usuarios. */
const MINIMO_CARACTERES = 8

const CLAVE_VACIA = { actual: '', nueva: '', repetida: '' }

export default function MiCuentaClient({ id, usuario, rol, entraCon }: { id: string; usuario: string; rol: RolUsuario; entraCon: FuenteDeIngreso }) {
  const router = useRouter()
  const [usuarioActual, setUsuarioActual] = useState(usuario)

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* El usuario del super administrador no se cambia aqui: el Backend solo lo permite en las cuentas de un negocio. */}
      {rol === 'PLATAFORMA' ? null : (
        <CambiarUsuario
          id={id}
          usuarioActual={usuarioActual}
          alCambiar={(nuevo) => {
            setUsuarioActual(nuevo)
            void releerMiCuenta().then(() => router.refresh())
          }}
        />
      )}
      {/* SPEC-44: su contrasena es la del sistema del negocio; aqui no se cambia. */}
      {entraCon === 'EXTERNAL' ? <ContrasenaDeAfuera /> : <CambiarContrasena />}

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Tu cuenta</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="flex flex-wrap gap-x-10 gap-y-3 text-sm">
            <div>
              <dt className="text-[13px] text-slate-500">Usuario</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">{usuarioActual}</dd>
            </div>
            <div>
              <dt className="text-[13px] text-slate-500">Rol</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">{rolLabels[rol]}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm leading-[1.65] text-slate-600">
            {rol === 'PLATAFORMA'
              ? 'Con esta cuenta se administran los negocios de la plataforma.'
              : 'Tu cuenta es siempre la misma aunque cambies de usuario: el sistema no la reemplaza, la edita, para no perder el rastro de lo que ya hiciste. El usuario y la contraseña de los demás los cambias desde Usuarios.'}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function CambiarUsuario({ id, usuarioActual, alCambiar }: { id: string; usuarioActual: string; alCambiar: (nuevo: string) => void }) {
  const [nuevo, setNuevo] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault()
    setGuardando(true)
    try {
      const { username: usuario } = await pedir<{ username: string }>(rutaDelUsuario(id), {
        method: 'PATCH',
        body: JSON.stringify({ username: nuevo.trim() }),
      })
      setNuevo('')
      alCambiar(usuario)
      toast.success('Usuario actualizado', `Desde ahora entras con "${usuario}".`)
    } catch (error) {
      toast.error('No se pudo cambiar el usuario', mensajeDeError(error))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cambiar mi usuario</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={guardar} className="space-y-4">
          <Campo etiqueta="Usuario nuevo" ayuda={`Ahora entras con "${usuarioActual}". Letras, numeros, punto o guion.`}>
            <Entrada
              value={nuevo}
              onChange={(e) => setNuevo(e.target.value.toLowerCase())}
              autoCapitalize="none"
              autoComplete="username"
              required
              minLength={3}
              maxLength={40}
            />
          </Campo>
          <div className="flex justify-end pt-1">
            <Button type="submit" loading={guardando}>
              <UserCircle size={17} weight="bold" />
              Cambiar usuario
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

function CambiarContrasena() {
  const [formulario, setFormulario] = useState(CLAVE_VACIA)
  const [guardando, setGuardando] = useState(false)

  function escribir(campo: keyof typeof CLAVE_VACIA, valor: string) {
    setFormulario((actual) => ({ ...actual, [campo]: valor }))
  }

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault()

    // La repeticion se comprueba aqui y no en el servidor: es una errata al
    // teclear, no una regla del sistema, y avisarla sin ir y volver evita
    // gastar uno de los intentos permitidos.
    if (formulario.nueva !== formulario.repetida) {
      toast.error('Las contraseñas no coinciden', 'Escribe la misma contraseña nueva en los dos campos.')
      return
    }

    setGuardando(true)
    try {
      await pedir(RUTA_CAMBIAR_MI_CONTRASENA, {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword: formulario.actual, newPassword: formulario.nueva }),
      })
    } catch (error) {
      toast.error('No se pudo cambiar la contraseña', mensajeDeError(error))
      setGuardando(false)
      return
    }
    // El Backend cierra todas las sesiones de la cuenta, esta incluida.
    await salirTrasCambiarLaContrasena()
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cambiar mi contraseña</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={guardar} className="space-y-4">
          <Campo etiqueta="Contraseña actual" ayuda="Se pide para confirmar que eres tú.">
            <Entrada
              type="password"
              value={formulario.actual}
              onChange={(e) => escribir('actual', e.target.value)}
              autoComplete="current-password"
              required
            />
          </Campo>

          <Campo etiqueta="Contraseña nueva" ayuda={`Mínimo ${MINIMO_CARACTERES} caracteres. Al guardarla vuelves a entrar con ella, aquí y en los demás equipos.`}>
            <Entrada
              type="password"
              value={formulario.nueva}
              onChange={(e) => escribir('nueva', e.target.value)}
              autoComplete="new-password"
              required
              minLength={MINIMO_CARACTERES}
            />
          </Campo>

          <Campo etiqueta="Repite la contraseña nueva">
            <Entrada
              type="password"
              value={formulario.repetida}
              onChange={(e) => escribir('repetida', e.target.value)}
              autoComplete="new-password"
              required
              minLength={MINIMO_CARACTERES}
            />
          </Campo>

          <div className="flex justify-end pt-1">
            <Button type="submit" loading={guardando}>
              <Key size={17} weight="bold" />
              Cambiar contraseña
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

/** La cuenta entra con el usuario del sistema del negocio (SPEC-44). */
function ContrasenaDeAfuera() {
  const proveedor = useProveedorDeIngreso()
  const sistema = nombreDelSistema(proveedor || null)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tu contraseña</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="flex items-start gap-2.5 rounded-lg bg-slate-50 px-3.5 py-3 text-sm leading-6 text-slate-700">
          <SignIn size={18} weight="bold" className="mt-0.5 shrink-0 text-brand-600" aria-hidden="true" />
          <span>
            Entras con tu usuario de {sistema}. Tu contraseña se cambia en {sistema}.
          </span>
        </p>
      </CardContent>
    </Card>
  )
}
