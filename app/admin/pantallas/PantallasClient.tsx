'use client'

/**
 * El administrador vincula y desvincula los televisores de la sala de espera.
 *
 * Hay UN PIN FIJO de 3 digitos para todo el hospital (decision del hospital):
 * se crea una vez, no vence y se ve siempre aqui para dictarlo. Cada televisor
 * nuevo lo escribe una sola vez y queda conectado para siempre. Cambiar el PIN
 * no desconecta a los ya vinculados; desvincular uno si lo corta en el acto.
 *
 * La lista NO se refresca sola: se pide al abrir, tras cada accion y con el
 * boton "Actualizar".
 */
import { useCallback, useEffect, useState } from 'react'
import { ArrowsClockwise, Eye, EyeSlash, Key, PencilSimple, Television, Trash } from '@phosphor-icons/react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { Entrada, Tabla, TablaSkeleton } from '@/components/admin/Campos'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { hayGruposParaElegir, type PinGeneralDelPanel } from '@/lib/pantallas/grupos/panel'
import { fechaCorta as fecha, NumeroDePin } from './compartido'
import AvisoDePinCedido from './AvisoDePinCedido'
import GruposDeTelevisores from './GruposDeTelevisores'
import SelectorDeGrupo from './SelectorDeGrupo'
import { useGruposDeTelevisores } from './useGruposDeTelevisores'

type Televisor = {
  id: string
  nombre: string
  creadaEn: string
  ultimaConexion: string | null
  versionApp: string | null
  conectada: boolean
}

type PinFijo = PinGeneralDelPanel & { creadoEn: string }

const COLUMNAS = ['Televisor', 'Estado', 'Ultima conexion', 'App', '']
/** Con grupos para elegir, cada televisor muestra su selector; sin grupos, la lista queda como siempre. */
const COLUMNAS_CON_GRUPO = ['Televisor', 'Estado', 'Ultima conexion', 'App', 'Grupo', '']

