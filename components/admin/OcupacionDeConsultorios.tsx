'use client'

/**
 * "Médico hoy" en Consultorios: quien ocupa cada consultorio en la jornada de
 * la pestaña. La regla vive en `lib/turnos/ocupacion-de-consultorios.ts`; aqui
 * solo se pide y se pinta.
 *
 * UN FALLO DE LA CONSULTA NO ES "LIBRE". Igual que en la columna "Hoy": si no
 * se pudo preguntar, se dice "Sin dato", no que el consultorio esta vacio.
 */
import { useCallback, useEffect, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { pedir } from '@/lib/api/cliente'
import { ICONO_DE_JORNADA } from '@/components/ui/PestanasDeJornada'
import { useUltimaPeticion } from '@/lib/hooks'
import { medicosDelDiaEnElConsultorio, type MedicoEnConsultorio, type OcupanteDeConsultorio } from '@/lib/turnos/ocupacion-de-consultorios'
import type { JornadaDePestana } from '@/lib/turnos/pestanas-de-jornada'

/** `null` mientras carga o si fallo; `error` distingue lo segundo. Se vuelve a pedir cuando cambia `fecha`. */
export function useOcupacionDeHoy(fecha: string) {
  const [ocupantes, setOcupantes] = useState<OcupanteDeConsultorio[] | null>(null)
  const [error, setError] = useState(false)
  const consultas = useUltimaPeticion()

  const cargar = useCallback(async () => {
    const consulta = consultas.iniciar()
    try {
      const respuesta = await pedir<{ ocupantes: OcupanteDeConsultorio[] }>('/api/turnos/modulos/ocupacion', { signal: consulta.signal })
      if (!consulta.esVigente()) return
      setOcupantes(respuesta.ocupantes)
      setError(false)
    } catch {
      if (!consulta.esVigente()) return
      setOcupantes(null)
      setError(true)
    }
  }, [consultas])

  useEffect(() => {
    cargar()
  }, [cargar, fecha])

  return { ocupantes, error, recargar: cargar }
}

export function CeldaMedicoDeLaJornada({ medicos, cargando, error }: { medicos: MedicoEnConsultorio[]; cargando: boolean; error: boolean }) {
  if (error) return <Badge tone="amber">Sin dato</Badge>
  if (cargando) return <span className="text-sm font-semibold text-slate-300">…</span>
  if (medicos.length === 0) return <span className="text-sm text-slate-400">Libre</span>

  return (
    <ul className="flex flex-col gap-0.5">
      {medicos.map((medico) => (
        <li key={medico.profesionalId} className="text-sm font-semibold text-slate-900">
          {medico.nombre}
        </li>
      ))}
    </ul>
  )
}

const ROTULO_DE_JORNADA: Record<JornadaDePestana, string> = { MANANA: 'Mañana', TARDE: 'Tarde' }
const JORNADAS_DEL_DIA: readonly JornadaDePestana[] = ['MANANA', 'TARDE']

interface HoyEnEsteConsultorioProps {
  modulo: { id: string; activo: boolean }
  /** La misma ocupacion de hoy que pinta la tabla: `null` mientras carga o si fallo. */
  ocupantes: readonly OcupanteDeConsultorio[] | null
  error: boolean
}

/**
 * Al tocar un consultorio, quien lo ocupa en las DOS jornadas de hoy. La tabla
 * solo muestra la pestaña elegida; aqui se ve el dia entero sin cambiarla.
 */
export function HoyEnEsteConsultorio({ modulo, ocupantes, error }: HoyEnEsteConsultorioProps) {
  const porJornada = ocupantes ? medicosDelDiaEnElConsultorio(modulo, ocupantes) : null

  return (
    <section aria-label="Hoy en este consultorio" className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
      <h3 className="text-sm font-semibold text-slate-700">Hoy en este consultorio</h3>
      <dl className="mt-2 space-y-2">
        {JORNADAS_DEL_DIA.map((jornada) => (
          <RenglonDeJornada key={jornada} jornada={jornada} medicos={porJornada?.[jornada] ?? null} error={error} />
        ))}
      </dl>
    </section>
  )
}

function RenglonDeJornada({ jornada, medicos, error }: { jornada: JornadaDePestana; medicos: MedicoEnConsultorio[] | null; error: boolean }) {
  const { Icono, color } = ICONO_DE_JORNADA[jornada]

  return (
    <div className="flex items-start gap-3">
      <dt className="flex w-24 shrink-0 items-center gap-1.5 text-sm text-slate-600">
        <Icono size={16} weight="fill" aria-hidden="true" className={color} />
        {ROTULO_DE_JORNADA[jornada]}:
      </dt>
      <dd className="min-w-0">
        {medicos === null && !error ? (
          <span className="text-sm text-slate-500">Cargando…</span>
        ) : (
          <CeldaMedicoDeLaJornada medicos={medicos ?? []} cargando={false} error={error} />
        )}
      </dd>
    </div>
  )
}
