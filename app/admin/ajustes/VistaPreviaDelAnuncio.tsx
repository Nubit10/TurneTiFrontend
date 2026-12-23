'use client'

/**
 * La columna derecha de Sonido y voz (SPEC-59): el anuncio en el orden en que se
 * oye. Mientras suena se ve por donde va —la campana se mece, las palabras se
 * van marcando— y lo que cambio en la frase se resalta. Aqui se reproduce, se
 * prueba en los televisores y se decide si suena solo con cada cambio.
 */
import { useState, type ReactNode } from 'react'
import { BellRinging, Broadcast, ChatCircleText, Play, SpeakerSlash, Stop, type Icon } from '@phosphor-icons/react'
import { Interruptor } from '@/components/admin/Campos'
import { Button } from '@/components/ui/Button'
import type { AjustesDeVoz } from '@/lib/voz/backend'
import { nombreDeLaVelocidad, palabrasDichas, palabrasNuevas, suenaLaCampana, suenaLaVoz, type QueSuena } from '@/lib/voz/que-suena'
import { cn } from '@/lib/ui'
import movimiento from './movimiento.module.css'
import type { EnReproduccion } from './useReproductor'
import type { VozDeAqui } from './useVozDelLlamado'

interface VistaPreviaDelAnuncioProps {
  eleccion: QueSuena
  /** El anuncio de ejemplo, dicho en `lugar` si hay uno abierto o sonando. */
  frase: string
  /** El nombre de ese servicio o consultorio; `null` = el ejemplo general. */
  lugar: string | null
  /** Las palabras del dato que se señala; `[0, 0]` = ninguna. */
  senaladas: [desde: number, hasta: number]
  genero: AjustesDeVoz['genero']
  velocidad: number
  problema: string | null
  sonando: EnReproduccion | null
  avance: number
  alReproducir: () => void
  alDetener: () => void
  /** Si suena solo con cada cambio. */
  automatico: boolean
  alCambiarAutomatico: (automatico: boolean) => void
  alProbar: () => void
  probando: boolean
  /** Por que no se puede probar en los televisores, o `null`. */
  noSePuedeProbar: string | null
  vozDeAqui: VozDeAqui
}

/** Lo que hay que saber de la voz que se oyo aqui. */
const NOTA_DE_LA_VOZ: Record<VozDeAqui, string> = {
  servidor: '',
  navegador: ' Aquí suena la voz de este navegador; en los televisores puede variar.',
  ninguna: ' Este navegador no pudo reproducir la voz: pruébala en los televisores.',
}

