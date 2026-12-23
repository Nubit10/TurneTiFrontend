'use client'

/**
 * El televisor dentro de Ajustes → Cartelera (SPEC-59), con lo que se esta
 * editando y turnos inventados. No pide ni guarda nada. Dos vistas:
 *
 * - "Un turno": de cerca, para LEER los datos y verlos entrar y moverse.
 * - "Pantalla completa": la MISMA cartelera de la sala, en pequeño. Se mide en
 *   `vmin` de la ventana, asi que se dibuja en un lienzo 16:9 tan alto como el
 *   lado corto de la ventana (100 vmin) y se encoge entero con `transform`.
 *
 * Cada apartado abre en la que le sirve; quien configura puede cambiarla.
 */
import { useEffect, useMemo, useState } from 'react'
import Cartelera from '@/app/pantalla/Cartelera'
import { useEspacioMedido } from '@/app/pantalla/useDistribucion'
import type { AjustesDeCartelera } from '@/lib/cartelera/backend'
import type { DatoQueSeAbrevia } from '@/lib/cartelera/datos-de-la-tarjeta'
import { casillasDeEjemplo } from '@/lib/turnos/casillas-de-ejemplo'
import { columnasActivas, type CampoCartelera } from '@/lib/turnos/columnas-cartelera'
import { CONFIGURACION_INICIAL } from '@/lib/turnos/configuracion-inicial'
import { conNombresDePantalla } from '@/lib/turnos/nombre-consultorio'
import type { Resaltes } from '@/lib/turnos/pantalla-tv'
import { cn } from '@/lib/ui'
import { Segmentos } from './OpcionesDeAjuste'
import { TurnoDeCerca } from './TurnoDeCerca'
import movimiento from './movimiento.module.css'

const CANTIDADES = ['2', '5', '10'] as const
/** Si el negocio aun no tiene programas o especialidades. */
const ESPECIALIDADES_DE_EJEMPLO = ['Medicina general', 'Pediatría']
const PROGRAMAS_DE_EJEMPLO = ['Crónicos', 'Control prenatal']

export type VistaDelTelevisor = 'turno' | 'pantalla'

/** El lado corto de la ventana, en pixeles: 100 vmin. */
function useLadoCorto(): number {
  const [lado, setLado] = useState(0)
  useEffect(() => {
    const medir = () => setLado(Math.min(window.innerWidth, window.innerHeight))
    medir()
    window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
  }, [])
  return lado
}

interface VistaPreviaProps {
  diseno: Pick<AjustesDeCartelera, 'columnas' | 'abreviaturas' | 'fondo'>
  /** Los del negocio, para ver sus propios nombres. */
  programas: readonly string[]
  especialidades: readonly string[]
  vista: VistaDelTelevisor
  alCambiarVista: (vista: VistaDelTelevisor) => void
  /** La parte del turno que se señala. */
  realce: CampoCartelera | null
  /** El nombre que se esta abreviando: el turno de ejemplo lo muestra. */
  enEdicion: { dato: DatoQueSeAbrevia; nombre: string } | null
}

export default function VistaPreviaDeLaCartelera({ diseno, programas, especialidades, vista, alCambiarVista, realce, enEdicion }: VistaPreviaProps) {
  const [cantidad, setCantidad] = useState<(typeof CANTIDADES)[number]>('5')
  const [caja, medirCaja] = useEspacioMedido()
  const alto = useLadoCorto()
  const ancho = Math.round((alto * 16) / 9)
  const activas = useMemo(() => columnasActivas(diseno.columnas), [diseno.columnas])

  const configuracion = useMemo(
    () => ({ ...CONFIGURACION_INICIAL, columnasCartelera: diseno.columnas, abreviaturas: diseno.abreviaturas, fondoPantalla: diseno.fondo }),
    [diseno.columnas, diseno.abreviaturas, diseno.fondo],
  )
  const casillas = useMemo(() => {
    const deEspecialidad = especialidades.length ? especialidades : ESPECIALIDADES_DE_EJEMPLO
    const deProgramas = programas.length ? programas : PROGRAMAS_DE_EJEMPLO
    return casillasDeEjemplo(Number(cantidad), false, false).map((casilla, i) => ({
      ...casilla,
      especialidad: deEspecialidad[i % deEspecialidad.length],
      programa: deProgramas[i % deProgramas.length],
    }))
  }, [cantidad, especialidades, programas])
  const resaltes = useMemo<Resaltes>(() => {
    const ultimo = casillas.at(-1)?.moduloId ?? null
    const suya = new Set(ultimo ? [ultimo] : [])
    return { ultimo, contador: 1, resaltados: suya, nuevos: suya }
  }, [casillas])
  const deCerca = {
    // Como la cartelera: el lugar con el nombre que ve el paciente.
    ...conNombresDePantalla(casillas, 'cartelera')[0],
    ...(enEdicion?.dato === 'programa' ? { programa: enEdicion.nombre } : null),
    ...(enEdicion?.dato === 'especialidadMedico' ? { especialidad: enEdicion.nombre } : null),
  }

  return (
    <div className="lg:sticky lg:top-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-tinta">Vista previa</h3>
        <Segmentos
          etiqueta="Qué ver del televisor"
          elegida={vista}
          alElegir={alCambiarVista}
          opciones={[
            { id: 'turno', titulo: 'Un turno' },
            { id: 'pantalla', titulo: 'Pantalla completa' },
          ]}
        />
      </div>

      <div role="img" aria-label={vista === 'turno' ? 'Un turno de ejemplo en el televisor' : `El televisor con ${cantidad} turnos de ejemplo`} className="rounded-xl bg-slate-900 p-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.18)]">
        <div ref={medirCaja} aria-hidden className="relative aspect-video w-full overflow-hidden rounded-lg bg-[#EAF2FC]" style={{ containerType: 'inline-size' }}>
          {vista === 'turno' ? (
            <div className={cn('absolute inset-0', movimiento.acercar)}>
              <TurnoDeCerca casilla={deCerca} columnas={activas} abreviaturas={diseno.abreviaturas} realce={realce} />
            </div>
          ) : alto > 0 && caja.ancho > 0 ? (
            <div className={cn('absolute inset-0', movimiento.alejar)}>
              <div className="pointer-events-none absolute left-0 top-0 select-none" style={{ width: ancho, height: alto, transform: `scale(${caja.ancho / ancho})`, transformOrigin: 'left top' }}>
                <Cartelera
                  enMiniatura
                  casillas={casillas}
                  configuracion={configuracion}
                  resaltes={resaltes}
                  hora="8:30 a. m."
                  conexion="en-vivo"
                  mensajeSinLlamados=""
                  controles={null}
                />
              </div>
            </div>
          ) : null}
        </div>
      </div>
      <div aria-hidden className="mx-auto h-3 w-16 bg-gradient-to-b from-slate-800 to-slate-500" style={{ clipPath: 'polygon(18% 0, 82% 0, 100% 100%, 0 100%)' }} />

      <div className="mt-3 flex min-h-9 flex-wrap items-center justify-between gap-2 text-xs text-tinta-suave">
        <span>Datos de ejemplo. Los televisores cambian al guardar.</span>
        {vista === 'pantalla' ? (
          <span className="flex items-center gap-2">
            <Segmentos etiqueta="Cuántos turnos de ejemplo" elegida={cantidad} alElegir={setCantidad} opciones={CANTIDADES.map((id) => ({ id, titulo: id, etiqueta: `${id} turnos` }))} />
            turnos
          </span>
        ) : null}
      </div>
    </div>
  )
}
