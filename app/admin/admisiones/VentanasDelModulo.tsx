'use client'

/**
 * Las ventanas de Ventanillas (SPEC-50): crear un modulo (la sala, sus
 * ventanillas y quien atiende cada una) y agregar o editar una ventanilla. Al
 * crearlas se puede decir en que televisor salen (SPEC-73).
 *
 * Crear un modulo son varias peticiones: la sala y despues cada ventanilla. Si
 * una falla, la ventana queda abierta con lo que falta: lo ya creado no se
 * repite al reintentar.
 */
import { useId, useMemo, useState } from 'react'
import { Plus, Trash } from '@phosphor-icons/react'
import { Campo, Entrada, Seleccion } from '@/components/admin/Campos'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { BOTONES_DEL_PIE } from '@/components/ui/PasosDeVentana'
import { toast } from '@/components/ui/toast'
import type { PuestoDeLaSala } from '@/lib/admisiones/backend'
import { cuerpoDeVentanillaNueva, problemaDeLaVentanilla, siguienteNumeroDelNegocio, type BorradorDeVentanilla } from '@/lib/admisiones/modulos'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { rutaDePuestosDeLaSala, rutaDelPuesto } from '@/lib/contratos/admisiones'
import { RUTA_SALAS } from '@/lib/contratos/salas'
import { MAXIMO_NOMBRE_DE_SALA, MAXIMO_PISO, errorDelNombreDeSala, pisosExistentes } from '@/lib/pantallas/diseno-del-televisor'
import { televisoresDeEntrada, televisoresParaElegir } from '@/lib/pantallas/que-muestra'
import { salaRespondida, type Sala } from '@/lib/pantallas/salas-del-backend'
import { ElegirTelevisores, SaleEn } from '@/app/admin/pantallas/EnQueTelevisorSale'
import QuienAtiende, { type Personas } from './QuienAtiende'

const SALA_NUEVA = ''
const SIN_RESPUESTA = 'No hubo respuesta del servidor.'

