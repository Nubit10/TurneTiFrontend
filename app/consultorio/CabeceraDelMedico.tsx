'use client'

/**
 * La cabecera de la vista del medico (SPEC-45): marca, negocio, si la
 * pantalla esta en vivo, el consultorio, el medico y "Salir".
 */
import { useState } from 'react'
import { Hospital, MapPin, SignOut } from '@phosphor-icons/react/dist/ssr'
import { LogoTurnetix } from '@/components/brand/Turnetix'
import type { EscritorioDelBackend } from '@/lib/contratos/consultorio-del-medico'
import type { NegocioDelMedico } from '@/lib/consultorio/pin-nuevo'
import { iniciales } from '@/lib/consultorio/vista-del-medico'
import { cn } from '@/lib/ui'

export type ConexionDelMedico = 'en-vivo' | 'reconectando'

/** "Consultorio 1": el nombre, con el numero si el nombre no lo trae. */
export function nombreDelConsultorio(office: EscritorioDelBackend['office']): string {
  if (!office) return 'Sin consultorio asignado'
  const nombre = office.name.trim() || 'Consultorio'
  return office.number !== null && !nombre.includes(String(office.number)) ? `${nombre} ${office.number}` : nombre
}

function LogoDelNegocio({ logo }: { logo: string | null }) {
  const [roto, setRoto] = useState(false)
  return (
    <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full border border-slate-200 bg-white">
      {logo && !roto ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo del negocio (Cloudinary)
        <img src={logo} alt="" className="h-full w-full object-contain p-0.5" onError={() => setRoto(true)} />
      ) : (
        <Hospital size={22} weight="duotone" className="text-brand-700" aria-hidden />
      )}
    </span>
  )
}

export function CabeceraDelMedico({
  escritorio,
  negocio,
  conexion,
  alSalir,
}: {
  escritorio: EscritorioDelBackend
  negocio: NegocioDelMedico | null
  conexion: ConexionDelMedico
  alSalir: () => void
}) {
  const { professional, office, service } = escritorio
  const enVivo = conexion === 'en-vivo'
  return (
    // Fija arriba solo desde tablet: en el celular ocuparia media pantalla.
    <header className="relative z-20 border-b sm:sticky sm:top-0 border-slate-200/80 bg-white/95 shadow-[0_1px_2px_rgba(15,23,42,0.04)] backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3 sm:px-6">
        <LogoTurnetix alto={26} className="shrink-0" />
        <span aria-hidden className="hidden h-9 w-px bg-slate-200 sm:block" />
        <div className="flex min-w-0 items-center gap-3">
          <LogoDelNegocio logo={negocio?.logo ?? null} />
          <div className="min-w-0">
            <h1 className="text-[15px] font-semibold leading-tight text-slate-900">Mi consultorio</h1>
            {negocio ? <p className="truncate text-[13px] text-slate-500">{negocio.nombre}</p> : null}
          </div>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2.5 sm:gap-3">
          <span
            role="status"
            title={enVivo ? 'La pantalla se actualiza sola' : 'Sin conexión en vivo: se actualiza cada pocos segundos'}
            className={cn(
              'inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold uppercase tracking-wide',
              enVivo ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800',
            )}
          >
            <span aria-hidden className={cn('h-2 w-2 rounded-full', enVivo ? 'bg-emerald-500' : 'animate-pulse bg-amber-500')} />
            {enVivo ? 'En vivo' : 'Reconectando…'}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-semibold text-slate-800">
            <MapPin size={16} weight="fill" className="text-brand-700" aria-hidden />
            {nombreDelConsultorio(office)}
          </span>
          <span aria-hidden className="hidden h-9 w-px bg-slate-200 lg:block" />
          <div className="flex min-w-0 items-center gap-2.5">
            <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-800 text-sm font-bold text-white">
              {iniciales(professional.name)}
            </span>
            <div className="min-w-0 leading-tight">
              <p className="max-w-[16rem] truncate text-sm font-semibold text-slate-900">{professional.name}</p>
              <p className="truncate text-xs text-slate-500">{service?.name ?? 'Sin servicio'}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={alSalir}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
          >
            <SignOut size={17} weight="bold" aria-hidden />
            Salir
          </button>
        </div>
      </div>
    </header>
  )
}
