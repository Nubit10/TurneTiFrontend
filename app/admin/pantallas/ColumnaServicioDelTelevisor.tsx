'use client'

/**
 * Pestaña "Columna Servicio" del editor del televisor (SPEC-34): que ve el televisor en
 * la columna "Servicio", y excepciones por consultorio (ver
 * `lib/pantallas/grupos/presentacion.ts`). Siempre sale lo del medico que
 * llama; si no tiene uno solo, el servicio. Solo cambia lo que se ve, no la voz.
 */
import { useEffect, useState } from 'react'
import { Plus, Trash } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { Seleccion } from '@/components/admin/Campos'
import { pedir } from '@/lib/api/cliente'
import { modulosDesdeBackend } from '@/lib/citas/backend'
import { RUTA_CONSULTORIOS } from '@/lib/contratos/agenda-y-consultorios'
import { rotuloDeConsultorio } from '@/lib/turnos/nombre-consultorio'
import { ordenarModulos } from '@/lib/turnos/orden-consultorios'
import type { LoQueMuestraElServicio, LoQueMuestraEnConsultorio } from '@/lib/turnos/columnas-cartelera'
import type { Modulo, Servicio } from '@/lib/turnos/types'
import { cn } from '@/lib/ui'

/** Lo que se edita: `muestra` vacia = lo general de Ajustes. */
export interface BorradorDeColumna {
  muestra: LoQueMuestraElServicio | ''
  excepciones: { moduloId: string; muestra: LoQueMuestraEnConsultorio }[]
}

export const COLUMNA_COMO_LA_GENERAL: BorradorDeColumna = { muestra: '', excepciones: [] }

const GENERAL: { valor: LoQueMuestraElServicio | ''; texto: string; ejemplo: string }[] = [
  { valor: '', texto: 'Como en Ajustes', ejemplo: 'Lo mismo que los demás televisores.' },
  { valor: 'programa', texto: 'Programa del médico', ejemplo: 'Ej.: Control prenatal' },
  { valor: 'especialidad', texto: 'Especialidad del médico', ejemplo: 'Ej.: Pediatría' },
  { valor: 'programaOEspecialidad', texto: 'Programa o especialidad', ejemplo: 'El que tenga el médico.' },
]

/** Para el menú del editor: "Como en Ajustes", "Especialidad del médico · 2 excepciones". */
export function resumenDeColumna(valor: BorradorDeColumna): string {
  const general = GENERAL.find((g) => g.valor === valor.muestra)?.texto ?? 'Como en Ajustes'
  const n = valor.excepciones.length
  return n ? `${general} · ${n} ${n === 1 ? 'excepción' : 'excepciones'}` : general
}

const EN_CONSULTORIO: { valor: LoQueMuestraEnConsultorio; texto: string }[] = [
  { valor: 'servicio', texto: 'El servicio' },
  { valor: 'programa', texto: 'Programa del médico' },
  { valor: 'especialidad', texto: 'Especialidad del médico' },
  { valor: 'programaOEspecialidad', texto: 'Programa o especialidad' },
]

type Consultorio = { id: string; rotulo: string }

/** Los consultorios activos, en el orden del hospital, con su servicio para distinguir los numeros repetidos. */
function useConsultorios(servicios: Servicio[]) {
  const [consultorios, setConsultorios] = useState<Consultorio[] | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    let vigente = true
    pedir<unknown>(`${RUTA_CONSULTORIOS}?all=true`)
      .then((respuesta) => {
        if (!vigente) return
        const modulos: Modulo[] = modulosDesdeBackend(respuesta)
        const nombreDe = new Map(servicios.map((s) => [s.id, s.nombre]))
        const activos = ordenarModulos(modulos.filter((m) => m.activo), servicios)
        setConsultorios(activos.map((m) => ({ id: m.id, rotulo: `${rotuloDeConsultorio(m)}${m.servicioId && nombreDe.get(m.servicioId) ? ` · ${nombreDe.get(m.servicioId)}` : ''}` })))
      })
      .catch(() => vigente && setError(true))
    return () => {
      vigente = false
    }
  }, [servicios])
  return { consultorios, error }
}

interface Props {
  valor: BorradorDeColumna
  onChange: (valor: BorradorDeColumna) => void
  servicios: Servicio[]
}

