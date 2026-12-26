'use client'

/**
 * La ventana de una ventanilla (SPEC-50): su numero, su nombre, para que es
 * (SPEC-75), quien la atiende y la sala donde esperan sus pacientes (SPEC-74). La sala se crea aqui mismo si
 * falta, y se dice en que televisores se vera.
 */
import { useId, useState } from 'react'
import { Campo, Entrada } from '@/components/admin/Campos'
import ElegirSala from '@/components/salas/ElegirSala'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { BOTONES_DEL_PIE } from '@/components/ui/PasosDeVentana'
import { toast } from '@/components/ui/toast'
import type { PuestoDeLaSala } from '@/lib/admisiones/backend'
import { cuerpoDeVentanillaNueva, problemaDeLaVentanilla, siguienteNumeroDelNegocio } from '@/lib/admisiones/modulos'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { rutaDePuestosDeLaSala, rutaDelPuesto } from '@/lib/contratos/admisiones'
import { salaDeEntrada } from '@/lib/pantallas/que-muestra'
import type { Sala } from '@/lib/pantallas/salas-del-backend'
import { mismasFunciones } from '@/lib/admisiones/funciones'
import ElegirFunciones from './ElegirFunciones'
import QuienAtiende, { type Personas } from './QuienAtiende'
import type { CatalogoDeFunciones } from './useFunciones'

export default function VentanaDeVentanilla({
  salaInicial,
  salas,
  ventanilla,
  personas,
  catalogo,
  asignable,
  onClose,
  alGuardar,
  alCrearSala,
}: {
  /** La suya al editarla, o desde la que se agrega; null = se elige aqui. */
  salaInicial: string | null
  salas: Sala[]
  /** null = nueva. */
  ventanilla: PuestoDeLaSala | null
  personas: Personas
  catalogo: CatalogoDeFunciones
  asignable: boolean
  onClose: () => void
  alGuardar: () => void | Promise<void>
  alCrearSala: () => void | Promise<void>
}) {
  const id = useId()
  const [numero, setNumero] = useState(() => String(ventanilla?.numero ?? siguienteNumeroDelNegocio(salas)))
  const [nombre, setNombre] = useState(ventanilla?.nombre ?? '')
  const [usuarioId, setUsuarioId] = useState('')
  const deAntes = (ventanilla?.funciones ?? []).map((f) => f.id)
  const [funciones, setFunciones] = useState<string[]>(deAntes)
  const [salaId, setSalaId] = useState<string | null>(() => salaInicial ?? salaDeEntrada(salas))
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const problema = problemaDeLaVentanilla({ numero }) ?? (ventanilla && !nombre.trim() ? 'Escribe el nombre.' : null)

  async function guardar() {
    if (problema || !salaId || guardando) return
    setGuardando(true)
    setError(null)
    try {
      if (ventanilla) {
        const cuerpo = {
          ...(Number(numero) !== ventanilla.numero ? { number: Number(numero) } : {}),
          ...(nombre.trim() !== ventanilla.nombre ? { name: nombre.trim() } : {}),
          ...(salaId !== salaInicial ? { roomId: salaId } : {}),
          ...(mismasFunciones(funciones, deAntes) ? {} : { functionIds: funciones }),
        }
        if (Object.keys(cuerpo).length) await pedir<unknown>(rutaDelPuesto(ventanilla.id), { method: 'PATCH', body: JSON.stringify(cuerpo) })
      } else {
        await pedir<unknown>(rutaDePuestosDeLaSala(salaId), { method: 'POST', body: JSON.stringify(cuerpoDeVentanillaNueva({ numero, nombre, usuarioId, funciones })) })
      }
      toast.success(ventanilla ? 'Ventanilla guardada' : 'Ventanilla creada', nombre.trim() || `Ventanilla ${numero}`)
      onClose()
      await alGuardar()
    } catch (falla) {
      setError(mensajeDeError(falla) ?? 'No hubo respuesta del servidor.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={ventanilla ? 'Editar ventanilla' : 'Nueva ventanilla'}
      size="lg"
      description="Desde ella llaman a quienes llegan sin cita."
      footer={
        <div className={`flex ${BOTONES_DEL_PIE}`}>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form={id} loading={guardando} disabled={Boolean(problema) || !salaId}>
            {ventanilla ? 'Guardar cambios' : 'Crear ventanilla'}
          </Button>
        </div>
      }
    >
      <form
        id={id}
        className="space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          void guardar()
        }}
      >
        <div className="grid items-start gap-4 sm:grid-cols-[9rem_minmax(0,1fr)]">
          <Campo etiqueta="Número" ayuda="No se repite.">
            <Entrada type="number" min={1} value={numero} onChange={(e) => setNumero(e.target.value)} />
          </Campo>
          <Campo etiqueta={ventanilla ? 'Nombre' : 'Nombre (opcional)'} ayuda="Es el que se ve en el televisor.">
            <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder={`Ventanilla ${numero || '1'}`} />
          </Campo>
        </div>
        <ElegirFunciones catalogo={catalogo} valor={funciones} onChange={setFunciones} />
        <ElegirSala salas={salas} valor={salaId} onChange={setSalaId} alCrearSala={alCrearSala} />
        {!ventanilla && asignable ? (
          <Campo etiqueta="¿Quién la atiende?" ayuda="Al entrar, esa persona abre directo su ventanilla. Lo puedes cambiar cuando quieras.">
            <QuienAtiende personas={personas} valor={usuarioId} onChange={setUsuarioId} etiqueta="Quién atiende la ventanilla" />
          </Campo>
        ) : null}
        {problema || error ? (
          <p role="alert" className="text-sm font-medium text-red-600">
            {problema ?? error}
          </p>
        ) : null}
      </form>
    </Modal>
  )
}
