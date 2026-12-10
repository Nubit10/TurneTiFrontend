'use client'

/**
 * El administrador vincula y desvincula los televisores de la sala de espera
 * (SPEC-23, `/api/screens` del Backend).
 *
 * Hay UN PIN de 3 digitos para todo el negocio: lo sortea el sistema y se ve
 * aqui en grande para dictarlo, junto con el codigo del negocio. Cada
 * televisor nuevo lo escribe una sola vez y queda conectado. Cambiar el PIN no
 * desconecta a los ya vinculados; desvincular uno lo corta en el acto.
 *
 * Debajo, los grupos de televisores (SPEC-25): cada grupo tiene su PIN y
 * muestra solo lo que cubre; el grupo de cada televisor se cambia en su fila.
 *
 * La lista NO se refresca sola (`connected` es una foto): se pide al abrir,
 * tras cada accion y con el boton "Actualizar".
 */
import { useCallback, useEffect, useState } from 'react'
import { ArrowsClockwise, Key, PencilSimple, Television, Trash } from '@phosphor-icons/react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { Entrada, Tabla, TablaSkeleton } from '@/components/admin/Campos'
import { toast } from '@/components/ui/toast'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import { RUTA_PIN_DE_TELEVISORES, RUTA_TELEVISORES } from '@/lib/contratos/televisores'
import {
  MAXIMO_NOMBRE_DEL_TELEVISOR,
  errorDelNombre,
  listaDesdeElBackend,
  pinDesdeElBackend,
  type PinDeTelevisores,
  type Televisor,
} from '@/lib/pantallas/televisores-del-backend'
import { grupoDeCadaTelevisor } from '@/lib/pantallas/grupos-del-backend'
import { hayGruposParaElegir } from '@/lib/pantallas/grupos/panel'
import { fechaCorta as fecha, NumeroDePin } from './compartido'
import AvisoDePinCedido from './AvisoDePinCedido'
import GruposDeTelevisores from './GruposDeTelevisores'
import SelectorDeGrupo from './SelectorDeGrupo'
import { useGruposDeTelevisores } from './useGruposDeTelevisores'

const COLUMNAS = ['Televisor', 'Estado', 'Última conexión', 'App', '']
const COLUMNAS_CON_GRUPO = ['Televisor', 'Grupo', 'Estado', 'Última conexión', 'App', '']

/** 404: el televisor ya no esta; el mensaje del Backend lo dice y la lista se relee. */
const yaNoEsta = (error: unknown) => error instanceof ErrorApi && error.status === 404

