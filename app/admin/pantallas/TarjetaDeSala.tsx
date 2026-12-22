'use client'

/**
 * Una sala como tarjeta (SPEC-34): nombre, piso, "N televisores · M en línea",
 * editar, menu con "Aplicar diseño a toda la sala" y "Borrar sala", y dentro
 * sus televisores dibujados y la tarjeta punteada "+ Nuevo televisor".
 *
 * ARRASTRAR (nativo del navegador, sin librerias): la sala se arrastra por su
 * asa ⠿ para reordenar las salas; un televisor se suelta sobre otro para
 * ponerse en su lugar (misma sala: reordenar; otra sala: moverlo) o en el
 * fondo de una sala para ir al final.
 */
import { useState, type DragEvent } from 'react'
import Link from 'next/link'
import { DotsSixVertical, DotsThree, Headset, PencilSimple, Plus, Stack, Trash } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { SECCION_MODULOS_DE_ADMISIONES } from '@/lib/permissions/rutas'
import { cn } from '@/lib/ui'
import { loQueMuestraEnPalabras, type Sala, type TelevisorDeLaSala } from '@/lib/pantallas/salas-del-backend'
import type { ElementoDeGaleria } from '@/lib/galeria/backend'
import TarjetaDelTelevisor, { muestrasDe } from './TelevisorDibujado'
import ConsultoriosDeLaSala from './ConsultoriosDeLaSala'

/** Lo que viaja al arrastrar. */
export type Arrastrado = { tipo: 'sala'; salaId: string } | { tipo: 'televisor'; televisorId: string; salaId: string }

interface Props {
  sala: Sala
  /** La galeria del negocio, para la vista previa de cada televisor (null = cargando). */
  galeria: ElementoDeGaleria[] | null
  arrastrado: Arrastrado | null
  setArrastrado: (a: Arrastrado | null) => void
  alSoltarSala: (destinoSalaId: string) => void
  /** `antesDe` = id del televisor sobre el que se solto; null = al final. */
  alSoltarTelevisor: (destinoSalaId: string, antesDe: string | null) => void
  alEditar: () => void
  alBorrar: () => void
  alAplicarDiseno: () => void
  /** «Vincular televisor» (SPEC-40): lo crea con el codigo que muestra el aparato. */
  alVincularTelevisor: () => void
  alAbrirTelevisor: (t: TelevisorDeLaSala) => void
  /** Un televisor sin aparato (o «Cambiar aparato»): le conecta el del codigo. */
  alVincularAparato: (t: TelevisorDeLaSala) => void
  /** «Agregar consultorios» de la sala (SPEC-43). */
  alAgregarConsultorios: () => void
  /** Se quito un consultorio de la sala: relee. */
  alCambiarConsultorios: () => void | Promise<void>
}

