'use client'

/**
 * "Sala de espera" de Ajustes (SPEC-27): TODO lo del televisor de la sala en
 * una sola pagina, en tres pestanas:
 *
 * - Cartelera: logo, columnas, abreviaturas y fondo. Columnas, abreviaturas y
 *   fondo los guarda junto el Backend (`PUT /api/settings/board`), asi que van
 *   con UNA barra de guardado que sale solo con cambios. El logo se guarda al
 *   subirlo (`EditorLogo`).
 * - Sonido y voz: sonido encendido y volumen de la campana (`/api/settings`)
 *   y la voz del llamado (`/api/settings/voice`), cada una con su Guardar.
 * - Televisores: los vinculados, sus grupos y el PIN.
 *
 * Una pestana se monta la primera vez que se abre y despues queda montada
 * (oculta): cambiar de pestana no borra lo que se estaba editando.
 */
import { useState } from 'react'
import Link from 'next/link'
import { ArrowSquareOut, MonitorPlay, SpeakerHigh, Television, WarningCircle } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Loader'
import { Slider } from '@/components/ui/slider'
import { toast } from '@/components/ui/toast'
import { PanelDePestana, Pestanas } from '@/components/ui/Pestanas'
import { Campo, Interruptor } from '@/components/admin/Campos'
import { mensajeDeError } from '@/lib/api/cliente'
import { sonarCampana } from '@/lib/turnos/anuncio'
import { problemaDeAbreviaturas, problemaDeColumnas, type Abreviatura, type ColumnaCartelera } from '@/lib/turnos/columnas-cartelera'
import { PARTES_DE_LA_SALA, type ParteDeLaSala } from '@/lib/ajustes/secciones'
import type { AjustesDeCartelera } from '@/lib/cartelera/backend'
import type { AjustesDelNegocio } from '@/lib/ajustes-del-negocio/backend'
import type { ConfiguracionSistema } from '@/lib/turnos/types'
import PantallasClient from '../pantallas/PantallasClient'
import PantallasDemostracionClient from '../pantallas/PantallasDemostracionClient'
import { DESCRIPCION_TELEVISORES } from '../pantallas/compartido'
import EditorColumnas from './EditorColumnas'
import EditorAbreviaturas from './EditorAbreviaturas'
import EditorLogo from './EditorLogo'
import PanelFondoDeLaCartelera, { problemaDelFondo } from './PanelFondoDeLaCartelera'
import TarjetaVozDelLlamado from './TarjetaVozDelLlamado'
import type { ResultadoDeGuardar } from './useAjustesDelNegocio'
import type { ResultadoDeGuardarCartelera } from './useCarteleraDelNegocio'
import { BarraDeGuardado, TarjetaDeAjuste } from './piezas'

export const PESTANAS_DE_LA_SALA = [
  { id: 'cartelera', etiqueta: 'Cartelera', icono: MonitorPlay },
  { id: 'sonido', etiqueta: 'Sonido y voz', icono: SpeakerHigh },
  { id: 'televisores', etiqueta: 'Televisores', icono: Television },
] as const satisfies readonly { id: ParteDeLaSala; etiqueta: string; icono: unknown }[]

type Props = {
  parte: ParteDeLaSala
  alCambiarParte: (parte: ParteDeLaSala) => void
  ajustes: AjustesDelNegocio
  guardarAjustes: (cambios: Partial<ConfiguracionSistema>) => Promise<ResultadoDeGuardar>
  cartelera: AjustesDeCartelera | null
  errorDeCartelera: string | null
  guardarCartelera: (cambios: Partial<Omit<AjustesDeCartelera, 'version'>>) => Promise<ResultadoDeGuardarCartelera>
  /** Relee la cartelera (se borro de la galeria el fondo en uso). */
  recargarCartelera: () => Promise<unknown>
  esDemostracion: boolean
  codigoDelNegocio: string
}

