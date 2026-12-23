'use client'

/**
 * Seccion "Formatos de archivo" de Ajustes (SPEC-58): los archivos de citas de
 * otros sistemas que ya se configuraron al cargarlos. No se editan: se elimina
 * y se configura otra vez subiendo el archivo. Eliminar no toca las citas ya
 * cargadas.
 */
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowClockwise, FileXls, Trash, WifiSlash } from '@phosphor-icons/react/dist/ssr'
import { Button, buttonVariants } from '@/components/ui/Button'
import ConfirmModal from '@/components/ui/ConfirmModal'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { formatosGuardadosDesdeBackend, type FormatoGuardado } from '@/lib/citas/formato-de-carga'
import { RUTA_FORMATOS_DE_CARGA, rutaDelFormatoDeCarga } from '@/lib/contratos/carga-de-agenda'
import { periodoEnPalabras } from '@/lib/reportes/resumen'
import { diaColombia } from '@/lib/turnos/tiempo'
import { TarjetaDeAjuste } from './piezas'

export default function SeccionFormatos() {
  const [formatos, setFormatos] = useState<FormatoGuardado[] | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)
  const [aEliminar, setAEliminar] = useState<FormatoGuardado | null>(null)
  const [eliminando, setEliminando] = useState(false)

  const leer = useCallback(async () => {
    setFallo(null)
    try {
      setFormatos(formatosGuardadosDesdeBackend(await pedir<unknown>(RUTA_FORMATOS_DE_CARGA)))
    } catch (error) {
      setFallo(mensajeDeError(error) ?? 'No hubo respuesta del servidor.')
    }
  }, [])

  useEffect(() => {
    void leer()
  }, [leer])

  async function eliminar() {
    if (!aEliminar) return
    setEliminando(true)
    try {
      await pedir(rutaDelFormatoDeCarga(aEliminar.id), { method: 'DELETE' })
      toast.success('Formato eliminado', aEliminar.nombre)
    } catch (error) {
      toast.error('No se pudo eliminar', mensajeDeError(error))
    } finally {
      setEliminando(false)
      setAEliminar(null)
      // Tambien si fallo: un 404 es que otro ya lo elimino.
      void leer()
    }
  }

  return (
    <TarjetaDeAjuste
      titulo="Formatos guardados"
      descripcion="Salud Plus y Kubapp ya vienen listos y no salen aquí. Para cambiar un formato, elimínalo y vuelve a subir su archivo en Citas."
      className="max-w-4xl"
    >
      {fallo ? (
        <EmptyState
          icon={WifiSlash}
          title="No se pudieron leer los formatos"
          description={fallo}
          action={
            <Button variant="secondary" onClick={() => void leer()}>
              <ArrowClockwise size={17} weight="bold" aria-hidden="true" />
              Reintentar
            </Button>
          }
        />
      ) : formatos === null ? (
        <div className="space-y-3" aria-busy="true" aria-label="Cargando formatos">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : formatos.length === 0 ? (
        <EmptyState
          icon={FileXls}
          title="Aún no hay formatos guardados"
          description="Al cargar en Citas el Excel de otro sistema, dices qué es cada columna y queda guardado aquí."
          action={
            <Link href="/admin/citas" className={buttonVariants({ variant: 'secondary' })}>
              Ir a Citas
            </Link>
          }
        />
      ) : (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {formatos.map((formato) => (
            <li key={formato.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="break-words text-sm font-semibold text-slate-900">{formato.nombre}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {[formato.lectura, formato.actualizado ? `Guardado: ${periodoEnPalabras(diaColombia(formato.actualizado), diaColombia(formato.actualizado))}` : null]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <dl className="mt-2.5 flex flex-wrap gap-1.5">
                  {formato.columnas.map((columna) => (
                    <div key={columna.dato} className="flex max-w-full flex-wrap gap-x-1.5 rounded-md bg-slate-100 px-2 py-1 text-xs">
                      <dt className="text-slate-500">{columna.dato}:</dt>
                      <dd className="break-words font-medium text-slate-800">{columna.titulo}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <Button variant="secondary" size="sm" className="shrink-0 self-start" onClick={() => setAEliminar(formato)}>
                <Trash size={16} weight="bold" aria-hidden="true" />
                Eliminar
                <span className="sr-only">{formato.nombre}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmModal
        open={aEliminar !== null}
        onClose={() => setAEliminar(null)}
        onConfirm={() => void eliminar()}
        loading={eliminando}
        danger
        title={`¿Eliminar «${aEliminar?.nombre ?? ''}»?`}
        message="Las citas ya cargadas se quedan. La próxima vez que subas un archivo así, habrá que decir otra vez qué es cada columna."
        confirmLabel="Eliminar formato"
      />
    </TarjetaDeAjuste>
  )
}
