'use client'

/**
 * "Abreviaturas": como se escribe cada servicio, programa o especialidad en la
 * cartelera ("Consulta externa" -> "C. EXT."), para que el nombre del
 * paciente gane ancho y letra. Una sola lista para los tres: la columna puede
 * mostrar cualquiera de ellos. "Sugerir para todos" propone una abreviatura
 * por cada nombre que aun no tenga (`sugerir-abreviatura.ts`); el
 * administrador la revisa antes de guardar. Edita una copia; la guarda
 * `AjustesClient`.
 *
 * La comparacion no distingue mayusculas, tildes ni espacios de mas (ver
 * `abreviarEspecialidad`), y lo que no tiene abreviatura se muestra con su
 * nombre original: la celda nunca queda vacia.
 */

import { useEffect, useState } from 'react'
import { ArrowRight, MagicWand, Plus, Trash, WarningCircle } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { Entrada } from '@/components/admin/Campos'
import { pedir } from '@/lib/api/cliente'
import {
  MAXIMO_ABREVIATURA,
  MAXIMO_ABREVIATURAS,
  abreviarEspecialidad,
  normalizarTexto,
  problemaDeAbreviaturas,
  type Abreviatura,
} from '@/lib/turnos/columnas-cartelera'
import { conSugeridas } from '@/lib/turnos/sugerir-abreviatura'

/** Lo que se puede abreviar, por grupo, en el orden en que se muestra. */
type Grupo = 'Servicio' | 'Programa' | 'Especialidad'
type Nombres = Record<Grupo, string[]>
const GRUPOS: Grupo[] = ['Servicio', 'Programa', 'Especialidad']
const SIN_NOMBRES: Nombres = { Servicio: [], Programa: [], Especialidad: [] }
const PLURAL: Record<Grupo, string> = { Servicio: 'Servicios', Programa: 'Programas', Especialidad: 'Especialidades' }

/** Cada lista por separado: si una no carga, las otras sirven igual. */
async function nombresDe(ruta: string, clave: string): Promise<string[]> {
  try {
    const datos = await pedir<Record<string, Array<{ nombre: string }>>>(ruta)
    return [...new Set((datos[clave] ?? []).map((elemento) => elemento.nombre.trim()).filter(Boolean))]
  } catch {
    return []
  }
}

/** A que grupo pertenece lo escrito, para rotular la fila; si no es ninguno, "Nombre". */
function grupoDe(nombre: string, nombres: Nombres): Grupo | null {
  const clave = normalizarTexto(nombre)
  if (!clave) return null
  return GRUPOS.find((grupo) => nombres[grupo].some((otro) => normalizarTexto(otro) === clave)) ?? null
}

type Props = {
  abreviaturas: Abreviatura[]
  onChange: (abreviaturas: Abreviatura[]) => void
}

