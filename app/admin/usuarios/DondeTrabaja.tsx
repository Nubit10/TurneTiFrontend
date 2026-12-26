'use client'

/**
 * «Dónde atiende»: el segundo paso de la ficha de un usuario (SPEC-56).
 *
 * - Admisionista: primero, si atiende en una ventanilla o solo trabaja con los
 *   consultorios (SPEC-65); con ventanilla, en cual y a que consultorios envia. Cada cosa se elige con UN toque: «La elige al entrar» es una
 *   opcion mas junto a las ventanillas, y un servicio entero se marca desde su
 *   titulo.
 * - Portero: a que salas puede mandar («Todas» es una opcion mas).
 *
 * Los datos son los de siempre (SPEC-47, SPEC-53): aqui solo cambia como se eligen.
 */
import { useId, useMemo, useState } from 'react'
import Link from 'next/link'
import { Stethoscope, Storefront } from '@phosphor-icons/react/dist/ssr'
import { Campo, Entrada, Seleccion } from '@/components/admin/Campos'
import { Casilla, Opcion } from '@/components/ui/casilla'
import type { ConsultorioQueLlama } from '@/lib/pantallas/que-muestra'
import { agruparPorPiso, nombreDelPiso, pisoYSala } from '@/lib/pantallas/pisos'
import { agruparPorServicio, type Sala } from '@/lib/pantallas/salas-del-backend'
import { SECCION_MODULOS_DE_ADMISIONES } from '@/lib/permissions/rutas'
import { numeroDelNombre } from '@/lib/turnos/nombre-consultorio'
import { nombresCortos } from '@/lib/usuarios/nombre-corto'
import { cn } from '@/lib/ui'

/** La sala con al menos una ventanilla activa. */
const conVentanillas = (s: Sala) => s.puestos.some((p) => p.activo)

const enlaceAVentanillas = (
  <Link href={SECCION_MODULOS_DE_ADMISIONES} className="font-semibold text-brand-700 hover:underline">
    Ventanillas
  </Link>
)

/** Una opcion elegible: el control, el nombre y, si hace falta, una linea chica. Zona de toque >= 44 px. */
const FICHA =
  'flex min-h-11 min-w-0 cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2 transition-colors hover:border-slate-300 hover:bg-slate-50 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50'

const REJILLA = 'grid grid-cols-1 gap-2 sm:grid-cols-3'

/** Titulo de cada bloque, con lo elegido a la derecha. */
function Titulo({ children, derecha }: { children: React.ReactNode; derecha?: React.ReactNode }) {
  return (
    <div className="mb-2.5 flex min-h-8 flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <h3 className="text-sm font-semibold text-tinta">{children}</h3>
      {derecha}
    </div>
  )
}

function Aviso({ children }: { children: React.ReactNode }) {
  return (
    <p role="note" className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
      {children}
    </p>
  )
}

/** «¿A qué salas puede mandar?» del portero (SPEC-53): todas, o las marcadas. */
export function SalasDelPortero({
  salas,
  error,
  elegidas,
  onChange,
}: {
  salas: Sala[] | null
  error: string | null
  /** null = a todas. */
  elegidas: readonly string[] | null
  onChange: (ids: string[] | null) => void
}) {
  if (error) return <p className="text-sm text-amber-700">{error}</p>
  if (salas === null) return <p className="text-sm text-slate-500">Cargando las salas…</p>
  // Una marcada que se quedó sin ventanillas se sigue viendo, para poder quitarla.
  const disponibles = salas.filter((s) => conVentanillas(s) || elegidas?.includes(s.id))
  if (disponibles.length === 0) {
    return <p className="text-sm text-slate-600">Todavía no hay salas con ventanillas. Créalas en {enlaceAVentanillas} y vuelve a esta ficha si quieres limitarlo a algunas.</p>
  }
  const cambiar = (id: string, marcada: boolean) => {
    const siguientes = marcada ? [...(elegidas ?? []), id] : (elegidas ?? []).filter((otra) => otra !== id)
    // Sin ninguna no podría mandar a nadie: vuelve a «Todas».
    onChange(siguientes.length ? siguientes : null)
  }
  return (
    <section>
      <Titulo>¿A qué salas puede mandar?</Titulo>
      <div className={REJILLA}>
        <label className={FICHA}>
          <Casilla checked={elegidas === null} onChange={() => onChange(null)} />
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-tinta">Todas</span>
            <span className="block text-xs leading-4 text-slate-500">También las que se creen</span>
          </span>
        </label>
      </div>
      {agruparPorPiso(disponibles).map((grupo) => (
        <div key={grupo.piso} role="group" aria-label={nombreDelPiso(grupo.piso ?? 0)} className="mt-3">
          <p className="mb-1.5 text-[13px] font-semibold text-slate-600">{nombreDelPiso(grupo.piso ?? 0)}</p>
          <div className={REJILLA}>
            {grupo.elementos.map((s) => (
              <label key={s.id} className={FICHA}>
                <Casilla checked={elegidas?.includes(s.id) ?? false} onChange={(e) => cambiar(s.id, e.target.checked)} />
                <span className="min-w-0">
                  <span className="block break-words text-sm font-semibold leading-5 text-tinta">{s.nombre}</span>
                  {conVentanillas(s) ? null : <span className="block text-xs leading-4 text-slate-500">Sin ventanillas activas</span>}
                </span>
              </label>
            ))}
          </div>
        </div>
      ))}
      <p className="mt-2.5 text-xs leading-5 text-slate-500">
        {elegidas?.length === 1 ? 'Con una sola no se le pregunta: todos van a esa.' : 'Al registrar a cada persona, toca a cuál de ellas va.'}
      </p>
    </section>
  )
}

