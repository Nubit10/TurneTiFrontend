'use client'

/**
 * "Cambiar profesional": pasar al paciente a otro medico que atienda,
 * conservando la hora (ver `lib/turnos/cambio-de-profesional.ts`).
 *
 * Solo pinta y pregunta: que medicos se ofrecen, que motivo vale y si la cita
 * se puede mover lo deciden el dominio y el servidor. Los errores del servidor
 * se muestran aqui mismo, sin cerrar la ventana, para corregir y reintentar.
 */
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, CaretLeft, CaretRight } from '@phosphor-icons/react/dist/ssr'
import Modal from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Loader'
import { PasosDeVentana } from '@/components/ui/PasosDeVentana'
import { Campo, Entrada } from '@/components/admin/Campos'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { cn } from '@/lib/ui'
import { ETIQUETA_CORTA_JORNADA, horaEn12 } from '@/lib/turnos/tiempo'
import {
  MOTIVOS_RAPIDOS,
  filtrarDestinos,
  motivoDelCambio,
  type GrupoDeDestino,
  type MedicoDestino,
  type MotivoRapido,
} from '@/lib/turnos/cambio-de-profesional'
import { destinosDesdeBackend } from '@/lib/citas/backend'
import { RUTA_MEDICOS_DESTINO, rutaCambiarProfesional } from '@/lib/contratos/agenda-y-consultorios'
import type { CitaEnHorario } from '@/lib/turnos/types'

export interface CambiarProfesionalProps {
  cita: CitaEnHorario | null
  /** Dia de la agenda: los medicos y su jornada son los de ese dia. */
  fecha: string
  ahora: { medico: string; consultorio: string | null }
  onClose: () => void
  onMovida: (destino: MedicoDestino) => void
}

type Destinos = { estado: 'cargando' } | { estado: 'error'; mensaje: string } | { estado: 'listo'; grupos: GrupoDeDestino[] }

function useDestinos(fecha: string, abierta: boolean): Destinos {
  const [destinos, setDestinos] = useState<Destinos>({ estado: 'cargando' })
  useEffect(() => {
    if (!abierta) return
    let vigente = true
    setDestinos({ estado: 'cargando' })
    pedir<unknown>(`${RUTA_MEDICOS_DESTINO}?date=${fecha}`)
      .then((cuerpo) => vigente && setDestinos({ estado: 'listo', grupos: destinosDesdeBackend(cuerpo) }))
      .catch((error: unknown) => vigente && setDestinos({ estado: 'error', mensaje: mensajeDeError(error) ?? 'No se pudo cargar la lista de médicos.' }))
    return () => {
      vigente = false
    }
  }, [fecha, abierta])
  return destinos
}