export default function SeccionSala(props: Props) {
  const { parte, alCambiarParte } = props
  /** Las pestanas ya abiertas: quedan montadas para no perder lo editado. */
  const [abiertas, setAbiertas] = useState<ReadonlySet<ParteDeLaSala>>(() => new Set([parte]))
  if (!abiertas.has(parte)) setAbiertas(new Set([...abiertas, parte]))

  return (
    <div>
      <Pestanas idBase="sala" etiqueta="Partes de la sala de espera" pestanas={PESTANAS_DE_LA_SALA} activa={parte} alCambiar={alCambiarParte} />
      {PARTES_DE_LA_SALA.map((id) => (
        <PanelDePestana key={id} idBase="sala" id={id} activa={parte}>
          {!abiertas.has(id) ? null : id === 'cartelera' ? (
            <ParteCartelera
              cartelera={props.cartelera}
              error={props.errorDeCartelera}
              guardar={props.guardarCartelera}
              recargar={props.recargarCartelera}
            />
          ) : id === 'sonido' ? (
            <ParteSonido ajustes={props.ajustes} guardar={props.guardarAjustes} />
          ) : (
            <ParteTelevisores esDemostracion={props.esDemostracion} codigoDelNegocio={props.codigoDelNegocio} />
          )}
        </PanelDePestana>
      ))}
    </div>
  )
}

/** El boton de arriba a la derecha de la sala: ver la cartelera tal cual sale. */
export function BotonVerCartelera() {
  return (
    <Link
      href="/pantalla"
      target="_blank"
      rel="noopener"
      className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
    >
      Ver cartelera
      <ArrowSquareOut size={15} weight="bold" />
    </Link>
  )
}

// --- Cartelera ---------------------------------------------------------------

type Diseno = { columnas: ColumnaCartelera[]; abreviaturas: Abreviatura[]; fondo: string }

const disenoDe = (cartelera: AjustesDeCartelera): Diseno => ({
  columnas: cartelera.columnas,
  abreviaturas: cartelera.abreviaturas,
  fondo: cartelera.fondo,
})

function bloqueoDelDiseno(diseno: Diseno): string | null {
  return problemaDeColumnas(diseno.columnas) ?? problemaDeAbreviaturas(diseno.abreviaturas) ?? problemaDelFondo(diseno.fondo)
}

