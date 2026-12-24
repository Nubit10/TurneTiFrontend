'use client'

/**
 * Los negocios de la plataforma (SPEC-49), solo del super administrador:
 * crearlos con su primer administrador, cambiarles el nombre y apagarlos. No se
 * borran: apagado, su personal no puede entrar y sus datos se conservan.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Buildings, Key, Plus } from '@phosphor-icons/react'
import { Campo, Entrada, Interruptor, Tabla, TablaSkeleton } from '@/components/admin/Campos'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import ConfirmModal from '@/components/ui/ConfirmModal'
import EmptyState from '@/components/ui/EmptyState'
import { Paginacion, usePaginacion } from '@/components/ui/Paginacion'
import { EntradaDeBusqueda } from '@/components/ui/campo-de-busqueda'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { RUTA_NEGOCIOS, rutaDelNegocio } from '@/lib/contratos/negocios'
import { filtrarNegocios, negociosDesdeBackend, type Negocio } from '@/lib/plataforma/negocios'
import { CambiarNombre, NegocioNuevo } from './VentanasDelNegocio'
import CambiarMiContrasena from './CambiarMiContrasena'

const COLUMNAS = ['Negocio', 'Código', 'Creado', 'Estado']

function dia(iso: string): string {
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return ''
  return new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Bogota' }).format(fecha)
}

export default function NegociosClient() {
  /** `null` = todavia no se han cargado. */
  const [negocios, setNegocios] = useState<Negocio[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [creando, setCreando] = useState(false)
  const [conContrasena, setConContrasena] = useState(false)
  const [editando, setEditando] = useState<Negocio | null>(null)
  const [aApagar, setAApagar] = useState<Negocio | null>(null)
  const [cambiando, setCambiando] = useState(false)

  const cargar = useCallback(async () => {
    try {
      setNegocios(negociosDesdeBackend(await pedir<unknown>(RUTA_NEGOCIOS)))
      setError(null)
    } catch (falla) {
      setError(mensajeDeError(falla) ?? 'Intenta de nuevo en un momento.')
    }
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar])

  const visibles = useMemo(() => filtrarNegocios(negocios ?? [], busqueda), [negocios, busqueda])
  const pagina = usePaginacion(visibles, [busqueda])

  async function cambiarEstado(negocio: Negocio, activo: boolean) {
    setCambiando(true)
    try {
      await pedir(rutaDelNegocio(negocio.id), { method: 'PATCH', body: JSON.stringify({ isActive: activo }) })
      setNegocios((previos) => previos?.map((n) => (n.id === negocio.id ? { ...n, activo } : n)) ?? previos)
      toast.info(activo ? 'Negocio activado' : 'Negocio apagado', negocio.nombre)
      setAApagar(null)
    } catch (falla) {
      toast.error('No se pudo cambiar el estado', mensajeDeError(falla))
    } finally {
      setCambiando(false)
    }
  }

  let contenido
  if (error) {
    contenido = (
      <div className="p-5">
        <EmptyState
          icon={Buildings}
          title="No se pudieron cargar los negocios"
          description={error}
          action={
            <Button variant="secondary" onClick={() => void cargar()}>
              Reintentar
            </Button>
          }
        />
      </div>
    )
  } else if (!negocios) {
    contenido = <TablaSkeleton columnas={COLUMNAS} />
  } else if (visibles.length === 0) {
    contenido = (
      <div className="p-5">
        <EmptyState
          icon={Buildings}
          title={negocios.length === 0 ? 'Todavía no hay negocios' : 'Ningún negocio coincide'}
          description={negocios.length === 0 ? 'Crea el primero con su administrador.' : 'Prueba con otro nombre u otro código.'}
        />
      </div>
    )
  } else {
    contenido = (
      <Tabla columnas={COLUMNAS}>
        {pagina.visibles.map((negocio) => (
          <tr key={negocio.id} onClick={() => setEditando(negocio)} className="cursor-pointer hover:bg-slate-50">
            <td className="px-4 py-3">
              <button type="button" className="text-left font-semibold text-slate-900 hover:underline">
                {negocio.nombre}
              </button>
            </td>
            <td className="px-4 py-3 text-slate-600">{negocio.codigo}</td>
            <td className="px-4 py-3 text-slate-600">{dia(negocio.creadoEn)}</td>
            <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center gap-3">
                <Interruptor
                  activo={negocio.activo}
                  onChange={(activo) => (activo ? void cambiarEstado(negocio, true) : setAApagar(negocio))}
                  etiqueta={`Activar ${negocio.nombre}`}
                />
                <Badge tone={negocio.activo ? 'green' : 'slate'}>{negocio.activo ? 'Activo' : 'Apagado'}</Badge>
              </div>
            </td>
          </tr>
        ))}
      </Tabla>
    )
  }

  return (
    <>
      <Card padded={false}>
        <CardHeader>
          <div className="min-w-0">
            <CardTitle>Negocios{negocios ? ` (${visibles.length})` : ''}</CardTitle>
            <CardDescription>Toca uno para cambiarle el nombre</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <EntradaDeBusqueda
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Nombre o código"
              aria-label="Buscar negocio"
              className="w-56"
            />
            <Button variant="secondary" onClick={() => setConContrasena(true)}>
              <Key size={17} weight="bold" />
              Cambiar mi contraseña
            </Button>
            <Button onClick={() => setCreando(true)}>
              <Plus size={17} weight="bold" />
              Nuevo negocio
            </Button>
          </div>
        </CardHeader>
        <CardContent padded={false}>
          {contenido}
          {visibles.length > 0 ? <Paginacion {...pagina} /> : null}
        </CardContent>
      </Card>

      {conContrasena ? <CambiarMiContrasena onClose={() => setConContrasena(false)} /> : null}

      {creando ? (
        <NegocioNuevo
          onClose={() => setCreando(false)}
          onCreado={(nombre, usuario) => {
            toast.success('Negocio creado', `${nombre}. Su administrador ya puede entrar con "${usuario}".`)
            setCreando(false)
            void cargar()
          }}
        />
      ) : null}

      {editando ? (
        <CambiarNombre
          key={editando.id}
          negocio={editando}
          onClose={() => setEditando(null)}
          onGuardado={(nombre) => {
            toast.success('Negocio actualizado', nombre)
            setEditando(null)
            void cargar()
          }}
        />
      ) : null}

      <ConfirmModal
        open={!!aApagar}
        onClose={() => setAApagar(null)}
        onConfirm={() => aApagar && void cambiarEstado(aApagar, false)}
        loading={cambiando}
        title={`Apagar ${aApagar?.nombre ?? ''}`}
        description="Nadie de este negocio podrá entrar al sistema hasta que lo vuelvas a activar. Sus datos no se borran."
        confirmLabel="Apagar negocio"
        danger
      />
    </>
  )
}