export default function ColumnaServicioDelTelevisor({ valor, onChange, servicios }: Props) {
  const { consultorios, error } = useConsultorios(servicios)
  const usados = new Set(valor.excepciones.map((e) => e.moduloId))
  const libres = (consultorios ?? []).filter((c) => !usados.has(c.id))

  function cambiarExcepcion(indice: number, cambio: Partial<BorradorDeColumna['excepciones'][number]>) {
    onChange({ ...valor, excepciones: valor.excepciones.map((e, i) => (i === indice ? { ...e, ...cambio } : e)) })
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div>
          <h4 className="text-sm font-semibold text-tinta">En todos los consultorios</h4>
          <p className="mt-0.5 text-xs leading-5 text-tinta-suave">
            Si el médico que llama no tiene un solo programa o especialidad, sale el servicio.
          </p>
        </div>
        <div role="radiogroup" aria-label="Qué se ve en la columna Servicio" className="grid gap-2 sm:grid-cols-2">
          {GENERAL.map((opcion) => {
            const elegida = valor.muestra === opcion.valor
            return (
              <button
                key={opcion.valor || 'general'}
                type="button"
                role="radio"
                aria-checked={elegida}
                onClick={() => onChange({ ...valor, muestra: opcion.valor })}
                className={cn(
                  'flex items-start gap-3 rounded-xl border p-3 text-left transition-colors',
                  elegida ? 'border-brand-600 bg-brand-50/70 ring-1 ring-brand-600' : 'border-borde hover:border-slate-300 hover:bg-slate-50',
                )}
              >
                <span
                  aria-hidden
                  className={cn('mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border-2', elegida ? 'border-brand-600' : 'border-slate-300')}
                >
                  {elegida ? <span className="h-2 w-2 rounded-full bg-brand-600" /> : null}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-tinta">{opcion.texto}</span>
                  <span className="block text-xs leading-5 text-tinta-suave">{opcion.ejemplo}</span>
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <section className="space-y-3 border-t border-borde pt-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-64">
            <h4 className="text-sm font-semibold text-tinta">Excepciones por consultorio</h4>
            <p className="mt-0.5 text-xs leading-5 text-tinta-suave">
              Opcional. Un consultorio puede mostrar otra cosa, por ejemplo la especialidad cuando atiende un especialista.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!consultorios || libres.length === 0}
            onClick={() => onChange({ ...valor, excepciones: [...valor.excepciones, { moduloId: libres[0].id, muestra: 'especialidad' }] })}
          >
            <Plus size={16} weight="bold" />
            Agregar excepción
          </Button>
        </div>
        {error ? (
          <p role="alert" className="text-sm text-red-600">
            No se pudieron cargar los consultorios. Cierra y vuelve a abrir la ventana.
          </p>
        ) : null}
        {valor.excepciones.length ? (
          <ul className="divide-y divide-borde overflow-hidden rounded-xl border border-borde">
            {valor.excepciones.map((excepcion, i) => {
              const opciones = (consultorios ?? []).filter((c) => c.id === excepcion.moduloId || !usados.has(c.id))
              return (
                <li key={excepcion.moduloId} className="flex flex-col gap-2 bg-white p-3 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <Seleccion aria-label="Consultorio" value={excepcion.moduloId} onChange={(e) => cambiarExcepcion(i, { moduloId: e.target.value })}>
                      {opciones.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.rotulo}
                        </option>
                      ))}
                    </Seleccion>
                  </div>
                  <span className="hidden text-xs text-tinta-suave sm:block">muestra</span>
                  <div className="sm:w-60">
                    <Seleccion aria-label="Qué muestra ese consultorio" value={excepcion.muestra} onChange={(e) => cambiarExcepcion(i, { muestra: e.target.value as LoQueMuestraEnConsultorio })}>
                      {EN_CONSULTORIO.map((opcion) => (
                        <option key={opcion.valor} value={opcion.valor}>
                          {opcion.texto}
                        </option>
                      ))}
                    </Seleccion>
                  </div>
                  <button
                    type="button"
                    aria-label="Quitar esta excepción"
                    title="Quitar"
                    onClick={() => onChange({ ...valor, excepciones: valor.excepciones.filter((_, j) => j !== i) })}
                    className="grid h-10 w-10 shrink-0 place-items-center self-end rounded-lg text-slate-500 transition hover:bg-red-50 hover:text-red-600 sm:self-auto"
                  >
                    <Trash size={16} weight="bold" />
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-borde px-4 py-4 text-center text-sm text-tinta-suave">
            Sin excepciones: todos los consultorios siguen la opción de arriba.
          </p>
        )}
      </section>
    </div>
  )
}

/** De lo guardado a lo que se edita. */
export function borradorDe(presentacion: { muestra?: LoQueMuestraElServicio | null; muestraPorConsultorio?: Record<string, LoQueMuestraEnConsultorio> } | null): BorradorDeColumna {
  if (!presentacion) return COLUMNA_COMO_LA_GENERAL
  return {
    muestra: presentacion.muestra ?? '',
    excepciones: Object.entries(presentacion.muestraPorConsultorio ?? {}).map(([moduloId, muestra]) => ({ moduloId, muestra })),
  }
}

/** De lo editado a lo que se guarda: sin nada, null (lo general de Ajustes). */
export function presentacionDe(borrador: BorradorDeColumna) {
  const muestraPorConsultorio = Object.fromEntries(borrador.excepciones.map((e) => [e.moduloId, e.muestra]))
  if (!borrador.muestra && borrador.excepciones.length === 0) return null
  return { ...(borrador.muestra ? { muestra: borrador.muestra } : {}), ...(borrador.excepciones.length ? { muestraPorConsultorio } : {}) }
}
