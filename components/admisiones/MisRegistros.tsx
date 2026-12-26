'use client'

/**
 * "Mis registros de hoy" (SPEC-39): nombre, sala, ventanilla y estado en palabras
 * ("Esperando · 3.º", "Llamado a Ventanilla 1", "Atendido"...). Mientras la
 * persona espera: Editar (nombre o ventanilla, en la misma fila) y Anular. Anular no
 * pregunta "¿Seguro?": solo se hace sobre quien espera y se puede volver a
 * registrar en segundos.
 *
 * `EditarPersona` y `BotonesDePersona` tambien los usa la fila de Admisiones.
 */

import { useState, type FormEvent } from 'react'
import { PencilSimple, Prohibit } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { cn } from '@/lib/ui'
import { rutaDeLaPersona, rutaParaAnular } from '@/lib/contratos/admisiones'
import { funcionesEnPalabras } from '@/lib/admisiones/funciones'
import { pisoYSala } from '@/lib/pantallas/pisos'
import {
  estadoEnPalabras,
  horaCorta,
  problemaDelNombre,
  puedeCambiarse,
  type PersonaEnAdmision,
  type SalaParaRegistrar,
  destinosDeRegistro,
  lugarYVentanilla,
} from '@/lib/admisiones/backend'

const TONO: Record<PersonaEnAdmision['estado'], string> = {
  esperando: 'bg-brand-50 text-brand-800',
  llamada: 'bg-amber-50 text-amber-800',
  'en-atencion': 'bg-amber-50 text-amber-800',
  atendida: 'bg-emerald-50 text-emerald-800',
  'no-vino': 'bg-slate-100 text-slate-600',
  anulada: 'bg-slate-100 text-slate-500 line-through',
}

export function EstadoDePersona({ persona }: { persona: PersonaEnAdmision }) {
  return <span className={cn('inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold', TONO[persona.estado])}>{estadoEnPalabras(persona)}</span>
}