export default function EditorAbreviaturas({ abreviaturas, onChange }: Props) {
  // Los nombres reales del hospital: para sugerirlos al escribir y para
  // enseñar como quedara cada uno. Si no cargan, el editor sirve igual.
  const [nombres, setNombres] = useState<Nombres>(SIN_NOMBRES)
  useEffect(() => {
    let vigente = true
    void Promise.all([
      nombresDe('/api/turnos/servicios', 'servicios'),
      nombresDe('/api/turnos/programas', 'programas'),
      nombresDe('/api/turnos/especialidades', 'especialidades'),
    ]).then(([Servicio, Programa, Especialidad]) => {
      if (vigente) setNombres({ Servicio, Programa, Especialidad })
    })
    return () => {
      vigente = false
    }
  }, [])

  const problema = problemaDeAbreviaturas(abreviaturas)
  const todos = GRUPOS.flatMap((grupo) => nombres[grupo])
  const conLasSugeridas = conSugeridas(abreviaturas, todos, MAXIMO_ABREVIATURAS)
  const faltan = conLasSugeridas.length - abreviaturas.length

  function cambiar(indice: number, cambio: Partial<Abreviatura>) {
    onChange(abreviaturas.map((abreviatura, i) => (i === indice ? { ...abreviatura, ...cambio } : abreviatura)))
  }

  return (
    <div className="space-y-5">
      <p className="text-sm leading-6 text-slate-600">
        No importa si lo escribes con o sin tildes o en mayúsculas. Lo que no tenga abreviatura sale con su nombre
        completo. «Sugerir para todos» propone una para cada nombre que aún no tenga; revísalas antes de guardar.
      </p>

      <datalist id="nombres-del-hospital">
        {todos.map((nombre) => (
          <option key={nombre} value={nombre} />
        ))}
      </datalist>

      {abreviaturas.length ? (
        <ul className="space-y-2">
          {abreviaturas.map((abreviatura, i) => (
            <li key={i} className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-center">
              <label className="min-w-0 flex-1">
                <span className="mb-1 block text-[13px] font-medium text-slate-700">{grupoDe(abreviatura.nombre, nombres) ?? 'Nombre'}</span>
                <Entrada
                  value={abreviatura.nombre}
                  list="nombres-del-hospital"
                  maxLength={60}
                  placeholder="Servicio, programa o especialidad"
                  onChange={(e) => cambiar(i, { nombre: e.target.value })}
                />
              </label>
              <ArrowRight size={18} className="hidden shrink-0 text-slate-400 sm:mt-5 sm:block" aria-hidden="true" />
              <label className="sm:w-44">
                <span className="mb-1 block text-[13px] font-medium text-slate-700">Abreviatura</span>
                <Entrada
                  value={abreviatura.abreviatura}
                  maxLength={MAXIMO_ABREVIATURA}
                  placeholder="C. EXT."
                  onChange={(e) => cambiar(i, { abreviatura: e.target.value })}
                />
              </label>
              <button
                type="button"
                aria-label={`Quitar la abreviatura de ${abreviatura.nombre || 'esta fila'}`}
                title="Quitar"
                onClick={() => onChange(abreviaturas.filter((_, j) => j !== i))}
                className="grid h-10 w-10 shrink-0 place-items-center self-end rounded-lg text-slate-500 transition hover:bg-red-50 hover:text-red-600 sm:mt-5 sm:self-center"
              >
                <Trash size={16} weight="bold" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">Sin abreviaturas: todo sale con su nombre completo.</p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => onChange([...abreviaturas, { nombre: '', abreviatura: '' }])}
          disabled={abreviaturas.length >= MAXIMO_ABREVIATURAS}
        >
          <Plus size={16} weight="bold" />
          Agregar abreviatura
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => onChange(conLasSugeridas)}
          disabled={faltan === 0}
          title="Agrega una abreviatura recomendada a cada nombre que aún no tenga; las que ya tienes no cambian."
        >
          <MagicWand size={16} weight="bold" />
          {faltan > 0 ? `Sugerir para todos (${faltan})` : 'Todos tienen abreviatura'}
        </Button>
      </div>

      {todos.length ? (
        <div className="space-y-3 rounded-xl bg-slate-50 px-4 py-3">
          <p className="text-[13px] font-medium text-slate-700">Así se verán en el televisor</p>
          {GRUPOS.filter((grupo) => nombres[grupo].length > 0).map((grupo) => (
            <div key={grupo}>
              <p className="mb-1 text-xs font-medium text-slate-500">{PLURAL[grupo]}</p>
              <ul className="space-y-1 text-sm">
                {nombres[grupo].map((nombre) => (
                  <li key={nombre} className="flex flex-wrap items-center gap-2">
                    <span className="text-slate-600">{nombre}</span>
                    <ArrowRight size={14} className="text-slate-400" aria-hidden="true" />
                    {/* El servicio llega al TV en mayusculas (sale del consultorio); programa y especialidad, tal cual. */}
                    <span className="font-bold text-[#0B3B7A]">
                      {abreviarEspecialidad(grupo === 'Servicio' ? normalizarTexto(nombre) : nombre, abreviaturas)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : null}

      {problema ? (
        <p role="alert" className="flex items-start gap-2 text-sm font-semibold text-red-600">
          <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" />
          {problema}
        </p>
      ) : null}
    </div>
  )
}