export default function CambiarProfesional({ cita, fecha, ahora, onClose, onMovida }: CambiarProfesionalProps) {
  const destinos = useDestinos(fecha, cita !== null)
  const [busqueda, setBusqueda] = useState('')
  const [elegidoId, setElegidoId] = useState<string | null>(null)
  const [rapido, setRapido] = useState<MotivoRapido | null>(null)
  const [otro, setOtro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** 1: a quien se pasa; 2: por que, y confirmar. */
  const [paso, setPaso] = useState<1 | 2>(1)

  useEffect(() => {
    if (!cita) return
    setBusqueda('')
    setElegidoId(null)
    setRapido(null)
    setOtro('')
    setError(null)
    setPaso(1)
  }, [cita])

  const grupos = useMemo(
    () => (destinos.estado === 'listo' && cita ? filtrarDestinos(destinos.grupos, busqueda, cita.profesionalId) : []),
    [destinos, busqueda, cita],
  )
  const elegido = grupos.flatMap((grupo) => grupo.medicos).find((medico) => medico.id === elegidoId) ?? null
  const motivo = motivoDelCambio(rapido, otro)

  async function mover() {
    if (!cita || !elegido || !motivo) return
    setEnviando(true)
    setError(null)
    try {
      await pedir(rutaCambiarProfesional(cita.id), {
        method: 'POST',
        body: JSON.stringify({ professionalId: elegido.id, reason: motivo }),
      })
      onMovida(elegido)
    } catch (falla) {
      setError(mensajeDeError(falla) ?? 'No se pudo mover al paciente. Intenta de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal
      open={cita !== null}
      // Mientras se mueve no se cierra (Escape o fondo): el paciente quedaria
      // movido sin que nadie viera el resultado.
      onClose={enviando ? () => {} : onClose}
      size="lg"
      title="Cambiar profesional"
      description={cita?.nombrePaciente}
      footer={
        // Spec §6: secundaria a la izquierda, principal a la derecha.
        <div className="flex w-full items-center justify-between gap-2">
          {paso === 1 ? (
            <>
              <Button variant="secondary" onClick={onClose} disabled={enviando}>
                Cancelar
              </Button>
              <Button onClick={() => setPaso(2)} disabled={!elegido}>
                Siguiente
                <CaretRight size={16} weight="bold" aria-hidden="true" />
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setPaso(1)} disabled={enviando}>
                <CaretLeft size={16} weight="bold" aria-hidden="true" />
                Atrás
              </Button>
              <Button onClick={() => void mover()} loading={enviando} disabled={!elegido || !motivo}>
                Mover paciente
              </Button>
            </>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        <PasosDeVentana pasos={['Nuevo profesional', 'Motivo y confirmación']} actual={paso} className="mb-1" />
        {paso === 1 ? (
        <>
        <dl className="grid gap-1 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
          <div className="flex flex-wrap gap-x-2">
            <dt className="text-slate-500">Ahora:</dt>
            <dd className="font-semibold text-slate-900">
              {ahora.medico}
              {ahora.consultorio ? ` · ${ahora.consultorio}` : ''}
            </dd>
          </div>
          <div className="flex flex-wrap gap-x-2">
            <dt className="text-slate-500">Hora:</dt>
            <dd className="font-semibold tabular-nums text-slate-900">{cita ? horaEn12(cita.hora) : ''} (se mantiene)</dd>
          </div>
        </dl>

        <Campo etiqueta="Nuevo profesional">
          <div className="relative">
            <Entrada
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar médico o consultorio…"
              aria-label="Buscar médico o consultorio"
              className="pl-9"
            />
          </div>
        </Campo>

        <ListaDeDestinos destinos={destinos} grupos={grupos} elegidoId={elegidoId} onElegir={setElegidoId} />
        </>
        ) : (
        <>
        {/* De quien a quien: lo elegido en el paso 1, a la vista al confirmar. */}
        <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-slate-500">Ahora</span>
            <span className="block truncate font-medium text-slate-900">{ahora.medico}</span>
          </span>
          <ArrowRight size={16} className="shrink-0 text-slate-400" aria-hidden="true" />
          <span className="min-w-0 flex-1 text-right">
            <span className="block text-xs text-slate-500">Pasa a · {cita ? horaEn12(cita.hora) : ''}</span>
            <span className="block truncate font-medium text-slate-900">{elegido?.nombre}</span>
          </span>
        </div>

        <MotivoDelCambio rapido={rapido} otro={otro} onRapido={setRapido} onOtro={setOtro} />
        </>
        )}

        {error ? (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}

function ListaDeDestinos({
  destinos,
  grupos,
  elegidoId,
  onElegir,
}: {
  destinos: Destinos
  grupos: GrupoDeDestino[]
  elegidoId: string | null
  onElegir: (id: string) => void
}) {
  if (destinos.estado === 'cargando') return <Skeleton className="h-40 w-full rounded-xl" />
  if (destinos.estado === 'error') {
    return (
      <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
        {destinos.mensaje}
      </p>
    )
  }
  if (grupos.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-600">
        Ningún médico que atienda coincide con lo buscado.
      </p>
    )
  }
  return (
    <div className="max-h-72 space-y-3 overflow-y-auto rounded-lg border border-slate-200 p-2">
      {grupos.map((grupo) => (
        <fieldset key={grupo.servicioId}>
          <legend className="px-2 pb-1 text-xs font-medium text-slate-500">{grupo.servicio}</legend>
          {grupo.medicos.map((medico) => (
            <label
              key={medico.id}
              className="group flex cursor-pointer items-center gap-3 rounded-lg border border-transparent px-2.5 py-2 hover:bg-slate-50 has-[:checked]:border-brand-200 has-[:checked]:bg-brand-50/60 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand-600"
            >
              <input
                type="radio"
                name="destino"
                value={medico.id}
                checked={elegidoId === medico.id}
                onChange={() => onElegir(medico.id)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className="grid h-4 w-4 shrink-0 place-items-center rounded-full border border-slate-300 bg-white group-has-[:checked]:border-brand-700"
              >
                <span className="h-2 w-2 scale-0 rounded-full bg-brand-700 transition-transform duration-150 group-has-[:checked]:scale-100" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-slate-900">{medico.nombre}</span>
                <span className="block text-xs text-slate-500">
                  {medico.consultorio ?? 'Sin consultorio'} · {ETIQUETA_CORTA_JORNADA[medico.jornada]}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      ))}
    </div>
  )
}

const OPCIONES_DE_MOTIVO: { valor: MotivoRapido; texto: string }[] = [
  { valor: 'salud_plus', texto: MOTIVOS_RAPIDOS.salud_plus },
  { valor: 'consultorio', texto: MOTIVOS_RAPIDOS.consultorio },
  { valor: 'otro', texto: 'Otro' },
]

function MotivoDelCambio({
  rapido,
  otro,
  onRapido,
  onOtro,
}: {
  rapido: MotivoRapido | null
  otro: string
  onRapido: (valor: MotivoRapido) => void
  onOtro: (texto: string) => void
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-[13px] font-medium text-slate-700">Motivo (obligatorio)</legend>
      <div className="flex flex-wrap gap-2">
        {OPCIONES_DE_MOTIVO.map((opcion) => (
          <button
            key={opcion.valor}
            type="button"
            aria-pressed={rapido === opcion.valor}
            onClick={() => onRapido(opcion.valor)}
            className={cn(
              'rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors',
              rapido === opcion.valor ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
            )}
          >
            {opcion.texto}
          </button>
        ))}
      </div>
      {rapido === 'otro' ? (
        <Entrada
          value={otro}
          onChange={(e) => onOtro(e.target.value)}
          maxLength={200}
          placeholder="Escribe el motivo (mínimo 3 letras)"
          aria-label="Motivo del cambio"
          autoFocus
        />
      ) : null}
    </fieldset>
  )
}
