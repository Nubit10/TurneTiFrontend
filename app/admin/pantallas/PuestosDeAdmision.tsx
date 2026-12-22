'use client'

/**
 * "Ventanillas de admisiones" de una sala (SPEC-39, SPEC-47): chips
 * `Ventanilla 1 · Ana` / `Ventanilla 2 · libre`, "+ Ventanilla" con el siguiente numero
 * libre ya puesto, y en cada chip un menu para renombrar, desactivar o
 * quitar. Las desactivadas, en gris, con "Activar". Sin ninguna, solo el
 * botón "Agregar ventanillas". En el código y la API siguen siendo `puesto` y
 * `desk`.
 *
 * Cada cambio responde `{ room }`; se relee la lista de salas para que el
 * panel quede igual a lo que guardo el servidor.
 */

import { useState, type FormEvent } from 'react'
import { DotsThree, Plus, UserCircle } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { cn } from '@/lib/ui'
import { rutaDePuestosDeLaSala, rutaDelPuesto } from '@/lib/contratos/admisiones'
import { siguienteNumeroLibre, type PuestoDeLaSala } from '@/lib/admisiones/backend'
import type { Sala } from '@/lib/pantallas/salas-del-backend'

export default function PuestosDeAdmision({ sala, alCambiar }: { sala: Sala; alCambiar: () => void | Promise<void> }) {
  const activos = sala.puestos.filter((p) => p.activo)
  const inactivos = sala.puestos.filter((p) => !p.activo)

  if (sala.puestos.length === 0) {
    return (
      <div className="flex flex-wrap items-center gap-3 border-t border-borde px-5 py-3">
        <NuevoPuesto sala={sala} alCambiar={alCambiar} etiqueta="Agregar ventanillas" />
        <span className="text-xs text-tinta-suave">Para atender aquí a quien llega sin cita.</span>
      </div>
    )
  }

  return (
    <div className="border-t border-borde px-5 py-4">
      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        <h4 className="text-sm font-semibold text-tinta">Ventanillas de admisiones</h4>
        <span className="text-xs text-tinta-suave">Donde la admisionista llama a quien llega sin cita.</span>
      </div>
      <ul className="flex flex-wrap items-center gap-2">
        {activos.map((p) => (
          <ChipDelPuesto key={p.id} puesto={p} alCambiar={alCambiar} />
        ))}
        <li>
          <NuevoPuesto sala={sala} alCambiar={alCambiar} />
        </li>
        {inactivos.map((p) => (
          <ChipDelPuesto key={p.id} puesto={p} alCambiar={alCambiar} />
        ))}
      </ul>
    </div>
  )
}

