'use client'

/**
 * Qué muestra un televisor (SPEC-43, SPEC-47, SPEC-50): consultorios,
 * admisiones o las dos cosas.
 *
 *   - Al crearlo (`ElegirQueMuestra`): se elige de qué es con tres tarjetas,
 *     sin nada marcado de antemano.
 *   - Ya creado (`QueMuestra`): cada cosa con su interruptor, que se enciende y
 *     se apaga cuando se quiera. Solo no se guarda sin ninguna de las dos.
 *
 * Consultorios abre las tres opciones de siempre (los de su sala, elegirlos,
 * todos). Admisiones muestra las ventanillas de la sala.
 */
import Link from 'next/link'
import { type ReactNode } from 'react'
import { Buildings, CheckSquare, DoorOpen, Headset, SquaresFour, Stethoscope } from '@phosphor-icons/react'
import { Interruptor } from '@/components/admin/Campos'
import { SECCION_MODULOS_DE_ADMISIONES } from '@/lib/permissions/rutas'
import { cn } from '@/lib/ui'
import { problemaDeLoQueMuestra, type LoQueMuestraElTelevisor, type Sala } from '@/lib/pantallas/salas-del-backend'
import SelectorDeConsultorios, { type ConsultorioElegible } from './SelectorDeConsultorios'

export interface LoQueMuestra {
  muestra: LoQueMuestraElTelevisor
  consultorioIds: string[]
  admisiones: boolean
  /** Lo que mostraba antes de apagar Consultorios; no se guarda en el servidor. */
  anterior?: LoQueMuestraElTelevisor
}

/** Lo que impide guardar; null = se puede. */
export function problemaDe(valor: LoQueMuestra): string | null {
  return problemaDeLoQueMuestra(valor.muestra, valor.consultorioIds, valor.admisiones)
}

interface Comunes {
  /** La sala del televisor. */
  sala: Pick<Sala, 'nombre' | 'consultorios' | 'puestos'> | null
  consultorios: readonly ConsultorioElegible[]
  /** «Cambiar los consultorios de la sala»; sin él no sale el enlace. */
  alCambiarLosDeLaSala?: () => void
}

const OPCIONES = [
  { valor: 'sala', titulo: 'Los de su sala', ayuda: 'También los que se agreguen después a la sala.', Icono: DoorOpen },
  { valor: 'consultorios', titulo: 'Elegir consultorios', ayuda: 'Solo los que marques, estén en la sala que estén.', Icono: CheckSquare },
  { valor: 'todo', titulo: 'Todos los del negocio', ayuda: 'También los que se creen después.', Icono: Buildings },
] as const

// --- Al crear el televisor --------------------------------------------------------------------

const TIPOS = [
  { titulo: 'Solo consultorios', ayuda: 'Los médicos llaman aquí.', Icono: Stethoscope, consultorios: true, admisiones: false },
  { titulo: 'Solo ventanillas', ayuda: 'Las admisionistas llaman aquí.', Icono: Headset, consultorios: false, admisiones: true },
  { titulo: 'Las dos cosas', ayuda: 'Consultorios y ventanillas.', Icono: SquaresFour, consultorios: true, admisiones: true },
] as const

