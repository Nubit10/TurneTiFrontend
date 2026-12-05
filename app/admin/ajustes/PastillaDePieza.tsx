'use client'

/**
 * Una pieza de la frase del llamado: su texto y sus botones para moverla,
 * quitarla o, si es el consultorio, editar su texto. Todo con teclado; los
 * `data-*` dejan que la tarjeta devuelva el foco tras mover o quitar.
 */
import { ArrowLeft, ArrowRight, PencilSimple, X } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'

export type AccionDePastilla = 'antes' | 'despues' | 'quitar'

type PastillaDePiezaProps = {
  pieza: string
  /** Lo que se ve; en el consultorio es su frase con {numero}. */
  texto: string
  /** Lo que oye el lector de pantalla en cada boton. */
  nombre: string
  esPrimera: boolean
  esUltima: boolean
  /** La frase no puede quedar sin nada que decir. */
  esLaUnica: boolean
  mover: (direccion: -1 | 1) => void
  quitar: () => void
  /** Solo la pieza del consultorio tiene texto propio. */
  editar?: { abierto: boolean; alternar: () => void }
}

export function PastillaDePieza({ pieza, texto, nombre, esPrimera, esUltima, esLaUnica, mover, quitar, editar }: PastillaDePiezaProps) {
  const datos = (accion: AccionDePastilla) => ({ 'data-pieza': pieza, 'data-accion': accion })
  return (
    <li className="flex max-w-full items-center gap-0.5 rounded-xl border border-brand-200 bg-white py-0.5 pl-3 pr-0.5 text-sm text-slate-800">
      <span className="min-w-0 break-words pr-1 font-medium">{texto}</span>
      {editar ? (
        <Button variant="ghost" size="iconSm" aria-label={`Editar el texto: ${nombre}`} aria-expanded={editar.abierto} onClick={editar.alternar}>
          <PencilSimple size={15} weight="bold" />
        </Button>
      ) : null}
      <Button variant="ghost" size="iconSm" aria-label={`Decir antes: ${nombre}`} disabled={esPrimera} onClick={() => mover(-1)} {...datos('antes')}>
        <ArrowLeft size={15} weight="bold" />
      </Button>
      <Button variant="ghost" size="iconSm" aria-label={`Decir después: ${nombre}`} disabled={esUltima} onClick={() => mover(1)} {...datos('despues')}>
        <ArrowRight size={15} weight="bold" />
      </Button>
      <Button variant="ghost" size="iconSm" aria-label={`Quitar: ${nombre}`} disabled={esLaUnica} onClick={quitar} {...datos('quitar')}>
        <X size={15} weight="bold" />
      </Button>
    </li>
  )
}
