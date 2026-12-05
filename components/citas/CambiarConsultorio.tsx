'use client'

/**
 * "Cambiar consultorio": el medico atiende en otra puerta este dia, hasta una
 * fecha (ver `lib/turnos/consultorio-temporal.ts`) o de aqui en adelante
 * ("Definitivo": cambia su consultorio habitual, ver
 * `lib/turnos/cambiar-consultorio-habitual.ts`), con todos sus pacientes.
 *
 * Solo pinta y pregunta: si hay choque, si el plazo vale y si el destino esta
 * en uso lo deciden el dominio y el servidor. Los errores se muestran aqui
 * mismo, sin cerrar la ventana, para corregir y reintentar.
 */
import { useEffect, useMemo, useState } from 'react'
import { z } from 'zod'
import Modal from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Campo, Entrada, Seleccion } from '@/components/admin/Campos'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { cn } from '@/lib/ui'
import { ordenarModulos } from '@/lib/turnos/orden-consultorios'
import type { AlChocar, ChoqueDeConsultorio } from '@/lib/turnos/cupo-de-consultorio'
import type { Modulo, Servicio } from '@/lib/turnos/types'
import TemporalesPendientes, { useTemporalesPendientes } from './TemporalesPendientes'
import { AvisoDeChoque, BotonesDeChoque, choqueDeLaRespuesta } from './ChoqueDeConsultorio'

export interface CambiarConsultorioProps {
  abierto: boolean
  /**
   * `moduloId`: donde atiende ESE dia (el temporal, si hay); `habitualId`: su
   * ficha. El temporal no se ofrece hacia donde ya esta ese dia; el definitivo,
   * hacia su habitual.
   */
  medico: { id: string; nombre: string; consultorio: string | null; moduloId: string | null; habitualId: string | null }
  /** Dia de la agenda: "Solo este dia" es este, y la fecha final no puede ser antes. */
  fecha: string
  /** Hoy en Colombia: el temporal vigente hoy se propone cancelar en "Definitivo". */
  hoy: string
  modulos: readonly Modulo[]
  servicios: readonly Servicio[]
  /** Ofrece "Definitivo"; sin el permiso solo hay plazos temporales. */
  puedeDefinitivo: boolean
  onClose: () => void
  /**
   * `mensaje`: el que arma el servidor ("Se movió a ... con sus N pacientes ...").
   * `conPacienteEnAtencion`: para avisar que el paciente de adentro se queda.
   */
  onHecho: (mensaje: string, conPacienteEnAtencion: boolean) => void
}

type Duracion = 'dia' | 'hasta' | 'definitivo'
const hechoSchema = z.object({ conPacienteEnAtencion: z.boolean(), mensaje: z.string() })

/** Cada duracion va a su ruta: la temporal guarda un plazo, la definitiva cambia la ficha. */
interface PedidoDeCambio {
  medicoId: string
  destinoId: string
  desde: string
  hasta: string
  motivo: string
  definitivo: boolean
  cancelarTemporales: readonly string[]
  alChocar?: AlChocar
}

function peticionDe(pedido: PedidoDeCambio) {
  const { medicoId, destinoId, alChocar } = pedido
  if (pedido.definitivo) {
    const cuerpo = { moduloId: destinoId, alChocar, cancelarTemporales: pedido.cancelarTemporales }
    return { url: `/api/turnos/profesionales/${medicoId}/consultorio-habitual`, cuerpo }
  }
  const cuerpo = { moduloId: destinoId, desde: pedido.desde, hasta: pedido.hasta, motivo: pedido.motivo.trim() || undefined, alChocar }
  return { url: `/api/turnos/profesionales/${medicoId}/consultorio-temporal`, cuerpo }
}

