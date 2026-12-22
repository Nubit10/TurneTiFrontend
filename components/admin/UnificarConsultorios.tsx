'use client'

/**
 * "Unificar consultorios": junta los consultorios que Salud Plus escribio de
 * varias formas y son la misma puerta (mismo servicio y numero).
 *
 * Primero se ve la vista previa —que grupo, cual queda, cuanto tiene cada uno
 * hoy y que medicos quedarian juntos en la misma jornada— y solo despues de
 * confirmar se unifica. Las reglas viven en `lib/turnos/unificar-consultorios.ts`.
 */
import { useCallback, useEffect, useState } from 'react'
import { Warning } from '@phosphor-icons/react/dist/ssr'
import Modal from '@/components/ui/Modal'
import ConfirmModal from '@/components/ui/ConfirmModal'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Loader'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Opcion } from '@/components/ui/casilla'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import type { ConsultorioConUso, GrupoParaUnificar, VistaPreviaDeUnificacion } from '@/lib/turnos/unificar-consultorios'

export function UnificarConsultorios({ abierto, onClose, onUnificado }: { abierto: boolean; onClose: () => void; onUnificado: () => void }) {
  const [grupos, setGrupos] = useState<GrupoParaUnificar[] | null>(null)
  const [aConfirmar, setAConfirmar] = useState<{ grupo: GrupoParaUnificar; principalId: string } | null>(null)
  const [unificando, setUnificando] = useState(false)

  const cargar = useCallback(async () => {
    setGrupos(null)
    try {
      setGrupos((await pedir<VistaPreviaDeUnificacion>('/api/turnos/modulos/unificar')).grupos)
    } catch (error) {
      toast.error('No se pudo revisar los consultorios', mensajeDeError(error))
      onClose()
    }
  }, [onClose])

  useEffect(() => {
    if (abierto) void cargar()
  }, [abierto, cargar])

  async function confirmar() {
    if (!aConfirmar) return
    setUnificando(true)
    try {
      const cuerpo = { principalId: aConfirmar.principalId, duplicadoIds: miembros(aConfirmar.grupo).map((m) => m.id).filter((id) => id !== aConfirmar.principalId) }
      await pedir('/api/turnos/modulos/unificar', { method: 'POST', body: JSON.stringify(cuerpo) })
      toast.success('Consultorios unificados', nombreDe(aConfirmar.grupo, aConfirmar.principalId))
      setAConfirmar(null)
      onUnificado()
      await cargar()
    } catch (error) {
      toast.error('No se pudo unificar', mensajeDeError(error))
    } finally {
      setUnificando(false)
    }
  }

  return (
    <>
      <Modal open={abierto} onClose={onClose} size="xl" title="Unificar consultorios" description="Consultorios del mismo servicio y número que el reporte escribió de varias formas. Al unificar, los médicos y turnos pasan al principal y los repetidos se desactivan (no se borran).">
        {grupos === null ? (
          <div className="space-y-3" aria-busy="true"><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
        ) : grupos.length === 0 ? (
          <EmptyState icon={Warning} title="Sin consultorios repetidos" description="Cada consultorio activo tiene su propio servicio y número." />
        ) : (
          <div className="space-y-4">
            {grupos.map((grupo) => (
              <GrupoDeConsultorios key={`${grupo.servicioNombre}-${grupo.numero}`} grupo={grupo} onUnificar={(principalId) => setAConfirmar({ grupo, principalId })} />
            ))}
          </div>
        )}
      </Modal>
      <ConfirmModal
        open={!!aConfirmar}
        onClose={() => setAConfirmar(null)}
        onConfirm={confirmar}
        loading={unificando}
        title={`Unificar en ${aConfirmar ? nombreDe(aConfirmar.grupo, aConfirmar.principalId) : ''}`}
        description="Los médicos, turnos y consultorios temporales de los repetidos pasan a este consultorio, y los repetidos quedan desactivados. La próxima carga del reporte los reconocerá como este."
        confirmLabel="Unificar consultorios"
      />
    </>
  )
}

function miembros(grupo: GrupoParaUnificar): ConsultorioConUso[] {
  return [grupo.principal, ...grupo.duplicados]
}

function nombreDe(grupo: GrupoParaUnificar, id: string): string {
  return miembros(grupo).find((m) => m.id === id)?.nombre ?? ''
}

function GrupoDeConsultorios({ grupo, onUnificar }: { grupo: GrupoParaUnificar; onUnificar: (principalId: string) => void }) {
  const [principalId, setPrincipalId] = useState(grupo.principal.id)
  return (
    <fieldset className="rounded-lg border border-slate-200 p-4">
      <legend className="px-1 text-sm font-semibold text-slate-900">
        {grupo.servicioNombre} · Consultorio {grupo.numero}
      </legend>
      <p className="mb-2 text-xs text-slate-500">Elige cual queda como principal:</p>
      <ul className="space-y-2">
        {miembros(grupo).map((modulo) => (
          <FilaDeConsultorio key={modulo.id} modulo={modulo} grupo={grupo.numero} elegido={modulo.id === principalId} onElegir={() => setPrincipalId(modulo.id)} />
        ))}
      </ul>
      {grupo.choques.length > 0 ? <AvisoDeChoque choques={grupo.choques} /> : null}
      <div className="mt-3 flex justify-end">
        <Button size="sm" onClick={() => onUnificar(principalId)}>
          Unificar este grupo
        </Button>
      </div>
    </fieldset>
  )
}

function FilaDeConsultorio({ modulo, grupo, elegido, onElegir }: { modulo: ConsultorioConUso; grupo: number; elegido: boolean; onElegir: () => void }) {
  return (
    <li>
      <label className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <Opcion name={`principal-${grupo}-${modulo.servicioId ?? ''}`} checked={elegido} onChange={onElegir} />
        <span className="font-medium text-slate-800">{modulo.nombre}</span>
        {elegido ? <Badge tone="green">Principal</Badge> : <Badge tone="slate">Repetido</Badge>}
        <span className="text-xs text-slate-500">
          {modulo.medicos} médicos · {modulo.turnosHoy} turnos hoy · {modulo.citasHoy} citas hoy
        </span>
      </label>
    </li>
  )
}

function AvisoDeChoque({ choques }: { choques: GrupoParaUnificar['choques'] }) {
  return (
    <div role="note" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
      <p className="font-semibold">Quedarian en el mismo consultorio en jornadas que se cruzan:</p>
      <ul className="mt-1 list-disc pl-5">
        {choques.map(({ medicos: [a, b] }) => (
          <li key={`${a}-${b}`}>
            {a} y {b}
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs">Se puede unificar igual; revisa después su consultorio en Profesionales.</p>
    </div>
  )
}
