'use client'

/** Darle a un cliente dias gratis antes de su primer pago (SPEC-78). Apagado mientras el dueño de Turnetix no lo encienda. */
import { Campo, Entrada, InterruptorConAyuda } from '@/components/admin/Campos'
import { DURACIONES, terminaLoGratis, type PeriodoGratuito } from '@/lib/plataforma/periodo-gratuito'
import { sumarDias } from '@/lib/plataforma/precios'
import { fechaCorta } from '@/lib/plataforma/textos'
import { OpcionesEnTarjetas } from './formularios'

export function CampoDePeriodoGratuito({
  valor,
  alCambiar,
  desde,
}: {
  /** `null`: no se le da. */
  valor: PeriodoGratuito | null
  alCambiar: (valor: PeriodoGratuito | null) => void
  /** El primer dia gratis. */
  desde: string
}) {
  const termina = valor ? terminaLoGratis(valor, desde) : ''
  return (
    <div className="space-y-3">
      <InterruptorConAyuda
        titulo="Periodo gratuito"
        ayuda={termina ? `Usa todo su plan sin pagar hasta el ${fechaCorta(termina)}. Desde ese día corre su primer pago.` : 'Opcional. Usa todo su plan sin pagar por unos días.'}
        etiqueta="Periodo gratuito"
        activo={valor !== null}
        onChange={(activo) => alCambiar(activo ? { duracion: 'QUINCE', hasta: sumarDias(desde, 15) } : null)}
      />
      {valor ? (
        <>
          <OpcionesEnTarjetas
            etiqueta="Cuánto dura el periodo gratuito"
            columnas="grid-cols-1 sm:grid-cols-3"
            opciones={DURACIONES.map((d) => ({ ...d, detalle: d.valor === 'OTRA' ? 'Tú eliges el día' : `Hasta el ${fechaCorta(terminaLoGratis({ duracion: d.valor, hasta: '' }, desde))}` }))}
            valor={valor.duracion}
            // «Otra fecha» empieza en la que ya se veia: solo se corrige.
            alElegir={(duracion) => alCambiar({ duracion, hasta: termina || sumarDias(desde, 15) })}
          />
          {valor.duracion === 'OTRA' ? (
            <Campo etiqueta="Gratis hasta el" className="sm:max-w-60">
              <Entrada type="date" value={valor.hasta} min={sumarDias(desde, 1)} onChange={(e) => alCambiar({ ...valor, hasta: e.target.value })} required />
            </Campo>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