export default function CambiarConsultorio({
  abierto,
  medico,
  fecha,
  hoy,
  modulos,
  servicios,
  puedeDefinitivo,
  onClose,
  onHecho,
}: CambiarConsultorioProps) {
  const [destinoId, setDestinoId] = useState('')
  const [duracion, setDuracion] = useState<Duracion>('dia')
  const [hasta, setHasta] = useState(fecha)
  const [motivo, setMotivo] = useState('')
  const [choques, setChoques] = useState<ChoqueDeConsultorio[] | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!abierto) return
    setDestinoId('')
    setDuracion('dia')
    setHasta(fecha)
    setMotivo('')
    setChoques(null)
    setError(null)
  }, [abierto, fecha])

  const definitivo = duracion === 'definitivo'
  const excluido = definitivo ? medico.habitualId : medico.moduloId
  const destinos = useMemo(
    () => ordenarModulos(modulos.filter((m) => m.activo && m.id !== excluido), servicios),
    [modulos, servicios, excluido],
  )
  const pendientes = useTemporalesPendientes({ profesionalId: medico.id, hoy, activo: abierto && definitivo })
  const nombreDestino = destinos.find((m) => m.id === destinoId)?.nombre ?? ''
  const fechaFinal = duracion === 'dia' ? fecha : hasta
  const listo = destinoId !== '' && fechaFinal >= fecha

  async function guardar(alChocar?: AlChocar) {
    setEnviando(true)
    setError(null)
    try {
      const { url, cuerpo } = peticionDe({
        medicoId: medico.id,
        destinoId,
        desde: fecha,
        hasta: fechaFinal,
        motivo,
        definitivo,
        cancelarTemporales: pendientes.elegidos,
        alChocar,
      })
      const respuesta = await pedir<unknown>(url, { method: 'POST', body: JSON.stringify(cuerpo) })
      const hecho = hechoSchema.safeParse(respuesta)
      const mensaje = hecho.success ? hecho.data.mensaje : `${medico.nombre} atiende en ${nombreDestino}.`
      onHecho(mensaje, hecho.success && hecho.data.conPacienteEnAtencion)
    } catch (falla) {
      const enChoque = choqueDeLaRespuesta(falla)
      if (enChoque) setChoques(enChoque)
      else setError(mensajeDeError(falla) ?? 'No se pudo cambiar el consultorio. Intenta de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal
      open={abierto}
      onClose={enviando ? () => {} : onClose}
      size="lg"
      title="Cambiar consultorio"
      description={medico.nombre}
      footer={
        <Pie
          choques={choques}
          enviando={enviando}
          listo={listo}
          definitivo={definitivo}
          onVolver={choques ? () => setChoques(null) : onClose}
          onGuardar={(alChocar) => void guardar(alChocar)}
        />
      }
    >
      <div className="space-y-4">
        <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
          <span className="text-slate-500">Ahora: </span>
          <span className="font-semibold text-slate-900">{medico.consultorio ?? 'Sin consultorio'}</span>
        </p>

        {choques ? (
          <AvisoDeChoque choques={choques} destino={nombreDestino} plazo={definitivo ? 'de aqui en adelante' : 'en esta jornada'} />
        ) : (
          <>
            <Campo etiqueta="Nuevo consultorio">
              <Seleccion value={destinoId} onChange={(e) => setDestinoId(e.target.value)} aria-label="Nuevo consultorio">
                <option value="">Elige el consultorio…</option>
                {destinos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre}
                  </option>
                ))}
              </Seleccion>
            </Campo>
            <ElegirDuracion
              fecha={fecha}
              duracion={duracion}
              hasta={hasta}
              puedeDefinitivo={puedeDefinitivo}
              onDuracion={setDuracion}
              onHasta={setHasta}
            />
            {definitivo ? (
              <>
                <AvisoDefinitivo />
                <TemporalesPendientes
                  temporales={pendientes.temporales}
                  elegidos={pendientes.elegidos}
                  modulos={modulos}
                  error={pendientes.error}
                  onAlternar={pendientes.alternar}
                />
              </>
            ) : (
              <>
                <Campo etiqueta="Motivo (opcional)">
                  <Entrada value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200} placeholder="Ej.: arreglo en el consultorio" />
                </Campo>
                <p className="text-xs leading-5 text-slate-500">
                  Sus pacientes van con el. Al terminar el plazo vuelve solo a su consultorio habitual.
                </p>
              </>
            )}
          </>
        )}

        {error ? (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}

function Pie({
  choques,
  enviando,
  listo,
  definitivo,
  onVolver,
  onGuardar,
}: {
  choques: ChoqueDeConsultorio[] | null
  enviando: boolean
  listo: boolean
  definitivo: boolean
  onVolver: () => void
  onGuardar: (alChocar?: AlChocar) => void
}) {
  return (
    <div className="flex w-full items-center justify-between gap-2">
      {choques ? (
        <BotonesDeChoque enviando={enviando} onCancelar={onVolver} onDecidir={onGuardar} />
      ) : (
        <>
          <Button variant="secondary" onClick={onVolver} disabled={enviando}>
            Volver
          </Button>
          <Button onClick={() => onGuardar()} loading={enviando} disabled={!listo}>
            {definitivo ? 'Cambiar de aqui en adelante' : 'Cambiar consultorio'}
          </Button>
        </>
      )}
    </div>
  )
}

function AvisoDefinitivo() {
  return (
    <div role="note" className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <p className="font-semibold">Cambia su consultorio de aqui en adelante.</p>
      <p>
        Es lo mismo que cambiarlo en su ficha de Profesionales: desde hoy y todos los dias siguientes, con sus pacientes.
      </p>
    </div>
  )
}

function ElegirDuracion({
  fecha,
  duracion,
  hasta,
  puedeDefinitivo,
  onDuracion,
  onHasta,
}: {
  fecha: string
  duracion: Duracion
  hasta: string
  puedeDefinitivo: boolean
  onDuracion: (valor: Duracion) => void
  onHasta: (valor: string) => void
}) {
  const todas: { valor: Duracion; texto: string }[] = [
    { valor: 'dia', texto: 'Solo este dia' },
    { valor: 'hasta', texto: 'Hasta una fecha' },
    { valor: 'definitivo', texto: 'Definitivo' },
  ]
  const opciones = todas.filter((opcion) => puedeDefinitivo || opcion.valor !== 'definitivo')
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold text-slate-700">Duracion</legend>
      <div className="flex flex-wrap gap-2">
        {opciones.map((opcion) => (
          <button
            key={opcion.valor}
            type="button"
            aria-pressed={duracion === opcion.valor}
            onClick={() => onDuracion(opcion.valor)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-sm font-semibold',
              duracion === opcion.valor ? 'border-brand-500 bg-brand-50 text-brand-900' : 'border-slate-200 bg-white text-slate-700',
            )}
          >
            {opcion.texto}
          </button>
        ))}
      </div>
      {duracion === 'hasta' ? (
        <Entrada type="date" value={hasta} min={fecha} onChange={(e) => onHasta(e.target.value)} aria-label="Hasta el dia (inclusive)" />
      ) : null}
    </fieldset>
  )
}