/**
 * «¿Atiende en una ventanilla?» (SPEC-65). Es «Atención» dicho como pregunta:
 * sin ella no hay ventanilla que asignar ni consultorios a los que enviar.
 */
export function ComoAtiende({ atiende, puedeAtender, onChange }: { atiende: boolean; /** Quien edita puede dar «Atención». */ puedeAtender: boolean; onChange: (atiende: boolean) => void }) {
  const grupo = useId()
  const opciones = [
    {
      valor: true,
      icono: Storefront,
      titulo: 'Sí, en una ventanilla',
      ayuda: 'Llama por su nombre a quien llega sin cita, lo atiende y lo envía al consultorio.',
    },
    {
      valor: false,
      icono: Stethoscope,
      titulo: 'No, solo consultorios',
      ayuda: 'Registra la llegada de quien ya tiene cita y pasa a la fila de su médico. No necesita ventanilla.',
    },
  ]
  return (
    <section>
      <Titulo>¿Atiende en una ventanilla?</Titulo>
      <div role="radiogroup" aria-label="¿Atiende en una ventanilla?" className="grid gap-2 sm:grid-cols-2">
        {opciones.map(({ valor, icono: Icono, titulo, ayuda }) => (
          <label
            key={titulo}
            className={cn(
              'flex min-w-0 cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-white p-3.5 transition-colors hover:border-slate-300 hover:bg-slate-50 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50 has-[:checked]:ring-1 has-[:checked]:ring-brand-500',
              valor && !puedeAtender && !atiende && 'cursor-not-allowed opacity-60',
            )}
          >
            <Icono size={22} weight={atiende === valor ? 'fill' : 'regular'} className={cn('mt-0.5 shrink-0', atiende === valor ? 'text-brand-600' : 'text-slate-500')} aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-tinta">{titulo}</span>
              <span className="mt-0.5 block text-xs leading-5 text-slate-600">{ayuda}</span>
            </span>
            <Opcion name={grupo} checked={atiende === valor} disabled={valor && !puedeAtender && !atiende} onChange={() => onChange(valor)} className="mt-0.5" />
          </label>
        ))}
      </div>
    </section>
  )
}

/** Lo que pasa con quien no atiende en ventanilla: nada que elegir aqui. */
export function SinVentanilla({ dejaLibre }: { /** La ventanilla que tenia; queda libre al guardar. */ dejaLibre: string | null }) {
  return (
    <>
      <p className="rounded-lg bg-slate-50 px-3.5 py-3 text-sm leading-6 text-slate-700">
        No tienes que asignarle ventanilla ni consultorios: cada paciente pasa a la fila del médico con el que tiene la cita. En el paso siguiente eliges qué puede hacer.
      </p>
      {dejaLibre ? <Aviso>Al guardar, {dejaLibre} queda libre para otra persona.</Aviso> : null}
    </>
  )
}

export interface DondeAtiende {
  /** Su ventanilla de siempre; null = la elige cada vez que entra. */
  ventanillaId: string | null
  /** Si la elige al entrar: solo entre las de esta sala; null = entre todas. */
  salaId: string | null
}

