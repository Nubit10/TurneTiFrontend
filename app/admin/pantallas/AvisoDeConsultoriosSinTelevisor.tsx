'use client'

/**
 * Consultorios cuyo turno no sale en ningún televisor (SPEC-43,
 * `GET /screens/uncovered-offices`; solo si `applies`). Reemplaza al aviso de
 * médicos sin televisor.
 *
 * Una franja corta con la campanita y el número; «Ver cuáles» abre la lista
 * por servicio (número, nombre, médico de hoy) con un enlace a la sala de
 * cada uno, o «Sin sala» si aún no está en ninguna.
 */
import { useMemo, useState } from 'react'
import { Bell, DoorOpen, Television } from '@phosphor-icons/react'
import FranjaDeAviso from '@/components/ui/FranjaDeAviso'
import { Entrada } from '@/components/admin/Campos'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { BOTONES_DEL_PIE } from '@/components/ui/PasosDeVentana'
import { agruparPorServicio, type ConsultorioSinTelevisor, type Sala } from '@/lib/pantallas/salas-del-backend'

/** Desde este número la ventana trae buscador. */
const CON_BUSCADOR = 8

const sinTildes = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es')

/** "ALVARO JAVIER MACEA" → "Alvaro Javier Macea". */
function nombrePropio(nombre: string): string {
  return nombre.toLocaleLowerCase('es').replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, letra: string) => sep + letra.toLocaleUpperCase('es'))
}

export default function AvisoDeConsultoriosSinTelevisor({
  consultorios,
  salas,
  alIrALaSala,
}: {
  consultorios: ConsultorioSinTelevisor[]
  salas: Pick<Sala, 'id' | 'nombre'>[]
  alIrALaSala: (salaId: string) => void
}) {
  const [abierto, setAbierto] = useState(false)
  if (consultorios.length === 0) return null
  const cuantos = consultorios.length
  return (
    <>
      <FranjaDeAviso
        icono={Bell}
        campana
        cuenta={cuantos}
        titulo={cuantos === 1 ? '1 consultorio no sale en ningún televisor' : `${cuantos} consultorios no salen en ningún televisor`}
        descripcion="Cuando llamen a sus pacientes, el turno no se verá en la sala de espera."
        elementos={consultorios.map((c) => (c.numero !== null ? `${c.numero} · ${c.nombre}` : c.nombre))}
        accion={{ texto: 'Ver cuáles', ariaLabel: `${cuantos === 1 ? '1 consultorio' : `${cuantos} consultorios`} sin televisor. Ver cuáles`, onClick: () => setAbierto(true) }}
      />
      {abierto ? (
        <VentanaDeConsultorios
          consultorios={consultorios}
          salas={salas}
          onClose={() => setAbierto(false)}
          alIrALaSala={(id) => {
            setAbierto(false)
            alIrALaSala(id)
          }}
        />
      ) : null}
    </>
  )
}

function VentanaDeConsultorios({
  consultorios,
  salas,
  onClose,
  alIrALaSala,
}: {
  consultorios: ConsultorioSinTelevisor[]
  salas: Pick<Sala, 'id' | 'nombre'>[]
  onClose: () => void
  alIrALaSala: (salaId: string) => void
}) {
  const [busqueda, setBusqueda] = useState('')
  const nombreDeSala = useMemo(() => new Map(salas.map((s) => [s.id, s.nombre])), [salas])
  const grupos = useMemo(() => {
    const q = sinTildes(busqueda.trim())
    const lista = q ? consultorios.filter((c) => sinTildes(`${c.nombre} ${c.numero ?? ''} ${c.servicio ?? ''} ${c.medicoDeHoy ?? ''}`).includes(q)) : consultorios
    return agruparPorServicio(lista)
  }, [consultorios, busqueda])

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title="Consultorios sin televisor"
      description="Sus turnos no aparecen en ninguna pantalla de la sala de espera."
      headerIcon={
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600">
          <Bell size={20} weight="fill" />
        </span>
      }
      footer={
        <div className={BOTONES_DEL_PIE}>
          <div className="flex">
            <Button onClick={onClose}>Cerrar</Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="flex gap-3 rounded-xl border border-brand-100 bg-brand-50/60 p-3.5 text-sm text-tinta">
          <Television size={20} weight="duotone" aria-hidden className="mt-0.5 shrink-0 text-brand-700" />
          <p className="leading-6">
            <span className="font-semibold">Cómo arreglarlo:</span> agrega el consultorio a una sala que tenga televisor («Agregar consultorios»), o
            márcalo en «Qué muestra» de un televisor. Al guardar, sale de esta lista.
          </p>
        </div>
        {consultorios.length >= CON_BUSCADOR ? (
          <Entrada type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar consultorio, servicio o médico" aria-label="Buscar consultorio" />
        ) : null}
        {grupos.length === 0 ? (
          <p role="status" className="rounded-xl border border-dashed border-borde px-4 py-8 text-center text-sm text-tinta-suave">
            Ningún consultorio coincide con «{busqueda.trim()}».
          </p>
        ) : (
          grupos.map((g) => (
            <section key={g.servicio}>
              <h3 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-tinta-suave">
                {g.servicio}
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold normal-case tracking-normal text-slate-600">{g.consultorios.length}</span>
                <span aria-hidden className="h-px flex-1 bg-borde" />
              </h3>
              <ul className="space-y-2">
                {g.consultorios.map((c) => {
                  const sala = c.salaId ? nombreDeSala.get(c.salaId) : undefined
                  return (
                    <li key={c.id} className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-borde bg-superficie px-3 py-2.5">
                      <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 font-mono text-sm font-bold text-brand-700">
                        {c.numero ?? '—'}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-tinta">{c.nombre}</span>
                        <span className="block text-xs text-tinta-suave">{c.medicoDeHoy ? `Hoy: ${nombrePropio(c.medicoDeHoy)}` : 'Sin médico hoy'}</span>
                      </span>
                      {c.salaId && sala ? (
                        <Button size="sm" variant="secondary" onClick={() => alIrALaSala(c.salaId as string)}>
                          <DoorOpen size={14} aria-hidden /> Ir a {sala}
                        </Button>
                      ) : (
                        <span className="text-xs text-slate-400">Sin sala</span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))
        )}
      </div>
    </Modal>
  )
}
