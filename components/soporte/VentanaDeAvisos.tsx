'use client'

/** «Avisos»: que un ticket nuevo suene en el celular y en el computador (SPEC-66). */
import { BellRinging, DeviceMobile, Desktop, PlusSquare, Export, Trash, WarningCircle } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { toast } from '@/components/ui/toast'
import type { SePuedeAvisar } from '@/lib/soporte/avisos-del-equipo'
import { cuandoFue } from '@/lib/soporte/textos'
import type { AvisosDelEquipo } from './useAvisosEnEsteEquipo'

const POR_QUE_NO: Record<Exclude<SePuedeAvisar, 'si' | 'falta-instalar'>, { titulo: string; que: string }> = {
  'sin-https': { titulo: 'Falta la conexión segura', que: 'Los avisos solo funcionan cuando la dirección de Turnetix empieza por https://. Abre el panel desde el dominio, no desde la dirección IP.' },
  bloqueado: { titulo: 'Este navegador tiene los avisos bloqueados', que: 'Toca el ícono a la izquierda de la dirección, entra a los permisos del sitio y permite las notificaciones. Después vuelve a esta ventana.' },
  'no-compatible': { titulo: 'Este navegador no recibe avisos', que: 'Abre el panel en Chrome, Edge, Firefox o Safari. En ventana de incógnito tampoco funcionan.' },
}

function PasosDelIphone() {
  const pasos = [
    { icono: Export, texto: 'Abre Turnetix en Safari y toca Compartir.' },
    { icono: PlusSquare, texto: 'Elige «Agregar a inicio».' },
    { icono: DeviceMobile, texto: 'Ábrelo desde el ícono nuevo y vuelve a Soporte → Avisos.' },
  ]
  return (
    <div className="rounded-xl border border-borde bg-canvas p-4">
      <p className="text-sm font-semibold text-tinta">En el iPhone, primero agrégalo a la pantalla de inicio</p>
      <ol className="mt-3 space-y-2.5">
        {pasos.map(({ icono: Icono, texto }, i) => (
          <li key={texto} className="flex items-center gap-3 text-sm text-tinta-suave">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-borde bg-superficie text-brand-700">
              <Icono size={18} aria-hidden="true" />
            </span>
            {i + 1}. {texto}
          </li>
        ))}
      </ol>
    </div>
  )
}

function EsteEquipo({ avisos }: { avisos: AvisosDelEquipo }) {
  const { puede, esteId, ocupado } = avisos
  if (puede === null) return <div aria-hidden="true" className="h-24 animate-pulse rounded-xl bg-slate-100" />
  if (puede === 'falta-instalar') return <PasosDelIphone />
  if (puede !== 'si') {
    const { titulo, que } = POR_QUE_NO[puede]
    return (
      <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
        <WarningCircle size={20} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-tinta">{titulo}</p>
          <p className="mt-1 text-sm leading-6 text-tinta-suave">{que}</p>
        </div>
      </div>
    )
  }

  async function activar() {
    if (await avisos.activar()) toast.success('Avisos activados', 'Toca «Probar» para ver uno.')
    else if (Notification.permission !== 'granted') toast.warning('Sin permiso', 'El navegador necesita que permitas las notificaciones.')
  }

  async function probar() {
    const enviados = await avisos.probar()
    if (enviados > 0) toast.success('Aviso enviado', 'Llega en unos segundos.')
    else toast.error('No salió ningún aviso', 'Quita este equipo y actívalo otra vez.')
  }

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-borde bg-canvas p-4">
      <BellRinging size={24} weight={esteId ? 'fill' : 'regular'} className={esteId ? 'text-emerald-600' : 'text-slate-500'} aria-hidden="true" />
      <div className="min-w-0 flex-1 basis-48">
        <p className="text-sm font-semibold text-tinta">{esteId ? 'Este equipo recibe avisos' : 'Este equipo no recibe avisos'}</p>
        <p className="text-[13px] leading-5 text-tinta-suave">{esteId ? 'Llegan aunque Turnetix esté cerrado.' : 'Actívalos y entérate aunque Turnetix esté cerrado.'}</p>
      </div>
      {esteId ? (
        <Button variant="secondary" loading={ocupado} onClick={() => void probar()}>
          Probar
        </Button>
      ) : (
        <Button loading={ocupado} onClick={() => void activar()}>
          Activar
        </Button>
      )}
    </div>
  )
}

export function VentanaDeAvisos({ avisos, alCerrar }: { avisos: AvisosDelEquipo; alCerrar: () => void }) {
  const equipos = avisos.estado?.devices ?? []
  const ahora = new Date()
  return (
    <Modal
      open
      onClose={alCerrar}
      size="lg"
      title="Avisos de soporte"
      description="Un aviso cuando alguien abre un ticket o te responde. Actívalos en cada celular y computador que uses."
      footer={
        <Button variant="secondary" onClick={alCerrar}>
          Cerrar
        </Button>
      }
    >
      <div className="space-y-5">
        <EsteEquipo avisos={avisos} />
        {avisos.error ? (
          <p role="alert" className="text-sm font-medium text-red-700">
            {avisos.error}
          </p>
        ) : null}
        {equipos.length ? (
          <section aria-label="Equipos con avisos">
            <h3 className="text-[13px] font-semibold text-tinta">Equipos con avisos</h3>
            <ul className="mt-2 divide-y divide-borde rounded-xl border border-borde">
              {equipos.map((equipo) => {
                const Icono = /iPhone|iPad|Android/.test(equipo.device) ? DeviceMobile : Desktop
                return (
                  <li key={equipo.id} className="flex items-center gap-3 px-3 py-2">
                    <Icono size={20} className="shrink-0 text-slate-500" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-tinta">
                        {equipo.device}
                        {equipo.id === avisos.esteId ? <span className="font-normal text-tinta-suave"> · este equipo</span> : null}
                      </span>
                      <span className="block text-xs text-tinta-suave">{equipo.lastSentAt ? `Último aviso: ${cuandoFue(equipo.lastSentAt, ahora)}` : 'Todavía no le ha llegado ninguno'}</span>
                    </span>
                    <button
                      type="button"
                      disabled={avisos.ocupado}
                      onClick={() => void avisos.quitar(equipo.id)}
                      aria-label={`Quitar ${equipo.device}`}
                      title="Quitar"
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-40"
                    >
                      <Trash size={18} aria-hidden="true" />
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ) : null}
      </div>
    </Modal>
  )
}