export function VentanaNuevoModulo({
  salas,
  sinVentanillas,
  personas,
  asignable,
  onClose,
  alCambiar,
}: {
  salas: Sala[]
  /** Las salas que ya existen y aun no son un modulo. */
  sinVentanillas: Sala[]
  personas: Personas
  asignable: boolean
  onClose: () => void
  alCambiar: () => void | Promise<void>
}) {
  const id = useId()
  const [salaId, setSalaId] = useState(SALA_NUEVA)
  const [nombre, setNombre] = useState('')
  const [piso, setPiso] = useState('')
  const [filas, setFilas] = useState<BorradorDeVentanilla[]>(() => [{ clave: 0, numero: String(siguienteNumeroDelNegocio(salas)), nombre: '', usuarioId: '' }])
  const [error, setError] = useState<{ texto: string; clave: number | null } | null>(null)
  const [guardando, setGuardando] = useState(false)
  const televisores = useMemo(() => televisoresParaElegir(salas), [salas])
  const [televisorIds, setTelevisorIds] = useState(() => televisoresDeEntrada(televisores))
  /** Lo que ya quedo creado si algo fallo: la sala no se crea dos veces. */
  const [creada, setCreada] = useState<{ id: string; nombre: string } | null>(null)

  const existente = sinVentanillas.find((s) => s.id === salaId) ?? null
  const problemaDeFila = (fila: BorradorDeVentanilla) => problemaDeLaVentanilla(fila, filas.filter((f) => f.clave !== fila.clave).map((f) => f.numero))
  const listo = (creada !== null || existente !== null || !errorDelNombreDeSala(nombre)) && filas.every((f) => !problemaDeFila(f))

  function cambiarFila(clave: number, cambio: Partial<BorradorDeVentanilla>) {
    setFilas((actuales) => actuales.map((f) => (f.clave === clave ? { ...f, ...cambio } : f)))
    setError(null)
  }

  function agregarFila() {
    setFilas((actuales) => [
      ...actuales,
      { clave: Math.max(...actuales.map((f) => f.clave)) + 1, numero: String(siguienteNumeroDelNegocio(salas, actuales.map((f) => f.numero))), nombre: '', usuarioId: '' },
    ])
  }

  async function guardar() {
    if (!listo || guardando) return
    setGuardando(true)
    setError(null)
    let sala = creada ?? (existente ? { id: existente.id, nombre: existente.nombre } : null)
    let enCurso: number | null = null
    try {
      if (!sala) {
        const respuesta = await pedir<unknown>(RUTA_SALAS, { method: 'POST', body: JSON.stringify({ name: nombre.trim(), ...(piso.trim() ? { floor: piso.trim() } : {}) }) })
        const nueva = salaRespondida(respuesta)
        if (!nueva) throw new Error('El servidor respondió algo que no se entiende. Revisa si la sala quedó creada.')
        sala = { id: nueva.id, nombre: nueva.nombre }
        setCreada(sala)
      }
      for (const fila of filas) {
        enCurso = fila.clave
        await pedir<unknown>(rutaDePuestosDeLaSala(sala.id), { method: 'POST', body: JSON.stringify(cuerpoDeVentanillaNueva(fila, televisores.length ? televisorIds : undefined)) })
        setCreada(sala)
        // La ultima se queda a la vista hasta que se cierre la ventana.
        if (fila !== filas[filas.length - 1]) setFilas((actuales) => actuales.filter((f) => f.clave !== fila.clave))
      }
      toast.success('Ventanillas creadas', sala.nombre)
      onClose()
    } catch (falla) {
      setError({ texto: mensajeDeError(falla) ?? SIN_RESPUESTA, clave: enCurso })
    } finally {
      setGuardando(false)
      void alCambiar()
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="2xl"
      title="Nueva sala con ventanillas"
      description="La sala es donde esperan quienes llegan sin cita. Desde sus ventanillas los llaman."
      footer={
        <div className={`flex ${BOTONES_DEL_PIE}`}>
          <Button variant="secondary" onClick={onClose} disabled={guardando}>
            {creada ? 'Cerrar' : 'Cancelar'}
          </Button>
          <Button type="submit" form={id} loading={guardando} disabled={!listo}>
            {creada && !guardando ? 'Crear lo que falta' : existente ? 'Crear ventanillas' : 'Crear sala'}
          </Button>
        </div>
      }
    >
      <form
        id={id}
        className="space-y-6"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          void guardar()
        }}
      >
        {creada && !guardando ? (
          <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">«{creada.nombre}» ya quedó creada. Corrige lo que falta y vuelve a intentar.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {sinVentanillas.length > 0 ? (
              <Campo etiqueta="¿En qué sala?" className="sm:col-span-2" ayuda="Si la sala ya existe en Televisores, elígela para no tenerla dos veces.">
                <Seleccion value={salaId} onChange={(e) => setSalaId(e.target.value)}>
                  <option value={SALA_NUEVA}>Una sala nueva</option>
                  {sinVentanillas.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.piso ? `${s.nombre} (${s.piso})` : s.nombre}
                    </option>
                  ))}
                </Seleccion>
              </Campo>
            ) : null}
            {existente ? null : (
              <>
                <Campo etiqueta="Nombre de la sala">
                  <Entrada autoFocus value={nombre} maxLength={MAXIMO_NOMBRE_DE_SALA} onChange={(e) => setNombre(e.target.value)} placeholder="Laboratorio" />
                </Campo>
                <Campo etiqueta="Piso (opcional)">
                  <Entrada value={piso} maxLength={MAXIMO_PISO} list={`${id}-pisos`} onChange={(e) => setPiso(e.target.value)} placeholder="Piso 1" />
                  <datalist id={`${id}-pisos`}>
                    {pisosExistentes(salas).map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </Campo>
              </>
            )}
          </div>
        )}

        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-semibold text-tinta">Ventanillas</legend>
          <ul className="space-y-2.5">
            {filas.map((fila) => {
              const problema = problemaDeFila(fila) ?? (error?.clave === fila.clave ? error.texto : null)
              return (
                <li key={fila.clave} className="rounded-xl border border-borde p-3">
                  <div className={asignable ? 'grid items-end gap-3 sm:grid-cols-[7rem_minmax(0,1fr)_minmax(0,1.3fr)_auto]' : 'grid items-end gap-3 sm:grid-cols-[7rem_minmax(0,1fr)_auto]'}>
                    <Campo etiqueta="Número">
                      <Entrada type="number" min={1} value={fila.numero} onChange={(e) => cambiarFila(fila.clave, { numero: e.target.value })} aria-invalid={problema ? true : undefined} />
                    </Campo>
                    <Campo etiqueta="Nombre (opcional)">
                      <Entrada value={fila.nombre} onChange={(e) => cambiarFila(fila.clave, { nombre: e.target.value })} placeholder={`Ventanilla ${fila.numero || '1'}`} />
                    </Campo>
                    {asignable ? (
                      <Campo etiqueta="¿Quién la atiende?">
                        <QuienAtiende
                          personas={personas}
                          valor={fila.usuarioId}
                          etiqueta={`Quién atiende la ventanilla ${fila.numero}`}
                          sinEstas={filas.filter((f) => f.clave !== fila.clave).map((f) => f.usuarioId)}
                          onChange={(usuarioId) => cambiarFila(fila.clave, { usuarioId })}
                        />
                      </Campo>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setFilas((actuales) => actuales.filter((f) => f.clave !== fila.clave))}
                      disabled={filas.length === 1}
                      aria-label={`Quitar la ventanilla ${fila.numero}`}
                      className="grid h-11 w-11 place-items-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:invisible"
                    >
                      <Trash size={18} aria-hidden />
                    </button>
                  </div>
                  {problema ? (
                    <p role="alert" className="mt-2 text-sm font-medium text-red-600">
                      {problema}
                    </p>
                  ) : null}
                </li>
              )
            })}
          </ul>
          <Button type="button" size="sm" variant="secondary" className="mt-3" onClick={agregarFila}>
            <Plus size={14} weight="bold" aria-hidden /> Agregar otra ventanilla
          </Button>
        </fieldset>

        <ElegirTelevisores televisores={televisores} valor={televisorIds} onChange={setTelevisorIds} varios={filas.length > 1} />

        {error && error.clave === null ? (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {error.texto}
          </p>
        ) : null}
      </form>
    </Modal>
  )
}