function NuevoPuesto({ sala, alCambiar, etiqueta = 'Ventanilla' }: { sala: Sala; alCambiar: () => void | Promise<void>; etiqueta?: string }) {
  const [abierto, setAbierto] = useState(false)
  const [numero, setNumero] = useState('')
  const [nombre, setNombre] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  function abrir(valor: boolean) {
    setAbierto(valor)
    if (valor) {
      setNumero(String(siguienteNumeroLibre(sala.puestos)))
      setNombre('')
      setError(null)
    }
  }

  async function crear(e: FormEvent) {
    e.preventDefault()
    const n = Number(numero)
    if (!Number.isInteger(n) || n < 1) {
      setError('Escribe un número entero mayor que 0.')
      return
    }
    setGuardando(true)
    setError(null)
    try {
      await pedir(rutaDePuestosDeLaSala(sala.id), { method: 'POST', body: JSON.stringify({ number: n, name: nombre.trim() || undefined }) })
      toast.success(`${nombre.trim() || `Ventanilla ${n}`} creada`, sala.nombre)
      setAbierto(false)
      await alCambiar()
    } catch (err) {
      // Lo escrito se queda: solo se dice que fallo, junto al campo.
      setError(mensajeDeError(err) ?? 'No se pudo crear la ventanilla.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Popover open={abierto} onOpenChange={abrir}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border-2 border-dashed border-slate-300 px-3.5 text-sm font-semibold text-slate-600 hover:border-brand-400 hover:bg-brand-50/50 hover:text-brand-800"
        >
          <Plus size={15} weight="bold" aria-hidden="true" />
          {etiqueta}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-4">
        <form onSubmit={crear} noValidate className="space-y-3">
          <p className="text-sm font-semibold text-tinta">Nueva ventanilla en {sala.nombre}</p>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">Número</span>
            <input
              type="number"
              min={1}
              inputMode="numeric"
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `error-puesto-${sala.id}` : undefined}
              className="h-11 w-full rounded-lg border border-slate-300 px-3 text-base focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
              autoFocus
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">Nombre (opcional)</span>
            <input
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder={`Ventanilla ${numero || '1'}`}
              className="h-11 w-full rounded-lg border border-slate-300 px-3 text-base focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
            />
          </label>
          {error ? (
            <p id={`error-puesto-${sala.id}`} role="alert" className="text-sm font-medium text-red-600">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setAbierto(false)}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" loading={guardando}>
              Crear ventanilla
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}

function ChipDelPuesto({ puesto, alCambiar }: { puesto: PuestoDeLaSala; alCambiar: () => void | Promise<void> }) {
  const [abierto, setAbierto] = useState(false)
  const [renombrando, setRenombrando] = useState(false)
  const [nombre, setNombre] = useState(puesto.nombre)
  const [ocupado, setOcupado] = useState(false)

  async function cambiar(cuerpo: Record<string, unknown> | null, aviso: string) {
    setOcupado(true)
    try {
      await pedir(rutaDelPuesto(puesto.id), cuerpo ? { method: 'PATCH', body: JSON.stringify(cuerpo) } : { method: 'DELETE' })
      toast.success(aviso)
      setAbierto(false)
      setRenombrando(false)
      await alCambiar()
    } catch (err) {
      toast.error('No se pudo cambiar la ventanilla', mensajeDeError(err))
    } finally {
      setOcupado(false)
    }
  }

  return (
    <li>
      <Popover
        open={abierto}
        onOpenChange={(v) => {
          setAbierto(v)
          setRenombrando(false)
          setNombre(puesto.nombre)
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              'inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors',
              !puesto.activo
                ? 'border-slate-200 bg-slate-100 text-slate-400 line-through decoration-slate-300'
                : puesto.ocupadoPor
                  ? 'border-brand-200 bg-brand-50 text-brand-800 hover:bg-brand-100'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
            )}
          >
            {puesto.activo && puesto.ocupadoPor ? <UserCircle size={16} weight="fill" aria-hidden="true" /> : null}
            {puesto.nombre}
            <span className={cn('font-normal', puesto.activo ? 'text-slate-500' : 'text-slate-400')}>
              · {!puesto.activo ? 'desactivada' : (puesto.ocupadoPor ?? 'libre')}
            </span>
            <DotsThree size={16} weight="bold" aria-hidden="true" className="opacity-60" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-64 p-1">
          {renombrando ? (
            <form
              className="space-y-2 p-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (nombre.trim()) void cambiar({ name: nombre.trim() }, 'Nombre cambiado')
              }}
            >
              <input
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                autoFocus
                aria-label="Nombre de la ventanilla"
                className="h-11 w-full rounded-lg border border-slate-300 px-3 text-base focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
              />
              <div className="flex justify-end gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={() => setRenombrando(false)}>
                  Cancelar
                </Button>
                <Button type="submit" size="sm" loading={ocupado}>
                  Guardar
                </Button>
              </div>
            </form>
          ) : (
            <>
              <p className="px-3 pb-1 pt-2 text-xs text-tinta-suave">Número {puesto.numero}</p>
              {puesto.activo ? (
                <>
                  <OpcionDelMenu onClick={() => setRenombrando(true)} disabled={ocupado}>
                    Cambiar nombre
                  </OpcionDelMenu>
                  <OpcionDelMenu onClick={() => void cambiar({ isActive: false }, `${puesto.nombre} desactivada`)} disabled={ocupado || Boolean(puesto.ocupadoPor)}>
                    Desactivar
                  </OpcionDelMenu>
                </>
              ) : (
                <OpcionDelMenu onClick={() => void cambiar({ isActive: true }, `${puesto.nombre} activada`)} disabled={ocupado}>
                  Activar
                </OpcionDelMenu>
              )}
              <OpcionDelMenu peligro onClick={() => void cambiar(null, `${puesto.nombre} quitada`)} disabled={ocupado || Boolean(puesto.ocupadoPor)}>
                Quitar ventanilla
              </OpcionDelMenu>
              <p className="px-3 pb-2 pt-1 text-xs leading-5 text-tinta-suave">
                {puesto.ocupadoPor
                  ? `La está usando ${puesto.ocupadoPor}: no se puede quitar ahora.`
                  : 'Si ya atendió a alguien, quitarla la desactiva para no perder su historial.'}
              </p>
            </>
          )}
        </PopoverContent>
      </Popover>
    </li>
  )
}

function OpcionDelMenu({ children, onClick, disabled, peligro }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; peligro?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm disabled:cursor-not-allowed disabled:opacity-40',
        peligro ? 'text-red-600 hover:bg-red-50' : 'hover:bg-slate-100',
      )}
    >
      {children}
    </button>
  )
}
