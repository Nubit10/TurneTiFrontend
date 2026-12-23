'use client'

/**
 * Purga de datos de pacientes: quitarle el nombre y el documento a los dias
 * viejos.
 *
 * VIVE EN SU PROPIO DIALOGO Y NO EN LA CARGA DE LA AGENDA. La carga del
 * hospital se hace a media mañana, con pacientes ya presentados y turnos en la
 * mano; encadenarle un borrado es hacer lo mas peligroso del sistema en el peor
 * momento posible, y sin que nadie lo haya pedido esa vez.
 *
 * TODO LO DE ESTA PANTALLA EXISTE PARA QUE NO SE PURGUE DE MAS. La cuenta sale
 * ANTES de la confirmacion, la fecha se teclea a mano, y el resumen dice a
 * cuantos dias y a cuantas citas alcanza. No hay deshacer: lo unico que queda
 * despues es el apunte del registro de actividad.
 *
 * Contra el Backend (SPEC-15): `GET /appointments/purge` cuenta sin escribir
 * y `POST /appointments/purge { before, confirmation }` anonimiza. Solo el
 * rol ADMIN la ve; el Backend vuelve a exigirlo. La fecha escrita la compara
 * el Backend: si no coincide, su mensaje se muestra tal cual.
 */

import { useCallback, useEffect, useState } from 'react'
import { CaretLeft, CaretRight, Warning } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { PasosDeVentana, PieDeVentana } from '@/components/ui/PasosDeVentana'
import { Campo, Entrada } from '@/components/admin/Campos'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { useUltimaPeticion, useValorConRetraso } from '@/lib/hooks'
import { resumenDePurga, rutaDeVistaPrevia, type ResumenDePurga } from '@/lib/citas/carga-del-backend'

/** Una respuesta sin la forma del contrato no se toma por un "nada que hacer". */
const SIN_RESUMEN = 'El servidor no envio el resumen de la purga.'

