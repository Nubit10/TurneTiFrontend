'use client'

/**
 * SPEC-46: médicos de Salud Plus sin enlazar. DigiTurno enlaza solo cuando
 * hay exactamente un médico activo con el mismo nombre; los demás llegan en
 * `unlinked` y sus citas no se cargan hasta enlazarlos aquí.
 *
 * Arriba los sin enlazar con un selector de médicos activos; abajo los ya
 * enlazados con «Quitar enlace». Cada cambio va al momento
 * (`PUT …/professional-links`).
 */
import { useEffect, useMemo, useState } from 'react'
import { ArrowsClockwise, LinkBreak, Warning } from '@phosphor-icons/react'
import { Seleccion } from '@/components/admin/Campos'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { pedirProfesionales } from '@/lib/api/catalogos-del-backend'
import { mensajeDeError } from '@/lib/api/cliente'
import type { MedicoSinEnlazar } from '@/lib/contratos/conector-de-agenda'
import { enlacesConNombre, textoDeSinEnlazar } from '@/lib/integraciones/conector'
import { iniciales } from '@/lib/consultorio/presentacion'
import type { Profesional } from '@/lib/turnos/types'

interface Props {
  open: boolean
  onClose: () => void
  sinEnlazar: MedicoSinEnlazar[]
  /** Todos los que alguna lectura trajo, para poner su nombre de Salud Plus a los enlazados. */
  conocidos: MedicoSinEnlazar[]
  enlaces: Record<string, string> | undefined
  enlazar: (externalUserId: string, professionalId: string | null) => Promise<unknown>
  /** `null` = no se puede ahora (corriendo o con cambios sin guardar). */
  alSincronizar: (() => void) | null
}

/** Aviso de arriba del formulario: «N médicos de Salud Plus sin enlazar (M citas sin cargar)». */
export function AvisoDeSinEnlazar({ medicos, alEnlazar }: { medicos: MedicoSinEnlazar[]; alEnlazar: () => void }) {
  return (
    <div role="status" className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex gap-2.5">
        <Warning size={20} weight="fill" className="mt-0.5 shrink-0 text-amber-600" aria-hidden />
        <div>
          <p className="text-sm font-semibold text-amber-900">{textoDeSinEnlazar(medicos)}</p>
          <p className="mt-0.5 text-xs leading-5 text-amber-800">Sus citas no se cargan hasta decirle a DigiTurno quién es cada uno.</p>
        </div>
      </div>
      <Button size="sm" onClick={alEnlazar} className="shrink-0">
        Enlazar
      </Button>
    </div>
  )
}

