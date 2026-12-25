'use client'

/** Abrir un ticket (SPEC-66): de que trata, que pasa y, si ayuda, una foto o un video. */
import { useId, useState } from 'react'
import { ArrowLeft, CalendarBlank, Headset, Microphone, Question, ShieldCheck, SpeakerHigh, Television, UserCircle, type Icon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import { CONTROL, ROTULO_DE_CAMPO } from '@/components/ui/estilos'
import { toast } from '@/components/ui/toast'
import { ErrorApi, mensajeDeError } from '@/lib/api/cliente'
import { enviarASoporte } from '@/lib/api/soporte'
import type { BaseDeSoporte, DetalleDelTicket, HorarioDeSoporte, LimitesDeSoporte, TemaDeSoporte } from '@/lib/contratos/soporte'
import { avisarSoporteCambiado } from '@/lib/soporte/aviso'
import { TEMAS, conPunto, tamanoDe, textoDelHorario } from '@/lib/soporte/textos'
import { cn } from '@/lib/utils'
import { AdjuntosPorEnviar, archivosPegados, AvanceDeSubida, BotonDeAdjuntar, useAdjuntos } from './Adjuntos'
import { SoporteCerrado } from './SoporteCerrado'
import estilos from './soporte.module.css'

export const ICONO_DEL_TEMA: Record<TemaDeSoporte, Icon> = {
  SCREEN: Television,
  VOICE: SpeakerHigh,
  APPOINTMENTS: CalendarBlank,
  CALLS: Microphone,
  ACCESS: UserCircle,
  OTHER: Question,
}

export function NuevoTicket({
  base,
  horario,
  limites,
  ahora,
  alAbrir,
  alVolver,
}: {
  base: BaseDeSoporte
  horario: HorarioDeSoporte
  limites: LimitesDeSoporte
  ahora: Date
  alAbrir: (detalle: DetalleDelTicket) => void
  /** Sin tickets todavia no hay lista a la cual volver. */
  alVolver: (() => void) | null
}) {
  const [tema, setTema] = useState<TemaDeSoporte | null>(null)
  const [texto, setTexto] = useState('')
  const [revisado, setRevisado] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [avance, setAvance] = useState<number | null>(null)
  const { adjuntos, agregar, quitar } = useAdjuntos(limites, 0)
  const id = useId()
  const faltaTema = revisado && !tema
  const faltaTexto = revisado && !texto.trim()
  const cerrado = !horario.receiving

  async function enviar(evento: React.FormEvent) {
    evento.preventDefault()
    setRevisado(true)
    if (enviando || cerrado || !tema || !texto.trim()) {
      if (tema && !texto.trim()) document.getElementById(`${id}-texto`)?.focus()
      return
    }
    setEnviando(true)
    if (adjuntos.length) setAvance(0)
    try {
      const { detalle, pendientes, fallo } = await enviarASoporte({ base, ticketId: null, tema, texto: texto.trim(), archivos: adjuntos.map((a) => a.file), alAvanzar: setAvance })
      if (fallo) {
        toast.warning(`Ticket ${detalle.ticket.number} enviado, pero ${pendientes.length === 1 ? 'faltó 1 archivo' : `faltaron ${pendientes.length} archivos`}`, `${mensajeDeError(fallo)} Adjúntalo de nuevo en la conversación.`)
      } else {
        toast.success(`Ticket ${detalle.ticket.number} enviado`, horario.attending ? 'Te respondemos aquí mismo.' : textoDelHorario(horario, ahora).detalle)
      }
      alAbrir(detalle)
    } catch (falla) {
      toast.error('No se envió el ticket', mensajeDeError(falla))
      // Se cerro el servicio mientras escribia: que el formulario lo diga.
      if (falla instanceof ErrorApi && falla.status === 409) avisarSoporteCambiado()
      setEnviando(false)
      setAvance(null)
    }
  }

  // A quien ya escribio algo no se le borra: ve por que no sale y cuando puede enviarlo.
  if (cerrado && !enviando && !texto.trim() && !adjuntos.length) return <SoporteCerrado horario={horario} ahora={ahora} alVolver={alVolver} />

  return (
    <form onSubmit={enviar} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-6">
          <header className="flex items-start gap-3">
            {alVolver ? (
              <button type="button" onClick={alVolver} aria-label="Volver a mis tickets" className="-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-tinta-suave hover:bg-canvas hover:text-tinta lg:hidden">
                <ArrowLeft size={20} />
              </button>
            ) : (
              <span className="hidden h-11 w-11 shrink-0 place-items-center rounded-xl bg-primario-suave text-brand-700 sm:grid">
                <Headset size={24} weight="duotone" aria-hidden="true" />
              </span>
            )}
            <div>
              <h2 className="text-lg font-semibold tracking-[-0.01em] text-tinta">¿En qué te ayudamos?</h2>
              <p className="mt-0.5 text-sm leading-6 text-tinta-suave">Cuéntanos qué pasa y el equipo de Turnetix te responde aquí mismo.</p>
            </div>
          </header>

          <fieldset>
            <legend className={ROTULO_DE_CAMPO}>¿De qué se trata?</legend>
            <div className={estilos.temas}>
              {TEMAS.map((opcion) => {
                const Icono = ICONO_DEL_TEMA[opcion.id]
                const elegido = tema === opcion.id
                return (
                  <label
                    key={opcion.id}
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors focus-within:ring-2 focus-within:ring-brand-500',
                      elegido ? 'border-brand-600 bg-primario-suave' : 'border-borde bg-superficie hover:border-slate-300 hover:bg-canvas',
                    )}
                  >
                    <input type="radio" name={`${id}-tema`} value={opcion.id} checked={elegido} onChange={() => setTema(opcion.id)} className="sr-only" />
                    <Icono size={22} weight={elegido ? 'fill' : 'regular'} aria-hidden="true" className={cn('mt-0.5 shrink-0', elegido ? 'text-brand-700' : 'text-slate-500')} />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-tinta">{opcion.nombre}</span>
                      <span className="block text-[13px] leading-5 text-tinta-suave">{opcion.ejemplo}</span>
                    </span>
                  </label>
                )
              })}
            </div>
            {faltaTema ? (
              <p role="alert" className="mt-2 text-[13px] font-medium text-red-700">
                Elige de qué se trata.
              </p>
            ) : null}
          </fieldset>

          <div>
            <label htmlFor={`${id}-texto`} className={ROTULO_DE_CAMPO}>
              ¿Qué está pasando?
            </label>
            <textarea
              id={`${id}-texto`}
              rows={5}
              value={texto}
              maxLength={limites.textLength}
              onChange={(evento) => setTexto(evento.target.value)}
              onPaste={(evento) => agregar(archivosPegados(evento))}
              aria-invalid={faltaTexto}
              aria-describedby={`${id}-ayuda`}
              placeholder="Qué hacías, qué esperabas y qué pasó. Por ejemplo: el televisor de la entrada se quedó en negro desde las 8."
              className={cn(CONTROL, 'h-auto resize-y py-2.5 text-[15px] leading-6')}
            />
            {faltaTexto ? (
              <p role="alert" className="mt-1.5 text-[13px] font-medium text-red-700">
                Cuéntanos qué está pasando.
              </p>
            ) : null}
            <p id={`${id}-ayuda`} className="mt-1.5 flex items-start gap-1.5 text-[13px] leading-5 text-tinta-suave">
              <ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
              No escribas nombres ni documentos de pacientes, y tápalos en las fotos.
            </p>
          </div>

          <div
            className="rounded-xl border border-dashed border-slate-300 p-3"
            onDragOver={(evento) => evento.preventDefault()}
            onDrop={(evento) => {
              evento.preventDefault()
              agregar(evento.dataTransfer.files)
            }}
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <BotonDeAdjuntar alElegir={agregar} disabled={enviando} className="border border-borde bg-superficie px-3.5 text-tinta">
                Adjuntar
              </BotonDeAdjuntar>
              <p className="min-w-0 flex-1 text-[13px] leading-5 text-tinta-suave">
                Fotos, videos o archivos de hasta {tamanoDe(limites.fileBytes)}. Se borran al cerrar el ticket.
              </p>
            </div>
            {adjuntos.length ? (
              <div className="mt-3">
                <AdjuntosPorEnviar adjuntos={adjuntos} alQuitar={quitar} disabled={enviando} />
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="border-t border-borde bg-superficie px-4 py-3 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-2">
          <AvanceDeSubida fraccion={avance} />
          <div className="flex flex-wrap items-center justify-end gap-3">
            {horario.attending ? null : (
              <p role="status" className="min-w-0 flex-1 basis-60 text-[13px] leading-5 text-tinta-suave">
                {cerrado ? (
                  <>
                    <strong className="font-semibold text-tinta">{textoDelHorario(horario, ahora).titulo}.</strong> {conPunto(textoDelHorario(horario, ahora).detalle)} Copia lo que escribiste si vas a salir de esta página.
                  </>
                ) : (
                  <>Puedes enviarlo ya. {conPunto(textoDelHorario(horario, ahora).detalle)}</>
                )}
              </p>
            )}
            <Button type="submit" size="lg" loading={enviando} disabled={cerrado} className="w-full sm:w-auto">
              {enviando ? 'Enviando…' : 'Enviar ticket'}
            </Button>
          </div>
        </div>
      </div>
    </form>
  )
}
