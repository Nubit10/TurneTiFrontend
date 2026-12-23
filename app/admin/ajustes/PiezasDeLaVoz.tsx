'use client'

/**
 * Los apartados de Ajustes → Sonido y voz (SPEC-59): el tipo de aviso, la voz y
 * el texto del anuncio; el de los consultorios va en `ConsultoriosDelAnuncio`.
 * Solo pintan y avisan cuando un cambio se debe OIR (`alOir`); las reglas viven
 * en `lib/voz/`, guarda `ParteSonido` y lo que suena se ve en
 * `VistaPreviaDelAnuncio`.
 */
import { BellRinging, GenderFemale, GenderMale, Minus, Plus, SpeakerSlash, SpeakerSimpleHigh, UserSound } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import { Slider } from '@/components/ui/slider'
import { cn } from '@/lib/ui'
import { VELOCIDAD_MAXIMA, VELOCIDAD_MINIMA, vozQueSuena, type AjustesDeVoz, type PiezaDeVoz, type VozParaElegir } from '@/lib/voz/backend'
import { NOMBRE_DE_LO_QUE_SUENA, decimasEntre, suenaLaCampana, suenaLaVoz, velocidadAjustada, velocidadEnNumero, type QueSuena } from '@/lib/voz/que-suena'
import { ListaOrdenable } from './ListaOrdenable'
import { OpcionesDeAjuste } from './OpcionesDeAjuste'
import { BloqueDeApartado, NotaDeApartado } from './PanelPorApartados'

type CambiarVoz = (cambios: Partial<AjustesDeVoz>) => void

const porciento = (valor: number) => `${Math.round(valor * 100)} %`

/** Un deslizador con su nombre a la izquierda y su valor a la derecha. */
export function Deslizador({ etiqueta, valorDicho, ...deslizador }: { etiqueta: string; valorDicho: string } & Omit<React.ComponentProps<typeof Slider>, 'aria-label'>) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-sm font-medium text-tinta">{etiqueta}</span>
        <span className="text-[13px] tabular-nums text-tinta-suave">{valorDicho}</span>
      </div>
      <Slider {...deslizador} aria-label={etiqueta} />
    </div>
  )
}

// --- Tipo de aviso -----------------------------------------------------------------

interface TipoDeAvisoProps {
  eleccion: QueSuena
  alElegir: (eleccion: QueSuena) => void
  volumenDeLaCampana: number
  alCambiarCampana: (volumen: number) => void
  volumenDeLaVoz: number
  alCambiarVoz: (volumen: number) => void
  /** Al soltar un volumen: que se oiga eso. */
  alOir: (que: 'campana' | 'voz') => void
}

export function ApartadoTipoDeAviso({ eleccion, alElegir, volumenDeLaCampana, alCambiarCampana, volumenDeLaVoz, alCambiarVoz, alOir }: TipoDeAvisoProps) {
  const conCampana = suenaLaCampana(eleccion)
  const conVoz = suenaLaVoz(eleccion)
  return (
    <>
      <BloqueDeApartado titulo="¿Cómo se avisa cuando llaman a un paciente?" detalle="Se aplica a todos los televisores.">
        <OpcionesDeAjuste
          etiqueta="Tipo de aviso"
          elegida={eleccion}
          alElegir={alElegir}
          opciones={[
            { id: 'campana-y-voz', titulo: NOMBRE_DE_LO_QUE_SUENA['campana-y-voz'], detalle: 'Suena y anuncia', icono: SpeakerSimpleHigh },
            { id: 'voz', titulo: NOMBRE_DE_LO_QUE_SUENA.voz, detalle: 'Anuncia al paciente', icono: UserSound },
            { id: 'campana', titulo: NOMBRE_DE_LO_QUE_SUENA.campana, detalle: 'Suena sin anunciar', icono: BellRinging },
            { id: 'nada', titulo: NOMBRE_DE_LO_QUE_SUENA.nada, detalle: 'Solo se ve en pantalla', icono: SpeakerSlash },
          ]}
        />
      </BloqueDeApartado>
      {conCampana || conVoz ? (
        <BloqueDeApartado titulo="Volumen">
          <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {conCampana ? (
              <Deslizador etiqueta="Campana" valorDicho={porciento(volumenDeLaCampana)} min={0} max={100} paso={5} valor={Math.round(volumenDeLaCampana * 100)} alCambiar={(valor) => alCambiarCampana(valor / 100)} alSoltar={() => alOir('campana')} />
            ) : null}
            {conVoz ? (
              <Deslizador etiqueta="Voz" valorDicho={porciento(volumenDeLaVoz)} min={0} max={100} paso={5} valor={Math.round(volumenDeLaVoz * 100)} alCambiar={(valor) => alCambiarVoz(valor / 100)} alSoltar={() => alOir('voz')} />
            ) : null}
          </div>
        </BloqueDeApartado>
      ) : null}
    </>
  )
}