export default function VentanaDeEnlaces({ open, onClose, sinEnlazar, conocidos, enlaces, enlazar, alSincronizar }: Props) {
  const [medicos, setMedicos] = useState<Profesional[] | null>(null)
  const [errorAlCargar, setErrorAlCargar] = useState<string | null>(null)
  const [enCurso, setEnCurso] = useState<string | null>(null)
  const [elegidos, setElegidos] = useState<Record<string, string>>({})
  const [huboCambios, setHuboCambios] = useState(false)

  useEffect(() => {
    if (!open || medicos) return
    const control = new AbortController()
    pedirProfesionales({ signal: control.signal })
      .then((lista) => setMedicos(lista.filter((m) => m.activo).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))))
      .catch((e: unknown) => {
        if (!control.signal.aborted) setErrorAlCargar(mensajeDeError(e) ?? 'No se pudo cargar la lista de médicos.')
      })
    return () => control.abort()
  }, [open, medicos])

  const enlazados = useMemo(() => enlacesConNombre(enlaces, medicos ?? [], conocidos), [enlaces, medicos, conocidos])

  async function cambiar(externalUserId: string, professionalId: string | null, nombre: string) {
    setEnCurso(externalUserId)
    try {
      await enlazar(externalUserId, professionalId)
      setHuboCambios(true)
      setElegidos(({ [externalUserId]: _, ...resto }) => resto)
      toast.success(professionalId ? 'Médico enlazado' : 'Enlace quitado', professionalId ? `Las citas de ${nombre} se cargan desde la próxima sincronización.` : `Las citas de ${nombre} dejan de cargarse.`)
    } catch (e) {
      toast.error(professionalId ? 'No se pudo enlazar' : 'No se pudo quitar el enlace', mensajeDeError(e))
    } finally {
      setEnCurso(null)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="2xl"
      title="Enlazar médicos de Salud Plus"
      description="Elige quién es cada médico en DigiTurno. Se guarda al momento."
      footer={
        <>
          {huboCambios && alSincronizar ? (
            <Button
              variant="secondary"
              onClick={() => {
                alSincronizar()
                onClose()
              }}
            >
              <ArrowsClockwise size={16} aria-hidden />
              Sincronizar ahora
            </Button>
          ) : null}
          <Button onClick={onClose}>Cerrar</Button>
        </>
      }
    >
      {errorAlCargar ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {errorAlCargar}
        </p>
      ) : !medicos ? (
        <Skeleton className="h-48 rounded-lg" aria-busy="true" aria-label="Cargando los médicos" />
      ) : (
        <div className="space-y-6">
          {huboCambios ? (
            <p className="rounded-lg bg-brand-50 px-3 py-2.5 text-sm text-brand-900">Listo. Sincroniza ahora para cargar sus citas sin esperar al siguiente ciclo.</p>
          ) : null}

          <section aria-labelledby="sin-enlazar">
            <h3 id="sin-enlazar" className="mb-2 text-sm font-semibold text-tinta">
              Sin enlazar ({sinEnlazar.length})
            </h3>
            {sinEnlazar.length === 0 ? (
              <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-500">Todos los médicos que llegaron están enlazados.</p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {sinEnlazar.map((m) => {
                  const elegido = elegidos[m.externalUserId] ?? ''
                  return (
                    <li key={m.externalUserId} className="grid gap-2 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] sm:items-center sm:gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-semibold text-amber-800" aria-hidden>
                          {iniciales(m.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-tinta">{m.name}</p>
                          <p className="text-xs text-slate-500">
                            {m.appointments === 1 ? '1 cita' : `${m.appointments} citas`} · usuario {m.externalUserId}
                          </p>
                        </div>
                      </div>
                      <Seleccion
                        aria-label={`Médico de DigiTurno para ${m.name}`}
                        value={elegido}
                        onChange={(e) => setElegidos((antes) => ({ ...antes, [m.externalUserId]: e.target.value }))}
                        disabled={enCurso !== null}
                      >
                        <option value="">Elige el médico…</option>
                        {medicos.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nombre}
                          </option>
                        ))}
                      </Seleccion>
                      <Button size="sm" disabled={!elegido || enCurso !== null} loading={enCurso === m.externalUserId} onClick={() => void cambiar(m.externalUserId, elegido, m.name)}>
                        Enlazar
                      </Button>
                    </li>
                  )
                })}
              </ul>
            )}
            {medicos.length === 0 ? <p className="mt-2 text-xs text-amber-700">No hay médicos activos en DigiTurno: créalos en Profesionales.</p> : null}
          </section>

          <section aria-labelledby="ya-enlazados">
            <h3 id="ya-enlazados" className="mb-2 text-sm font-semibold text-tinta">
              Ya enlazados ({enlazados.length})
            </h3>
            {enlazados.length === 0 ? (
              <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-500">Todavía no enlazaste ninguno a mano. Los que DigiTurno enlazó solo por el nombre no salen aquí.</p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {enlazados.map((e) => (
                  <li key={e.externalUserId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                    <div className="min-w-0 text-sm">
                      <p className="font-medium text-tinta">{e.nombreEnDigiTurno ?? 'Médico que ya no está en DigiTurno'}</p>
                      <p className="text-xs text-slate-500">
                        En Salud Plus: {e.nombreEnSaludPlus ? `${e.nombreEnSaludPlus} · ` : ''}usuario {e.externalUserId}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={enCurso !== null}
                      onClick={() => void cambiar(e.externalUserId, null, e.nombreEnDigiTurno ?? `el usuario ${e.externalUserId}`)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      <LinkBreak size={15} aria-hidden />
                      {enCurso === e.externalUserId ? 'Quitando…' : 'Quitar enlace'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </Modal>
  )
}
