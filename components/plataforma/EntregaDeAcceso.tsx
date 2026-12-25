'use client'

/** Lo que hay que mandarle a quien va a entrar: la direccion, su usuario y su contraseña. Solo se ve ahora (SPEC-67). */
import { CheckCircle, Copy } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { copiar } from './formularios'

export interface Acceso {
  /** La institucion o la sede a la que entra. */
  lugar: string
  usuario: string
  contrasena: string
}

export function EntregaDeAcceso({
  titulo,
  descripcion = 'Mándale estos datos. La contraseña no se vuelve a ver.',
  acceso,
  onClose,
  secundario,
}: {
  titulo: string
  descripcion?: string
  acceso: Acceso
  onClose: () => void
  /** El boton de la izquierda; de fabrica, «Cerrar». */
  secundario?: { texto: string; alTocar: () => void }
}) {
  const entrada = typeof window === 'undefined' ? '' : `${window.location.origin}/auth/login`
  const mensaje = `Turnetix: ${acceso.lugar}\nEntra en: ${entrada}\nUsuario: ${acceso.usuario}\nContraseña: ${acceso.contrasena}`
  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title={titulo}
      description={descripcion}
      headerIcon={<CheckCircle size={26} weight="duotone" className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button variant="secondary" onClick={secundario?.alTocar ?? onClose}>
            {secundario?.texto ?? 'Cerrar'}
          </Button>
          <Button onClick={() => void copiar(mensaje, 'Datos de acceso')}>
            <Copy size={17} aria-hidden="true" />
            Copiar los datos
          </Button>
        </div>
      }
    >
      <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 px-4">
        {[
          ['Entra en', entrada],
          ['Usuario', acceso.usuario],
          ['Contraseña', acceso.contrasena],
        ].map(([rotulo, valor]) => (
          <div key={rotulo} className="py-2.5">
            <dt className="text-xs text-slate-500">{rotulo}</dt>
            <dd className="mt-0.5 select-all break-all text-sm font-semibold text-slate-900">{valor}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  )
}
