'use client'

/**
 * Crear un grupo de televisores, o cambiarle el nombre y lo que muestra. El
 * servidor admite un cambio por peticion: al editar se manda solo lo que
 * cambio, primero el nombre, luego la cobertura y por ultimo la columna
 * "Servicio" (ver `ColumnaServicioDelGrupo`).
 */
import { useEffect, useId, useState } from 'react'
import Modal from '@/components/ui/Modal'
import { PasosDeVentana } from '@/components/ui/PasosDeVentana'
import { CaretLeft, CaretRight } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { toast } from '@/components/ui/toast'
import { Campo, Entrada } from '@/components/admin/Campos'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { RUTA_GRUPOS_DE_TELEVISORES, rutaDeLaPresentacionDelGrupo, rutaDelGrupo } from '@/lib/contratos/grupos-de-televisores'
import { coberturaHaciaElBackend, idDelGrupoRespondido, presentacionDesdeElBackend, presentacionHaciaElBackend } from '@/lib/pantallas/grupos-del-backend'
import { avisoDeGrupoConTelevisores, coberturaParaEnviar, type CatalogoDelPanel } from '@/lib/pantallas/grupos/panel'
import type { CoberturaDeServicio } from '@/lib/pantallas/grupos/repository'
import CasillasDeCobertura from './CasillasDeCobertura'
import ColumnaServicioDelGrupo, { borradorDe, COLUMNA_COMO_LA_GENERAL, presentacionDe, type BorradorDeColumna } from './ColumnaServicioDelGrupo'
import type { GrupoDelPanel } from './useGruposDeTelevisores'

interface Props {
  /** `null`: grupo nuevo. */
  grupo: GrupoDelPanel | null
  catalogo: CatalogoDelPanel
  onClose: () => void
  alGuardar: () => Promise<void>
}

async function crear(nombre: string, cobertura: CoberturaDeServicio[]): Promise<string> {
  const respuesta = await pedir<unknown>(RUTA_GRUPOS_DE_TELEVISORES, {
    method: 'POST',
    body: JSON.stringify({ name: nombre.trim(), coverage: coberturaHaciaElBackend(cobertura) }),
  })
  const id = idDelGrupoRespondido(respuesta)
  if (!id) throw new Error('El servidor creo el grupo pero no devolvio su id. Recarga la pagina.')
  return id
}

/** Solo si cambio: guardar lo mismo avisaria a todos los televisores sin motivo. */
async function guardarColumna(grupoId: string, antes: BorradorDeColumna, ahora: BorradorDeColumna) {
  const nueva = presentacionDe(ahora)
  if (JSON.stringify(nueva) === JSON.stringify(presentacionDe(antes))) return
  await pedir(rutaDeLaPresentacionDelGrupo(grupoId), { method: 'PUT', body: JSON.stringify({ presentation: presentacionHaciaElBackend(nueva) }) })
}

async function actualizar(grupo: GrupoDelPanel, cambios: { nombre: string; cobertura: CoberturaDeServicio[] }) {
  const url = rutaDelGrupo(grupo.id)
  if (cambios.nombre.trim() !== grupo.nombre) await pedir(url, { method: 'PATCH', body: JSON.stringify({ name: cambios.nombre.trim() }) })
  if (JSON.stringify(cambios.cobertura) !== JSON.stringify(coberturaParaEnviar(grupo.cobertura))) {
    await pedir(url, { method: 'PATCH', body: JSON.stringify({ coverage: coberturaHaciaElBackend(cambios.cobertura) }) })
  }
}

