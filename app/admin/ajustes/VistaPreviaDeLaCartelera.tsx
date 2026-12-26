'use client'

/**
 * El televisor dentro de Ajustes → Cartelera (SPEC-59): la MISMA cartelera de la
 * sala, en pequeño (ver `TelevisorEnPequeno`), con lo que se esta editando y
 * turnos inventados. No pide ni guarda nada.
 */
import { useMemo, useState } from 'react'
import { CarteleraAEscala, MarcoDelTelevisor } from '@/app/pantalla/TelevisorEnPequeno'
import type { AjustesDeCartelera } from '@/lib/cartelera/backend'
import { casillasDeEjemplo } from '@/lib/turnos/casillas-de-ejemplo'
import { CONFIGURACION_INICIAL } from '@/lib/turnos/configuracion-inicial'
import type { Resaltes } from '@/lib/turnos/pantalla-tv'
import { Segmentos } from './OpcionesDeAjuste'

const CANTIDADES = ['2', '5', '10'] as const

export default function VistaPreviaDeLaCartelera({ cartelera }: { cartelera: Pick<AjustesDeCartelera, 'columnas' | 'abreviaturas' | 'fondo'> }) {
  const [cantidad, setCantidad] = useState<(typeof CANTIDADES)[number]>('5')
  const { columnas, abreviaturas, fondo } = cartelera

  const configuracion = useMemo(
    () => ({ ...CONFIGURACION_INICIAL, columnasCartelera: columnas, abreviaturas, fondoPantalla: fondo }),
    [columnas, abreviaturas, fondo],
  )
  const casillas = useMemo(() => casillasDeEjemplo(Number(cantidad), false, false), [cantidad])
  const resaltes = useMemo<Resaltes>(() => {
    const ultimo = casillas.at(-1)?.moduloId ?? null
    const suya = new Set(ultimo ? [ultimo] : [])
    return { ultimo, contador: 1, resaltados: suya, nuevos: suya }
  }, [casillas])

  return (
    <div className="lg:sticky lg:top-6">
      <h3 className="mb-3 text-[15px] font-semibold tracking-[-0.01em] text-tinta">Vista previa</h3>

      <MarcoDelTelevisor etiqueta={`El televisor con ${cantidad} turnos de ejemplo`}>
        {(ancho) => (
          <div className="absolute inset-0">
            <CarteleraAEscala ancho={ancho} casillas={casillas} configuracion={configuracion} resaltes={resaltes} hora="8:30 a. m." conexion="en-vivo" mensajeSinLlamados="" />
          </div>
        )}
      </MarcoDelTelevisor>

      <div className="mt-3 flex min-h-9 flex-wrap items-center justify-between gap-2 text-xs text-tinta-suave">
        <span>Datos de ejemplo. Los televisores cambian al guardar.</span>
        <span className="flex items-center gap-2">
          <Segmentos etiqueta="Cuántos turnos de ejemplo" elegida={cantidad} alElegir={setCantidad} opciones={CANTIDADES.map((id) => ({ id, titulo: id, etiqueta: `${id} turnos` }))} />
          turnos
        </span>
      </div>
    </div>
  )
}
