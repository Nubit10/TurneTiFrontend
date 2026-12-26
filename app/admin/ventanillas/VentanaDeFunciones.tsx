'use client'

/** Las funciones del negocio (SPEC-75): crear, cambiar el nombre y eliminar. */
import { useState, type FormEvent } from 'react'
import { PencilSimple, Plus, Trash } from '@phosphor-icons/react'
import { Entrada } from '@/components/admin/Campos'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { BOTONES_DEL_PIE } from '@/components/ui/PasosDeVentana'
import { toast } from '@/components/ui/toast'
import { MAXIMO_DEL_NOMBRE_DE_FUNCION, problemaDeLaFuncion, sugeridasQueFaltan, type FuncionDelNegocio } from '@/lib/admisiones/funciones'
import { mensajeDeError } from '@/lib/api/cliente'
import type { CatalogoDeFunciones } from './useFunciones'

const enCuantas = (n: number) => (n === 0 ? 'Ninguna ventanilla la tiene' : n === 1 ? 'En 1 ventanilla' : `En ${n} ventanillas`)

export default function VentanaDeFunciones({ catalogo, onClose, alCambiar }: { catalogo: CatalogoDeFunciones; onClose: () => void; alCambiar: () => void | Promise<void> }) {
  const lista = catalogo.lista ?? []
  const [nueva, setNueva] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [ocupada, setOcupada] = useState<string | null>(null)
  const [abierta, setAbierta] = useState<{ id: string; modo: 'nombre' | 'eliminar' } | null>(null)

  /** Una cosa a la vez; el error queda a la vista y lo escrito no se borra. */
  async function hacer(clave: string, tarea: () => Promise<unknown>): Promise<boolean> {
    if (ocupada) return false
    setOcupada(clave)
    setError(null)
    try {
      await tarea()
      return true
    } catch (falla) {
      setError(mensajeDeError(falla) ?? 'No hubo respuesta del servidor.')
      return false
    } finally {
      setOcupada(null)
    }
  }

  async function crear(nombre: string) {
    const problema = problemaDeLaFuncion(nombre, lista)
    if (problema) return setError(problema)
    if (await hacer('nueva', () => catalogo.crear(nombre))) setNueva('')
  }

  async function renombrar(f: FuncionDelNegocio, nombre: string) {
    if (nombre.trim() === f.nombre) return setAbierta(null)
    const problema = problemaDeLaFuncion(nombre, lista, f.id)
    if (problema) return setError(problema)
    if (await hacer(f.id, () => catalogo.renombrar(f.id, nombre))) {
      setAbierta(null)
      await alCambiar()
    }
  }

  async function eliminar(f: FuncionDelNegocio) {
    if (await hacer(f.id, () => catalogo.eliminar(f.id))) {
      setAbierta(null)
      toast.info('Función eliminada', f.nombre)
      await alCambiar()
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Funciones de las ventanillas"
      description="Para qué es cada una. El portero las ve al mandar a la persona a su ventanilla."
      footer={
        <div className={`flex ${BOTONES_DEL_PIE}`}>
          <Button variant="secondary" onClick={onClose}>
            Cerrar
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <form
          noValidate
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void crear(nueva)
          }}
        >
          <Entrada
            aria-label="Nombre de la función nueva"
            placeholder="Por ejemplo, Toma de muestras"
            value={nueva}
            maxLength={MAXIMO_DEL_NOMBRE_DE_FUNCION}
            onChange={(e) => {
              setNueva(e.target.value)
              setError(null)
            }}
          />
          <Button type="submit" loading={ocupada === 'nueva'} disabled={!nueva.trim()}>
            Crear
          </Button>
        </form>
        {sugeridasQueFaltan(lista).length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {sugeridasQueFaltan(lista).map((nombre) => (
              <button
                key={nombre}
                type="button"
                disabled={ocupada !== null}
                onClick={() => void crear(nombre)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-dashed border-slate-300 bg-white px-3 text-sm font-medium text-slate-600 outline-none hover:border-violet-400 hover:bg-violet-50 focus-visible:ring-[3px] focus-visible:ring-violet-500/40 disabled:opacity-50"
              >
                <Plus size={13} weight="bold" aria-hidden /> {nombre}
              </button>
            ))}
          </div>
        ) : null}
        {error ?? catalogo.error ? (
          <p role="alert" className="text-sm font-medium text-red-600">
            {error ?? catalogo.error}
          </p>
        ) : null}

        {lista.length > 0 ? (
          <ul className="divide-y divide-borde rounded-xl border border-borde">
            {lista.map((f) => (
              <li key={f.id} className="px-4 py-2.5">
                {abierta?.id === f.id && abierta.modo === 'nombre' ? (
                  <Renombrar funcion={f} guardando={ocupada === f.id} onGuardar={(nombre) => void renombrar(f, nombre)} onCancelar={() => setAbierta(null)} />
                ) : abierta?.id === f.id ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="min-w-0 flex-1 basis-56 text-sm text-slate-700">
                      {f.ventanillas > 0 ? `«${f.nombre}» se quita de ${f.ventanillas === 1 ? '1 ventanilla' : `${f.ventanillas} ventanillas`}. Quienes esperan siguen en su fila.` : `¿Eliminar «${f.nombre}»?`}
                    </p>
                    <div className="flex gap-2">
                      <Button size="sm" variant="ghost" onClick={() => setAbierta(null)}>
                        Cancelar
                      </Button>
                      <Button size="sm" variant="danger" loading={ocupada === f.id} onClick={() => void eliminar(f)}>
                        Eliminar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-semibold text-tinta">{f.nombre}</p>
                      <p className="text-[13px] text-tinta-suave">{enCuantas(f.ventanillas)}</p>
                    </div>
                    <button type="button" onClick={() => setAbierta({ id: f.id, modo: 'nombre' })} aria-label={`Cambiar el nombre de ${f.nombre}`} title="Cambiar el nombre" className="grid h-10 w-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100">
                      <PencilSimple size={18} aria-hidden />
                    </button>
                    <button type="button" onClick={() => setAbierta({ id: f.id, modo: 'eliminar' })} aria-label={`Eliminar ${f.nombre}`} title="Eliminar" className="grid h-10 w-10 place-items-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600">
                      <Trash size={18} aria-hidden />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Modal>
  )
}

function Renombrar({ funcion, guardando, onGuardar, onCancelar }: { funcion: FuncionDelNegocio; guardando: boolean; onGuardar: (nombre: string) => void; onCancelar: () => void }) {
  const [nombre, setNombre] = useState(funcion.nombre)
  return (
    <form
      noValidate
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e: FormEvent) => {
        e.preventDefault()
        onGuardar(nombre)
      }}
    >
      <Entrada aria-label={`Nombre nuevo de ${funcion.nombre}`} value={nombre} maxLength={MAXIMO_DEL_NOMBRE_DE_FUNCION} autoFocus onChange={(e) => setNombre(e.target.value)} className="min-w-0 flex-1 basis-48" />
      <Button type="button" size="sm" variant="ghost" onClick={onCancelar}>
        Cancelar
      </Button>
      <Button type="submit" size="sm" loading={guardando}>
        Guardar
      </Button>
    </form>
  )
}
