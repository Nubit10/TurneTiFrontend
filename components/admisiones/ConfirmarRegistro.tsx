'use client'

/**
 * Último paso de Admisión (SPEC-76 v2): quién es y a dónde va, para revisarlo
 * antes de registrar. Cada dato se corrige con su «Cambiar». En el celular y la
 * tableta los botones se quedan pegados abajo, al alcance del pulgar.
 */
import type { ReactNode, RefObject } from 'react'
import { ArrowLeft, Check, Headset, MapPin, PencilSimple } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { iniciales } from '@/lib/consultorio/vista-del-medico'
import { pisoYSala } from '@/lib/pantallas/pisos'
import type { DestinoDeRegistro } from '@/lib/admisiones/backend'
import ChipsDeFunciones from './ChipsDeFunciones'
import { DetalleDeLaVentanilla } from './ElegirVentanilla'

export default function ConfirmarRegistro({
  nombreCompleto,
  destino,
  enviando,
  error,
  boton,
  alCambiarDatos,
  alCambiarVentanilla,
  alVolver,
  alConfirmar,
}: {
  nombreCompleto: string
  destino: DestinoDeRegistro
  enviando: boolean
  error?: string
  /** El botón de confirmar: recibe el foco al llegar aquí. */
  boton: RefObject<HTMLButtonElement | null>
  alCambiarDatos: () => void
  /** Sin ella, no hay otra ventanilla que elegir. */
  alCambiarVentanilla?: () => void
  alVolver: () => void
  alConfirmar: () => void
}) {
  const { sala, ventanilla } = destino
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold tracking-[-0.01em] text-tinta">Confirma el registro</h2>
        <p className="mt-0.5 text-sm text-slate-500">Revisa que todo esté bien antes de mandar a la persona.</p>
      </div>

      <dl id="registro-resumen" className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-slate-50/70">
        <Dato
          rotulo="Persona"
          icono={<span className="text-base font-bold">{iniciales(nombreCompleto)}</span>}
          alCambiar={alCambiarDatos}
          queCambia="los datos de la persona"
          deshabilitado={enviando}
        >
          <p className="break-words text-xl font-bold leading-7 text-tinta">{nombreCompleto}</p>
        </Dato>
        <Dato
          rotulo="Va a"
          icono={<Headset size={24} weight="fill" />}
          alCambiar={alCambiarVentanilla}
          queCambia="la ventanilla"
          deshabilitado={enviando}
        >
          <p className="break-words text-xl font-bold leading-7 text-tinta">{ventanilla?.nombre ?? sala.nombre}</p>
          <p className="mt-0.5 flex items-start gap-1.5 text-[15px] leading-6 text-slate-700">
            <MapPin size={16} weight="fill" className="mt-1 shrink-0 text-brand-600" aria-hidden="true" />
            <span className="min-w-0 break-words">{pisoYSala(sala.piso, sala.nombre)}</span>
          </p>
          {ventanilla ? <ChipsDeFunciones funciones={ventanilla.funciones} className="mt-2" /> : null}
          <DetalleDeLaVentanilla destino={destino} className="mt-2" />
        </Dato>
      </dl>

      {error ? (
        <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">
          {error}
        </p>
      ) : null}

      <div className="sticky bottom-0 z-10 -mx-4 !-mb-4 flex gap-3 rounded-b-2xl border-t border-slate-200 bg-white px-4 py-3 sm:-mx-6 sm:!-mb-6 sm:px-6 sm:py-4 lg:static lg:mx-0 lg:!mb-0 lg:border-0 lg:p-0">
        <Button type="button" variant="secondary" size="lg" onClick={alVolver} disabled={enviando} className="h-14 shrink-0 px-4 text-base sm:px-6">
          <ArrowLeft size={18} weight="bold" aria-hidden="true" />
          Volver
        </Button>
        <Button ref={boton} type="button" size="lg" onClick={alConfirmar} loading={enviando} aria-describedby="registro-resumen" className="h-14 min-w-0 flex-1 text-lg">
          {enviando ? null : <Check size={20} weight="bold" aria-hidden="true" />}
          {enviando ? 'Registrando…' : 'Confirmar'}
        </Button>
      </div>
    </div>
  )
}

function Dato({
  rotulo,
  icono,
  alCambiar,
  queCambia,
  deshabilitado,
  children,
}: {
  rotulo: string
  icono: ReactNode
  alCambiar?: () => void
  queCambia: string
  deshabilitado: boolean
  children: ReactNode
}) {
  return (
    <div className="flex items-start gap-3.5 p-4 sm:gap-4 sm:p-5">
      <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-600 text-white">
        {icono}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex min-h-6 items-center justify-between gap-2">
          <dt className="text-sm font-medium text-slate-500">{rotulo}</dt>
          {alCambiar ? (
            <button
              type="button"
              onClick={alCambiar}
              disabled={deshabilitado}
              aria-label={`Cambiar ${queCambia}`}
              className="-my-2.5 -mr-2 inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-brand-700 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-50"
            >
              <PencilSimple size={16} weight="bold" aria-hidden="true" />
              Cambiar
            </button>
          ) : null}
        </div>
        <dd>{children}</dd>
      </div>
    </div>
  )
}