export default function PantallasClient() {
  const [televisores, setTelevisores] = useState<Televisor[] | null>(null)
  const [pin, setPin] = useState<PinFijo | null>(null)
  const [verPin, setVerPin] = useState(false)
  const [creando, setCreando] = useState(false)
  const [confirmarCambio, setConfirmarCambio] = useState(false)
  const [editando, setEditando] = useState<{ id: string; nombre: string } | null>(null)
  const [desvincular, setDesvincular] = useState<Televisor | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const grupos = useGruposDeTelevisores()
  const datosDeGrupos = grupos.estado.tipo === 'listo' ? grupos.estado.datos : null
  const conGrupos = datosDeGrupos !== null && hayGruposParaElegir(datosDeGrupos.grupos, datosDeGrupos.grupoDeTelevisor)
  const columnas = conGrupos ? COLUMNAS_CON_GRUPO : COLUMNAS

  const cargar = useCallback(async () => {
    try {
      const datos = await pedir<{ pantallas: Televisor[]; pin: PinFijo | null }>('/api/pantallas')
      setTelevisores(datos.pantallas)
      setPin(datos.pin)
    } catch (error) {
      toast.error('No se pudieron cargar los televisores', mensajeDeError(error))
      setTelevisores([])
    }
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar])

  async function crearPin() {
    setCreando(true)
    try {
      const creado = await pedir<PinFijo>('/api/pantallas/pin', { method: 'POST' })
      setPin(creado)
      setVerPin(true)
      toast.info('PIN listo', 'Escribelo en cada televisor nuevo. No vence.')
    } catch (error) {
      toast.error('No se pudo crear el PIN', mensajeDeError(error))
    } finally {
      setCreando(false)
    }
  }

  async function guardarNombre() {
    if (!editando) return
    setOcupado(editando.id)
    try {
      await pedir(`/api/pantallas/${editando.id}`, { method: 'PATCH', body: JSON.stringify({ nombre: editando.nombre }) })
      setEditando(null)
      await cargar()
    } catch (error) {
      toast.error('No se pudo cambiar el nombre', mensajeDeError(error))
    } finally {
      setOcupado(null)
    }
  }

  async function confirmarDesvincular(televisor: Televisor) {
    setOcupado(televisor.id)
    try {
      await pedir(`/api/pantallas/${televisor.id}`, { method: 'DELETE' })
      toast.info('Televisor desvinculado', `${televisor.nombre} vuelve a pedir el PIN.`)
      await Promise.all([cargar(), grupos.recargar()])
    } catch (error) {
      toast.error('No se pudo desvincular', mensajeDeError(error))
    } finally {
      setOcupado(null)
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>PIN de los televisores</CardTitle>
        </CardHeader>
        <CardContent>
          {pin ? <AvisoDePinCedido general={pin} /> : null}
          {pin && !pin.cedidoAGrupo ? (
            <div className="flex flex-wrap items-center gap-4">
              <NumeroDePin texto={verPin ? (pin.pin ?? 'ilegible') : '•••'} />
              <button
                type="button"
                onClick={() => setVerPin((actual) => !actual)}
                className="grid h-10 w-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label={verPin ? 'Ocultar el PIN' : 'Ver el PIN'}
              >
                {verPin ? <EyeSlash size={20} /> : <Eye size={20} />}
              </button>
              <Button variant="secondary" loading={creando} onClick={() => setConfirmarCambio(true)}>
                <ArrowsClockwise size={16} weight="bold" />
                Cambiar PIN
              </Button>
              <span className="text-xs font-medium text-slate-500">Creado el {fecha(pin.creadoEn)}. No vence.</span>
            </div>
          ) : (
            <Button loading={creando} onClick={() => void crearPin()}>
              <Key size={16} weight="bold" />
              {pin ? 'Crear un PIN general nuevo' : 'Generar PIN'}
            </Button>
          )}
          <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-slate-600">
            <li>Abre la app <strong className="font-semibold">Turnos TV</strong> en el televisor.</li>
            <li>Escribe este PIN con el control remoto. Sirve para todos los televisores del hospital.</li>
            <li>Listo: el televisor queda conectado y no vuelve a pedirlo. Ponle nombre abajo.</li>
          </ol>
        </CardContent>
      </Card>

      <Card padded={false}>
        <CardHeader>
          <CardTitle>Televisores vinculados {televisores ? `(${televisores.length})` : ''}</CardTitle>
          <Button size="sm" variant="secondary" onClick={() => void Promise.all([cargar(), grupos.recargar()])}>
            <ArrowsClockwise size={16} weight="bold" />
            Actualizar
          </Button>
        </CardHeader>
        <CardContent padded={false}>
          {televisores === null ? (
            <TablaSkeleton columnas={columnas} filas={3} />
          ) : televisores.length === 0 ? (
            <p className="flex items-center gap-2 px-4 py-6 text-sm text-slate-500">
              <Television size={18} /> Aun no hay televisores vinculados.
            </p>
          ) : (
            <Tabla columnas={columnas}>
              {televisores.map((televisor) => (
                <tr key={televisor.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    {editando?.id === televisor.id ? (
                      <form
                        className="flex gap-2"
                        onSubmit={(e) => {
                          e.preventDefault()
                          void guardarNombre()
                        }}
                      >
                        <Entrada
                          autoFocus
                          value={editando.nombre}
                          maxLength={60}
                          onChange={(e) => setEditando({ id: televisor.id, nombre: e.target.value })}
                          className="h-9"
                        />
                        <Button size="sm" type="submit" loading={ocupado === televisor.id}>
                          Guardar
                        </Button>
                        <Button size="sm" variant="ghost" type="button" onClick={() => setEditando(null)}>
                          Cancelar
                        </Button>
                      </form>
                    ) : (
                      <>
                        <p className="font-semibold text-slate-900">{televisor.nombre}</p>
                        <p className="text-xs font-medium text-slate-500">Vinculado el {fecha(televisor.creadaEn)}</p>
                      </>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {televisor.conectada ? <Badge tone="green">Conectado</Badge> : <Badge tone="slate">Desconectado</Badge>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{fecha(televisor.ultimaConexion)}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{televisor.versionApp ?? '—'}</td>
                  {conGrupos && datosDeGrupos ? (
                    <td className="px-4 py-3">
                      <SelectorDeGrupo
                        televisor={televisor}
                        grupos={datosDeGrupos.grupos}
                        grupoActualId={datosDeGrupos.grupoDeTelevisor[televisor.id] ?? null}
                        alCambiar={grupos.recargar}
                      />
                    </td>
                  ) : null}
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setEditando({ id: televisor.id, nombre: televisor.nombre })}
                        aria-label={`Cambiar el nombre de ${televisor.nombre}`}
                      >
                        <PencilSimple size={16} weight="bold" />
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={ocupado === televisor.id && editando?.id !== televisor.id}
                        onClick={() => setDesvincular(televisor)}
                        aria-label={`Desvincular ${televisor.nombre}`}
                      >
                        <Trash size={16} weight="bold" />
                        Desvincular
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </Tabla>
          )}
        </CardContent>
      </Card>

      <GruposDeTelevisores
        estado={grupos.estado}
        recargar={grupos.recargar}
        pinGeneral={pin}
        alCederPin={() => Promise.all([cargar(), grupos.recargar()]).then(() => undefined)}
      />

      <ConfirmModal
        open={confirmarCambio}
        onClose={() => setConfirmarCambio(false)}
        onConfirm={() => {
          setConfirmarCambio(false)
          void crearPin()
        }}
        title="Cambiar el PIN"
        description="Se sortea un PIN nuevo y el actual deja de servir para vincular televisores. Los que ya estan vinculados siguen funcionando."
        confirmLabel="Cambiar PIN"
      />

      <ConfirmModal
        open={desvincular !== null}
        onClose={() => setDesvincular(null)}
        onConfirm={() => {
          const elegido = desvincular
          setDesvincular(null)
          if (elegido) void confirmarDesvincular(elegido)
        }}
        title="Desvincular televisor"
        description={`${desvincular?.nombre ?? ''} se desconecta ahora mismo y vuelve a pedir el PIN. Para usarlo otra vez, escribe el PIN de nuevo en ese televisor.`}
        confirmLabel="Desvincular"
        danger
      />
    </div>
  )
}
