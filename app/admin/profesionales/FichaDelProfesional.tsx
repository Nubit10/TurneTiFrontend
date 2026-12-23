'use client'

/**
 * La ficha de un profesional en pasos cortos (SPEC-07 T-07.10): sus datos,
 * donde y cuando atiende, y sus programas y especialidades. Todo junto en una
 * sola pantalla se probo y se veia pesado (dueño, 21-dic-2026).
 *
 * Lo que depende de otra respuesta sale solo cuando aplica: "Consultorio fijo"
 * con un consultorio elegido y "Siempre día completo" con esa jornada.
 */

import { useId } from 'react'
import { Clock, MoonStars, Sun } from '@phosphor-icons/react/dist/ssr'
import type { Icon } from '@phosphor-icons/react'
import { Campo, Entrada, InterruptorConAyuda, Seleccion } from '@/components/admin/Campos'
import { ROTULO_DE_CAMPO } from '@/components/ui/estilos'
import { PasosDeVentana } from '@/components/ui/PasosDeVentana'
import { fijoAlElegirConsultorio } from '@/lib/turnos/consultorio-fijo'
import { ETIQUETA_CORTA_JORNADA } from '@/lib/turnos/tiempo'
import type { Jornada, Modulo, Profesional, Servicio } from '@/lib/turnos/types'
import { cn } from '@/lib/utils'
import type { PropsDeLasCasillas } from './CasillasDelCatalogo'
import EspecialidadesDelMedico from './EspecialidadesDelMedico'
import GrupoDeLaFicha from './GrupoDeLaFicha'
import ProgramasDelMedico from './ProgramasDelMedico'

export type FormularioDoctor = {
  nombre: string
  servicioId: string
  jornada: Jornada
  moduloId: string
  consultorioFijo: boolean
  jornadaFija: boolean
  activo: boolean
}

/** La ficha guardada, como la muestra el formulario. */
export function formularioDe(profesional: Profesional): FormularioDoctor {
  const jornadaFija = profesional.jornadaFija === true
  return {
    nombre: profesional.nombre,
    servicioId: profesional.servicioId,
    // "Siempre día completo" manda sobre la jornada guardada.
    jornada: jornadaFija ? 'COMPLETA' : profesional.jornada,
    moduloId: profesional.moduloId ?? '',
    consultorioFijo: profesional.consultorioFijo === true,
    jornadaFija,
    activo: profesional.activo,
  }
}

const JORNADAS: { jornada: Jornada; icono: Icon }[] = [
  { jornada: 'MANANA', icono: Sun },
  { jornada: 'TARDE', icono: MoonStars },
  { jornada: 'COMPLETA', icono: Clock },
]

export const PASO_DE_LOS_DATOS = 1
export const PASO_DEL_CONSULTORIO = 2
export const PASO_DEL_CATALOGO = 3

/** Los pasos de la ficha: el del catalogo, solo si su servicio tiene algo que ofrecer. */
export function pasosDeLaFicha(hayCatalogo: boolean): string[] {
  return ['Datos', 'Consultorio y jornada', ...(hayCatalogo ? ['Programas y especialidades'] : [])]
}

interface Props {
  id: string
  /** `null`: profesional nuevo. */
  editando: Profesional | null
  pasos: string[]
  /** Empieza en 1. */
  paso: number
  onPaso: (paso: number) => void
  formulario: FormularioDoctor
  servicios: Servicio[]
  /** Consultorios que se le pueden poner en el servicio elegido. */
  consultorios: Modulo[]
  programas: PropsDeLasCasillas
  especialidades: PropsDeLasCasillas
  onChange: (cambio: Partial<FormularioDoctor>) => void
  onSubmit: () => void
}