/** En los apartados de la voz, cuando esta desactivada. */
export function NotaSinVoz({ alEncender }: { alEncender: () => void }) {
  return (
    <NotaDeApartado
      className="mb-5"
      accion={
        <Button type="button" size="sm" variant="secondary" onClick={alEncender}>
          Activar la voz
        </Button>
      }
    >
      La voz está desactivada: estos cambios no se oirán.
    </NotaDeApartado>
  )
}

// --- Voz ---------------------------------------------------------------------------

interface ApartadoVozProps {
  ajustes: AjustesDeVoz
  /** Las del servidor (SPEC-64); sin ellas, solo voz femenina o masculina. */
  voces: VozParaElegir[]
  cambiar: CambiarVoz
  /** `ms`: lo que se espera antes, por si sigue cambiando. */
  alOir: (ms?: number) => void
}

/** Entre toques seguidos de − y +, para que suene solo el ultimo. */
const MS_ENTRE_TOQUES = 500
const DECIMAS = decimasEntre(VELOCIDAD_MINIMA, VELOCIDAD_MAXIMA)
/** El boton de la barra mide 18 px: su centro no llega a los bordes. */
const lugarEnLaBarra = (velocidad: number) => {
  const fraccion = (velocidad - VELOCIDAD_MINIMA) / (VELOCIDAD_MAXIMA - VELOCIDAD_MINIMA)
  return `calc(${fraccion * 100}% + ${9 - fraccion * 18}px)`
}

/** La velocidad con su numero (SPEC-64): la barra, − y + por centesimas, y cada decima a un toque. */
function VelocidadDeLaVoz({ velocidad, alCambiar, alOir }: { velocidad: number; alCambiar: (velocidad: number) => void; alOir: (ms?: number) => void }) {
  const poner = (nueva: number, ms?: number) => {
    alCambiar(velocidadAjustada(nueva, VELOCIDAD_MINIMA, VELOCIDAD_MAXIMA))
    alOir(ms)
  }
  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm font-medium text-tinta">Velocidad</span>
        <div className="flex items-center gap-1.5">
          <Button type="button" size="sm" variant="secondary" aria-label="Bajar la velocidad" disabled={velocidad <= VELOCIDAD_MINIMA} onClick={() => poner(velocidad - 0.01, MS_ENTRE_TOQUES)}>
            <Minus size={16} aria-hidden />
          </Button>
          <output aria-live="polite" className="w-14 text-center text-lg font-semibold tabular-nums text-tinta">
            {velocidadEnNumero(velocidad)}
          </output>
          <Button type="button" size="sm" variant="secondary" aria-label="Subir la velocidad" disabled={velocidad >= VELOCIDAD_MAXIMA} onClick={() => poner(velocidad + 0.01, MS_ENTRE_TOQUES)}>
            <Plus size={16} aria-hidden />
          </Button>
        </div>
      </div>
      <Slider aria-label="Velocidad" min={VELOCIDAD_MINIMA} max={VELOCIDAD_MAXIMA} paso={0.01} valor={velocidad} alCambiar={(nueva) => alCambiar(velocidadAjustada(nueva, VELOCIDAD_MINIMA, VELOCIDAD_MAXIMA))} alSoltar={() => alOir()} />
      <div className="relative h-8">
        {DECIMAS.map((decima) => (
          <button
            key={decima}
            type="button"
            aria-label={`Velocidad ${velocidadEnNumero(decima)}`}
            aria-pressed={velocidad === decima}
            onClick={() => poner(decima)}
            style={{ left: lugarEnLaBarra(decima) }}
            className={cn(
              'absolute top-0 -translate-x-1/2 rounded-md px-1 py-1.5 text-xs tabular-nums outline-none hover:text-brand-700 focus-visible:ring-2 focus-visible:ring-brand-500',
              velocidad === decima ? 'font-semibold text-brand-700' : 'text-tinta-suave',
            )}
          >
            {decima.toFixed(1).replace('.', ',')}
          </button>
        ))}
      </div>
    </div>
  )
}

