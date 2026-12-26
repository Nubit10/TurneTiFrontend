'use client'

/** Lo que hay que mandarle a quien va a entrar: la direccion, su usuario y su contraseña. Solo se ve ahora (SPEC-67; varias personas, SPEC-79). */
import { CheckCircle, Copy, X } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { fechaCorta } from '@/lib/plataforma/textos'
import { copiar } from './formularios'

export interface Acceso {
  /** Quien es, si se entregan varias. */
  nombre?: string
  /** Para que es la cuenta: dueño o administrador. */
  rol?: string
  /** Las sedes que administra, dichas con palabras. */
  administra?: string
  usuario: string
  contrasena: string
}

type Fila = [rotulo: string, valor: string]

function Filas({ filas }: { filas: readonly Fila[] }) {
  return (
    <dl className="divide-y divide-slate-100 px-4">
      {filas.map(([rotulo, valor]) => (
        <div key={rotulo} className="py-2.5">
          <dt className="text-xs text-slate-500">{rotulo}</dt>
          <dd className="mt-0.5 select-all break-words text-sm font-semibold text-slate-900">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}

export function EntregaDeAcceso({
  titulo,
  descripcion = 'Mándale estos datos. La contraseña no se vuelve a ver.',
  lugar,
  plan,
  gratisHasta,
  accesos,
  onClose,
  secundario,
}: {
  titulo: string
  descripcion?: string
  /** La institucion o la sede a la que entra. */
  lugar: string
  /** El plan con que queda la institucion. Sin precios: esto se le manda. */
  plan?: string
  /** El ultimo dia de su periodo gratuito, si se le dio. */
  gratisHasta?: string | null
  accesos: readonly Acceso[]
  onClose: () => void
  /** El boton de la izquierda; de fabrica, «Cerrar». */
  secundario?: { texto: string; alTocar: () => void }
}) {
  const comunes: Fila[] = [
    ['Institución', lugar],
    ...(plan ? [['Plan', plan] as Fila] : []),
    ...(gratisHasta ? [['Periodo gratuito', `Hasta el ${fechaCorta(gratisHasta)}`] as Fila] : []),
    ['Entra en', typeof window === 'undefined' ? '' : `${window.location.origin}/auth/login`],
  ]
  const deLaPersona = (a: Acceso): Fila[] => [...(a.rol ? [['Rol', a.rol] as Fila] : []), ...(a.administra ? [['Administra', a.administra] as Fila] : []), ['Usuario', a.usuario], ['Contraseña', a.contrasena]]
  // A cada quien, solo lo suyo: el mensaje de uno nunca lleva la contraseña de otro.
  const mensaje = (a: Acceso) =>
    [a.nombre ? `${a.nombre}, tu cuenta de Turnetix` : 'Tu cuenta de Turnetix', ...[...comunes, ...deLaPersona(a)].map(([rotulo, valor]) => `${rotulo}: ${valor}`)].join('\n')
  const varias = accesos.length > 1

  return (
    <Modal
      open
      onClose={onClose}
      // Las contraseñas no se vuelven a ver: un toque por fuera no la cierra.
      sinCerrar
      size={varias ? 'lg' : 'md'}
      title={titulo}
      description={descripcion}
      headerIcon={<CheckCircle size={26} weight="duotone" className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />}
      headerAction={
        <button type="button" onClick={onClose} aria-label="Cerrar" className="-mr-2 -mt-2 grid size-11 place-items-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200">
          <X size={20} aria-hidden="true" />
        </button>
      }
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button variant="secondary" onClick={secundario?.alTocar ?? onClose}>
            {secundario?.texto ?? 'Cerrar'}
          </Button>
          <Button onClick={() => void copiar(accesos.map(mensaje).join('\n\n'), varias ? 'Los datos de todos' : 'Datos de acceso')}>
            <Copy size={17} aria-hidden="true" />
            {varias ? 'Copiar todos' : 'Copiar los datos'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200">
          <Filas filas={varias ? comunes : [...comunes, ...deLaPersona(accesos[0])]} />
        </div>
        {varias
          ? accesos.map((a) => (
              <section key={a.usuario} aria-label={a.nombre} className="rounded-xl border border-slate-200">
                <div className="flex items-center justify-between gap-3 rounded-t-xl border-b border-slate-100 bg-slate-50 px-4 py-2.5">
                  <h3 className="min-w-0 break-words text-sm font-semibold text-slate-900">{a.nombre}</h3>
                  <Button size="sm" variant="secondary" className="shrink-0" onClick={() => void copiar(mensaje(a), `Los datos de ${a.nombre}`)} aria-label={`Copiar los datos de ${a.nombre}`}>
                    <Copy size={15} aria-hidden="true" />
                    Copiar
                  </Button>
                </div>
                <Filas filas={deLaPersona(a)} />
              </section>
            ))
          : null}
      </div>
    </Modal>
  )
}