export default function EditorDeGrupo({ grupo, catalogo, onClose, alGuardar }: Props) {
  const [nombre, setNombre] = useState(grupo?.nombre ?? '')
  const [borrador, setBorrador] = useState<CoberturaDeServicio[]>(grupo?.cobertura ?? [])
  const [guardando, setGuardando] = useState(false)
  /** 1: nombre; 2: que muestran sus televisores; 3: la columna "Servicio". */
  const [paso, setPaso] = useState(1)
  const [columnaGuardada, setColumnaGuardada] = useState<BorradorDeColumna>(COLUMNA_COMO_LA_GENERAL)
  const [columna, setColumna] = useState<BorradorDeColumna>(COLUMNA_COMO_LA_GENERAL)
  const grupoId = grupo?.id ?? null

  useEffect(() => {
    if (!grupoId) return
    let vigente = true
    pedir<unknown>(rutaDeLaPresentacionDelGrupo(grupoId))
      .then((respuesta) => {
        if (!vigente) return
        const presentacion = presentacionDesdeElBackend((respuesta as { presentation?: unknown } | null)?.presentation)
        setColumnaGuardada(borradorDe(presentacion))
        setColumna(borradorDe(presentacion))
      })
      .catch(() => undefined)
    return () => {
      vigente = false
    }
  }, [grupoId])
  const idFormulario = useId()
  const avisoEnVivo = grupo ? avisoDeGrupoConTelevisores(grupo.televisores) : null

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault()
    setGuardando(true)
    try {
      const cobertura = coberturaParaEnviar(borrador)
      const id = grupo ? (await actualizar(grupo, { nombre, cobertura }), grupo.id) : await crear(nombre, cobertura)
      await guardarColumna(id, columnaGuardada, columna)
      toast.success(grupo ? 'Grupo actualizado' : 'Grupo creado', nombre.trim())
      onClose()
    } catch (error) {
      toast.error('No se pudo guardar el grupo', mensajeDeError(error))
    } finally {
      setGuardando(false)
      await alGuardar()
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={grupo ? `Editar ${grupo.nombre}` : 'Nuevo grupo de televisores'}
      description="Elige que muestran los televisores de este grupo. Sale el medico con algun programa o especialidad marcados, en el consultorio donde atienda."
      footer={
        // Spec §6: atras/cancelar a la izquierda; siguiente y guardar a la derecha.
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          {paso > 1 ? (
            <Button type="button" variant="secondary" onClick={() => setPaso(paso - 1)} disabled={guardando}>
              <CaretLeft size={16} weight="bold" aria-hidden="true" />
              Atras
            </Button>
          ) : (
            <Button type="button" variant="secondary" onClick={onClose} disabled={guardando}>
              Cancelar
            </Button>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {paso < 3 ? (
              <Button type="button" variant="ghost" onClick={() => setPaso(paso + 1)}>
                Siguiente
                <CaretRight size={16} weight="bold" aria-hidden="true" />
              </Button>
            ) : null}
            <Button type="submit" form={idFormulario} loading={guardando}>
              {grupo ? 'Guardar cambios' : 'Crear grupo'}
            </Button>
          </div>
        </div>
      }
    >
      <form
        id={idFormulario}
        onSubmit={guardar}
        // El nombre es lo unico obligatorio: si falta, se vuelve a su paso.
        onInvalidCapture={() => setPaso(1)}
        className="space-y-5"
      >
        <PasosDeVentana pasos={['Nombre del grupo', 'Que muestran sus televisores', 'Columna Servicio']} actual={paso} alElegir={setPaso} />
        {avisoEnVivo && (
          <p role="note" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {avisoEnVivo}
          </p>
        )}
        <div hidden={paso !== 1}>
          <Campo etiqueta="Nombre del grupo">
            <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Sala de Consulta externa" required maxLength={60} autoFocus />
          </Campo>
        </div>
        <div hidden={paso !== 2}>
          <CasillasDeCobertura catalogo={catalogo} borrador={borrador} onChange={setBorrador} />
        </div>
        <div hidden={paso !== 3}>
          <ColumnaServicioDelGrupo valor={columna} onChange={setColumna} servicios={catalogo.servicios} />
        </div>
      </form>
    </Modal>
  )
}