export function ApartadoVoz({ ajustes, voces, cambiar, alOir }: ApartadoVozProps) {
  return (
    <>
      <BloqueDeApartado titulo="¿Qué voz anuncia los turnos?" detalle={voces.length ? 'Son voces generadas por computador. Elige una para oírla.' : undefined}>
        {voces.length ? (
          <OpcionesDeAjuste
            etiqueta="Voz que anuncia los turnos"
            elegida={vozQueSuena(ajustes, voces)?.id ?? ''}
            alElegir={(id) => {
              const voz = voces.find((v) => v.id === id)
              if (!voz) return
              cambiar({ vozElegida: voz.id, genero: voz.genero })
              alOir()
            }}
            opciones={voces.map((voz) => ({ id: voz.id, titulo: voz.nombre, detalle: voz.detalle, icono: voz.genero === 'mujer' ? GenderFemale : GenderMale }))}
          />
        ) : (
          <OpcionesDeAjuste
            etiqueta="Tipo de voz"
            elegida={ajustes.genero}
            alElegir={(genero) => {
              cambiar({ genero })
              alOir()
            }}
            opciones={[
              { id: 'mujer', titulo: 'Voz femenina', icono: GenderFemale },
              { id: 'hombre', titulo: 'Voz masculina', icono: GenderMale },
            ]}
          />
        )}
      </BloqueDeApartado>
      <BloqueDeApartado titulo="¿A qué velocidad habla?" detalle="1,00 es la normal: con menos habla más lento y con más, más rápido. En una sala con ruido se entiende mejor más lento.">
        <VelocidadDeLaVoz velocidad={ajustes.velocidad} alCambiar={(velocidad) => cambiar({ velocidad })} alOir={alOir} />
      </BloqueDeApartado>
    </>
  )
}

// --- Texto del anuncio ---------------------------------------------------------------

export const NOMBRE_DEL_DATO_DICHO: Record<PiezaDeVoz, string> = {
  nombre: 'Nombre del paciente',
  consultorio: 'Consultorio',
  servicio: 'Servicio',
  medico: 'Médico',
  programa: 'Programa',
  especialidad: 'Especialidad',
}
const DETALLE_DE_LA_PIEZA: Partial<Record<PiezaDeVoz, string>> = {
  nombre: 'A quién llaman',
  consultorio: 'A dónde debe ir',
  servicio: 'Área que lo atiende',
  medico: 'Quién lo atiende',
  programa: 'Si el médico tiene varios, se dice el servicio',
  especialidad: 'Si el médico tiene varias, se dice el servicio',
}

interface TextoDelAnuncioProps {
  ajustes: AjustesDeVoz
  opciones: PiezaDeVoz[]
  cambiar: CambiarVoz
  alOir: () => void
  /** El dato bajo el mouse o con el foco: la vista previa resalta sus palabras. */
  alSenalar: (dato: PiezaDeVoz | null) => void
}

export function ApartadoTextoDelAnuncio({ ajustes, opciones, cambiar, alOir, alSenalar }: TextoDelAnuncioProps) {
  return (
    <>
      <BloqueDeApartado titulo="¿Qué dice la voz al llamar a un paciente?" detalle="Es lo que se oye en el televisor, en este orden.">
        <ListaOrdenable
          opciones={opciones.map((id) => ({ id, nombre: NOMBRE_DEL_DATO_DICHO[id], detalle: DETALLE_DE_LA_PIEZA[id] }))}
          elegidos={ajustes.piezas}
          minimo={1}
          alSenalar={alSenalar}
          alCambiar={(piezas) => {
            cambiar({ piezas })
            alOir()
          }}
        />
      </BloqueDeApartado>
      {ajustes.piezas.includes('nombre') ? (
        <BloqueDeApartado titulo="¿Cómo se dice el nombre del paciente?">
          <OpcionesDeAjuste
            etiqueta="Cómo se dice el nombre del paciente"
            elegida={ajustes.formatoNombre}
            alElegir={(formatoNombre) => {
              cambiar({ formatoNombre })
              alOir()
            }}
            opciones={[
              { id: 'corto', titulo: 'Nombre y apellido', detalle: 'El primero de cada uno' },
              { id: 'completo', titulo: 'Nombre completo', detalle: 'Todos sus nombres y apellidos' },
            ]}
          />
        </BloqueDeApartado>
      ) : null}
    </>
  )
}
