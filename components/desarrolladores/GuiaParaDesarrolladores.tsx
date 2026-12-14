'use client'

/**
 * La guia publica para desarrolladores (`/desarrolladores`, SPEC-37), al
 * estilo de una referencia de API (Scalar, Stripe): barra lateral con el logo,
 * el buscador (Ctrl K) y el indice por grupos; contenido a dos columnas, el
 * texto a la izquierda y el codigo a la derecha.
 *
 * Carga UNA vez el manifiesto del Backend (`GET /api/v1/integration/spec`, sin
 * token). Si no llega, la guia se lee igual: solo las listas que salen del
 * manifiesto (comandos, eventos, errores…) esperan, cada una con "Reintentar".
 *
 * Tema claro y oscuro (el logo cambia de version para leerse en los dos) y
 * "curl · JavaScript · Python", recordados en este navegador.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, CaretDown, CaretRight, List, MagnifyingGlass, Moon, Sun, X } from '@phosphor-icons/react'
import { LogoTurnetix } from '@/components/brand/Turnetix'
import { pedir, mensajeDeError } from '@/lib/api/cliente'
import { RUTA_DEL_MANIFIESTO, type Manifiesto } from '@/lib/contratos/integraciones'
import { buscarEnIndice, entradasDelIndice, indiceDeLaGuia, type GrupoDelIndice } from '@/lib/integraciones/guia'
import { CLAVE_DEL_LENGUAJE, LENGUAJES, esLenguaje, leerManifiesto, type Lenguaje } from '@/lib/integraciones/manifiesto'
import { cn } from '@/lib/ui'
import { BotonReintentar, EtiquetaDelMetodo } from './piezas'
import { SeccionesDeLaGuia, type EstadoDelManifiesto } from './SeccionesDeLaGuia'

type Tema = 'claro' | 'oscuro'
const CLAVE_DEL_TEMA = 'digiturno-desarrolladores-tema'

const PALETAS: Record<Tema, Record<string, string>> = {
  claro: {
    '--g-fondo': '#ffffff',
    '--g-lateral': '#f8fafc',
    '--g-superficie': '#f6f8fb',
    '--g-tinta': '#0f172a',
    '--g-suave': '#55627a',
    '--g-borde': '#e5e9f0',
    '--g-borde-fuerte': '#cbd3df',
    '--g-acento': '#1f5eff',
    '--g-acento-suave': '#eef3ff',
    '--g-acento-borde': '#bcd0ff',
    '--g-aviso': '#fffaeb',
    '--g-aviso-borde': '#f5d27a',
  },
  oscuro: {
    '--g-fondo': '#0b1120',
    '--g-lateral': '#0e1527',
    '--g-superficie': '#121b30',
    '--g-tinta': '#e6eaf2',
    '--g-suave': '#97a3b8',
    '--g-borde': '#1e2a44',
    '--g-borde-fuerte': '#2e3d5e',
    '--g-acento': '#6f9bff',
    '--g-acento-suave': '#14234a',
    '--g-acento-borde': '#2b4687',
    '--g-aviso': '#2a2210',
    '--g-aviso-borde': '#7a5a12',
  },
}

export default function GuiaParaDesarrolladores() {
  const [manifiesto, setManifiesto] = useState<Manifiesto | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(true)
  const [lenguaje, setLenguaje] = useState<Lenguaje>('curl')
  const [tema, setTema] = useState<Tema>('claro')
  const [menuAbierto, setMenuAbierto] = useState(false)
  const [buscando, setBuscando] = useState(false)

  const grupos = useMemo(() => indiceDeLaGuia(manifiesto), [manifiesto])
  const activa = useSeccionVisible(grupos)
  const estado: EstadoDelManifiesto = manifiesto ? 'listo' : cargando ? 'cargando' : 'error'

  const cargar = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const leido = leerManifiesto(await pedir<unknown>(RUTA_DEL_MANIFIESTO, { sinRedirigirAlLogin: true }))
      if (!leido) throw new Error('La respuesta del servidor no es la documentación.')
      setManifiesto(leido)
    } catch (e) {
      setError(mensajeDeError(e) ?? 'Sin respuesta del servidor.')
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar])

  // Preferencias de este navegador (tras pintar: el servidor no las conoce).
  useEffect(() => {
    const guardado = localStorage.getItem(CLAVE_DEL_LENGUAJE)
    if (esLenguaje(guardado)) setLenguaje(guardado)
    const temaGuardado = localStorage.getItem(CLAVE_DEL_TEMA)
    if (temaGuardado === 'claro' || temaGuardado === 'oscuro') setTema(temaGuardado)
    else if (window.matchMedia('(prefers-color-scheme: dark)').matches) setTema('oscuro')
  }, [])

  // Con el manifiesto ya pintado, un enlace con ancla baja a su titulo.
  useEffect(() => {
    if (!manifiesto || !window.location.hash) return
    document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView()
  }, [manifiesto])

  // Ctrl K / ⌘K o "/" abren el buscador.
  useEffect(() => {
    function alTeclear(e: KeyboardEvent) {
      const escribiendo = e.target instanceof HTMLElement && (e.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName))
      if ((e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !escribiendo)) {
        e.preventDefault()
        setBuscando(true)
      }
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [])

  // Con el menu del celular abierto, la pagina de atras no se desplaza.
  useEffect(() => {
    if (!menuAbierto) return
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = antes
    }
  }, [menuAbierto])

  function elegirLenguaje(l: Lenguaje) {
    setLenguaje(l)
    localStorage.setItem(CLAVE_DEL_LENGUAJE, l)
  }

  function alternarTema() {
    const nuevo = tema === 'claro' ? 'oscuro' : 'claro'
    setTema(nuevo)
    localStorage.setItem(CLAVE_DEL_TEMA, nuevo)
  }

  function irA(id: string) {
    setMenuAbierto(false)
    setBuscando(false)
    const destino = document.getElementById(id)
    if (!destino) return
    history.replaceState(null, '', `#${id}`)
    destino.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  const ubicacion = useMemo(() => entradasDelIndice(grupos).find((e) => e.id === activa) ?? null, [grupos, activa])

  return (
    <div
      style={PALETAS[tema] as React.CSSProperties}
      className="min-h-[100dvh] bg-[var(--g-fondo)] text-[var(--g-tinta)] antialiased [color-scheme:light] data-[tema=oscuro]:[color-scheme:dark]"
      data-tema={tema}
    >
      {/* Barra lateral: fija en pantallas anchas, cajon en el celular. */}
      {menuAbierto ? <div className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[2px] lg:hidden" onClick={() => setMenuAbierto(false)} aria-hidden /> : null}
      <aside
        id="indice-de-la-guia"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[288px] flex-col border-r border-[var(--g-borde)] bg-[var(--g-lateral)] transition-transform duration-200 lg:z-30 lg:translate-x-0',
          menuAbierto ? 'translate-x-0 shadow-2xl' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 px-5">
          <Link href="/" aria-label="Turnetix, ir al inicio" className="shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--g-acento)]">
            <LogoTurnetix alto={24} fondo={tema} />
          </Link>
          <span className="rounded-md border border-[var(--g-borde)] bg-[var(--g-fondo)] px-2 py-0.5 text-[11px] font-semibold text-[var(--g-suave)]">API {manifiesto?.version ?? 'v1'}</span>
          <button
            type="button"
            onClick={() => setMenuAbierto(false)}
            className="grid h-9 w-9 place-items-center rounded-lg text-[var(--g-suave)] hover:bg-[var(--g-superficie)] lg:hidden"
            aria-label="Cerrar el índice"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-4 pb-3">
          <button
            type="button"
            onClick={() => setBuscando(true)}
            className="flex h-10 w-full items-center gap-2 rounded-lg border border-[var(--g-borde)] bg-[var(--g-fondo)] px-3 text-sm text-[var(--g-suave)] transition-colors hover:border-[var(--g-borde-fuerte)]"
          >
            <MagnifyingGlass size={16} aria-hidden />
            <span className="flex-1 text-left">Buscar en la guía</span>
            <kbd className="rounded border border-[var(--g-borde)] bg-[var(--g-superficie)] px-1.5 font-sans text-[11px]">Ctrl K</kbd>
          </button>
        </div>

        <nav aria-label="Índice de la guía" className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-6">
          <IndiceLateral grupos={grupos} activa={activa} estado={estado} alElegir={irA} />
        </nav>

        <div className="shrink-0 space-y-3 border-t border-[var(--g-borde)] px-5 py-4">
          <EstadoDeLaApi estado={estado} />
          <Link href="/" className="flex items-center gap-1.5 text-sm text-[var(--g-suave)] hover:text-[var(--g-tinta)]">
            <ArrowLeft size={14} aria-hidden />
            Volver a turnetix
          </Link>
        </div>
      </aside>

      <div className="lg:pl-[288px]">
        <header className="sticky top-0 z-20 border-b border-[var(--g-borde)] bg-[var(--g-fondo)]">
          <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-[var(--g-borde)] text-[var(--g-tinta)] lg:hidden"
                onClick={() => setMenuAbierto(true)}
                aria-expanded={menuAbierto}
                aria-controls="indice-de-la-guia"
                aria-label="Abrir el índice"
              >
                <List size={20} />
              </button>
              <Link href="/" aria-label="Turnetix, ir al inicio" className="shrink-0 lg:hidden">
                <LogoTurnetix alto={20} fondo={tema} />
              </Link>
              <p className="hidden min-w-0 items-center gap-1.5 truncate text-sm lg:flex" aria-live="polite">
                <span className="text-[var(--g-suave)]">{ubicacion?.grupo ?? 'Primeros pasos'}</span>
                <CaretRight size={12} className="shrink-0 text-[var(--g-suave)]" aria-hidden />
                <span className={cn('truncate font-medium text-[var(--g-tinta)]', ubicacion?.mono && 'font-mono')}>{ubicacion?.titulo ?? 'Introducción'}</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setBuscando(true)}
                className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--g-borde)] text-[var(--g-suave)] hover:text-[var(--g-tinta)] lg:hidden"
                aria-label="Buscar en la guía"
              >
                <MagnifyingGlass size={17} />
              </button>
              <div className="hidden items-center gap-2 sm:flex">
                <span className="text-xs text-[var(--g-suave)]">Ejemplos en</span>
                <div role="radiogroup" aria-label="Lenguaje de los ejemplos" className="flex rounded-lg border border-[var(--g-borde)] bg-[var(--g-superficie)] p-0.5">
                  {LENGUAJES.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      role="radio"
                      aria-checked={lenguaje === l.id}
                      onClick={() => elegirLenguaje(l.id)}
                      className={cn(
                        'rounded-md px-2.5 py-1 text-xs font-semibold transition-colors',
                        lenguaje === l.id ? 'bg-[var(--g-fondo)] text-[var(--g-tinta)] shadow-sm ring-1 ring-[var(--g-borde)]' : 'text-[var(--g-suave)] hover:text-[var(--g-tinta)]',
                      )}
                    >
                      {l.texto}
                    </button>
                  ))}
                </div>
              </div>
              <select
                aria-label="Lenguaje de los ejemplos"
                value={lenguaje}
                onChange={(e) => esLenguaje(e.target.value) && elegirLenguaje(e.target.value)}
                className="h-9 rounded-lg border border-[var(--g-borde)] bg-[var(--g-fondo)] px-2 text-xs font-semibold text-[var(--g-tinta)] sm:hidden"
              >
                {LENGUAJES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.texto}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={alternarTema}
                className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--g-borde)] text-[var(--g-suave)] transition-colors hover:text-[var(--g-tinta)]"
                aria-label={tema === 'claro' ? 'Usar tema oscuro' : 'Usar tema claro'}
                title={tema === 'claro' ? 'Tema oscuro' : 'Tema claro'}
              >
                {tema === 'claro' ? <Moon size={17} /> : <Sun size={17} />}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1280px] px-4 pt-10 sm:px-8">
          {estado === 'error' ? (
            <div role="status" className="mb-10 flex flex-col gap-3 rounded-xl border border-[var(--g-aviso-borde)] bg-[var(--g-aviso)] px-4 py-3.5 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold text-[var(--g-tinta)]">Sin conexión con la API en este momento</p>
                <p className="mt-0.5 text-[var(--g-suave)]">
                  La guía se puede leer completa; los comandos, eventos, errores y límites aparecen cuando el servidor responda.
                  {error ? <span className="block text-xs opacity-80">Detalle: {error}</span> : null}
                </p>
              </div>
              <BotonReintentar alReintentar={() => void cargar()} cargando={cargando} />
            </div>
          ) : null}
          <SeccionesDeLaGuia manifiesto={manifiesto} estado={estado} lenguaje={lenguaje} alReintentar={() => void cargar()} />
        </main>
        <footer className="border-t border-[var(--g-borde)]">
          <div className="mx-auto flex max-w-[1280px] flex-col gap-2 px-4 py-6 text-xs text-[var(--g-suave)] sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <p>© Turnetix · by Nubitech</p>
            <p>¿Dudas con la integración? Escríbanos desde la página de contacto.</p>
          </div>
        </footer>
      </div>

      {buscando ? <BuscadorDeLaGuia grupos={grupos} alCerrar={() => setBuscando(false)} alElegir={irA} /> : null}
    </div>
  )
}