export default function FichaDelProfesional({
  id,
  editando,
  pasos,
  paso,
  onPaso,
  formulario,
  servicios,
  consultorios,
  programas,
  especialidades,
  onChange,
  onSubmit,
}: Props) {
  return (
    <form
      id={id}
      onSubmit={(evento) => {
        evento.preventDefault()
        onSubmit()
      }}
      // Los campos obligatorios estan en "Datos": si falta uno, se vuelve ahi.
      onInvalidCapture={() => onPaso(PASO_DE_LOS_DATOS)}
      className="space-y-6"
    >
      <PasosDeVentana
        pasos={pasos}
        actual={paso}
        // Al que aun no existe no se le pueden guardar programas: a ese paso se llega al crearlo.
        alElegir={(elegido) => (editando || elegido < PASO_DEL_CATALOGO ? onPaso(elegido) : undefined)}
      />

      {/* Alto parejo: la ventana no salta al pasar de un paso a otro. */}
      <div className="sm:min-h-[21rem]">
        <div hidden={paso !== PASO_DE_LOS_DATOS}>
          <GrupoDeLaFicha titulo="Datos del profesional" descripcion="Quién es y en qué servicio atiende.">
            <Campo etiqueta="Nombre completo">
              <Entrada
                value={formulario.nombre}
                onChange={(e) => onChange({ nombre: e.target.value })}
                placeholder="Por ejemplo, María Gómez"
                required
                minLength={3}
                autoComplete="off"
              />
            </Campo>
            <Campo etiqueta="Servicio">
              <Seleccion
                value={formulario.servicioId}
                // Al cambiar de servicio, el consultorio anterior puede no
                // pertenecerle: se limpia en vez de dejar una pareja invalida.
                onChange={(e) => onChange({ servicioId: e.target.value, moduloId: '', consultorioFijo: false })}
                required
              >
                {servicios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))}
              </Seleccion>
            </Campo>
            {editando ? (
              <InterruptorConAyuda
                titulo={formulario.activo ? 'Profesional activo' : 'Profesional inactivo'}
                ayuda={formulario.activo ? 'Se le pueden agendar citas.' : 'No se le pueden agendar citas. Su historial se conserva.'}
                activo={formulario.activo}
                onChange={(valor) => onChange({ activo: valor })}
                etiqueta={`Activar ${formulario.nombre}`}
              />
            ) : null}
          </GrupoDeLaFicha>
        </div>

        <div hidden={paso !== PASO_DEL_CONSULTORIO}>
          <GrupoDeLaFicha titulo="Consultorio y jornada" descripcion="Dónde atiende y en qué parte del día.">
            <Campo etiqueta="Consultorio (opcional)">
              <Seleccion
                value={formulario.moduloId}
                // Cambiarlo a mano es corregir al reporte: queda fijo por defecto
                // (ver `fijoAlElegirConsultorio`); se puede desmarcar abajo.
                onChange={(e) =>
                  onChange({
                    moduloId: e.target.value,
                    consultorioFijo: fijoAlElegirConsultorio({
                      elegido: e.target.value,
                      original: editando?.moduloId ?? null,
                      fijoOriginal: editando?.consultorioFijo === true,
                    }),
                  })
                }
              >
                <option value="">Sin asignar</option>
                {consultorios.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre}
                  </option>
                ))}
              </Seleccion>
            </Campo>
            {editando?.consultorioDelDia?.temporal ? (
              <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
                Hoy atiende en {editando.consultorioDelDia.nombre}, un consultorio temporal{hastaElDia(editando.consultorioDelDia.hasta)}. El de esta ficha vuelve a mandar cuando
                termine; para quitarlo antes, hazlo en Citas, en la tarjeta del médico.
              </p>
            ) : null}
            {formulario.moduloId ? (
              <InterruptorConAyuda
                titulo="Consultorio fijo"
                ayuda="Al cargar la agenda no se le cambia el consultorio."
                activo={formulario.consultorioFijo}
                etiqueta="Consultorio fijo"
                onChange={(valor) => onChange({ consultorioFijo: valor })}
              />
            ) : null}
            <JornadaHabitual
              elegida={formulario.jornada}
              onElegir={(jornada) => onChange({ jornada, jornadaFija: jornada === 'COMPLETA' && formulario.jornadaFija })}
            />
            {formulario.jornada === 'COMPLETA' ? (
              <InterruptorConAyuda
                titulo="Siempre día completo"
                ayuda="Al cargar la agenda no se le cambia la jornada."
                activo={formulario.jornadaFija}
                etiqueta="Siempre día completo"
                onChange={(valor) => onChange({ jornadaFija: valor })}
              />
            ) : null}
          </GrupoDeLaFicha>
        </div>

        {editando && paso === PASO_DEL_CATALOGO ? (
          <GrupoDeLaFicha
            titulo="Programas y especialidades"
            descripcion="Opcional. Marca lo que atiende este profesional."
          >
            {/* Lado a lado; si su servicio solo tiene uno de los dos, ocupa todo el ancho. */}
            <div className="grid gap-4 sm:grid-cols-2 sm:[&>:only-child]:col-span-2">
              <ProgramasDelMedico {...programas} />
              <EspecialidadesDelMedico {...especialidades} />
            </div>
          </GrupoDeLaFicha>
        ) : null}
      </div>
    </form>
  )
}

/** " hasta el 24/12"; sin fecha, nada. */
const hastaElDia = (hasta: string | null) => (hasta ? ` hasta el ${hasta.slice(8, 10)}/${hasta.slice(5, 7)}` : '')

function JornadaHabitual({ elegida, onElegir }: { elegida: Jornada; onElegir: (jornada: Jornada) => void }) {
  const grupo = useId()
  return (
    <fieldset>
      <legend className={ROTULO_DE_CAMPO}>Jornada habitual</legend>
      <div className="grid grid-cols-3 gap-2">
        {JORNADAS.map(({ jornada, icono: Icono }) => {
          const marcada = jornada === elegida
          return (
            <label
              key={jornada}
              className={cn(
                'relative flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-center text-sm font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 has-[:focus-visible]:ring-offset-2',
                marcada ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50',
              )}
            >
              <input type="radio" name={grupo} value={jornada} checked={marcada} onChange={() => onElegir(jornada)} className="sr-only" />
              <Icono size={16} weight={marcada ? 'fill' : 'regular'} aria-hidden="true" className="shrink-0" />
              {ETIQUETA_CORTA_JORNADA[jornada]}
            </label>
          )
        })}
      </div>
      {elegida === 'COMPLETA' ? null : (
        <p className="mt-1.5 text-xs leading-5 text-slate-500">En un día sin citas, solo se le puede agendar en esta jornada.</p>
      )}
    </fieldset>
  )
}
