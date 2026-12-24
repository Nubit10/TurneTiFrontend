'use client'

/** Las ventanas de Negocios (SPEC-49): crear uno con su administrador y cambiarle el nombre. */
import { useState } from 'react'
import { Campo, Entrada } from '@/components/admin/Campos'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { RUTA_NEGOCIOS, rutaDelNegocio } from '@/lib/contratos/negocios'
import { codigoSugerido, cuerpoDelNegocioNuevo, type Negocio } from '@/lib/plataforma/negocios'

/** Guarda y deja el error dentro de la ventana, sin perder lo escrito. */
export function useGuardar(porDefecto: string) {
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function guardar(evento: React.FormEvent, accion: () => Promise<void>) {
    evento.preventDefault()
    setGuardando(true)
    setError(null)
    try {
      await accion()
    } catch (falla) {
      setError(mensajeDeError(falla) ?? porDefecto)
    } finally {
      setGuardando(false)
    }
  }

  return { guardando, error, guardar }
}

type VentanaProps = {
  titulo: string
  descripcion: string
  formulario: string
  textoGuardar: string
  guardando: boolean
  sinCambios?: boolean
  onClose: () => void
  children: React.ReactNode
}

export function Ventana({ titulo, descripcion, formulario, textoGuardar, guardando, sinCambios, onClose, children }: VentanaProps) {
  return (
    <Modal
      open
      onClose={guardando ? () => {} : onClose}
      size="lg"
      title={titulo}
      description={descripcion}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={guardando}>
            Cancelar
          </Button>
          <Button type="submit" form={formulario} loading={guardando} disabled={sinCambios}>
            {textoGuardar}
          </Button>
        </div>
      }
    >
      {children}
    </Modal>
  )
}

export function ErrorDelFormulario({ mensaje }: { mensaje: string | null }) {
  if (!mensaje) return null
  return (
    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
      {mensaje}
    </p>
  )
}

export function NegocioNuevo({ onClose, onCreado }: { onClose: () => void; onCreado: (nombre: string, usuario: string) => void }) {
  const [nombre, setNombre] = useState('')
  /** `null` = no lo han tocado: sigue al nombre. */
  const [codigo, setCodigo] = useState<string | null>(null)
  const [administrador, setAdministrador] = useState({ nombre: '', usuario: '', password: '' })
  const { guardando, error, guardar } = useGuardar('No se pudo crear el negocio.')

  async function crear() {
    const cuerpo = cuerpoDelNegocioNuevo({ nombre, codigo: codigo ?? codigoSugerido(nombre), administrador })
    await pedir(RUTA_NEGOCIOS, { method: 'POST', body: JSON.stringify(cuerpo) })
    onCreado(cuerpo.name, cuerpo.admin.username)
  }

  return (
    <Ventana
      titulo="Nuevo negocio"
      descripcion="Se crea con su primer administrador, que después agrega a los demás."
      formulario="negocio-nuevo"
      textoGuardar="Crear negocio"
      guardando={guardando}
      onClose={onClose}
    >
      <form id="negocio-nuevo" onSubmit={(e) => void guardar(e, crear)} className="space-y-4">
        <Campo etiqueta="Nombre del negocio">
          <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} required minLength={3} maxLength={120} autoFocus />
        </Campo>
        <Campo etiqueta="Código" ayuda="Minúsculas, números y guiones. No se puede cambiar después.">
          <Entrada
            value={codigo ?? codigoSugerido(nombre)}
            onChange={(e) => setCodigo(e.target.value.toLowerCase())}
            required
            minLength={3}
            maxLength={40}
            autoCapitalize="none"
            autoComplete="off"
          />
        </Campo>
        <Campo etiqueta="Nombre del administrador">
          <Entrada
            value={administrador.nombre}
            onChange={(e) => setAdministrador((a) => ({ ...a, nombre: e.target.value }))}
            required
            minLength={3}
            maxLength={80}
            autoComplete="off"
          />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Usuario" ayuda="No puede estar en uso en otro negocio.">
            <Entrada
              value={administrador.usuario}
              onChange={(e) => setAdministrador((a) => ({ ...a, usuario: e.target.value.toLowerCase() }))}
              required
              minLength={3}
              maxLength={40}
              autoCapitalize="none"
              autoComplete="off"
            />
          </Campo>
          <Campo etiqueta="Contraseña" ayuda="Mínimo 8 caracteres.">
            <Entrada
              type="password"
              value={administrador.password}
              onChange={(e) => setAdministrador((a) => ({ ...a, password: e.target.value }))}
              required
              minLength={8}
              maxLength={200}
              autoComplete="new-password"
            />
          </Campo>
        </div>
        <ErrorDelFormulario mensaje={error} />
      </form>
    </Ventana>
  )
}

export function CambiarNombre({ negocio, onClose, onGuardado }: { negocio: Negocio; onClose: () => void; onGuardado: (nombre: string) => void }) {
  const [nombre, setNombre] = useState(negocio.nombre)
  const { guardando, error, guardar } = useGuardar('No se pudo guardar.')

  async function cambiar() {
    await pedir(rutaDelNegocio(negocio.id), { method: 'PATCH', body: JSON.stringify({ name: nombre.trim() }) })
    onGuardado(nombre.trim())
  }

  return (
    <Ventana
      titulo="Cambiar el nombre"
      descripcion={`Código: ${negocio.codigo}`}
      formulario="nombre-del-negocio"
      textoGuardar="Guardar"
      guardando={guardando}
      sinCambios={nombre.trim() === negocio.nombre}
      onClose={onClose}
    >
      <form id="nombre-del-negocio" onSubmit={(e) => void guardar(e, cambiar)} className="space-y-4">
        <Campo etiqueta="Nombre del negocio" ayuda="Su personal lo ve al volver a entrar.">
          <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} required minLength={3} maxLength={120} autoFocus />
        </Campo>
        <ErrorDelFormulario mensaje={error} />
      </form>
    </Ventana>
  )
}