/* ───────────────────────────── Indice lateral ───────────────────────────── */

function IndiceLateral({
  grupos,
  activa,
  estado,
  alElegir,
}: {
  grupos: GrupoDelIndice[]
  activa: string | null
  estado: EstadoDelManifiesto
  alElegir: (id: string) => void
}) {
  const [plegados, setPlegados] = useState<Record<string, boolean>>({})
  const lista = useRef<HTMLUListElement>(null)

  // La entrada activa siempre a la vista dentro del indice.
  useEffect(() => {
    if (!activa) return
    lista.current?.querySelector(`[data-entrada="${CSS.escape(activa)}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [activa])

  return (
    <ul ref={lista} className="space-y-6">
      {grupos.map((g) => {
        const contieneActiva = g.entradas.some((e) => e.id === activa)
        const abierto = !g.plegable || (plegados[g.id] ?? contieneActiva)
        const [primera, ...resto] = g.entradas
        const visibles = g.plegable ? [primera] : g.entradas
        const ocultas = g.plegable ? resto : []
        return (
          <li key={g.id}>
            <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--g-suave)]">{g.titulo}</p>
            <ul className="space-y-px">
              {visibles.map((e) => (
                <EntradaLateral key={e.id} entrada={e} activa={activa === e.id} alElegir={alElegir} />
              ))}
              {g.plegable ? (
                ocultas.length ? (
                  <li>
                    <button
                      type="button"
                      onClick={() => setPlegados((p) => ({ ...p, [g.id]: !abierto }))}
                      aria-expanded={abierto}
                      className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[13px] text-[var(--g-suave)] hover:bg-[var(--g-superficie)] hover:text-[var(--g-tinta)]"
                    >
                      <CaretDown size={12} weight="bold" className={cn('transition-transform', !abierto && '-rotate-90')} aria-hidden />
                      {abierto ? 'Ocultar' : 'Ver'} {ocultas.length} {g.id === 'comandos' ? 'comandos' : 'eventos'}
                    </button>
                    {abierto ? (
                      <ul className="ml-3 mt-px space-y-px border-l border-[var(--g-borde)] pl-2">
                        {ocultas.map((e) => (
                          <EntradaLateral key={e.id} entrada={e} activa={activa === e.id} alElegir={alElegir} />
                        ))}
                      </ul>
                    ) : null}
                  </li>
                ) : (
                  <li className="px-2 py-1.5 text-[13px] text-[var(--g-suave)]">{estado === 'cargando' ? 'Cargando…' : 'Se cargan del servidor'}</li>
                )
              ) : null}
            </ul>
          </li>
        )
      })}
    </ul>
  )
}

function EntradaLateral({
  entrada,
  activa,
  alElegir,
}: {
  entrada: GrupoDelIndice['entradas'][number]
  activa: boolean
  alElegir: (id: string) => void
}) {
  return (
    <li>
      <a
        href={`#${entrada.id}`}
        data-entrada={entrada.id}
        aria-current={activa ? 'location' : undefined}
        onClick={(ev) => {
          ev.preventDefault()
          alElegir(entrada.id)
        }}
        className={cn(
          'flex items-center gap-2 rounded-md px-2 py-1.5 text-[13.5px] transition-colors',
          activa ? 'bg-[var(--g-acento-suave)] font-medium text-[var(--g-acento)]' : 'text-[var(--g-suave)] hover:bg-[var(--g-superficie)] hover:text-[var(--g-tinta)]',
        )}
      >
        {entrada.metodo ? <EtiquetaDelMetodo metodo={entrada.metodo} className="h-[18px] min-w-[40px] text-[9px]" /> : null}
        <span className={cn('min-w-0 truncate', entrada.mono && 'font-mono text-[12.5px]')}>{entrada.titulo}</span>
      </a>
    </li>
  )
}

function EstadoDeLaApi({ estado }: { estado: EstadoDelManifiesto }) {
  const { color, texto } =
    estado === 'listo'
      ? { color: 'bg-emerald-500', texto: 'API en línea' }
      : estado === 'cargando'
        ? { color: 'bg-slate-400 animate-pulse', texto: 'Conectando con la API…' }
        : { color: 'bg-amber-500', texto: 'API sin conexión' }
  return (
    <p className="flex items-center gap-2 text-xs text-[var(--g-suave)]" role="status">
      <span className={cn('h-2 w-2 rounded-full', color)} aria-hidden />
      {texto}
    </p>
  )
}

/* ───────────────────────────── Buscador (Ctrl K) ───────────────────────────── */

function BuscadorDeLaGuia({ grupos, alCerrar, alElegir }: { grupos: GrupoDelIndice[]; alCerrar: () => void; alElegir: (id: string) => void }) {
  const [consulta, setConsulta] = useState('')
  const [marcada, setMarcada] = useState(0)
  const resultados = useMemo(() => buscarEnIndice(grupos, consulta).slice(0, 40), [grupos, consulta])
  const lista = useRef<HTMLUListElement>(null)

  useEffect(() => {
    lista.current?.querySelector('[data-marcada="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [marcada])

  function alTeclear(e: React.KeyboardEvent) {
    if (e.key === 'Escape') alCerrar()
    else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setMarcada((i) => Math.min(i + 1, resultados.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setMarcada((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && resultados[marcada]) {
      e.preventDefault()
      alElegir(resultados[marcada].id)
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-slate-950/50 px-4 pt-[12vh] backdrop-blur-[2px]" onMouseDown={alCerrar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Buscar en la guía"
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--g-borde)] bg-[var(--g-fondo)] shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={alTeclear}
      >
        <div className="flex items-center gap-3 border-b border-[var(--g-borde)] px-4">
          <MagnifyingGlass size={18} className="text-[var(--g-suave)]" aria-hidden />
          <input
            autoFocus
            value={consulta}
            onChange={(e) => {
              setConsulta(e.target.value)
              setMarcada(0)
            }}
            placeholder="Buscar comandos, eventos, errores, temas…"
            aria-label="Buscar en la guía"
            aria-controls="resultados-de-la-guia"
            className="h-14 flex-1 bg-transparent text-[15px] text-[var(--g-tinta)] outline-none placeholder:text-[var(--g-suave)]"
          />
          <kbd className="rounded border border-[var(--g-borde)] px-1.5 text-[11px] text-[var(--g-suave)]">Esc</kbd>
        </div>
        <ul id="resultados-de-la-guia" ref={lista} role="listbox" className="custom-scrollbar max-h-[50vh] overflow-y-auto p-2">
          {resultados.map((r, i) => (
            <li key={r.id} role="option" aria-selected={i === marcada} data-marcada={i === marcada}>
              <button
                type="button"
                onMouseMove={() => setMarcada(i)}
                onClick={() => alElegir(r.id)}
                className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left', i === marcada ? 'bg-[var(--g-acento-suave)]' : '')}
              >
                {r.metodo ? <EtiquetaDelMetodo metodo={r.metodo} /> : null}
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate text-sm font-medium text-[var(--g-tinta)]', r.mono && 'font-mono')}>{r.titulo}</span>
                  {r.detalle ? <span className="block truncate text-xs text-[var(--g-suave)]">{r.detalle}</span> : null}
                </span>
                <span className="shrink-0 text-[11px] text-[var(--g-suave)]">{r.grupo}</span>
              </button>
            </li>
          ))}
          {resultados.length === 0 ? <li className="px-3 py-10 text-center text-sm text-[var(--g-suave)]">Nada coincide con «{consulta}». Pruebe con otra palabra.</li> : null}
        </ul>
        <div className="flex items-center gap-4 border-t border-[var(--g-borde)] px-4 py-2.5 text-[11px] text-[var(--g-suave)]">
          <span>↑ ↓ para moverse</span>
          <span>Enter para abrir</span>
        </div>
      </div>
    </div>
  )
}

/**
 * La seccion que se esta leyendo, para marcarla en el indice: la ultima cuyo
 * comienzo ya paso bajo la cabecera. Al llegar al final, la ultima.
 */
function useSeccionVisible(grupos: GrupoDelIndice[]): string | null {
  const [activa, setActiva] = useState<string | null>('inicio')
  useEffect(() => {
    const ids = [...new Set(entradasDelIndice(grupos).map((e) => e.id))]
    let cuadro = 0
    function medir() {
      cuadro = 0
      const elementos = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => el !== null)
      if (!elementos.length) return
      const alFinal = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
      let actual = elementos[0]
      for (const el of elementos) {
        if (el.getBoundingClientRect().top <= 140) actual = el
        else break
      }
      setActiva(alFinal ? elementos[elementos.length - 1].id : actual.id)
    }
    function alDesplazar() {
      if (!cuadro) cuadro = requestAnimationFrame(medir)
    }
    medir()
    window.addEventListener('scroll', alDesplazar, { passive: true })
    window.addEventListener('resize', alDesplazar)
    return () => {
      window.removeEventListener('scroll', alDesplazar)
      window.removeEventListener('resize', alDesplazar)
      if (cuadro) cancelAnimationFrame(cuadro)
    }
  }, [grupos])
  return activa
}
