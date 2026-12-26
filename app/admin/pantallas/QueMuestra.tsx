'use client'

/**
 * Qué muestra un televisor (SPEC-74): una o varias salas de espera de su piso.
 * Es la misma lista al vincularlo y al configurarlo. Debajo de cada sala van
 * los consultorios y las ventanillas que llaman en ella, para saber qué se verá.
 *
 * Las salas se crean en su piso, no aquí (SPEC-75); solo si el piso elegido no
 * tiene ninguna se ofrece crear la primera, para no dejar el vínculo a medias.
 */
import { useMemo, useState } from 'react'
import { Plus, WarningCircle } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import { Casilla } from '@/components/ui/casilla'
import VentanaDeSala from '@/components/salas/VentanaDeSala'
import { nombreDelPiso, pisosEnUso } from '@/lib/pantallas/pisos'
import { cambiarSala, errorDeLasSalas, loQueHayEnPalabras, salasDelPiso } from '@/lib/pantallas/que-muestra'
import type { Sala } from '@/lib/pantallas/salas-del-backend'

interface Props {
  /** Todas las del negocio; se ofrecen las del piso. */
  salas: readonly Sala[]
  piso: number
  valor: readonly string[]
  onChange: (salaIds: string[]) => void
  /** Un televisor de publicidad puede no mostrar ninguna. */
  publicidad?: boolean
  /** Tras crear una sala aqui mismo. */
  alCrearSala: () => void | Promise<void>
}

export default function QueMuestra({ salas, piso, valor, onChange, publicidad = false, alCrearSala }: Props) {
  const [creando, setCreando] = useState(false)
  const delPiso = useMemo(() => salasDelPiso(salas, piso), [salas, piso])
  const error = errorDeLasSalas(valor, publicidad, delPiso.length > 0)

  return (
    <div className="space-y-3">
      {error ? (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-5 text-amber-900">
          <WarningCircle size={18} weight="fill" className="mt-px shrink-0 text-amber-600" aria-hidden />
          {error}
        </p>
      ) : null}
      {delPiso.length ? (
        <ul className="space-y-2">
          {delPiso.map((sala) => {
            const marcada = valor.includes(sala.id)
            return (
              <li key={sala.id}>
                <label className="flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 transition-colors hover:border-slate-300 hover:bg-slate-50 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
                  <Casilla checked={marcada} onChange={(e) => onChange(cambiarSala(valor, sala.id, e.target.checked, delPiso))} aria-label={sala.nombre} className="mt-0.5" />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-semibold leading-5 text-tinta">{sala.nombre}</span>
                    <span className="mt-0.5 block break-words text-[13px] leading-5 text-tinta-suave">{loQueHayEnPalabras(sala)}</span>
                  </span>
                  {!marcada && sala.seVeEn.length === 0 ? <span className="shrink-0 rounded-md bg-amber-50 px-1.5 py-0.5 text-xs font-semibold text-amber-800">Sin televisor</span> : null}
                </label>
              </li>
            )
          })}
        </ul>
      ) : (
        <Button type="button" size="sm" variant="secondary" onClick={() => setCreando(true)}>
          <Plus size={14} weight="bold" aria-hidden /> Crear la primera sala del {nombreDelPiso(piso)}
        </Button>
      )}
      {creando ? (
        <VentanaDeSala
          pisoInicial={piso}
          enUso={pisosEnUso(salas)}
          onClose={() => setCreando(false)}
          alGuardar={(sala) => {
            setCreando(false)
            if (sala.piso === piso) onChange([...valor, sala.id])
            void alCrearSala()
          }}
        />
      ) : null}
    </div>
  )
}
