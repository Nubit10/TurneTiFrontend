'use client'

/**
 * "Sala de espera" de Ajustes (SPEC-27): TODO lo del televisor de la sala en
 * una sola pagina, en tres pestanas:
 *
 * - Cartelera (`ParteCartelera`): los datos de cada turno, abreviaturas, fondo y logo.
 * - Sonido y voz (`ParteSonido`): el tipo de aviso, la voz y el texto del anuncio.
 * - Televisores: las salas, sus televisores y sus dispositivos.
 *
 * Una pestana se monta la primera vez que se abre y despues queda montada
 * (oculta): cambiar de pestana no borra lo que se estaba editando.
 */
import { useState } from 'react'
import Link from 'next/link'
import { ArrowSquareOut, MonitorPlay, Question, SpeakerHigh, Television } from '@phosphor-icons/react'
import { PanelDePestana, Pestanas } from '@/components/ui/Pestanas'
import { PARTES_DE_LA_SALA, type ParteDeLaSala } from '@/lib/ajustes/secciones'
import type { AjustesDeCartelera } from '@/lib/cartelera/backend'
import type { AjustesDelNegocio } from '@/lib/ajustes-del-negocio/backend'
import type { ConfiguracionSistema } from '@/lib/turnos/types'
import PantallasClient from '../pantallas/PantallasClient'
import PantallasDemostracionClient from '../pantallas/PantallasDemostracionClient'
import { DESCRIPCION_TELEVISORES } from '../pantallas/compartido'
import ParteCartelera from './ParteCartelera'
import ParteSonido from './ParteSonido'
import type { ResultadoDeGuardar } from './useAjustesDelNegocio'
import type { ResultadoDeGuardarCartelera } from './useCarteleraDelNegocio'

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
  esDemostracion: boolean
  codigoDelNegocio: string
}

export default function SeccionSala(props: Props) {
  const { parte, alCambiarParte } = props
  /** Las pestanas ya abiertas: quedan montadas para no perder lo editado. */
  const [abiertas, setAbiertas] = useState<ReadonlySet<ParteDeLaSala>>(() => new Set([parte]))
  if (!abiertas.has(parte)) setAbiertas(new Set([...abiertas, parte]))
  /** La guia de Cartelera y de Sonido y voz: que hace cada apartado. */
  const [guia, setGuia] = useState(false)
  const alCerrarGuia = guia ? () => setGuia(false) : null

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Pestanas idBase="sala" etiqueta="Partes de la sala de espera" pestanas={PESTANAS_DE_LA_SALA} activa={parte} alCambiar={alCambiarParte} />
        {parte === 'televisores' ? null : (
          <button
            type="button"
            aria-expanded={guia}
            onClick={() => setGuia(!guia)}
            className="inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-brand-700 outline-none transition-colors hover:bg-brand-50 focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <Question size={19} weight={guia ? 'fill' : 'bold'} aria-hidden />
            {guia ? 'Ocultar la guía' : '¿Para qué sirve cada opción?'}
          </button>
        )}
      </div>
      {PARTES_DE_LA_SALA.map((id) => (
        <PanelDePestana key={id} idBase="sala" id={id} activa={parte}>
          {!abiertas.has(id) ? null : id === 'cartelera' ? (
            <ParteCartelera
              cartelera={props.cartelera}
              error={props.errorDeCartelera}
              guardar={props.guardarCartelera}
              alCerrarGuia={alCerrarGuia}
            />
          ) : id === 'sonido' ? (
            <ParteSonido ajustes={props.ajustes} guardar={props.guardarAjustes} alCerrarGuia={alCerrarGuia} />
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
