'use client'

/**
 * Piezas comunes de la guia para desarrolladores (SPEC-37): titulos con ancla,
 * secciones a dos columnas (texto a la izquierda, codigo fijo a la derecha),
 * avisos, tablas y la etiqueta de color del metodo HTTP.
 *
 * Los colores salen de las variables `--g-*` que pone la guia segun el tema.
 */
import type { ReactNode } from 'react'
import { ArrowClockwise, CloudSlash, Info, LinkSimple, ShieldCheck, Warning } from '@phosphor-icons/react'
import type { CampoDelEjemplo } from '@/lib/integraciones/guia'
import { cn } from '@/lib/ui'

export function Titulo({ id, children, nivel = 2, className }: { id: string; children: ReactNode; nivel?: 2 | 3; className?: string }) {
  const Etiqueta = nivel === 2 ? 'h2' : 'h3'
  return (
    <Etiqueta
      id={id}
      className={cn(
        'group flex scroll-mt-24 items-center gap-2 font-semibold tracking-[-0.02em] text-[var(--g-tinta)]',
        nivel === 2 ? 'text-[26px] leading-tight' : 'mt-10 text-lg',
        className,
      )}
    >
      {children}
      <a
        href={`#${id}`}
        className="rounded text-[var(--g-suave)] opacity-0 transition-opacity hover:text-[var(--g-acento)] focus:opacity-100 group-hover:opacity-100"
        aria-label="Enlace a esta sección"
      >
        <LinkSimple size={16} />
      </a>
    </Etiqueta>
  )
}

/** Antetitulo pequeño sobre el titulo de cada seccion ("Conceptos"). */
export function Antetitulo({ children }: { children: ReactNode }) {
  return <p className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--g-acento)]">{children}</p>
}

/**
 * Una seccion de la guia. Con `codigo`, en pantallas anchas el texto va a la
 * izquierda y el codigo a la derecha, fijo mientras se lee.
 */
export function Seccion({ children, codigo, className, id }: { children: ReactNode; codigo?: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cn('scroll-mt-24 border-t border-[var(--g-borde)] py-14 first:border-t-0 first:pt-2', className)}>
      {codigo ? (
        <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,460px)] xl:gap-12">
          <div className="min-w-0">{children}</div>
          <div className="min-w-0 space-y-4 xl:sticky xl:top-24 xl:self-start">{codigo}</div>
        </div>
      ) : (
        children
      )}
    </section>
  )
}

export const Parrafo = ({ children, className }: { children: ReactNode; className?: string }) => (
  <p className={cn('mt-3 text-[15px] leading-7 text-[var(--g-suave)]', className)}>{children}</p>
)

export const Mono = ({ children }: { children: ReactNode }) => (
  <code className="rounded-md border border-[var(--g-borde)] bg-[var(--g-superficie)] px-1.5 py-0.5 font-mono text-[0.84em] text-[var(--g-tinta)]">{children}</code>
)

export const Tarjeta = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cn('rounded-xl border border-[var(--g-borde)] bg-[var(--g-superficie)] p-5', className)}>{children}</div>
)

type TonoDeAviso = 'info' | 'privacidad' | 'cuidado'

const ESTILO_DEL_AVISO: Record<TonoDeAviso, { clase: string; icono: ReactNode }> = {
  info: { clase: 'border-[var(--g-acento-borde)] bg-[var(--g-acento-suave)]', icono: <Info size={20} weight="fill" className="text-[var(--g-acento)]" /> },
  privacidad: { clase: 'border-emerald-500/30 bg-emerald-500/10', icono: <ShieldCheck size={20} weight="fill" className="text-emerald-500" /> },
  cuidado: { clase: 'border-[var(--g-aviso-borde)] bg-[var(--g-aviso)]', icono: <Warning size={20} weight="fill" className="text-amber-500" /> },
}

export function Aviso({ tono = 'info', titulo, children, className }: { tono?: TonoDeAviso; titulo?: string; children: ReactNode; className?: string }) {
  const estilo = ESTILO_DEL_AVISO[tono]
  return (
    <div className={cn('mt-5 flex gap-3 rounded-xl border px-4 py-3.5 text-sm leading-6 text-[var(--g-tinta)]', estilo.clase, className)}>
      <span className="mt-0.5 shrink-0" aria-hidden>
        {estilo.icono}
      </span>
      <div>
        {titulo ? <p className="font-semibold">{titulo}</p> : null}
        <div className={titulo ? 'mt-0.5 text-[var(--g-suave)]' : ''}>{children}</div>
      </div>
    </div>
  )
}