/** `valor: null` = aún no se elige: no se puede crear. */
export function ElegirQueMuestra({ valor, onChange, ...resto }: Comunes & { valor: LoQueMuestra | null; onChange: (valor: LoQueMuestra) => void }) {
  const ventanillas = (resto.sala?.puestos ?? []).filter((p) => p.activo)
  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="Qué muestra el televisor" className="grid gap-2.5 sm:grid-cols-3">
        {TIPOS.map((tipo) => {
          const elegida = valor !== null && (valor.muestra !== 'ninguno') === tipo.consultorios && valor.admisiones === tipo.admisiones
          return (
            <TarjetaDeOpcion
              key={tipo.titulo}
              titulo={tipo.titulo}
              ayuda={tipo.ayuda}
              Icono={tipo.Icono}
              elegida={elegida}
              onClick={() =>
                onChange({
                  consultorioIds: valor?.consultorioIds ?? [],
                  muestra: !tipo.consultorios ? 'ninguno' : valor && valor.muestra !== 'ninguno' ? valor.muestra : 'sala',
                  admisiones: tipo.admisiones,
                })
              }
            />
          )
        })}
      </div>
      <p className="text-[13px] leading-5 text-tinta-suave">Lo puedes cambiar cuando quieras.</p>
      {valor && valor.muestra !== 'ninguno' ? <OpcionesDeConsultorios {...resto} valor={valor} onChange={onChange} /> : null}
      {valor?.admisiones ? <NotaDeVentanillas ventanillas={ventanillas} /> : null}
    </div>
  )
}

// --- Ya creado --------------------------------------------------------------------------------

export default function QueMuestra({ valor, onChange, ...resto }: Comunes & { valor: LoQueMuestra; onChange: (valor: LoQueMuestra) => void }) {
  const conConsultorios = valor.muestra !== 'ninguno'
  const ventanillas = (resto.sala?.puestos ?? []).filter((p) => p.activo)

  return (
    <div className="space-y-4">
      <Bloque
        icono={<Stethoscope size={24} weight={conConsultorios ? 'fill' : 'regular'} aria-hidden />}
        titulo="Consultorios"
        ayuda="Las personas van directo al consultorio."
        activo={conConsultorios}
        onChange={(encender) => onChange(encender ? { ...valor, muestra: valor.anterior ?? 'sala' } : { ...valor, muestra: 'ninguno', anterior: valor.muestra })}
      >
        {conConsultorios ? <OpcionesDeConsultorios {...resto} valor={valor} onChange={onChange} /> : null}
      </Bloque>

      <Bloque
        icono={<Headset size={24} weight={valor.admisiones ? 'fill' : 'regular'} aria-hidden />}
        titulo="Ventanillas"
        ayuda="Las de su sala."
        activo={valor.admisiones}
        onChange={(admisiones) => onChange({ ...valor, admisiones })}
      >
        {valor.admisiones ? <NotaDeVentanillas ventanillas={ventanillas} /> : null}
      </Bloque>
    </div>
  )
}

// --- Piezas -----------------------------------------------------------------------------------

function TarjetaDeOpcion({ titulo, ayuda, Icono, elegida, onClick }: { titulo: string; ayuda: string; Icono: typeof DoorOpen; elegida: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={elegida}
      onClick={onClick}
      className={cn(
        'flex items-start gap-2.5 rounded-xl border-2 p-3 text-left transition-colors',
        elegida ? 'border-brand-600 bg-brand-50/70' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50',
      )}
    >
      <Icono size={20} weight={elegida ? 'fill' : 'regular'} className={cn('mt-0.5 shrink-0', elegida ? 'text-brand-700' : 'text-slate-500')} aria-hidden />
      <span>
        <span className="block text-sm font-semibold text-tinta">{titulo}</span>
        <span className="mt-0.5 block text-xs leading-5 text-tinta-suave">{ayuda}</span>
      </span>
    </button>
  )
}

