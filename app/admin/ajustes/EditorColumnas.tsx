'use client'

/**
 * "Columnas de la cartelera": que columnas lleva la tabla del televisor, en
 * que orden y con que titulo. Edita una copia; la guarda `AjustesClient`.
 *
 * Solo ofrece campos con una fuente real (ver `CAMPOS` en
 * `lib/turnos/columnas-cartelera.ts`), y las mismas reglas que el servidor
 * (`problemaDeColumnas`): una columna por campo, al menos una activa y como
 * mucho cinco.
 */

import { useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash, WarningCircle } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { Entrada, Interruptor, Seleccion } from '@/components/admin/Campos'
import {
  CAMPOS,
  CAMPOS_CARTELERA,
  MAXIMO_COLUMNAS_ACTIVAS,
  MAXIMO_TITULO,
  conIconoDelServicio,
  loQueMuestraElServicio,
  ponerIconoDelServicio,
  ponerLoQueMuestraElServicio,
  problemaDeColumnas,
  type CampoCartelera,
  type ColumnaCartelera,
  type LoQueMuestraElServicio,
} from '@/lib/turnos/columnas-cartelera'
import { cn } from '@/lib/ui'

type Props = {
  columnas: ColumnaCartelera[]
  onChange: (columnas: ColumnaCartelera[]) => void
}

