'use client'

/**
 * Los controles de la Simulacion (SPEC-62): la sala, el ritmo, a quien se llama y
 * que suena. Todos valen en el acto, sin detenerla.
 */
import { Segmentos } from '@/app/admin/ajustes/OpcionesDeAjuste'
import { Deslizador } from '@/app/admin/ajustes/PiezasDeLaVoz'
import { BloqueDeApartado } from '@/app/admin/ajustes/PanelPorApartados'
import { Interruptor } from '@/components/admin/Campos'
import { A_LA_VEZ, SEGUNDOS, type AjustesDeLaSimulacion } from '@/lib/simulacion/escenarios'
import { MAXIMO_DE_CONSULTORIOS, MAXIMO_DE_VENTANILLAS, type DatosDelNegocio } from '@/lib/simulacion/sala'
import { NOMBRE_DE_LO_QUE_SUENA, type QueSuena } from '@/lib/voz/que-suena'

export type Origen = 'inventados' | 'mios'

const VENTANILLAS = Array.from({ length: MAXIMO_DE_VENTANILLAS + 1 }, (_, n) => n)
const SONIDOS: readonly QueSuena[] = ['campana-y-voz', 'voz', 'campana', 'nada']

const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

interface ControlesProps {
  ajustes: AjustesDeLaSimulacion
  alCambiar: (cambios: Partial<AjustesDeLaSimulacion>) => void
  origen: Origen
  alElegirOrigen: (origen: Origen) => void
  /** Lo del negocio; `null` mientras se lee. */
  datos: DatosDelNegocio | null
  fallo: string | null
  nombresLargos: boolean
  alCambiarNombres: (largos: boolean) => void
  queSuena: QueSuena
  alElegirSonido: (queSuena: QueSuena) => void
}

export function ControlesDeLaSimulacion({ ajustes, alCambiar, origen, alElegirOrigen, datos, fallo, nombresLargos, alCambiarNombres, queSuena, alElegirSonido }: ControlesProps) {
  return (
    <div>
      <BloqueDeApartado titulo="La sala">
        <Deslizador
          etiqueta="Consultorios en la pantalla"
          valorDicho={String(ajustes.consultorios)}
          min={1}
          max={MAXIMO_DE_CONSULTORIOS}
          valor={ajustes.consultorios}
          alCambiar={(consultorios) => alCambiar({ consultorios })}
        />
        <Numeros titulo="Ventanillas de admisión" opciones={VENTANILLAS} elegido={ajustes.ventanillas} alElegir={(ventanillas) => alCambiar({ ventanillas })} />
      </BloqueDeApartado>

      <BloqueDeApartado titulo="El ritmo" detalle="En segundos. Puedes cambiarlo mientras corre.">
        <Numeros titulo="Un llamado cada" unidad="segundos" opciones={SEGUNDOS} elegido={ajustes.segundosEntreLlamados} alElegir={(segundosEntreLlamados) => alCambiar({ segundosEntreLlamados })} />
        <Numeros titulo="Llega un paciente cada" unidad="segundos" opciones={SEGUNDOS} elegido={ajustes.segundosEntreLlegadas} alElegir={(segundosEntreLlegadas) => alCambiar({ segundosEntreLlegadas })} />
        <Numeros titulo="Llamados a la vez" opciones={A_LA_VEZ} elegido={ajustes.llamadosALaVez} alElegir={(llamadosALaVez) => alCambiar({ llamadosALaVez })} />
        <Encendido
          titulo="Repetir a quien no llega"
          ayuda="Uno de cada cinco llamados repite el último."
          activo={ajustes.repetirAlQueNoLlega}
          alCambiar={(repetirAlQueNoLlega) => alCambiar({ repetirAlQueNoLlega })}
        />
      </BloqueDeApartado>

      <BloqueDeApartado titulo="Los datos">
        <Segmentos
          etiqueta="Qué datos usar"
          opciones={[
            { id: 'inventados', titulo: 'Inventados' },
            { id: 'mios', titulo: 'Los de mi negocio' },
          ]}
          elegida={origen}
          alElegir={alElegirOrigen}
        />
        {origen === 'mios' ? (
          <p role="status" className="mt-3 text-[13px] leading-5 text-tinta-suave">
            {fallo
              ? `No se pudieron leer tus datos. ${fallo} Mientras tanto se usan inventados.`
              : datos
                ? `Tienes ${cuantos(datos.consultorios.length, 'consultorio', 'consultorios')}, ${cuantos(datos.ventanillas.length, 'ventanilla', 'ventanillas')} y ${cuantos(datos.personas.length, 'paciente', 'pacientes')} con cita hoy. Si pides más, se completa con inventados.`
                : 'Leyendo tus datos…'}
          </p>
        ) : (
          <Encendido titulo="Nombres largos" ayuda="Para ver si caben en la pantalla." activo={nombresLargos} alCambiar={alCambiarNombres} />
        )}
      </BloqueDeApartado>

      <BloqueDeApartado titulo="El sonido" detalle="Empieza con lo que tienes en Ajustes. Cambiarlo aquí no cambia los televisores.">
        <Segmentos
          etiqueta="Qué suena"
          opciones={SONIDOS.map((id) => ({ id, titulo: NOMBRE_DE_LO_QUE_SUENA[id] }))}
          elegida={queSuena}
          alElegir={alElegirSonido}
          className="flex-wrap"
        />
      </BloqueDeApartado>
    </div>
  )
}

interface NumerosProps {
  titulo: string
  /** Para el lector de pantalla: "5 segundos". */
  unidad?: string
  opciones: readonly number[]
  elegido: number
  alElegir: (numero: number) => void
}

function Numeros({ titulo, unidad, opciones, elegido, alElegir }: NumerosProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 [&+&]:mt-3.5">
      <span className="text-sm font-medium text-tinta">{titulo}</span>
      <Segmentos
        etiqueta={titulo}
        opciones={opciones.map((n) => ({ id: String(n), titulo: String(n), etiqueta: unidad ? `${n} ${unidad}` : undefined }))}
        elegida={String(elegido)}
        alElegir={(id) => alElegir(Number(id))}
      />
    </div>
  )
}

function Encendido({ titulo, ayuda, activo, alCambiar }: { titulo: string; ayuda: string; activo: boolean; alCambiar: (activo: boolean) => void }) {
  return (
    <div className="mt-4 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-medium text-tinta">{titulo}</p>
        <p className="text-[13px] leading-5 text-tinta-suave">{ayuda}</p>
      </div>
      <Interruptor activo={activo} onChange={alCambiar} etiqueta={titulo} />
    </div>
  )
}