export default function MisRegistros({
  personas,
  salas,
  alCambiar,
}: {
  personas: PersonaEnAdmision[] | null
  salas: SalaParaRegistrar[]
  alCambiar: () => void
}) {
  const [editando, setEditando] = useState<string | null>(null)

  return (
    <section aria-labelledby="mis-registros" className="rounded-2xl border border-borde bg-superficie">
      <header className="flex items-center justify-between gap-3 border-b border-borde px-5 py-3.5">
        <h2 id="mis-registros" className="text-base font-semibold text-tinta">
          Mis registros de hoy
        </h2>
        {personas ? <span className="text-sm text-slate-500">{personas.length === 1 ? '1 persona' : `${personas.length} personas`}</span> : null}
      </header>
      {personas === null ? (
        <p className="px-5 py-6 text-sm text-slate-500">Cargando…</p>
      ) : personas.length === 0 ? (
        <p className="px-5 py-6 text-sm text-slate-500">Aún no has registrado a nadie hoy.</p>
      ) : (
        <ul className="divide-y divide-borde">
          {personas.map((p) => (
            <li key={p.id} className="px-5 py-3">
              {editando === p.id ? (
                <EditarPersona
                  persona={p}
                  salas={salas}
                  onListo={() => {
                    setEditando(null)
                    alCambiar()
                  }}
                  onCancelar={() => setEditando(null)}
                />
              ) : (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  {/* El nombre nunca se corta: si no cabe, lo demas baja a otra linea. */}
                  <div className="flex-1" style={{ minWidth: '11rem' }}>
                    <p className={cn('break-words text-base font-semibold text-tinta', p.estado === 'anulada' && 'text-slate-400')}>{p.nombreCompleto}</p>
                    <p className="text-xs text-slate-500">
                      {lugarYVentanilla(p)} · {horaCorta(p.llegoEn)}
                    </p>
                  </div>
                  <EstadoDePersona persona={p} />
                  {puedeCambiarse(p) ? <BotonesDePersona persona={p} onEditar={() => setEditando(p.id)} alCambiar={alCambiar} /> : null}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function BotonesDePersona({ persona, onEditar, alCambiar }: { persona: PersonaEnAdmision; onEditar: () => void; alCambiar: () => void }) {
  const [anulando, setAnulando] = useState(false)

  async function anular() {
    setAnulando(true)
    try {
      await pedir(rutaParaAnular(persona.id), { method: 'POST' })
      toast.info('Registro anulado', persona.nombreCompleto)
      alCambiar()
    } catch (err) {
      toast.error('No se pudo anular', mensajeDeError(err))
      alCambiar()
    } finally {
      setAnulando(false)
    }
  }

  return (
    <div className="flex shrink-0 gap-1.5">
      <Button type="button" size="sm" variant="ghost" onClick={onEditar} className="min-h-11" aria-label={`Editar a ${persona.nombreCompleto}`}>
        <PencilSimple size={16} aria-hidden="true" />
        Editar
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={() => void anular()} loading={anulando} className="min-h-11 text-red-600 hover:bg-red-50" aria-label={`Anular a ${persona.nombreCompleto}`}>
        <Prohibit size={16} aria-hidden="true" />
        Anular
      </Button>
    </div>
  )
}

export function EditarPersona({
  persona,
  salas,
  onListo,
  onCancelar,
}: {
  persona: PersonaEnAdmision
  salas: SalaParaRegistrar[]
  onListo: () => void
  onCancelar: () => void
}) {
  const [nombre, setNombre] = useState(persona.nombre)
  const [apellido, setApellido] = useState(persona.apellido)
  const destinos = destinosDeRegistro(salas)
  const elSuyo = destinos.find((d) => (d.ventanilla ? d.clave === persona.ventanilla?.id : d.clave === persona.sala?.id))?.clave ?? ''
  const [clave, setClave] = useState(elSuyo)
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    const problema = problemaDelNombre(nombre, 'nombre') ?? problemaDelNombre(apellido, 'apellido')
    if (problema) return setError(problema)
    const cuerpo: Record<string, unknown> = {}
    if (nombre.trim() !== persona.nombre) cuerpo.firstName = nombre.trim()
    if (apellido.trim() !== persona.apellido) cuerpo.lastName = apellido.trim()
    const destino = clave !== elSuyo ? destinos.find((d) => d.clave === clave) : undefined
    if (destino?.ventanilla) cuerpo.deskId = destino.ventanilla.id
    else if (destino) cuerpo.roomId = destino.sala.id
    if (Object.keys(cuerpo).length === 0) return onCancelar()
    setGuardando(true)
    setError(null)
    try {
      await pedir(rutaDeLaPersona(persona.id), { method: 'PATCH', body: JSON.stringify(cuerpo) })
      toast.success('Cambios guardados', destino ? 'Conserva su hora de llegada en la fila nueva.' : undefined)
      onListo()
    } catch (err) {
      setError(mensajeDeError(err) ?? 'No se pudo guardar.')
    } finally {
      setGuardando(false)
    }
  }

  const clase = 'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30'

  return (
    <form
      onSubmit={guardar}
      noValidate
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          onCancelar()
        }
      }}
      className="space-y-2"
    >
      <div className="grid gap-2 sm:grid-cols-2">
        <input aria-label="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} className={clase} autoFocus />
        <input aria-label="Apellido" value={apellido} onChange={(e) => setApellido(e.target.value)} className={clase} />
        {destinos.length > 1 || (destinos.length === 1 && !elSuyo) ? (
          <select aria-label="A dónde va" value={clave} onChange={(e) => setClave(e.target.value)} className={cn(clase, 'sm:col-span-2')}>
            {elSuyo ? null : <option value="">{persona.sala ? `${persona.sala.nombre}: cualquier ventanilla` : 'Elige la ventanilla'}</option>}
            {salas
              .filter((s) => destinos.some((d) => d.sala.id === s.id))
              .map((s) => (
                <optgroup key={s.id} label={pisoYSala(s.piso, s.nombre) ?? s.nombre}>
                  {destinos
                    .filter((d) => d.sala.id === s.id)
                    .map((d) => (
                      <option key={d.clave} value={d.clave}>
                        {d.ventanilla ? [d.ventanilla.nombre, funcionesEnPalabras(d.ventanilla.funciones)].filter(Boolean).join(' · ') : s.nombre}
                      </option>
                    ))}
                </optgroup>
              ))}
          </select>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-sm font-medium text-red-600">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={onCancelar} className="min-h-11">
          Cancelar
        </Button>
        <Button type="submit" size="sm" loading={guardando} className="min-h-11">
          Guardar
        </Button>
      </div>
    </form>
  )
}
