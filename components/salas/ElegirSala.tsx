'use client'

/**
 * Donde esperan los pacientes de un consultorio o de una ventanilla (SPEC-74):
 * el piso y su sala, los dos obligatorios. Debajo dice en que televisores se
 * veran los llamados, que salen de la sala: aqui no se elige el televisor. Si la
 * sala no existe, se crea sin salir de la ventana.
 */
import { useMemo, useState } from 'react'
import { Plus, Television, WarningCircle } from '@phosphor-icons/react'
import { Campo, Seleccion } from '@/components/admin/Campos'
import { Button } from '@/components/ui/Button'
import { nombreDelPiso, pisosEnUso } from '@/lib/pantallas/pisos'
import { enumerar, salaDeEntrada, salasDelPiso } from '@/lib/pantallas/que-muestra'
import type { Sala } from '@/lib/pantallas/salas-del-backend'
import { cn } from '@/lib/ui'
import SelectorDePiso from './SelectorDePiso'
import VentanaDeSala from './VentanaDeSala'

interface Props {
  salas: readonly Sala[]
  /** null = todavia no la eligen. */
  valor: string | null
  onChange: (salaId: string | null) => void
  /** Tras crear una sala aqui mismo: quien la usa relee las suyas. */
  alCrearSala: () => void | Promise<void>
  /** Lo que falta, dicho junto al campo. */
  error?: string | null
}

export default function ElegirSala({ salas, valor, onChange, alCrearSala, error }: Props) {
  /** Las creadas aqui, mientras llega la relectura. */
  const [creadas, setCreadas] = useState<Sala[]>([])
  const todas = useMemo(() => [...salas, ...creadas.filter((c) => !salas.some((s) => s.id === c.id))], [salas, creadas])
  const enUso = pisosEnUso(todas)
  const elegida = todas.find((s) => s.id === valor) ?? null
  const [pisoTocado, setPisoTocado] = useState<number | null>(null)
  const piso = pisoTocado ?? elegida?.piso ?? (enUso.length === 1 ? enUso[0] : null)
  const delPiso = piso === null ? [] : salasDelPiso(todas, piso)
  const [creando, setCreando] = useState(false)

  function elegirPiso(nuevo: number) {
    setPisoTocado(nuevo)
    if (elegida?.piso !== nuevo) onChange(salaDeEntrada(salasDelPiso(todas, nuevo)))
  }

  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Sala de espera</legend>
      <div className="grid items-start gap-4 sm:grid-cols-[9rem_minmax(0,1fr)]">
        <SelectorDePiso valor={piso} onChange={elegirPiso} enUso={enUso} />
        {piso !== null && delPiso.length === 0 ? (
          <div>
            <p className="mb-1.5 text-[13px] font-medium leading-5 text-slate-700">Sala de espera</p>
            <Button type="button" variant="secondary" className="w-full" onClick={() => setCreando(true)}>
              <Plus size={16} weight="bold" aria-hidden /> Crear la primera del {nombreDelPiso(piso)}
            </Button>
          </div>
        ) : (
          <div className="min-w-0">
            <Campo etiqueta="Sala de espera">
              <Seleccion value={elegida && elegida.piso === piso ? elegida.id : ''} disabled={piso === null} onChange={(e) => onChange(e.target.value || null)} aria-invalid={error ? true : undefined}>
                <option value="" disabled>
                  {piso === null ? 'Primero elige el piso' : 'Elige la sala'}
                </option>
                {delPiso.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))}
              </Seleccion>
            </Campo>
            {piso !== null ? (
              <button type="button" onClick={() => setCreando(true)} className="mt-1 inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">
                <Plus size={14} weight="bold" aria-hidden /> Nueva sala de espera
              </button>
            ) : null}
          </div>
        )}
      </div>
      {error ? (
        <p role="alert" className="mt-1.5 text-sm font-medium text-red-700">
          {error}
        </p>
      ) : null}
      {elegida ? <DondeSeVera sala={elegida} className="mt-2" /> : null}

      {creando ? (
        <VentanaDeSala
          pisoInicial={piso}
          enUso={enUso}
          onClose={() => setCreando(false)}
          alGuardar={(sala) => {
            setCreadas((antes) => [...antes, sala])
            setPisoTocado(sala.piso)
            setCreando(false)
            onChange(sala.id)
            void alCrearSala()
          }}
        />
      ) : null}
    </fieldset>
  )
}

/** "Se verá en: TV de la entrada y Televisor 2". Sale de la sala; no se elige aqui. */
export function DondeSeVera({ sala, className }: { sala: Pick<Sala, 'seVeEn'>; className?: string }) {
  const donde = enumerar(sala.seVeEn)
  const Icono = donde ? Television : WarningCircle
  return (
    <p role="status" className={cn('flex items-start gap-2 text-sm leading-5', donde ? 'text-slate-600' : 'text-amber-800', className)}>
      <Icono size={18} weight={donde ? 'regular' : 'fill'} className="mt-px shrink-0" aria-hidden />
      <span className="min-w-0 break-words">
        {donde ? (
          <>
            Se verá en: <strong className="font-semibold text-tinta">{donde}</strong>
          </>
        ) : (
          'Ningún televisor muestra esta sala todavía. Se le pone uno en «Salas y televisores».'
        )}
      </span>
    </p>
  )
}
