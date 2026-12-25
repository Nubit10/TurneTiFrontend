'use client'

/**
 * La cabecera de la vista del medico (SPEC-45): la misma barra de la
 * admisionista y el portero (SPEC-57) y, ya en la pagina, su consultorio y si la
 * pantalla esta en vivo.
 */
import { MapPin } from '@phosphor-icons/react/dist/ssr'
import BarraSuperior from '@/components/layout/BarraSuperior'
import { PAGINA_DE_SOPORTE_DEL_MEDICO } from '@/components/soporte/useSoporteEnElMarco'
import { IndicadorConexion } from '@/components/ui/IndicadorConexion'
import type { EscritorioDelBackend } from '@/lib/contratos/consultorio-del-medico'
import type { NegocioDelMedico } from '@/lib/consultorio/pin-nuevo'
import { iniciales } from '@/lib/consultorio/vista-del-medico'
import type { EstadoConexionEnVivo } from '@/lib/hooks'

export type ConexionDelMedico = EstadoConexionEnVivo

/** "Consultorio 1": el nombre, con el numero si el nombre no lo trae. */
export function nombreDelConsultorio(office: EscritorioDelBackend['office']): string {
  if (!office) return 'Sin consultorio asignado'
  const nombre = office.name.trim() || 'Consultorio'
  return office.number !== null && !nombre.includes(String(office.number)) ? `${nombre} ${office.number}` : nombre
}

export function CabeceraDelMedico({
  escritorio,
  negocio,
  alSalir,
  sinLeer,
}: {
  escritorio: EscritorioDelBackend
  negocio: NegocioDelMedico | null
  alSalir: () => void
  /** Respuestas de soporte sin leer (SPEC-66); sin dato (la muestra sin Backend) no hay boton. */
  sinLeer?: number
}) {
  const { professional, service } = escritorio
  return (
    <BarraSuperior
      institucion={negocio?.nombre}
      iniciales={iniciales(professional.name)}
      nombre={professional.name}
      detalle={service?.name ?? 'Sin servicio'}
      alSalir={alSalir}
      soporte={sinLeer === undefined ? undefined : { href: PAGINA_DE_SOPORTE_DEL_MEDICO, sinLeer, abierto: false }}
    />
  )
}

/** Arriba de la pagina: donde esta y si lo que ve esta al dia. */
export function LugarDelMedico({ escritorio, conexion }: { escritorio: EscritorioDelBackend; conexion: ConexionDelMedico }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h1 className="flex min-w-0 items-center gap-2 text-xl font-semibold tracking-[-0.01em] text-slate-900">
        <MapPin size={20} weight="fill" className="shrink-0 text-brand-700" aria-hidden />
        <span className="min-w-0 break-words">{nombreDelConsultorio(escritorio.office)}</span>
      </h1>
      <IndicadorConexion estado={conexion} />
    </div>
  )
}
