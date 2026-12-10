'use client'

/**
 * Paso "Columna Servicio" del editor de grupos: que ven los televisores de
 * este grupo en la columna "Servicio", y excepciones por consultorio (ver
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

/** Lo que se edita: `muestra` vacia = lo general de Ajustes. */
export interface BorradorDeColumna {
  muestra: LoQueMuestraElServicio | ''
  excepciones: { moduloId: string; muestra: LoQueMuestraEnConsultorio }[]
}

export const COLUMNA_COMO_LA_GENERAL: BorradorDeColumna = { muestra: '', excepciones: [] }

const GENERAL: { valor: LoQueMuestraElServicio | ''; texto: string }[] = [
  { valor: '', texto: 'Lo de Ajustes (igual que los demás televisores)' },
  { valor: 'programa', texto: 'Programa del médico' },
  { valor: 'especialidad', texto: 'Especialidad del médico' },
  { valor: 'programaOEspecialidad', texto: 'Programa o especialidad del médico' },
]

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

export default function ColumnaServicioDelGrupo({ valor, onChange, servicios }: Props) {
  const { consultorios, error } = useConsultorios(servicios)
  const usados = new Set(valor.excepciones.map((e) => e.moduloId))
  const libres = (consultorios ?? []).filter((c) => !usados.has(c.id))

  function cambiarExcepcion(indice: number, cambio: Partial<BorradorDeColumna['excepciones'][number]>) {
    onChange({ ...valor, excepciones: valor.excepciones.map((e, i) => (i === indice ? { ...e, ...cambio } : e)) })
  }

  return (
    <div className="space-y-5">
      <p className="text-sm leading-6 text-slate-600">
        Qué se ve en la columna «Servicio» de los televisores de este grupo. Siempre sale lo del médico que está llamando: si no
        tiene un solo programa o especialidad, sale el servicio. Solo cambia lo que se ve; la voz no cambia.
      </p>

      <label className="block">
        <span className="mb-1.5 block text-[13px] font-medium text-slate-700">En todos los consultorios</span>
        <Seleccion value={valor.muestra} onChange={(e) => onChange({ ...valor, muestra: e.target.value as BorradorDeColumna['muestra'] })}>
          {GENERAL.map((opcion) => (
            <option key={opcion.valor} value={opcion.valor}>
              {opcion.texto}
            </option>
          ))}
        </Seleccion>
      </label>

      <div className="space-y-2">
        <p className="text-[13px] font-medium text-slate-700">Excepciones por consultorio</p>
        <p className="text-xs leading-5 text-slate-500">
          Opcional. Para que un consultorio muestre otra cosa en este televisor, por ejemplo la especialidad cuando atiende un
          especialista. Si ese día atiende un médico sin especialidad, sale el servicio.
        </p>
        {error ? (
          <p role="alert" className="text-sm text-red-600">
            No se pudieron cargar los consultorios. Cierra y vuelve a abrir la ventana.
          </p>
        ) : null}
        {valor.excepciones.length ? (
          <ul className="space-y-2">
            {valor.excepciones.map((excepcion, i) => {
              const opciones = (consultorios ?? []).filter((c) => c.id === excepcion.moduloId || !usados.has(c.id))
              return (
                <li key={excepcion.moduloId} className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-end">
                  <label className="min-w-0 flex-1">
                    <span className="mb-1 block text-xs font-medium text-slate-600">Consultorio</span>
                    <Seleccion value={excepcion.moduloId} onChange={(e) => cambiarExcepcion(i, { moduloId: e.target.value })}>
                      {opciones.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.rotulo}
                        </option>
                      ))}
                    </Seleccion>
                  </label>
                  <label className="sm:w-56">
                    <span className="mb-1 block text-xs font-medium text-slate-600">Muestra</span>
                    <Seleccion value={excepcion.muestra} onChange={(e) => cambiarExcepcion(i, { muestra: e.target.value as LoQueMuestraEnConsultorio })}>
                      {EN_CONSULTORIO.map((opcion) => (
                        <option key={opcion.valor} value={opcion.valor}>
                          {opcion.texto}
                        </option>
                      ))}
                    </Seleccion>
                  </label>
                  <button
                    type="button"
                    aria-label="Quitar esta excepción"
                    title="Quitar"
                    onClick={() => onChange({ ...valor, excepciones: valor.excepciones.filter((_, j) => j !== i) })}
                    className="grid h-10 w-10 shrink-0 place-items-center self-end rounded-lg text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash size={16} weight="bold" />
                  </button>
                </li>
              )
            })}
          </ul>
        ) : null}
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