export function VistaPreviaDelAnuncio(props: VistaPreviaDelAnuncioProps) {
  const { eleccion, sonando } = props
  const conCampana = suenaLaCampana(eleccion)
  const conVoz = suenaLaVoz(eleccion)
  const sinSonido = eleccion === 'nada'
  const parte = sonando?.parte ?? null
  return (
    <div className="lg:sticky lg:top-6">
      <div className="mb-3 flex min-h-6 items-center justify-between gap-3">
        <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-tinta">Así se oye en el televisor</h3>
        {props.lugar && conVoz ? <span className="min-w-0 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">{props.lugar}</span> : null}
      </div>
      <div className="overflow-hidden rounded-xl bg-white shadow-[0_8px_24px_rgba(15,23,42,0.07)] ring-1 ring-borde">
        {sinSonido ? <Momento icono={SpeakerSlash} titulo="Sin sonido" detalle="El turno solo se ve en la pantalla." apagado /> : null}
        {conCampana ? <Momento icono={BellRinging} titulo="Campana" detalle={conVoz ? 'Suena primero' : 'Suena sin anunciar'} estado={parte === 'campana' ? 'suena' : parte ? 'espera' : null} /> : null}
        {conVoz ? (
          <Momento
            icono={ChatCircleText}
            titulo={props.frase ? <Frase frase={props.frase} avance={parte === 'voz' ? props.avance : 0} senaladas={props.senaladas} /> : '…'}
            detalle={`Voz ${props.genero === 'mujer' ? 'femenina' : 'masculina'} · Velocidad ${nombreDeLaVelocidad(props.velocidad).toLocaleLowerCase('es')}`}
            estado={parte === 'voz' ? 'suena' : parte ? 'espera' : null}
            principal
          />
        ) : null}
      </div>
      {props.problema ? (
        <p role="alert" className="mt-3 text-sm font-medium text-red-700">
          {props.problema}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        {sonando ? (
          <Button type="button" variant="dark" onClick={props.alDetener}>
            <Stop size={16} weight="fill" />
            Detener
          </Button>
        ) : (
          <Button type="button" variant="dark" onClick={props.alReproducir} disabled={sinSonido || props.problema !== null || (conVoz && !props.frase)}>
            <Play size={16} weight="fill" />
            Reproducir
          </Button>
        )}
        <Button type="button" variant="secondary" onClick={props.alProbar} loading={props.probando} disabled={props.noSePuedeProbar !== null}>
          {props.probando ? null : <Broadcast size={17} weight="bold" />}
          Probar en los televisores
        </Button>
      </div>
      <div className="mt-4 flex items-center justify-between gap-4 border-t border-borde pt-4">
        <span className="text-[13px] font-medium text-tinta">Reproducir con cada cambio</span>
        <Interruptor activo={props.automatico} onChange={props.alCambiarAutomatico} etiqueta="Reproducir con cada cambio" />
      </div>
      <p className="mt-2 text-xs leading-5 text-tinta-suave">
        {props.noSePuedeProbar ?? 'Paciente de ejemplo. Puedes probar antes de guardar.'}
        {conVoz ? NOTA_DE_LA_VOZ[props.vozDeAqui] : ''}
      </p>
    </div>
  )
}

interface MomentoProps {
  icono: Icon
  titulo: ReactNode
  detalle: string
  /** `suena`: es lo que se oye ahora; `espera`: se oye lo otro. */
  estado?: 'suena' | 'espera' | null
  apagado?: boolean
  /** La frase: en grande. */
  principal?: boolean
}

/** Una parte del anuncio, en el orden en que se oye. */
function Momento({ icono: Icono, titulo, detalle, estado = null, apagado = false, principal = false }: MomentoProps) {
  const suena = estado === 'suena'
  return (
    <div className={cn('flex gap-4 px-5 transition-[background-color,opacity] duration-300 [&+&]:border-t [&+&]:border-borde', principal ? 'items-start py-5' : 'items-center py-4', suena && 'bg-brand-50', estado === 'espera' && 'opacity-50')}>
      <span
        className={cn(
          'grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors',
          apagado ? 'bg-slate-100 text-slate-500' : suena || principal ? 'bg-brand-600 text-white' : 'bg-brand-50 text-brand-700',
          suena && !principal && movimiento.campana,
        )}
      >
        <Icono size={21} weight="fill" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block font-semibold text-tinta', principal ? 'text-xl leading-7 tracking-[-0.01em]' : 'text-base')}>{titulo}</span>
        <span className="mt-0.5 flex min-h-5 items-center justify-between gap-3 text-[13px] text-tinta-suave">
          {detalle}
          {suena ? (
            <span aria-hidden className={cn('text-brand-600', movimiento.barras)}>
              <span />
              <span />
              <span />
              <span />
            </span>
          ) : null}
        </span>
      </span>
    </div>
  )
}

/** La frase, con las palabras nuevas o señaladas resaltadas y, al sonar, las ya dichas en azul. */
function Frase({ frase, avance, senaladas }: { frase: string; avance: number; senaladas: [desde: number, hasta: number] }) {
  const [vista, setVista] = useState({ frase, nuevas: [0, 0] as [number, number] })
  if (vista.frase !== frase) setVista({ frase, nuevas: palabrasNuevas(vista.frase, frase) })
  const [desde, hasta] = vista.nuevas
  const dichas = palabrasDichas(frase, avance)
  const senalada = (i: number) => i >= senaladas[0] && i < senaladas[1]
  return (
    <>
      «
      {frase.split(' ').map((palabra, i) => (
        <span key={`${i}-${palabra}`}>
          {i > 0 ? <span className={cn('transition-colors duration-200', senalada(i) && senalada(i - 1) && 'bg-amber-200')}> </span> : null}
          <span className={cn('transition-colors duration-200', i >= desde && i < hasta && movimiento.nuevo, senalada(i) && 'bg-amber-200', senalada(i) && !senalada(i - 1) && 'rounded-l-md', senalada(i) && !senalada(i + 1) && 'rounded-r-md', avance > 0 && (i < dichas ? 'text-brand-700' : 'text-slate-400'))}>{palabra}</span>
        </span>
      ))}
      »
    </>
  )
}