export default function PurgaDatosModal({
  abierto,
  onCerrar,
}: {
  abierto: boolean
  onCerrar: () => void
}) {
  const [limite, setLimite] = useState('')
  const [resumen, setResumen] = useState<ResumenDePurga | null>(null)
  const [contando, setContando] = useState(false)
  const [confirmacion, setConfirmacion] = useState('')
  const [purgando, setPurgando] = useState(false)
  /** 1: elegir la fecha y ver el alcance; 2: confirmar escribiendo la fecha. */
  const [paso, setPaso] = useState(1)
  // Ventana cerrada: la proxima vez empieza en la fecha. Se ajusta al pintar.
  if (!abierto && paso !== 1) setPaso(1)

  /**
   * Cuenta lo que se tocaria. No escribe nada.
   *
   * Sin fecha, la calcula el servidor: la ventana de retencion es una regla del
   * dominio y no algo que cada pantalla deba volver a calcular por su cuenta.
   */
  // Solo cuenta la ultima vista previa: una respuesta vieja que llegara tarde
  // mostraria el alcance de una fecha que ya no es la elegida, y se confirmaria
  // la purga creyendo que toca otra cantidad.
  const vistasPrevias = useUltimaPeticion()

  const contar = useCallback(
    async (fecha?: string) => {
      const vista = vistasPrevias.iniciar()
      setContando(true)
      try {
        const datos = resumenDePurga(await pedir<unknown>(rutaDeVistaPrevia(fecha), { signal: vista.signal }))
        if (!vista.esVigente()) return
        if (!datos) throw new Error(SIN_RESUMEN)
        setResumen(datos)
        setLimite(datos.limite)
      } catch (error) {
        if (!vista.esVigente()) return
        setResumen(null)
        toast.error('No se pudo calcular la purga', mensajeDeError(error))
      } finally {
        if (vista.esVigente()) setContando(false)
      }
    },
    [vistasPrevias],
  )

  useEffect(() => {
    if (!abierto) return
    setConfirmacion('')
    setResumen(null)
    contar()
  }, [abierto, contar])

  // La vista previa se pide cuando la fecha deja de cambiar, no en cada tecla:
  // escribir una fecha a mano disparaba una consulta por digito y agotaba el
  // cupo de consultas caras antes de llegar a purgar.
  const limiteDiferido = useValorConRetraso(limite, 500)
  useEffect(() => {
    if (!abierto || !limiteDiferido || limiteDiferido === resumen?.limite) return
    contar(limiteDiferido)
  }, [abierto, limiteDiferido, resumen?.limite, contar])

  async function purgar() {
    if (!resumen) return
    setPurgando(true)
    try {
      const hecho = resumenDePurga(
        await pedir<unknown>('/api/appointments/purge', {
          method: 'POST',
          body: JSON.stringify({ before: resumen.limite, confirmation: confirmacion.trim() }),
        }),
      )
      toast.success(
        'Datos de pacientes anonimizados',
        hecho
          ? `${hecho.citas} cita(s) y ${hecho.turnos} turno(s) de ${hecho.dias} día(s) anteriores al ${hecho.limite}.`
          : `Lo anterior al ${resumen.limite}.`,
      )
      onCerrar()
    } catch (error) {
      toast.error('No se pudo purgar', mensajeDeError(error))
    } finally {
      setPurgando(false)
    }
  }

  const nadaQueHacer = resumen !== null && resumen.citas === 0 && resumen.turnos === 0
  // Basta con haber escrito algo: si no coincide, el Backend lo dice.
  const puedePurgar = !!resumen && !nadaQueHacer && !contando && confirmacion.trim() !== ''
  // Paso 2 (confirmar) solo con algo que anonimizar; si deja de haberlo, se vuelve al 1.
  const hayQueConfirmar = !!resumen && !nadaQueHacer && !contando
  const pasoVisible = paso === 2 && hayQueConfirmar ? 2 : 1

  return (
    <Modal
      open={abierto}
      onClose={onCerrar}
      title="Anonimizar datos de pacientes"
      description="Los días anteriores al límite pierden el nombre y el documento del paciente. Conservan la fecha, la hora, el médico, el servicio y el estado, que es lo que sostiene las estadísticas y las jornadas."
    >
      <div className="space-y-4">
        <PasosDeVentana pasos={['Fecha límite', 'Confirmar']} actual={pasoVisible} />

        {pasoVisible === 1 ? (
        <>
        <Campo
          etiqueta="Anonimizar lo anterior a"
          ayuda="Ese día no se toca; se anonimiza lo de antes. Nunca hoy ni fechas futuras."
          className="max-w-[220px]"
        >
          <Entrada
            type="date"
            value={limite}
            onChange={(e) => {
              setLimite(e.target.value)
              setConfirmacion('')
              setPaso(1)
            }}
          />
        </Campo>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
          {contando ? (
            <p className="text-sm font-semibold text-slate-400">Contando…</p>
          ) : !resumen ? (
            <p className="text-sm text-slate-500">Elige una fecha para ver a cuanto alcanza.</p>
          ) : nadaQueHacer ? (
            <p className="text-sm font-medium text-slate-600">
              No hay nada que anonimizar antes del {resumen.limite}.
            </p>
          ) : (
            <>
              <p className="text-sm font-semibold text-slate-900">
                {resumen.dias} día(s) · {resumen.citas} cita(s) · {resumen.turnos} turno(s)
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                <strong className="font-semibold">Se borran:</strong> nombre, documento, tipo de
                documento, procedimiento y CUPS.
                <br />
                <strong className="font-semibold">Se conservan:</strong> fecha, hora, médico, servicio
                y estado de cada cita y cada turno.
              </p>
            </>
          )}
        </div>

        </>
        ) : null}

        {pasoVisible === 2 && resumen ? (
          <>
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
              Antes del <strong className="font-semibold text-slate-900">{resumen.limite}</strong>: {resumen.dias} día(s) · {resumen.citas} cita(s) · {resumen.turnos} turno(s)
            </p>
            <div className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
              <Warning size={20} weight="fill" className="mt-0.5 shrink-0 text-amber-600" />
              <p className="text-sm leading-6 text-amber-900">
                Esto no se puede deshacer. Los datos del paciente no se
                pueden recuperar desde aquí.
              </p>
            </div>

            <Campo
              etiqueta={`Escribe ${resumen.limite} para confirmar`}
              className="max-w-[220px]"
            >
              <Entrada
                value={confirmacion}
                onChange={(e) => setConfirmacion(e.target.value)}
                placeholder={resumen.limite}
                autoComplete="off"
              />
            </Campo>
          </>
        ) : null}

        <PieDeVentana>
          {pasoVisible === 1 ? (
            <>
              <Button variant="secondary" onClick={onCerrar}>
                Cancelar
              </Button>
              <Button onClick={() => setPaso(2)} disabled={!hayQueConfirmar}>
                Siguiente
                <CaretRight size={16} weight="bold" aria-hidden="true" />
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setPaso(1)} disabled={purgando}>
                <CaretLeft size={16} weight="bold" aria-hidden="true" />
                Atrás
              </Button>
              <Button variant="danger" onClick={purgar} loading={purgando} disabled={!puedePurgar}>
                Anonimizar datos
              </Button>
            </>
          )}
        </PieDeVentana>
      </div>
    </Modal>
  )
}
