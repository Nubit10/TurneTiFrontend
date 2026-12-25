'use client'

/** Donde se escribe la respuesta (SPEC-66). Enter envia; Mayús + Enter baja de linea. */
import { useId, useRef, useState } from 'react'
import { PaperPlaneRight } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import { CONTROL } from '@/components/ui/estilos'
import { toast } from '@/components/ui/toast'
import { mensajeDeError } from '@/lib/api/cliente'
import { enviarASoporte } from '@/lib/api/soporte'
import type { BaseDeSoporte, DetalleDelTicket } from '@/lib/contratos/soporte'
import { archivosDe } from '@/lib/soporte/textos'
import { cn } from '@/lib/utils'
import { AdjuntosPorEnviar, archivosPegados, AvanceDeSubida, BotonDeAdjuntar, useAdjuntos } from './Adjuntos'

/** En el celular, Enter baja de linea: el teclado no tiene Mayús + Enter a mano. */
const conTeclado = () => window.matchMedia('(pointer: fine)').matches

export function Redactor({ base, detalle, alEnviar, sugerencia }: { base: BaseDeSoporte; detalle: DetalleDelTicket; alEnviar: (detalle: DetalleDelTicket) => void; sugerencia: string }) {
  const { limits, ticket } = detalle
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [avance, setAvance] = useState<number | null>(null)
  const { adjuntos, agregar, quitar, dejar } = useAdjuntos(limits, archivosDe(ticket.messages))
  const campo = useRef<HTMLTextAreaElement>(null)
  const idDelCampo = useId()
  const listo = texto.trim() !== '' || adjuntos.length > 0

  async function enviar() {
    if (!listo || enviando) return
    setEnviando(true)
    if (adjuntos.length) setAvance(0)
    try {
      const { detalle: nuevo, pendientes, fallo } = await enviarASoporte({
        base,
        ticketId: ticket.id,
        texto: texto.trim(),
        archivos: adjuntos.map((a) => a.file),
        alAvanzar: setAvance,
      })
      setTexto('')
      if (campo.current) campo.current.style.height = ''
      dejar(pendientes)
      if (fallo) toast.error(pendientes.length === 1 ? `No salió «${pendientes[0].name}»` : `No salieron ${pendientes.length} archivos`, mensajeDeError(fallo))
      alEnviar(nuevo)
    } catch (falla) {
      toast.error('No se envió', mensajeDeError(falla))
    } finally {
      setEnviando(false)
      setAvance(null)
      campo.current?.focus()
    }
  }

  return (
    <form
      className="space-y-2 border-t border-borde bg-superficie p-3 sm:px-4"
      onSubmit={(evento) => {
        evento.preventDefault()
        void enviar()
      }}
      onDragOver={(evento) => evento.preventDefault()}
      onDrop={(evento) => {
        evento.preventDefault()
        agregar(evento.dataTransfer.files)
      }}
    >
      <AdjuntosPorEnviar adjuntos={adjuntos} alQuitar={quitar} disabled={enviando} />
      <AvanceDeSubida fraccion={avance} />
      <div className="flex items-end gap-2">
        <BotonDeAdjuntar alElegir={agregar} disabled={enviando} />
        <label htmlFor={idDelCampo} className="sr-only">
          Escribe un mensaje
        </label>
        <textarea
          id={idDelCampo}
          ref={campo}
          rows={1}
          value={texto}
          maxLength={limits.textLength}
          readOnly={enviando}
          placeholder={sugerencia}
          onChange={(evento) => {
            setTexto(evento.target.value)
            evento.target.style.height = 'auto'
            evento.target.style.height = `${Math.min(evento.target.scrollHeight + 2, 160)}px`
          }}
          onPaste={(evento) => agregar(archivosPegados(evento))}
          onKeyDown={(evento) => {
            if (evento.key !== 'Enter' || evento.shiftKey || evento.nativeEvent.isComposing || !conTeclado()) return
            evento.preventDefault()
            void enviar()
          }}
          className={cn(CONTROL, 'h-auto min-h-11 resize-none py-2.5 text-[15px] leading-6')}
        />
        <Button type="submit" size="lg" disabled={!listo} loading={enviando} aria-label="Enviar" className="shrink-0 px-3.5 sm:px-5">
          {enviando ? null : <PaperPlaneRight size={18} weight="fill" aria-hidden="true" />}
          <span className="hidden sm:inline">Enviar</span>
        </Button>
      </div>
    </form>
  )
}