export default function EditorColumnas({ columnas, onChange }: Props) {
  const disponibles = CAMPOS_CARTELERA.filter((campo) => !columnas.some((columna) => columna.campo === campo))
  const [nuevo, setNuevo] = useState<CampoCartelera | ''>('')
  const elegido = nuevo && disponibles.includes(nuevo) ? nuevo : (disponibles[0] ?? '')
  const activas = columnas.filter((columna) => columna.activa)
  const problema = problemaDeColumnas(columnas)
  const conDatosPersonales = activas.filter((columna) => CAMPOS[columna.campo].datoPersonal)
  /** "el nombre y el documento": el nombre va siempre, este o no su columna. */
  const loQueVe = conDatosPersonales.some((columna) => columna.campo !== 'paciente') ? 'el nombre y el documento' : 'el nombre'

  function cambiar(indice: number, cambio: Partial<ColumnaCartelera>) {
    onChange(columnas.map((columna, i) => (i === indice ? { ...columna, ...cambio } : columna)))
  }

  function mover(indice: number, paso: -1 | 1) {
    const destino = indice + paso
    if (destino < 0 || destino >= columnas.length) return
    const siguiente = [...columnas]
    ;[siguiente[indice], siguiente[destino]] = [siguiente[destino], siguiente[indice]]
    onChange(siguiente)
  }

  function agregar() {
    if (!elegido) return
    // Entra activa si todavia cabe; si no, apagada, para que el administrador
    // elija cual sale.
    onChange([...columnas, { campo: elegido, titulo: CAMPOS[elegido].titulo, activa: activas.length < MAXIMO_COLUMNAS_ACTIVAS }])
    setNuevo('')
  }

  return (
    <div className="space-y-5">
      <p className="text-sm leading-6 text-slate-600">
        Elige que se ve en la tabla del televisor, en que orden y con que título. Hasta {MAXIMO_COLUMNAS_ACTIVAS} columnas
        activas: con más, no se leen desde el fondo de la sala.
      </p>

      {/* Asi quedaria el encabezado, en el orden de la lista. */}
      <div aria-label="Vista previa del encabezado" className="overflow-hidden rounded-xl bg-[#0B3B7A] px-3 py-2.5">
        {activas.length ? (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-bold text-white">
            {activas.map((columna, i) => (
              <span key={columna.campo} className="flex items-center gap-4">
                {i > 0 ? <span aria-hidden className="h-3.5 w-px bg-white/30" /> : null}
                {columna.titulo.trim() || '(sin título)'}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-sm font-medium text-white/70">Sin columnas activas</span>
        )}
      </div>

      <ol className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
        {columnas.map((columna, i) => {
          const definicion = CAMPOS[columna.campo]
          return (
            <li key={columna.campo} className={cn('flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center', !columna.activa && 'bg-slate-50')}>
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <div className="pt-2">
                  <Interruptor
                    activo={columna.activa}
                    onChange={(activa) => cambiar(i, { activa })}
                    etiqueta={`Mostrar la columna ${columna.titulo || definicion.titulo}`}
                  />
                </div>
                <label className="min-w-0 flex-1">
                  <span className="sr-only">Título de la columna de {definicion.titulo.toLowerCase()}</span>
                  <Entrada
                    value={columna.titulo}
                    maxLength={MAXIMO_TITULO}
                    onChange={(e) => cambiar(i, { titulo: e.target.value })}
                    disabled={!columna.activa}
                  />
                  <span className="mt-1 block text-xs leading-5 text-slate-500">{definicion.descripcion}</span>
                </label>
                {columna.campo === 'especialidad' ? (
                  <div className="w-48 shrink-0">
                    <QueMuestraElServicio columnas={columnas} onChange={onChange} deshabilitada={!columna.activa} />
                  </div>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-1 self-end sm:self-center">
                <BotonIcono etiqueta="Subir" onClick={() => mover(i, -1)} disabled={i === 0}>
                  <ArrowUp size={16} weight="bold" />
                </BotonIcono>
                <BotonIcono etiqueta="Bajar" onClick={() => mover(i, 1)} disabled={i === columnas.length - 1}>
                  <ArrowDown size={16} weight="bold" />
                </BotonIcono>
                <BotonIcono
                  etiqueta={`Quitar la columna ${columna.titulo || definicion.titulo}`}
                  onClick={() => onChange(columnas.filter((_, j) => j !== i))}
                  disabled={columnas.length === 1}
                  peligro
                >
                  <Trash size={16} weight="bold" />
                </BotonIcono>
              </div>
            </li>
          )
        })}
      </ol>

      {disponibles.length ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <label className="min-w-0 flex-1">
            <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Agregar una columna</span>
            <Seleccion value={elegido} onChange={(e) => setNuevo(e.target.value as CampoCartelera)}>
              {disponibles.map((campo) => (
                <option key={campo} value={campo}>
                  {CAMPOS[campo].titulo} — {CAMPOS[campo].descripcion}
                </option>
              ))}
            </Seleccion>
          </label>
          <Button type="button" variant="secondary" onClick={agregar}>
            <Plus size={16} weight="bold" />
            Agregar
          </Button>
        </div>
      ) : null}

      <OpcionIconoDelServicio columnas={columnas} onChange={onChange} />

      {activas.length > 3 ? (
        <p className="rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-600">
          Con {activas.length} columnas la letra de la tabla sale más pequeña, sobre todo en televisores 4:3 o puestos en
          vertical. Los títulos cortos (&quot;N.º&quot;, &quot;Hora&quot;) dejan más espacio a los datos.
        </p>
      ) : null}

      {conDatosPersonales.length ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900">
          La sala verá {loQueVe} de cada paciente que se llama. El nombre sale siempre, aunque
          quites su columna: así se sabe a quién llaman. El documento deja de enviarse al televisor si quitas la suya.
        </p>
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

const OPCIONES_DEL_SERVICIO: { valor: LoQueMuestraElServicio | ''; texto: string }[] = [
  { valor: '', texto: 'El servicio' },
  { valor: 'programa', texto: 'Programa del médico' },
  { valor: 'especialidad', texto: 'Especialidad del médico' },
  { valor: 'programaOEspecialidad', texto: 'Programa o especialidad' },
]

/**
 * Que se ve en la columna "Servicio": el servicio de siempre, o el programa o
 * la especialidad del medico (si tiene uno solo; si no, el servicio). Se
 * guarda en la misma columna (ver `ponerLoQueMuestraElServicio`).
 */
function QueMuestraElServicio({ columnas, onChange, deshabilitada }: Props & { deshabilitada: boolean }) {
  const actual = loQueMuestraElServicio(columnas) ?? ''
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-600">Muestra</span>
      <Seleccion
        value={actual}
        disabled={deshabilitada}
        onChange={(e) => onChange(ponerLoQueMuestraElServicio(columnas, (e.target.value || null) as LoQueMuestraElServicio | null))}
      >
        {OPCIONES_DEL_SERVICIO.map((opcion) => (
          <option key={opcion.valor} value={opcion.valor}>
            {opcion.texto}
          </option>
        ))}
      </Seleccion>
      {actual ? <span className="mt-1 block text-xs leading-5 text-slate-500">Si el médico no tiene uno solo, sale el servicio.</span> : null}
    </label>
  )
}

const ETIQUETA_ICONO = 'Ícono del servicio junto al número del consultorio'

/**
 * El icono del servicio junto al N.º del consultorio. Se guarda en la columna
 * del consultorio (ver `ponerIconoDelServicio`): sin ella no hay donde ponerlo.
 */
function OpcionIconoDelServicio({ columnas, onChange }: Props) {
  const hayConsultorio = columnas.some((columna) => columna.campo === 'consultorio')
  const encendido = conIconoDelServicio(columnas)
  const servicioALaVista = columnas.some((columna) => columna.campo === 'especialidad' && columna.activa)
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200 px-3 py-3">
      <Interruptor
        activo={encendido}
        onChange={(valor) => onChange(ponerIconoDelServicio(columnas, valor))}
        etiqueta={ETIQUETA_ICONO}
        disabled={!hayConsultorio}
      />
      <div className="min-w-0 pt-0.5">
        <p className="text-sm font-semibold text-slate-800">{ETIQUETA_ICONO}</p>
        <p className="mt-0.5 text-xs leading-5 text-slate-500">Estetoscopio para Consulta externa, diente para Odontología.</p>
        {!hayConsultorio ? (
          <p className="mt-1 text-xs leading-5 text-slate-500">Agrega la columna del consultorio para poder usarlo.</p>
        ) : encendido && servicioALaVista ? (
          <p className="mt-1 text-xs leading-5 text-slate-500">Mientras la columna del servicio esté a la vista, el ícono sale solo en ella.</p>
        ) : null}
      </div>
    </div>
  )
}

function BotonIcono({
  etiqueta,
  onClick,
  disabled,
  peligro,
  children,
}: {
  etiqueta: string
  onClick: () => void
  disabled?: boolean
  peligro?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'grid h-10 w-10 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent',
        peligro && 'hover:bg-red-50 hover:text-red-600',
      )}
    >
      {children}
    </button>
  )
}