export default function PantallasClient({ codigoDelNegocio }: { codigoDelNegocio: string }) {
  const [televisores, setTelevisores] = useState<Televisor[] | null>(null)
  const [pin, setPin] = useState<PinDeTelevisores | null>(null)
  const [creando, setCreando] = useState(false)
  const [confirmarCambio, setConfirmarCambio] = useState(false)
  const [editando, setEditando] = useState<{ id: string; nombre: string } | null>(null)
  const [desvincular, setDesvincular] = useState<Televisor | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const grupos = useGruposDeTelevisores()
  const { recargar: recargarGrupos } = grupos
  const gruposListos = grupos.estado.tipo === 'listo' ? grupos.estado.datos.grupos : []
  const grupoDeTelevisor = grupoDeCadaTelevisor(televisores ?? [])
  const conGrupo = hayGruposParaElegir(gruposListos, grupoDeTelevisor)
  const columnas = conGrupo ? COLUMNAS_CON_GRUPO : COLUMNAS
  /** El PIN general paso a un grupo: no se dicta como si mostrara todo. */
  const pinCedido = Boolean(pin?.cedidoAGrupo)

  const cargar = useCallback(async () => {
    try {
      const datos = listaDesdeElBackend(await pedir<unknown>(RUTA_TELEVISORES))
      setTelevisores(datos.televisores)
      setPin(datos.pin)
    } catch (error) {
      toast.error('No se pudieron cargar los televisores', mensajeDeError(error))
      setTelevisores((actuales) => actuales ?? [])
    }
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar])

  /** Tras mover un televisor o pasar el PIN general: la lista y los grupos cambian juntos. */
  const recargarTodo = useCallback(() => Promise.all([cargar(), recargarGrupos()]).then(() => undefined), [cargar, recargarGrupos])

  async function crearPin() {
    setCreando(true)
    try {
      const creado = pinDesdeElBackend(await pedir<unknown>(RUTA_PIN_DE_TELEVISORES, { method: 'POST' }))
      if (creado) setPin(creado)
      else await cargar()
      toast.info('PIN listo', 'Díctalo en cada televisor nuevo junto con el código del negocio.')
    } catch (error) {
      toast.error('No se pudo crear el PIN', mensajeDeError(error))
    } finally {
      setCreando(false)
    }
  }

  async function guardarNombre() {
    if (!editando) return
    const problema = errorDelNombre(editando.nombre)
    if (problema) {
      toast.error('No se pudo cambiar el nombre', problema)
      return
    }
    setOcupado(editando.id)
    try {
      await pedir(`${RUTA_TELEVISORES}/${encodeURIComponent(editando.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: editando.nombre.trim() }),
      })
      setEditando(null)
      await cargar()
    } catch (error) {
      toast.error('No se pudo cambiar el nombre', mensajeDeError(error))
      if (yaNoEsta(error)) {
        setEditando(null)
        await cargar()
      }
    } finally {
      setOcupado(null)
    }
  }

  async function confirmarDesvincular(televisor: Televisor) {
    setOcupado(televisor.id)
    try {
      await pedir(`${RUTA_TELEVISORES}/${encodeURIComponent(televisor.id)}`, { method: 'DELETE' })
      toast.info('Televisor desvinculado', `${televisor.nombre} vuelve a pedir el PIN.`)
      await cargar()
    } catch (error) {
      toast.error('No se pudo desvincular', mensajeDeError(error))
      if (yaNoEsta(error)) await cargar()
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
          {pin && pinCedido ? (
            <Button loading={creando} onClick={() => void crearPin()}>
              <Key size={16} weight="bold" />
              Crear PIN general nuevo
            </Button>
          ) : pin ? (
            <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-tinta-suave">PIN</p>
                <NumeroDePin texto={pin.pin} />
              </div>
              {codigoDelNegocio ? (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-tinta-suave">Código del negocio</p>
                  <p className="font-mono text-3xl font-bold text-tinta">{codigoDelNegocio}</p>
                </div>
              ) : null}
              <div className="flex flex-col gap-1">
                <Button variant="secondary" loading={creando} onClick={() => setConfirmarCambio(true)}>
                  <ArrowsClockwise size={16} weight="bold" />
                  Cambiar PIN
                </Button>
                <span className="text-xs font-medium text-tinta-suave">Creado el {fecha(pin.creadoEn)}. No vence.</span>
              </div>
            </div>
          ) : (
            <Button loading={creando} onClick={() => void crearPin()}>
              <Key size={16} weight="bold" />
              Crear PIN
            </Button>
          )}
          <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-tinta-suave">
            <li>
              Abre la app <strong className="font-semibold">Turnos TV</strong> en el televisor.
            </li>
            <li>Escribe el código del negocio y este PIN con el control remoto. El PIN sirve para todos los televisores.</li>
            <li>Listo: el televisor queda conectado y no vuelve a pedirlo. Ponle nombre abajo.</li>
          </ol>
        </CardContent>
      </Card>

      <Card padded={false}>
        <CardHeader>
          <CardTitle>Televisores vinculados {televisores ? `(${televisores.length})` : ''}</CardTitle>
          <Button size="sm" variant="secondary" onClick={() => void recargarTodo()}>
            <ArrowsClockwise size={16} weight="bold" />
            Actualizar
          </Button>
        </CardHeader>
        <CardContent padded={false}>
          {televisores === null ? (
            <TablaSkeleton columnas={columnas} filas={3} />
          ) : televisores.length === 0 ? (
            <p className="flex items-center gap-2 px-4 py-6 text-sm text-tinta-suave">
              <Television size={18} /> Aún no hay televisores vinculados.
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
                          maxLength={MAXIMO_NOMBRE_DEL_TELEVISOR}
                          onChange={(e) => setEditando({ id: televisor.id, nombre: e.target.value })}
                          className="h-9"
                          aria-label="Nombre del televisor"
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
                        <p className="font-semibold text-tinta">{televisor.nombre}</p>
                        <p className="text-xs font-medium text-tinta-suave">Vinculado el {fecha(televisor.creadoEn)}</p>
                      </>
                    )}
                  </td>
                  {conGrupo ? (
                    <td className="px-4 py-3">
                      <SelectorDeGrupo
                        televisor={televisor}
                        grupos={gruposListos}
                        grupoActualId={televisor.grupoId}
                        alCambiar={recargarTodo}
                      />
                    </td>
                  ) : null}
                  <td className="px-4 py-3">
                    {televisor.conectado ? <Badge tone="green">Conectado</Badge> : <Badge tone="slate">Desconectado</Badge>}
                  </td>
                  <td className="px-4 py-3 text-tinta-suave">{fecha(televisor.ultimaConexion)}</td>
                  <td className="px-4 py-3 font-mono text-xs text-tinta-suave">{televisor.versionApp ?? '—'}</td>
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

      <GruposDeTelevisores estado={grupos.estado} recargar={recargarTodo} pinGeneral={pin} alCederPin={recargarTodo} />

      <ConfirmModal
        open={confirmarCambio}
        onClose={() => setConfirmarCambio(false)}
        onConfirm={() => {
          setConfirmarCambio(false)
          void crearPin()
        }}
        title="Cambiar el PIN"
        description="Se sortea un PIN nuevo y el actual deja de servir para vincular televisores nuevos. Los que ya están vinculados siguen funcionando."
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
        description={`${desvincular?.nombre ?? ''} se apaga ahora mismo y vuelve a pedir el PIN. Para usarlo otra vez, escribe el código y el PIN de nuevo en ese televisor.`}
        confirmLabel="Desvincular"
        danger
      />
    </div>
  )
}
