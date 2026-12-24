'use client'

/**
 * Piezas de la ficha de un usuario (SPEC-39): el rol en tarjetas compactas, con
 * un icono que abre dentro de cada una lo que hace (SPEC-55, SPEC-56), y la
 * contraseña. Donde trabaja cada uno va en `DondeTrabaja.tsx` y sus permisos en
 * `PermisosDeLaCuenta.tsx`.
 */

import { useId, useState } from 'react'
import { DoorOpen, Eye, EyeSlash, Info, Microphone, ShieldCheck } from '@phosphor-icons/react/dist/ssr'
import type { Icon } from '@phosphor-icons/react'
import { Entrada } from '@/components/admin/Campos'
import { cn } from '@/lib/ui'
import type { RolDisponible } from '@/lib/usuarios/backend'
import type { RolDelNegocioLocal } from '@/lib/usuarios/types'

const ICONO_DEL_ROL: Record<RolDelNegocioLocal, Icon> = {
  ADMINISTRADOR: ShieldCheck,
  ADMISIONISTA: Microphone,
  PORTERO: DoorOpen,
}

export function TarjetasDeRol({
  roles,
  elegido,
  onElegir,
  bloqueado,
}: {
  roles: readonly RolDisponible[]
  elegido: RolDelNegocioLocal
  onElegir: (rol: RolDelNegocioLocal) => void
  /** Su propia cuenta: no se cambia el rol a si mismo. */
  bloqueado?: boolean
}) {
  const id = useId()
  /** La funcion de cada rol, dentro de su tarjeta: empuja lo de abajo, no lo tapa. */
  const [conFuncion, setConFuncion] = useState(false)
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <button
          type="button"
          aria-expanded={conFuncion}
          aria-label="Qué hace cada rol"
          title={conFuncion ? 'Ocultar qué hace cada rol' : 'Ver qué hace cada rol'}
          onClick={() => setConFuncion((v) => !v)}
          className={cn(
            'grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
            conFuncion ? 'bg-violet-600 text-white hover:bg-violet-700' : 'bg-violet-50 text-violet-600 hover:bg-violet-100',
          )}
        >
          <Info size={18} weight="bold" aria-hidden="true" />
        </button>
        <h3 id={id} className="text-sm font-semibold text-tinta">
          ¿Qué hace en el sistema?
        </h3>
      </div>
      <div role="radiogroup" aria-labelledby={id} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {roles.map((r) => {
          const IconoDelRol = ICONO_DEL_ROL[r.rol]
          const marcado = r.rol === elegido
          return (
            <button
              key={r.rol}
              type="button"
              role="radio"
              aria-checked={marcado}
              aria-describedby={`${id}-${r.rol}`}
              disabled={bloqueado && !marcado}
              onClick={() => onElegir(r.rol)}
              className={cn(
                'flex min-h-12 flex-col rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
                conFuncion ? 'justify-start' : 'justify-center',
                marcado ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50',
                bloqueado && !marcado && 'cursor-not-allowed opacity-50 hover:border-slate-200 hover:bg-white',
              )}
            >
              <span className="flex w-full min-w-0 items-center gap-2.5">
                <IconoDelRol size={20} weight={marcado ? 'fill' : 'regular'} aria-hidden="true" className={cn('shrink-0', marcado ? 'text-brand-600' : 'text-slate-500')} />
                <span className="truncate text-sm font-semibold text-tinta">{r.etiqueta}</span>
              </span>
              {conFuncion ? (
                <span aria-hidden="true" className="mt-1.5 block text-[13px] leading-5 text-slate-600">
                  {r.descripcion}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
      {/* El lector de pantalla la oye al pasar por cada rol, este abierta o no. */}
      {roles.map((r) => (
        <span key={r.rol} id={`${id}-${r.rol}`} hidden>
          {r.descripcion}
        </span>
      ))}
    </div>
  )
}

/** La contraseña que se le pone a la cuenta, con el ojo para leerla antes de entregarla. */
export function EntradaDeContrasena(props: Omit<React.ComponentProps<'input'>, 'type'>) {
  const [visible, setVisible] = useState(false)
  const Icono = visible ? EyeSlash : Eye
  return (
    <span className="relative block">
      <Entrada type={visible ? 'text' : 'password'} autoCapitalize="none" spellCheck={false} {...props} className="pr-11" />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Ocultar la contraseña' : 'Ver la contraseña'}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-slate-500 transition-colors hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <Icono size={18} aria-hidden="true" />
      </button>
    </span>
  )
}
