'use client'

/** Donde se escribe la respuesta (SPEC-66). Enter envia; Mayús + Enter baja de linea. */
import { useId, useRef, useState } from 'react'
import { PaperPlaneRight } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import { CONTROL } from '@/components/ui/estilos'
import { toast } from '@/components/ui/toast'
import { ErrorApi, mensajeDeError } from '@/lib/api/cliente'
import { avisarQueEscribo, enviarASoporte } from '@/lib/api/soporte'
import type { BaseDeSoporte, DetalleDelTicket } from '@/lib/contratos/soporte'
import { avisarSoporteCambiado } from '@/lib/soporte/aviso'
import { archivosDe } from '@/lib/soporte/textos'
import { cn } from '@/lib/utils'
import { AdjuntosPorEnviar, archivosPegados, AvanceDeSubida, BotonDeAdjuntar, useAdjuntos } from './Adjuntos'

/** En el celular, Enter baja de linea: el teclado no tiene Mayús + Enter a mano. */
const conTeclado = () => window.matchMedia('(pointer: fine)').matches

const MS_ENTRE_AVISOS = 3_000

export function Redactor({
  base,
  detalle,
  alEnviar,
  sugerencia,
  cerrado = false,
}: {
  base: BaseDeSoporte
  detalle: DetalleDelTicket
  alEnviar: (detalle: DetalleDelTicket) => void
  sugerencia: string
  /** Fuera de servicio no se envia. Lo que ya estaba escrito se queda a la vista. */
  cerrado?: boolean
}) {
  const { limits, ticket, other } = detalle
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [avance, setAvance] = useState<number | null>(null)
  const { adjuntos, agregar, quitar, dejar } = useAdjuntos(limits, archivosDe(ticket.messages))
  const campo = useRef<HTMLTextAreaElement>(null)
  const idDelCampo = useId()
  const avisadoEn = useRef(0)
  const listo = texto.trim() !== '' || adjuntos.length > 0

  function escribir(nuevo: string) {
    setTexto(nuevo)
    // Sin nadie del otro lado, no hay a quien decirle.
    if (!other.online || cerrado || !nuevo.trim() || Date.now() - avisadoEn.current < MS_ENTRE_AVISOS) return
    avisadoEn.current = Date.now()
    void avisarQueEscribo(base, ticket.id)
  }

  async function enviar() {
    if (!listo || enviando || cerrado) return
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
      avisadoEn.current = 0
      if (campo.current) campo.current.style.height = ''
      dejar(pendientes)
      if (fallo) toast.error(pendientes.length === 1 ? `No salió «${pendientes[0].name}»` : `No salieron ${pendientes.length} archivos`, mensajeDeError(fallo))
      alEnviar(nuevo)
    } catch (falla) {
      toast.error('No se envió', mensajeDeError(falla))
      // Se cerro el servicio o el ticket mientras escribia: que la pantalla lo diga.
      if (falla instanceof ErrorApi && falla.status === 409) avisarSoporteCambiado()
    } finally {
      setEnviando(false)
      setAvance(null)
      campo.current?.focus()
    }
  }

  if (cerrado && !listo && !enviando) return null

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
            escribir(evento.target.value)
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
        <Button type="submit" size="lg" disabled={!listo || cerrado} loading={enviando} aria-label="Enviar" className="shrink-0 px-3.5 sm:px-5">
          {enviando ? null : <PaperPlaneRight size={18} weight="fill" aria-hidden="true" />}
          <span className="hidden sm:inline">Enviar</span>
        </Button>
      </div>
    </form>
  )
}