export default function TarjetaDeSala(props: Props) {
  const { sala, arrastrado, setArrastrado } = props
  const [encima, setEncima] = useState(false)
  const enLinea = sala.televisores.filter((t) => t.enLinea).length
  const cuantos = sala.televisores.length
  const ventanillas = sala.puestos.filter((p) => p.activo)

  const aceptar = (e: DragEvent) => {
    if (!arrastrado) return
    e.preventDefault()
    setEncima(true)
  }
  const soltar = (e: DragEvent) => {
    e.preventDefault()
    setEncima(false)
    if (!arrastrado) return
    if (arrastrado.tipo === 'sala') props.alSoltarSala(sala.id)
    else props.alSoltarTelevisor(sala.id, null)
    setArrastrado(null)
  }

  return (
    <section
      id={`sala-${sala.id}`}
      aria-label={sala.nombre}
      onDragOver={aceptar}
      onDragLeave={() => setEncima(false)}
      onDrop={soltar}
      className={cn(
        'rounded-2xl border bg-superficie transition-colors',
        encima ? 'border-brand-400 bg-brand-50/40' : 'border-borde',
        arrastrado?.tipo === 'sala' && arrastrado.salaId === sala.id && 'opacity-50',
      )}
    >
      <header className="flex flex-wrap items-center gap-2 border-b border-borde px-4 py-3">
        <span
          draggable
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = 'move'
            e.dataTransfer.setData('text/plain', sala.id)
            setArrastrado({ tipo: 'sala', salaId: sala.id })
          }}
          onDragEnd={() => setArrastrado(null)}
          title="Arrastra para cambiar el orden de las salas"
          aria-label={`Mover la sala ${sala.nombre}`}
          className="cursor-grab rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 active:cursor-grabbing"
        >
          <DotsSixVertical size={20} weight="bold" />
        </span>
        <h3 className="min-w-0 truncate text-base font-bold text-tinta">{sala.nombre}</h3>
        {sala.piso ? <Badge tone="slate">{sala.piso}</Badge> : null}
        <span className="text-sm text-tinta-suave">
          {cuantos === 1 ? '1 televisor' : `${cuantos} televisores`} · {enLinea} en línea
        </span>
        {sala.admisionesEsperando > 0 ? (
          <Badge tone="blue">{sala.admisionesEsperando === 1 ? '1 esperando' : `${sala.admisionesEsperando} esperando`}</Badge>
        ) : null}
        <span className="ml-auto flex items-center gap-1">
          <Button size="icon" variant="ghost" onClick={props.alEditar} aria-label={`Editar la sala ${sala.nombre}`}>
            <PencilSimple size={18} />
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button size="icon" variant="ghost" aria-label={`Más acciones de ${sala.nombre}`}>
                <DotsThree size={20} weight="bold" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64 p-1">
              <button
                type="button"
                disabled={cuantos === 0}
                onClick={props.alAplicarDiseno}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 disabled:opacity-40"
              >
                <Stack size={16} /> Aplicar diseño a toda la sala
              </button>
              <button
                type="button"
                disabled={cuantos > 0}
                title={cuantos > 0 ? 'Primero borra o mueve sus televisores' : undefined}
                onClick={props.alBorrar}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash size={16} /> Borrar sala
              </button>
              {cuantos > 0 ? <p className="px-3 pb-2 text-xs text-tinta-suave">Para borrarla, primero borra o mueve sus televisores.</p> : null}
            </PopoverContent>
          </Popover>
        </span>
      </header>
      <ul className="flex flex-wrap gap-x-6 gap-y-5 p-5">
        {sala.televisores.map((t) => (
          <TelevisorArrastrable key={t.id} {...props} televisor={t} />
        ))}
        <li>
          <button
            type="button"
            onClick={props.alVincularTelevisor}
            className="flex h-full min-h-[196px] w-[252px] flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-slate-300 text-sm font-semibold text-slate-600 transition-colors hover:border-brand-400 hover:bg-brand-50/50 hover:text-brand-800"
          >
            <Plus size={22} weight="bold" aria-hidden />
            Vincular televisor
            <span className="max-w-[200px] text-center text-xs font-medium text-slate-500">Con el código que muestra el televisor</span>
          </button>
        </li>
      </ul>
      <ConsultoriosDeLaSala sala={sala} alAgregar={props.alAgregarConsultorios} alCambiar={props.alCambiarConsultorios} />
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-borde px-5 py-3 text-sm text-tinta-suave">
        <Headset size={18} className="text-slate-500" aria-hidden />
        {ventanillas.length ? `Admisiones: ${ventanillas.map((v) => v.nombre).join(', ')}.` : 'Sin ventanillas de admisiones.'}
        <Link href={SECCION_MODULOS_DE_ADMISIONES} className="font-semibold text-brand-700 hover:underline">
          {ventanillas.length ? 'Ver en Admisiones' : 'Crearlas en Admisiones'}
        </Link>
      </p>
    </section>
  )
}

function TelevisorArrastrable({ televisor, sala, galeria, arrastrado, setArrastrado, alSoltarTelevisor, alAbrirTelevisor, alVincularAparato }: Props & { televisor: TelevisorDeLaSala }) {
  const [encima, setEncima] = useState(false)
  const esEste = arrastrado?.tipo === 'televisor' && arrastrado.televisorId === televisor.id
  return (
    <li
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', televisor.id)
        setArrastrado({ tipo: 'televisor', televisorId: televisor.id, salaId: sala.id })
      }}
      onDragEnd={() => setArrastrado(null)}
      onDragOver={(e) => {
        if (arrastrado?.tipo !== 'televisor' || esEste) return
        e.preventDefault()
        e.stopPropagation()
        setEncima(true)
      }}
      onDragLeave={() => setEncima(false)}
      onDrop={(e) => {
        if (arrastrado?.tipo !== 'televisor' || esEste) return
        e.preventDefault()
        e.stopPropagation()
        setEncima(false)
        alSoltarTelevisor(sala.id, televisor.id)
        setArrastrado(null)
      }}
      className={cn('relative cursor-grab rounded-2xl active:cursor-grabbing', esEste && 'opacity-40', encima && 'before:absolute before:-left-3.5 before:top-0 before:h-full before:w-1 before:rounded-full before:bg-brand-500')}
    >
      <TarjetaDelTelevisor
        televisor={televisor}
        queMuestra={[loQueMuestraEnPalabras(televisor.muestra, televisor.consultorioIds, sala, televisor.admisiones)]}
        muestras={muestrasDe(televisor.contenido, galeria)}
        alAbrir={() => alAbrirTelevisor(televisor)}
        alVincularAparato={() => alVincularAparato(televisor)}
      />
    </li>
  )
}
