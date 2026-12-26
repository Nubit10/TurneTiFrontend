'use client'

/**
 * Consultorios y ventanillas cuyo llamado no sale en ningún televisor
 * (`GET /screens/uncovered-offices`; solo si `applies`). SPEC-43 y SPEC-73.
 *
 * Una franja corta con la campanita y el número; «Ver cuáles» abre la lista y,
 * abajo, los televisores donde marcarlos: el botón abre su «Qué muestra».
 */
import { useMemo, useState } from 'react'
import { Bell, Television } from '@phosphor-icons/react'
import FranjaDeAviso from '@/components/ui/FranjaDeAviso'
import { Entrada } from '@/components/admin/Campos'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { BOTONES_DEL_PIE } from '@/components/ui/PasosDeVentana'
import { NO_MUESTRA_NADA, loQueMuestraEnPalabras, type TelevisorParaElegir } from '@/lib/pantallas/que-muestra'
import { agruparPorServicio, type LugarSinTelevisor } from '@/lib/pantallas/salas-del-backend'

/** Desde este número la ventana trae buscador. */
const CON_BUSCADOR = 8

const sinTildes = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es')

/** "ALVARO JAVIER MACEA" → "Alvaro Javier Macea". */
function nombrePropio(nombre: string): string {
  return nombre.toLocaleLowerCase('es').replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, letra: string) => sep + letra.toLocaleUpperCase('es'))
}

interface Props {
  lugares: LugarSinTelevisor[]
  televisores: readonly TelevisorParaElegir[]
  /** Abre «Qué muestra» de ese televisor. */
  alAbrirTelevisor: (televisorId: string) => void
}

export default function AvisoSinTelevisor({ lugares, televisores, alAbrirTelevisor }: Props) {
  const [abierto, setAbierto] = useState(false)
  if (lugares.length === 0) return null
  const cuantos = lugares.length
  const enPalabras = loQueMuestraEnPalabras(lugares.map((l) => l.id), lugares)
  return (
    <>
      <FranjaDeAviso
        icono={Bell}
        campana
        cuenta={cuantos}
        titulo={`${enPalabras === NO_MUESTRA_NADA ? cuantos : enPalabras} ${cuantos === 1 ? 'no sale' : 'no salen'} en ningún televisor`}
        descripcion="Cuando llamen a alguien desde ahí, no se verá en la sala de espera."
        elementos={lugares.map((l) => l.nombre)}
        accion={{ texto: 'Ver cuáles', ariaLabel: `${enPalabras} sin televisor. Ver cuáles`, onClick: () => setAbierto(true) }}
      />
      {abierto ? (
        <VentanaSinTelevisor
          lugares={lugares}
          televisores={televisores}
          onClose={() => setAbierto(false)}
          alAbrirTelevisor={(id) => {
            setAbierto(false)
            alAbrirTelevisor(id)
          }}
        />
      ) : null}
    </>
  )
}

function VentanaSinTelevisor({ lugares, televisores, alAbrirTelevisor, onClose }: Props & { onClose: () => void }) {
  const [busqueda, setBusqueda] = useState('')
  const grupos = useMemo(() => {
    const q = sinTildes(busqueda.trim())
    const lista = q ? lugares.filter((l) => sinTildes(`${l.nombre} ${l.numero ?? ''} ${l.servicio ?? ''} ${l.sala ?? ''} ${l.medicoDeHoy ?? ''}`).includes(q)) : lugares
    const ventanillas = lista.filter((l) => l.esVentanilla)
    return [
      ...agruparPorServicio(lista.filter((l) => !l.esVentanilla)).map((g) => ({ titulo: g.servicio, lugares: g.consultorios })),
      ...(ventanillas.length ? [{ titulo: 'Ventanillas', lugares: ventanillas }] : []),
    ]
  }, [lugares, busqueda])

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title="Sin televisor"
      description="Sus llamados no aparecen en ninguna pantalla de la sala de espera."
      headerIcon={
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600">
          <Bell size={20} weight="fill" />
        </span>
      }
      footer={
        <div className={BOTONES_DEL_PIE}>
          <div className="flex">
            <Button variant="secondary" onClick={onClose}>
              Cerrar
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <section className="rounded-xl border border-brand-100 bg-brand-50/60 p-4">
          <h3 className="text-sm font-semibold text-tinta">¿En qué televisor los quieres mostrar?</h3>
          <p className="mt-0.5 text-[13px] leading-5 text-slate-600">Ábrelo, márcalos en «Qué muestra» y guarda. Los que faltan dicen «Sin televisor».</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {televisores.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => alAbrirTelevisor(t.id)}
                className="flex min-h-12 min-w-0 items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-left transition-colors hover:border-brand-400 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <Television size={18} className="shrink-0 text-brand-700" aria-hidden />
                <span className="min-w-0">
                  <span className="block break-words text-sm font-semibold leading-5 text-tinta">{t.nombre}</span>
                  <span className="block break-words text-xs leading-4 text-tinta-suave">{t.sala}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
        {lugares.length >= CON_BUSCADOR ? (
          <Entrada type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por nombre, servicio, sala o médico" aria-label="Buscar consultorio o ventanilla" />
        ) : null}
        {grupos.length === 0 ? (
          <p role="status" className="rounded-xl border border-dashed border-borde px-4 py-8 text-center text-sm text-tinta-suave">
            Ninguno coincide con «{busqueda.trim()}».
          </p>
        ) : (
          grupos.map((g) => (
            <section key={g.titulo}>
              <h3 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-tinta-suave">
                {g.titulo}
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold normal-case tracking-normal text-slate-600">{g.lugares.length}</span>
                <span aria-hidden className="h-px flex-1 bg-borde" />
              </h3>
              <ul className="grid gap-2 sm:grid-cols-2">
                {g.lugares.map((l) => (
                  <li key={l.id} className="min-w-0 rounded-xl border border-borde bg-superficie px-3.5 py-2.5">
                    <span className="block break-words text-sm font-semibold text-tinta">{l.nombre}</span>
                    <span className="block break-words text-xs text-tinta-suave">
                      {l.esVentanilla ? l.sala : l.medicoDeHoy ? `Hoy: ${nombrePropio(l.medicoDeHoy)}` : 'Sin médico hoy'}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </Modal>
  )
}
