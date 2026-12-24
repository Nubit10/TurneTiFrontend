'use client'

/**
 * El super administrador cambia su contraseña (SPEC-65; antes, en «Mi cuenta»).
 * No es una cuenta de un negocio, así que no sale en Usuarios.
 */
import { useState } from 'react'
import { salirTrasCambiarLaContrasena } from '@/app/actions/auth'
import { Campo, Entrada } from '@/components/admin/Campos'
import { pedir } from '@/lib/api/cliente'
import { RUTA_CAMBIAR_MI_CONTRASENA } from '@/lib/contratos/autenticacion'
import { ErrorDelFormulario, Ventana, useGuardar } from './VentanasDelNegocio'

export default function CambiarMiContrasena({ onClose }: { onClose: () => void }) {
  const [clave, setClave] = useState({ actual: '', nueva: '', repetida: '' })
  const { guardando, error, guardar } = useGuardar('No se pudo cambiar la contraseña.')
  const noCoinciden = clave.repetida.length >= clave.nueva.length && clave.repetida !== '' && clave.repetida !== clave.nueva

  async function cambiar() {
    await pedir(RUTA_CAMBIAR_MI_CONTRASENA, {
      method: 'PATCH',
      body: JSON.stringify({ currentPassword: clave.actual, newPassword: clave.nueva }),
    })
    // El Backend cierra todas las sesiones de la cuenta, esta incluida.
    await salirTrasCambiarLaContrasena()
  }

  return (
    <Ventana
      titulo="Cambiar mi contraseña"
      descripcion="Al guardarla vuelves a entrar con la nueva, aquí y en los demás equipos."
      formulario="mi-contrasena"
      textoGuardar="Cambiar contraseña"
      guardando={guardando}
      sinCambios={!clave.actual || !clave.nueva || clave.nueva !== clave.repetida}
      onClose={onClose}
    >
      <form id="mi-contrasena" onSubmit={(e) => void guardar(e, cambiar)} className="space-y-4">
        <Campo etiqueta="Contraseña actual">
          <Entrada type="password" value={clave.actual} onChange={(e) => setClave((c) => ({ ...c, actual: e.target.value }))} autoComplete="current-password" required autoFocus />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Contraseña nueva" ayuda="Mínimo 8 caracteres.">
            <Entrada
              type="password"
              value={clave.nueva}
              onChange={(e) => setClave((c) => ({ ...c, nueva: e.target.value }))}
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={200}
            />
          </Campo>
          <Campo etiqueta="Repite la contraseña nueva" ayuda={noCoinciden ? 'No es igual a la nueva.' : undefined}>
            <Entrada
              type="password"
              value={clave.repetida}
              onChange={(e) => setClave((c) => ({ ...c, repetida: e.target.value }))}
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={200}
            />
          </Campo>
        </div>
        <ErrorDelFormulario mensaje={error} />
      </form>
    </Ventana>
  )
}
