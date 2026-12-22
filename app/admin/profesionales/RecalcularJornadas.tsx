'use client'

/**
 * "Recalcular jornadas" de Profesionales (SPEC-15).
 *
 * El Backend vuelve a deducir la jornada habitual de cada doctor (mañana,
 * tarde o dia completo) a partir de sus citas. Sin fechas usa su periodo por
 * defecto; con fechas, las dos. La ventana dice que se miro y que cambio,
 * "nombre: antes → despues", para que nadie tenga que comparar la lista a ojo.
 */
import { useState } from 'react'
import { ArrowsClockwise, CheckCircle } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { PieDeVentana } from '@/components/ui/PasosDeVentana'
import { Campo, Entrada } from '@/components/admin/Campos'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { periodoDeRecalculo, resumenDeRecalculo, type ResumenDeRecalculo } from '@/lib/citas/carga-del-backend'

export function RecalcularJornadas({ alTerminar }: { alTerminar: () => void }) {
  const [abierto, setAbierto] = useState(false)
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resumen, setResumen] = useState<ResumenDeRecalculo | null>(null)

  function abrir() {
    setDesde('')
    setHasta('')
    setError(null)
    setResumen(null)
    setAbierto(true)
  }

  async function recalcular() {
    const periodo = periodoDeRecalculo(desde, hasta)
    if (!periodo.ok) {
      setError(periodo.error)
      return
    }
    setError(null)
    setEnviando(true)
    try {
      const datos = await pedir<unknown>('/api/professionals/shifts/recalculate', {
        method: 'POST',
        ...(periodo.cuerpo ? { body: JSON.stringify(periodo.cuerpo) } : {}),
      })
      setResumen(resumenDeRecalculo(datos))
      alTerminar()
    } catch (e) {
      setError(mensajeDeError(e) ?? 'No se pudo recalcular las jornadas.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <>
      <Button variant="secondary" size="sm" onClick={abrir}>
        <ArrowsClockwise size={16} weight="bold" aria-hidden="true" />
        Recalcular jornadas
      </Button>

      <Modal
        open={abierto}
        onClose={() => {
          if (!enviando) setAbierto(false)
        }}
        title="Recalcular jornadas"
        description="Vuelve a deducir la jornada habitual de cada profesional a partir de sus citas. Los que tienen “Siempre día completo” no se tocan."
      >
        <div className="space-y-4">
          {resumen ? (
            <Resultado resumen={resumen} />
          ) : (
            <>
              <p className="text-sm leading-6 text-tinta-suave">
                Deja las dos fechas vacías para usar el periodo de siempre, o escribe las dos.
              </p>
              <div className="flex flex-wrap gap-3">
                <Campo etiqueta="Desde" className="w-[180px]">
                  <Entrada type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
                </Campo>
                <Campo etiqueta="Hasta" className="w-[180px]">
                  <Entrada type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
                </Campo>
              </div>
            </>
          )}

          {error ? (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-800">
              {error}
            </p>
          ) : null}

          <PieDeVentana>
            {resumen ? (
              <Button onClick={() => setAbierto(false)}>Cerrar</Button>
            ) : (
              <>
                <Button variant="secondary" onClick={() => setAbierto(false)} disabled={enviando}>
                  Cancelar
                </Button>
                <Button onClick={recalcular} loading={enviando}>
                  Recalcular jornadas
                </Button>
              </>
            )}
          </PieDeVentana>
        </div>
      </Modal>
    </>
  )
}

function Resultado({ resumen }: { resumen: ResumenDeRecalculo }) {
  const periodo = resumen.desde && resumen.hasta ? ` del ${resumen.desde} al ${resumen.hasta}` : ''
  return (
    <div className="space-y-3 text-sm">
      <p className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 font-medium text-emerald-900">
        <CheckCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-emerald-600" />
        Se miraron {resumen.diasMirados} {resumen.diasMirados === 1 ? 'día' : 'días'}
        {periodo} y {resumen.revisados} {resumen.revisados === 1 ? 'profesional' : 'profesionales'}.
      </p>
      {resumen.ajustes.length === 0 ? (
        <p className="text-tinta-suave">Ninguna jornada cambió.</p>
      ) : (
        <div className="rounded-lg border border-borde p-3">
          <p className="font-semibold text-tinta">
            {resumen.ajustes.length === 1 ? '1 jornada cambió' : `${resumen.ajustes.length} jornadas cambiaron`}
          </p>
          <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto text-tinta-suave">
            {resumen.ajustes.map((ajuste) => (
              <li key={ajuste.id}>{ajuste.linea}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