function ParteCartelera({
  cartelera,
  error,
  guardar,
  recargar,
}: {
  cartelera: AjustesDeCartelera | null
  error: string | null
  guardar: Props['guardarCartelera']
  recargar: Props['recargarCartelera']
}) {
  /** La copia que se edita; `null` = igual a lo guardado. */
  const [borrador, setBorrador] = useState<Diseno | null>(null)
  const [guardando, setGuardando] = useState(false)

  if (!cartelera) {
    return error ? (
      <EmptyState icon={WarningCircle} title="No se pudo leer la cartelera" description={error} />
    ) : (
      <Skeleton className="h-96 w-full rounded-2xl" />
    )
  }

  const guardado = disenoDe(cartelera)
  const diseno = borrador ?? guardado
  const cambiado = borrador !== null && JSON.stringify(borrador) !== JSON.stringify(guardado)
  const cambiar = (cambios: Partial<Diseno>) => setBorrador({ ...diseno, ...cambios })

  async function alGuardar() {
    if (!borrador) return
    setGuardando(true)
    try {
      const resultado = await guardar(borrador)
      if (resultado === 'conflicto') return
      setBorrador(null)
      toast.success('Cartelera guardada', 'Los televisores la toman en unos segundos.')
    } catch (fallo) {
      toast.error('No se pudo guardar', mensajeDeError(fallo))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start">
        <div className="space-y-6">
          <TarjetaDeAjuste titulo="Columnas" descripcion="Qué información muestra la tabla del televisor y en qué orden.">
            <EditorColumnas columnas={diseno.columnas} onChange={(columnas) => cambiar({ columnas })} />
          </TarjetaDeAjuste>
          <TarjetaDeAjuste titulo="Abreviaturas" descripcion="Cómo se escribe cada servicio, programa o especialidad en el televisor.">
            <EditorAbreviaturas abreviaturas={diseno.abreviaturas} onChange={(abreviaturas) => cambiar({ abreviaturas })} />
          </TarjetaDeAjuste>
        </div>
        <div className="space-y-6">
          <TarjetaDeAjuste titulo="Logo del hospital" descripcion="Sale en el televisor, la barra lateral, el ingreso y los reportes en PDF. Se guarda al subirlo.">
            <EditorLogo />
          </TarjetaDeAjuste>
        </div>
      </div>
      <div className="mt-6">
        <TarjetaDeAjuste
          titulo="Fondo de la sala"
          descripcion="La imagen o el video del panel institucional del televisor. Un video se ve sin sonido y en bucle."
        >
          <PanelFondoDeLaCartelera
            fondo={diseno.fondo}
            fondoGuardado={guardado.fondo}
            alCambiar={(fondo) => cambiar({ fondo })}
            alQuitarseElFondo={() => void recargar().catch(() => {})}
          />
        </TarjetaDeAjuste>
      </div>
      <BarraDeGuardado
        visible={cambiado}
        guardando={guardando}
        bloqueo={bloqueoDelDiseno(diseno)}
        alDescartar={() => setBorrador(null)}
        alGuardar={() => void alGuardar()}
      />
    </>
  )
}

// --- Sonido y voz ------------------------------------------------------------

type Sonido = Pick<ConfiguracionSistema, 'audioActivo' | 'volumen'>

function ParteSonido({ ajustes, guardar }: { ajustes: AjustesDelNegocio; guardar: Props['guardarAjustes'] }) {
  const [borrador, setBorrador] = useState<Sonido | null>(null)
  const [guardando, setGuardando] = useState(false)
  const guardado: Sonido = { audioActivo: ajustes.audioActivo, volumen: ajustes.volumen }
  const sonido = borrador ?? guardado
  const cambiado = borrador !== null && (borrador.audioActivo !== guardado.audioActivo || borrador.volumen !== guardado.volumen)

  async function alGuardar() {
    if (!borrador) return
    setGuardando(true)
    try {
      const resultado = await guardar(borrador)
      if (resultado === 'conflicto') return
      setBorrador(null)
      toast.success('Sonido guardado', 'La pantalla lo toma en su próximo llamado.')
    } catch (fallo) {
      toast.error('No se pudo guardar', mensajeDeError(fallo))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)] xl:items-start">
      <TarjetaDeAjuste
        titulo="Campana del llamado"
        descripcion="Suena en el televisor cada vez que se llama a un paciente."
        className="xl:sticky xl:top-6"
        pie={
          <>
            <Button variant="secondary" onClick={() => setBorrador(null)} disabled={guardando || !cambiado}>
              Descartar
            </Button>
            <Button onClick={() => void alGuardar()} loading={guardando} disabled={!cambiado}>
              Guardar
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-slate-800">Sonar en cada llamado</p>
              <p className="text-xs leading-5 text-slate-500">Apagado: ni campana ni voz; la pantalla sigue mostrando los turnos.</p>
            </div>
            <Interruptor
              activo={sonido.audioActivo}
              onChange={(audioActivo) => setBorrador({ ...sonido, audioActivo })}
              etiqueta="Sonar en cada llamado"
            />
          </div>
          <Campo etiqueta={`Volumen de la campana (${Math.round(sonido.volumen * 100)}%)`}>
            <Slider
              min={0}
              max={100}
              paso={5}
              valor={Math.round(sonido.volumen * 100)}
              alCambiar={(valor) => setBorrador({ ...sonido, volumen: valor / 100 })}
              disabled={!sonido.audioActivo}
              aria-label="Volumen de la campana"
            />
          </Campo>
          <Button type="button" variant="secondary" size="sm" onClick={() => sonarCampana(sonido.volumen)} disabled={!sonido.audioActivo}>
            <SpeakerHigh size={17} weight="bold" />
            Probar en este equipo
          </Button>
        </div>
      </TarjetaDeAjuste>
      <TarjetaVozDelLlamado />
    </div>
  )
}

// --- Televisores -------------------------------------------------------------

function ParteTelevisores({ esDemostracion, codigoDelNegocio }: { esDemostracion: boolean; codigoDelNegocio: string }) {
  return (
    <div className="space-y-5">
      <p className="max-w-3xl text-sm leading-6 text-slate-600">
        {esDemostracion ? DESCRIPCION_TELEVISORES.demostracion : DESCRIPCION_TELEVISORES.real}
      </p>
      {esDemostracion ? <PantallasDemostracionClient /> : <PantallasClient codigoDelNegocio={codigoDelNegocio} />}
    </div>
  )
}