/** «¿En qué ventanilla atiende?» de la admisionista (SPEC-53). Es el mismo dato que se ve en Ventanillas. */
export function VentanillaDeLaAdmisionista({
  salas,
  error,
  usuarioId,
  valor,
  onChange,
}: {
  salas: Sala[] | null
  error: string | null
  /** La cuenta que se edita; null = es nueva. */
  usuarioId: string | null
  valor: DondeAtiende
  onChange: (valor: DondeAtiende) => void
}) {
  const grupo = useId()
  if (error) return <p className="text-sm text-amber-700">{error}</p>
  if (salas === null) return <p className="text-sm text-slate-500">Cargando las ventanillas…</p>
  const conPuestos = salas.filter(conVentanillas)
  if (conPuestos.length === 0) {
    return (
      <section>
        <Titulo>¿En qué ventanilla atiende?</Titulo>
        <p className="text-sm text-slate-600">Todavía no hay ventanillas. Créalas en {enlaceAVentanillas}.</p>
      </section>
    )
  }
  const variasSalas = conPuestos.length > 1
  const elegida = conPuestos.flatMap((s) => s.puestos).find((p) => p.id === valor.ventanillaId)
  const otraPersona = elegida?.asignadaA && elegida.asignadaA.usuarioId !== usuarioId ? elegida.asignadaA.nombre : null

  return (
    <section>
      <Titulo>¿En qué ventanilla atiende?</Titulo>
      <div role="radiogroup" aria-label="¿En qué ventanilla atiende?" className={REJILLA}>
        <label className={FICHA}>
          <Opcion name={grupo} checked={valor.ventanillaId === null} onChange={() => onChange({ ...valor, ventanillaId: null })} />
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-tinta">La elige al entrar</span>
            <span className="block text-xs leading-4 text-slate-500">Entre las que estén libres</span>
          </span>
        </label>
        {conPuestos.flatMap((s) =>
          s.puestos
            .filter((p) => p.activo)
            .map((p) => (
              <label key={p.id} className={FICHA} title={`${p.nombre} · ${pisoYSala(s.piso, s.nombre)}`}>
                <Opcion name={grupo} checked={p.id === valor.ventanillaId} onChange={() => onChange({ ...valor, ventanillaId: p.id })} />
                <span className="min-w-0">
                  {/* El nombre va solo en su linea: junto al de la persona se cortaba el numero. */}
                  <span className="block text-sm font-semibold text-tinta">{p.nombre}</span>
                  <span className={cn('block truncate text-xs leading-4', p.asignadaA ? 'text-slate-500' : 'text-emerald-700')}>
                    {!p.asignadaA ? 'Libre' : p.asignadaA.usuarioId === usuarioId ? 'La suya' : `De ${p.asignadaA.nombre}`}
                  </span>
                  {variasSalas ? <span className="block break-words text-xs leading-4 text-slate-500">{pisoYSala(s.piso, s.nombre)}</span> : null}
                </span>
              </label>
            )),
        )}
      </div>
      {valor.ventanillaId === null && (variasSalas || valor.salaId) ? (
        <div className="mt-3 sm:max-w-xs">
          <Campo etiqueta="¿De qué sala puede elegir?">
            <Seleccion value={valor.salaId ?? ''} onChange={(e) => onChange({ ...valor, salaId: e.target.value || null })}>
              <option value="">De cualquiera</option>
              {salas
                .filter((s) => conVentanillas(s) || s.id === valor.salaId)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {pisoYSala(s.piso, s.nombre)}
                  </option>
                ))}
            </Seleccion>
          </Campo>
        </div>
      ) : null}
      {otraPersona ? (
        <Aviso>
          Al guardar, {otraPersona} se queda sin {elegida?.nombre} y elegirá una al entrar.
        </Aviso>
      ) : null}
    </section>
  )
}

const sinTildes = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es')

/** Con mas de estos ya no se encuentran de un vistazo: sale el buscador. */
const SIN_BUSCADOR_HASTA = 18