function OpcionesDeConsultorios({ valor, onChange, sala, consultorios, alCambiarLosDeLaSala }: Comunes & { valor: LoQueMuestra; onChange: (valor: LoQueMuestra) => void }) {
  const problema = problemaDe(valor)
  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Qué consultorios muestra" className="grid gap-2.5 sm:grid-cols-3">
        {OPCIONES.map((o) => (
          <TarjetaDeOpcion key={o.valor} titulo={o.titulo} ayuda={o.ayuda} Icono={o.Icono} elegida={valor.muestra === o.valor} onClick={() => onChange({ ...valor, muestra: o.valor })} />
        ))}
      </div>
      {valor.muestra === 'sala' ? <ConsultoriosDeSuSala sala={sala} alCambiar={alCambiarLosDeLaSala} /> : null}
      {valor.muestra === 'consultorios' ? (
        <>
          <SelectorDeConsultorios consultorios={consultorios} elegidos={valor.consultorioIds} onChange={(consultorioIds) => onChange({ ...valor, consultorioIds })} />
          {problema ? (
            <p role="alert" className="text-sm font-medium text-red-600">
              {problema}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  )
}

function NotaDeVentanillas({ ventanillas }: { ventanillas: readonly { nombre: string }[] }) {
  if (ventanillas.length > 0) return <p className="text-sm text-slate-600">Llaman aquí: {enLista(ventanillas.map((v) => v.nombre))}.</p>
  return (
    <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
      Esta sala aún no tiene ventanillas: hasta que las crees en{' '}
      <Link href={SECCION_MODULOS_DE_ADMISIONES} className="font-semibold underline underline-offset-2">
        Ventanillas
      </Link>{' '}
      no saldrá ninguno de sus llamados.
    </p>
  )
}

/** "Ventanilla 1, Ventanilla 2 y Caja"; si todas son "Ventanilla N", "Ventanilla 1, 2 y 3". */
function enLista(nombres: string[]): string {
  const numeros = nombres.map((n) => /^Ventanilla (\d+)$/.exec(n)?.[1])
  const partes = nombres.length > 1 && numeros.every(Boolean) ? [`Ventanilla ${numeros[0]}`, ...(numeros.slice(1) as string[])] : nombres
  return partes.length < 2 ? (partes[0] ?? '') : `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`
}

function Bloque({
  icono,
  titulo,
  ayuda,
  activo,
  onChange,
  children,
}: {
  icono: ReactNode
  titulo: string
  ayuda: string
  activo: boolean
  onChange: (activo: boolean) => void
  children?: ReactNode
}) {
  return (
    <section aria-label={titulo} className={cn('rounded-2xl border bg-white transition-colors', activo ? 'border-brand-300' : 'border-borde')}>
      <div className="flex items-center gap-3 px-4 py-3.5">
        <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-xl', activo ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-400')}>{icono}</span>
        <div className="min-w-0 flex-1">
          <p className={cn('font-semibold', activo ? 'text-tinta' : 'text-slate-600')}>{titulo}</p>
          <p className="text-[13px] leading-5 text-tinta-suave">{ayuda}</p>
        </div>
        <Interruptor activo={activo} onChange={onChange} etiqueta={`Mostrar ${titulo.toLowerCase()}`} />
      </div>
      {children ? <div className="border-t border-borde px-4 py-4">{children}</div> : null}
    </section>
  )
}

function ConsultoriosDeSuSala({ sala, alCambiar }: { sala: Comunes['sala']; alCambiar?: () => void }) {
  const deLaSala = sala?.consultorios ?? []
  return (
    <div className="rounded-xl border border-borde bg-canvas px-4 py-3">
      {deLaSala.length === 0 ? (
        <p role="note" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Esta sala aún no tiene consultorios: el televisor no mostrará sus turnos.
        </p>
      ) : (
        <>
          <p className="text-xs font-semibold uppercase tracking-[0.06em] text-slate-400">Consultorios de {sala?.nombre ?? 'la sala'}</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {deLaSala.map((c) => (
              <li key={c.id} className={cn('rounded-md bg-white px-2 py-1 text-xs text-slate-600 ring-1 ring-borde', !c.activo && 'text-slate-400')}>
                {c.numero !== null ? <strong className="font-mono">{c.numero} · </strong> : null}
                {c.nombre}
                {c.servicio ? <span className="text-slate-400"> · {c.servicio}</span> : null}
              </li>
            ))}
          </ul>
        </>
      )}
      {alCambiar ? (
        <button type="button" onClick={alCambiar} className="mt-2 text-sm font-semibold text-brand-700 hover:underline">
          Cambiar los consultorios de la sala
        </button>
      ) : null}
    </div>
  )
}