export function Tabla({ columnas, children, className }: { columnas: string[]; children: ReactNode; className?: string }) {
  return (
    <div className={cn('mt-5 overflow-x-auto rounded-xl border border-[var(--g-borde)]', className)}>
      <table className="w-full text-left text-sm">
        <thead className="border-b border-[var(--g-borde)] bg-[var(--g-superficie)] text-[11px] uppercase tracking-[0.06em] text-[var(--g-suave)]">
          <tr>
            {columnas.map((c) => (
              <th key={c} scope="col" className="px-4 py-2.5 font-semibold">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--g-borde)]">{children}</tbody>
      </table>
    </div>
  )
}

export const Celda = ({ children, className }: { children: ReactNode; className?: string }) => (
  <td className={cn('px-4 py-3 align-top text-[var(--g-tinta)]', className)}>{children}</td>
)

const COLOR_DEL_METODO: Record<string, string> = {
  GET: 'bg-emerald-500/10 text-emerald-600 [[data-tema=oscuro]_&]:text-emerald-400 ring-emerald-500/25',
  POST: 'bg-sky-500/10 text-sky-600 [[data-tema=oscuro]_&]:text-sky-400 ring-sky-500/25',
  PUT: 'bg-amber-500/10 text-amber-600 [[data-tema=oscuro]_&]:text-amber-400 ring-amber-500/25',
  PATCH: 'bg-violet-500/10 text-violet-600 [[data-tema=oscuro]_&]:text-violet-400 ring-violet-500/25',
  DELETE: 'bg-rose-500/10 text-rose-600 [[data-tema=oscuro]_&]:text-rose-400 ring-rose-500/25',
  WS: 'bg-slate-500/10 text-[var(--g-suave)] ring-slate-500/25',
}

/** La etiqueta del metodo HTTP ("GET", "PUT"…); `WS` = solo por WebSocket o webhook. */
export function EtiquetaDelMetodo({ metodo, className }: { metodo: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-5 min-w-[46px] shrink-0 items-center justify-center rounded px-1.5 font-mono text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset',
        COLOR_DEL_METODO[metodo] ?? COLOR_DEL_METODO.WS,
        className,
      )}
    >
      {metodo === 'DELETE' ? 'DEL' : metodo}
    </span>
  )
}

/** Tabla "Campos" de un ejemplo: nombre, tipo y valor de muestra. */
export function TablaDeCampos({ campos, titulo = 'Campos de data' }: { campos: CampoDelEjemplo[]; titulo?: string }) {
  if (!campos.length) return null
  return (
    <div className="mt-6">
      <p className="text-sm font-semibold text-[var(--g-tinta)]">{titulo}</p>
      <ul className="mt-2 divide-y divide-[var(--g-borde)] border-y border-[var(--g-borde)]">
        {campos.map((c) => {
          const nivel = c.campo.split('.').length - 1
          return (
            <li key={c.campo} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2.5 text-sm" style={{ paddingLeft: nivel * 16 }}>
              <span className="font-mono font-semibold text-[var(--g-tinta)]">{c.campo.split('.').pop()}</span>
              <span className="text-xs text-[var(--g-suave)]">{c.tipo}</span>
              {c.ejemplo ? <span className="min-w-0 truncate font-mono text-xs text-[var(--g-suave)]">ej. {c.ejemplo}</span> : null}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/**
 * Lugar de una lista que sale del servidor (comandos, eventos, errores…)
 * mientras no llega: cargando, o por que no esta y como traerla.
 */
export function PendienteDelServidor({
  estado,
  que,
  alReintentar,
}: {
  estado: 'cargando' | 'error'
  que: string
  alReintentar: () => void
}) {
  if (estado === 'cargando') {
    return (
      <div className="mt-5 space-y-2" aria-busy="true" aria-label={`Cargando ${que}`}>
        {[92, 78, 85].map((w, i) => (
          <div key={i} className="h-11 animate-pulse rounded-lg bg-[var(--g-superficie)]" style={{ width: `${w}%` }} />
        ))}
      </div>
    )
  }
  return (
    <div className="mt-5 flex flex-col items-start gap-3 rounded-xl border border-dashed border-[var(--g-borde-fuerte)] p-5 sm:flex-row sm:items-center">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--g-superficie)] text-[var(--g-suave)]" aria-hidden>
        <CloudSlash size={20} />
      </span>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold text-[var(--g-tinta)]">{que[0].toUpperCase() + que.slice(1)} se leen del servidor</p>
        <p className="mt-0.5 text-[var(--g-suave)]">Aparecen aquí apenas la API responda. Lo demás de la guía ya se puede leer.</p>
      </div>
      <BotonReintentar alReintentar={alReintentar} />
    </div>
  )
}

export function BotonReintentar({ alReintentar, cargando = false }: { alReintentar: () => void; cargando?: boolean }) {
  return (
    <button
      type="button"
      onClick={alReintentar}
      disabled={cargando}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--g-borde)] bg-[var(--g-fondo)] px-3 text-sm font-semibold text-[var(--g-tinta)] transition-colors hover:border-[var(--g-acento)] hover:text-[var(--g-acento)] disabled:opacity-60"
    >
      <ArrowClockwise size={15} weight="bold" className={cargando ? 'animate-spin' : undefined} aria-hidden />
      {cargando ? 'Intentando…' : 'Reintentar'}
    </button>
  )
}