/** «¿A qué consultorios envía?» (SPEC-47): por servicio, en fichas; el titulo marca el servicio entero. */
export function ConsultoriosParaEnviar({
  consultorios,
  error,
  elegidos,
  onChange,
}: {
  /** null = todavia no cargan. */
  consultorios: readonly ConsultorioQueLlama[] | null
  error: string | null
  elegidos: readonly string[]
  onChange: (ids: string[]) => void
}) {
  const [busqueda, setBusqueda] = useState('')
  const marcados = useMemo(() => new Set(elegidos), [elegidos])
  const grupos = useMemo(() => {
    const q = sinTildes(busqueda.trim())
    return agruparPorServicio(consultorios ?? [])
      .map(({ servicio, consultorios: suyos }) => {
        const cortos = nombresCortos(suyos.map((c) => c.nombre), servicio)
        const fichas = suyos.map((c, i) => ({ ...c, corto: cortos[i] }))
        return { servicio, fichas: q ? fichas.filter((c) => sinTildes(`${c.nombre} ${c.numero ?? ''} ${servicio}`).includes(q)) : fichas }
      })
      .filter(({ fichas }) => fichas.length > 0)
  }, [consultorios, busqueda])

  if (error || !consultorios || consultorios.length === 0) {
    return (
      <section>
        <Titulo>¿A qué consultorios envía?</Titulo>
        {error ? (
          <p role="alert" className="text-sm text-amber-700">
            {error}
          </p>
        ) : (
          <p className="text-sm text-slate-500">{consultorios ? 'No hay consultorios. Créalos en Consultorios.' : 'Cargando los consultorios…'}</p>
        )}
      </section>
    )
  }

  const cambiar = (ids: readonly string[], marcar: boolean) => {
    const siguiente = new Set(marcados)
    for (const id of ids) {
      if (marcar) siguiente.add(id)
      else siguiente.delete(id)
    }
    onChange(consultorios.filter((c) => siguiente.has(c.id)).map((c) => c.id))
  }
  const cuantos = consultorios.filter((c) => marcados.has(c.id)).length
  const todos = cuantos === consultorios.length

  return (
    <section>
      <Titulo
        derecha={
          <span className="flex items-center gap-2">
            <span className="text-xs tabular-nums text-slate-500">
              {cuantos} de {consultorios.length}
            </span>
            <button
              type="button"
              onClick={() => cambiar(consultorios.map((c) => c.id), !todos)}
              className="min-h-8 rounded-lg px-2.5 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {todos ? 'Quitar todos' : 'Elegir todos'}
            </button>
          </span>
        }
      >
        ¿A qué consultorios envía?
      </Titulo>
      {consultorios.length > SIN_BUSCADOR_HASTA ? (
        <div className="mb-3">
          <Entrada type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por número, nombre o servicio" aria-label="Buscar consultorio" />
        </div>
      ) : null}
      {grupos.length === 0 ? <p className="text-sm text-slate-500">Ningún consultorio coincide con «{busqueda}».</p> : null}
      <div className="space-y-4">
        {grupos.map(({ servicio, fichas }) => {
          const ids = fichas.map((c) => c.id)
          const suyos = ids.filter((id) => marcados.has(id)).length
          return (
            <div key={servicio} role="group" aria-label={servicio}>
              <label className="mb-1.5 flex min-h-8 w-fit cursor-pointer items-center gap-2.5 pr-2">
                <Casilla checked={suyos === ids.length} onChange={(e) => cambiar(ids, e.target.checked)} aria-label={`Todos los de ${servicio}`} />
                <span className="text-[13px] font-semibold text-slate-700">{servicio}</span>
                <span className="text-xs tabular-nums text-slate-500">
                  {suyos} de {ids.length}
                </span>
              </label>
              <div className={REJILLA}>
                {fichas.map((c) => (
                  <label key={c.id} title={c.nombre} className={FICHA}>
                    <Casilla checked={marcados.has(c.id)} onChange={(e) => cambiar([c.id], e.target.checked)} aria-label={c.nombre} />
                    <span className="min-w-0">
                      <span className={cn('line-clamp-2 text-[13px] font-medium leading-[1.15rem]', c.activo ? 'text-tinta' : 'text-slate-500')}>{c.corto}</span>
                      {!c.activo ? (
                        <span className="block text-xs leading-4 text-slate-500">Inactivo</span>
                      ) : c.numero !== null && numeroDelNombre(c.nombre) !== c.numero ? (
                        <span className="block text-xs leading-4 text-slate-500">Número {c.numero}</span>
                      ) : null}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      {cuantos === 0 ? <Aviso>Sin ninguno, no podrá enviar personas a un médico.</Aviso> : null}
    </section>
  )
}
