'use client'

import { Casilla as CasillaPropia } from '@/components/ui/casilla'
/**
 * Que muestra un grupo, servicio por servicio: el servicio entero, algunos
 * programas, algunas especialidades, o la consulta general (medicos sin
 * programa ni especialidad). El medico sale si tiene al menos una cosa marcada.
 * Un servicio sin nada marcado no entra en el grupo.
 *
 * Programas y especialidades van plegados ("Programas · 6"): con varios
 * servicios la lista de casillas era demasiado larga para leerla de un golpe.
 * Cerrados, el detalle dice cuantos hay marcados.
 */
import { Badge } from '@/components/ui/Badge'
import SeccionPlegable from '@/components/ui/SeccionPlegable'
import {
  especialidadesParaElegir,
  estaMarcada,
  marcarCobertura,
  programasParaElegir,
  ROTULO_CONSULTA_GENERAL,
  serviciosParaElegir,
  type CatalogoDelPanel,
  type OpcionDeCobertura,
} from '@/lib/pantallas/grupos/panel'
import type { CoberturaDeServicio } from '@/lib/pantallas/grupos/repository'
import type { Servicio } from '@/lib/turnos/types'
import { resumenDeMarcadas, tituloConContador } from '@/lib/ui/resumen-plegable'

interface Props {
  catalogo: CatalogoDelPanel
  borrador: CoberturaDeServicio[]
  onChange: (borrador: CoberturaDeServicio[]) => void
}

export default function CasillasDeCobertura({ catalogo, borrador, onChange }: Props) {
  const servicios = serviciosParaElegir(catalogo.servicios, borrador)
  if (servicios.length === 0) {
    return <p className="rounded-xl bg-slate-50 px-4 py-5 text-center text-sm text-slate-500">No hay servicios activos para elegir.</p>
  }
  return (
    <div className="space-y-3">
      {servicios.map((servicio) => (
        <CoberturaDeUnServicio key={servicio.id} servicio={servicio} catalogo={catalogo} borrador={borrador} onChange={onChange} />
      ))}
    </div>
  )
}

interface Opcion {
  id: string
  etiqueta: string
  inactivo: boolean
  opcion: OpcionDeCobertura
}

function CoberturaDeUnServicio({ servicio, catalogo, borrador, onChange }: Props & { servicio: Servicio }) {
  const todo = estaMarcada(borrador, servicio.id, { tipo: 'todo' })
  const marcar = (opcion: OpcionDeCobertura, marcado: boolean) => onChange(marcarCobertura(borrador, servicio.id, { opcion, marcado }))
  const marcada = (opcion: OpcionDeCobertura) => estaMarcada(borrador, servicio.id, opcion)
  const de = { servicioId: servicio.id, borrador }
  const programas: Opcion[] = programasParaElegir(catalogo.programas, de).map((p) => ({
    id: p.id, etiqueta: p.nombre, inactivo: !p.activo, opcion: { tipo: 'programa', programaId: p.id },
  }))
  const especialidades: Opcion[] = especialidadesParaElegir(catalogo.especialidades ?? [], de).map((e) => ({
    id: e.id, etiqueta: e.nombre, inactivo: !e.activo, opcion: { tipo: 'especialidad', especialidadId: e.id },
  }))
  const grupo = { todo, marcada, marcar }

  return (
    <fieldset className="rounded-xl border border-slate-200 p-3">
      <legend className="px-1 text-sm font-semibold text-slate-900">
        {servicio.nombre} {servicio.activo ? null : <Badge tone="slate">Inactivo</Badge>}
      </legend>
      <div className="grid gap-2 sm:grid-cols-2">
        <Casilla etiqueta="Todo el servicio" marcada={todo} onChange={(marcado) => marcar({ tipo: 'todo' }, marcado)} />
        <Casilla
          etiqueta={ROTULO_CONSULTA_GENERAL}
          deshabilitada={todo}
          marcada={todo || marcada({ tipo: 'sinPrograma' })}
          onChange={(marcado) => marcar({ tipo: 'sinPrograma' }, marcado)}
        />
      </div>
      <div className="mt-3 space-y-2">
        <OpcionesPlegadas nombre="Programas" opciones={programas} {...grupo} />
        <OpcionesPlegadas nombre="Especialidades" opciones={especialidades} {...grupo} />
      </div>
      <p className="mt-2 px-1 text-xs text-slate-500">
        Sale el medico con al menos una casilla marcada. {ROTULO_CONSULTA_GENERAL}: medicos sin programa ni especialidad.
      </p>
    </fieldset>
  )
}

interface PropsDePlegadas {
  nombre: string
  opciones: Opcion[]
  todo: boolean
  marcada: (opcion: OpcionDeCobertura) => boolean
  marcar: (opcion: OpcionDeCobertura, marcado: boolean) => void
}

function OpcionesPlegadas({ nombre, opciones, todo, marcada, marcar }: PropsDePlegadas) {
  if (opciones.length === 0) return null
  const marcadas = opciones.filter((o) => marcada(o.opcion)).length
  const detalle = resumenDeMarcadas({ marcadas, total: opciones.length, todoElServicio: todo })
  return (
    <SeccionPlegable titulo={tituloConContador(nombre, opciones.length)} detalle={detalle}>
      <div className="grid gap-2 sm:grid-cols-2">
        {opciones.map((o) => (
          <Casilla
            key={o.id}
            etiqueta={o.etiqueta}
            inactivo={o.inactivo}
            deshabilitada={todo}
            marcada={todo || marcada(o.opcion)}
            onChange={(marcado) => marcar(o.opcion, marcado)}
          />
        ))}
      </div>
    </SeccionPlegable>
  )
}

interface PropsDeCasilla {
  etiqueta: string
  marcada: boolean
  onChange: (marcada: boolean) => void
  deshabilitada?: boolean
  inactivo?: boolean
}

function Casilla({ etiqueta, marcada, onChange, deshabilitada = false, inactivo = false }: PropsDeCasilla) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 has-[:checked]:border-brand-300 has-[:checked]:bg-brand-50/60 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
      <CasillaPropia checked={marcada} disabled={deshabilitada} onChange={(e) => onChange(e.target.checked)} />
      <span className="min-w-0 flex-1 truncate">{etiqueta}</span>
      {inactivo ? <Badge tone="slate">Inactivo</Badge> : null}
    </label>
  )
}