export function VentanaDeVentanilla({
  sala,
  salas,
  ventanilla,
  personas,
  asignable,
  onClose,
  alGuardar,
}: {
  sala: Sala
  salas: Sala[]
  /** null = nueva. */
  ventanilla: PuestoDeLaSala | null
  personas: Personas
  asignable: boolean
  onClose: () => void
  alGuardar: () => void | Promise<void>
}) {
  const id = useId()
  const [numero, setNumero] = useState(() => String(ventanilla?.numero ?? siguienteNumeroDelNegocio(salas)))
  const [nombre, setNombre] = useState(ventanilla?.nombre ?? '')
  const [usuarioId, setUsuarioId] = useState('')
  const televisores = useMemo(() => televisoresParaElegir(salas), [salas])
  const [televisorIds, setTelevisorIds] = useState(() => televisoresDeEntrada(televisores))
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const problema = problemaDeLaVentanilla({ numero }) ?? (ventanilla && !nombre.trim() ? 'Escribe el nombre.' : null)

  async function guardar() {
    if (problema || guardando) return
    setGuardando(true)
    setError(null)
    try {
      if (ventanilla) {
        const cuerpo = {
          ...(Number(numero) !== ventanilla.numero ? { number: Number(numero) } : {}),
          ...(nombre.trim() !== ventanilla.nombre ? { name: nombre.trim() } : {}),
        }
        if (Object.keys(cuerpo).length) await pedir<unknown>(rutaDelPuesto(ventanilla.id), { method: 'PATCH', body: JSON.stringify(cuerpo) })
      } else {
        await pedir<unknown>(rutaDePuestosDeLaSala(sala.id), { method: 'POST', body: JSON.stringify(cuerpoDeVentanillaNueva({ numero, nombre, usuarioId }, televisores.length ? televisorIds : undefined)) })
      }
      toast.success(ventanilla ? 'Ventanilla guardada' : 'Ventanilla creada', sala.nombre)
      onClose()
      await alGuardar()
    } catch (falla) {
      setError(mensajeDeError(falla) ?? SIN_RESPUESTA)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={ventanilla ? 'Editar ventanilla' : 'Nueva ventanilla'}
      description={sala.nombre}
      footer={
        <div className={`flex ${BOTONES_DEL_PIE}`}>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form={id} loading={guardando} disabled={Boolean(problema)}>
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
        <Campo etiqueta="Número" ayuda="No se repite en ninguna sala.">
          <Entrada type="number" min={1} value={numero} onChange={(e) => setNumero(e.target.value)} />
        </Campo>
        <Campo etiqueta={ventanilla ? 'Nombre' : 'Nombre (opcional)'} ayuda="Es el que se ve en el televisor.">
          <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder={`Ventanilla ${numero || '1'}`} />
        </Campo>
        {!ventanilla && asignable ? (
          <Campo etiqueta="¿Quién la atiende?" ayuda="Al entrar, esa persona abre directo su ventanilla. Lo puedes cambiar cuando quieras.">
            <QuienAtiende personas={personas} valor={usuarioId} onChange={setUsuarioId} etiqueta="Quién atiende la ventanilla" />
          </Campo>
        ) : null}
        {ventanilla ? <SaleEn salas={salas} lugarId={ventanilla.id} /> : <ElegirTelevisores televisores={televisores} valor={televisorIds} onChange={setTelevisorIds} />}
        {problema || error ? (
          <p role="alert" className="text-sm font-medium text-red-600">
            {problema ?? error}
          </p>
        ) : null}
      </form>
    </Modal>
  )
}
