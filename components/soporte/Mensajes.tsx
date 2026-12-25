'use client'

/** Lo dicho en un ticket (SPEC-66): por dias, con sus fotos, videos y archivos. */
import { useEffect, useRef, useState } from 'react'
import { DownloadSimple, FilePdf, FileText, FileX } from '@phosphor-icons/react'
import { buttonVariants } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { rutaDelArchivo } from '@/lib/api/soporte'
import type { BaseDeSoporte, MensajeDeSoporte } from '@/lib/contratos/soporte'
import { horaDe, porDia, tamanoDe, textoDelArchivoBorrado } from '@/lib/soporte/textos'
import { cn } from '@/lib/utils'
import { BurbujaEscribiendo } from './EnVivo'
import estilos from './soporte.module.css'

type ArchivoDelMensaje = NonNullable<MensajeDeSoporte['file']>

function Archivo({ archivo, ruta, propio, alAmpliar }: { archivo: ArchivoDelMensaje; ruta: string; propio: boolean; alAmpliar: () => void }) {
  if (!archivo.available) {
    return (
      <span className={cn('flex items-center gap-2 px-3.5 py-2.5 text-[13px] italic', propio ? 'text-brand-100' : 'text-tinta-suave')}>
        <FileX size={16} className="shrink-0" aria-hidden="true" />
        {textoDelArchivoBorrado(archivo.kind)}
      </span>
    )
  }
  if (archivo.kind === 'image') {
    return (
      <button type="button" onClick={alAmpliar} aria-label={`Ampliar ${archivo.name}`} className="block cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
        {/* eslint-disable-next-line @next/next/no-img-element -- archivo privado del ticket: sin copia en el optimizador */}
        <img src={ruta} alt={archivo.name} loading="lazy" className={estilos.foto} />
      </button>
    )
  }
  if (archivo.kind === 'video') {
    return <video src={ruta} controls preload="metadata" playsInline aria-label={archivo.name} className={estilos.video} />
  }
  const Icono = archivo.type === 'application/pdf' ? FilePdf : FileText
  return (
    <a
      href={ruta}
      target="_blank"
      rel="noopener noreferrer"
      className={cn('flex min-h-14 items-center gap-3 px-3.5 py-2.5 transition-colors', propio ? 'text-white hover:bg-brand-800' : 'text-tinta hover:bg-canvas')}
    >
      <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg', propio ? 'bg-brand-600' : 'bg-primario-suave text-brand-700')}>
        <Icono size={19} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{archivo.name}</span>
        <span className={cn('block text-xs', propio ? 'text-brand-100' : 'text-tinta-suave')}>{tamanoDe(archivo.bytes)}</span>
      </span>
      <DownloadSimple size={18} className="shrink-0" aria-hidden="true" />
    </a>
  )
}

function Burbuja({ mensaje, propio, conAutor, base, alAmpliar }: { mensaje: MensajeDeSoporte; propio: boolean; conAutor: boolean; base: BaseDeSoporte; alAmpliar: () => void }) {
  return (
    <li className={cn('flex flex-col', propio ? 'items-end' : 'items-start')}>
      {conAutor ? <span className="mb-1 mt-2 px-1 text-xs font-medium text-tinta-suave">{propio && !mensaje.automatic ? 'Tú' : mensaje.authorName}</span> : null}
      <div
        className={cn(
          estilos.burbuja,
          'overflow-hidden rounded-2xl',
          propio ? 'rounded-br-md bg-brand-700 text-white' : 'rounded-bl-md border border-borde bg-superficie text-tinta',
        )}
      >
        {mensaje.file ? <Archivo archivo={mensaje.file} ruta={rutaDelArchivo(base, mensaje.id)} propio={propio} alAmpliar={alAmpliar} /> : null}
        {mensaje.text ? <p className="whitespace-pre-wrap px-3.5 py-2 text-[15px] leading-6">{mensaje.text}</p> : null}
      </div>
      <time dateTime={mensaje.createdAt} className="mt-1 px-1 text-[11px] tabular-nums text-tinta-suave">
        {horaDe(mensaje.createdAt)}
        {mensaje.automatic ? ' · Respuesta automática' : ''}
      </time>
    </li>
  )
}

/** Lo que mide «está escribiendo», con holgura. */
const PIXELES_DE_LA_BURBUJA = 160

export function Mensajes({
  mensajes,
  base,
  soySoporte,
  puedoEscribir,
  ahora,
  escribe,
}: {
  mensajes: readonly MensajeDeSoporte[]
  base: BaseDeSoporte
  soySoporte: boolean
  puedoEscribir: boolean
  ahora: Date
  /** Quien esta escribiendo del otro lado, o `null`. */
  escribe: string | null
}) {
  const caja = useRef<HTMLDivElement>(null)
  const [ampliado, setAmpliado] = useState<MensajeDeSoporte | null>(null)
  const ultimo = mensajes.at(-1)?.id

  // Lo ultimo siempre a la vista: al abrir y con cada mensaje nuevo.
  useEffect(() => {
    const elemento = caja.current
    if (elemento) elemento.scrollTop = elemento.scrollHeight
  }, [ultimo])

  // «Está escribiendo» solo baja a quien ya estaba abajo: no le quita a nadie lo que lee.
  useEffect(() => {
    const elemento = caja.current
    if (escribe && elemento && elemento.scrollHeight - elemento.scrollTop - elemento.clientHeight < PIXELES_DE_LA_BURBUJA) elemento.scrollTop = elemento.scrollHeight
  }, [escribe])

  // El administrador que mira el ticket de otra persona no es ninguno de los dos.
  const esPropio = (mensaje: MensajeDeSoporte) => (soySoporte ? mensaje.fromSupport : puedoEscribir && !mensaje.fromSupport)

  return (
    <div ref={caja} className={cn(estilos.mensajes, 'custom-scrollbar bg-canvas px-4 py-4 sm:px-6')} role="log" aria-label="Conversación" tabIndex={0}>
      {porDia(mensajes, ahora).map(({ dia, mensajes: delDia }) => (
        <section key={dia} aria-label={dia}>
          <p className="my-3 text-center text-xs font-medium text-tinta-suave">{dia}</p>
          <ol className="space-y-2">
            {delDia.map((mensaje, i) => (
              <Burbuja
                key={mensaje.id}
                mensaje={mensaje}
                propio={esPropio(mensaje)}
                conAutor={delDia[i - 1]?.fromSupport !== mensaje.fromSupport || delDia[i - 1]?.authorName !== mensaje.authorName}
                base={base}
                alAmpliar={() => setAmpliado(mensaje)}
              />
            ))}
          </ol>
        </section>
      ))}
      {escribe ? <BurbujaEscribiendo quien={escribe} /> : null}

      <Modal
        open={ampliado !== null}
        onClose={() => setAmpliado(null)}
        title={ampliado?.file?.name}
        size="2xl"
        footer={
          ampliado?.file ? (
            <a href={rutaDelArchivo(base, ampliado.id)} download={ampliado.file.name} className={buttonVariants({ variant: 'secondary' })}>
              <DownloadSimple size={17} aria-hidden="true" />
              Descargar
            </a>
          ) : null
        }
      >
        {ampliado?.file ? (
          // eslint-disable-next-line @next/next/no-img-element -- archivo privado del ticket
          <img src={rutaDelArchivo(base, ampliado.id)} alt={ampliado.file.name} className="mx-auto max-h-[68dvh] max-w-full rounded-lg object-contain" />
        ) : null}
      </Modal>
    </div>
  )
}
