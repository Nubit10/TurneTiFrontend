'use client'

/**
 * Registrar a quien llega sin cita (SPEC-39): Nombre y Apellido grandes, la
 * sala en tarjetas y "Registrar". Objetivo: menos de 5 segundos por persona.
 *
 * - Foco en Nombre al abrir; Enter en Nombre pasa a Apellido; Enter en
 *   Apellido registra.
 * - Los errores van junto a su campo y lo escrito nunca se borra por un error.
 * - La sala se preselecciona (la de la cuenta, o la ultima usada) y con una
 *   sola sala no se pregunta.
 * - Al registrar: aviso verde con Deshacer (8 s, llama a anular); el
 *   formulario queda limpio y con el foco en Nombre, con la misma sala.
 * - Repetido (409 `already_waiting`): una ventana con [No] enfocado y
 *   [Sí, registrar] que reenvia con `confirmDuplicate`.
 */

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { ArrowCounterClockwise, CheckCircle, MapPin, UserPlus } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { toast } from '@/components/ui/toast'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import { cn } from '@/lib/ui'
import { RUTA_REGISTRAR_PERSONA, rutaParaAnular } from '@/lib/contratos/admisiones'
import {
  LLAVE_ULTIMA_SALA_DE_REGISTRO,
  avisoDeRegistro,
  cuerpoDeRegistro,
  preguntaDeRepetido,
  problemaDelNombre,
  registroDesdeBackend,
  repetidoDesdeError,
  salaPreseleccionada,
  type PersonaEnAdmision,
  type SalaParaRegistrar,
} from '@/lib/admisiones/backend'

const MS_PARA_DESHACER = 8000

/** El [No] del repetido: recibe el foco para que un Enter de mas no registre dos veces. */
const ID_BOTON_NO = 'registro-repetido-no'

function leerUltimaSala(): string | null {
  try {
    return window.localStorage.getItem(LLAVE_ULTIMA_SALA_DE_REGISTRO)
  } catch {
    return null
  }
}

function guardarUltimaSala(id: string) {
  try {
    window.localStorage.setItem(LLAVE_ULTIMA_SALA_DE_REGISTRO, id)
  } catch {
    // Sin almacenamiento: la proxima vez se elige otra vez.
  }
}

type Errores = { nombre?: string; apellido?: string; sala?: string; general?: string }

export default function FormularioDeRegistro({
  salas,
  alCambiar,
  compacto = false,
}: {
  salas: SalaParaRegistrar[]
  /** Se registro o se deshizo: quien lo usa relee "Mis registros" o la fila. */
  alCambiar?: () => void
  /** Dentro de Admisiones: sin el titulo grande. */
  compacto?: boolean
}) {
  const [nombre, setNombre] = useState('')
  const [apellido, setApellido] = useState('')
  const [salaId, setSalaId] = useState<string | null>(null)
  const [errores, setErrores] = useState<Errores>({})
  const [enviando, setEnviando] = useState(false)
  const [repetido, setRepetido] = useState<PersonaEnAdmision | null>(null)
  const [ultimo, setUltimo] = useState<{ persona: PersonaEnAdmision; texto: string } | null>(null)
  const [deshaciendo, setDeshaciendo] = useState(false)
  const campoNombre = useRef<HTMLInputElement>(null)
  const campoApellido = useRef<HTMLInputElement>(null)

  // La sala elegida se mantiene; si deja de existir, se vuelve a preseleccionar.
  useEffect(() => {
    if (salaId && salas.some((s) => s.id === salaId)) return
    setSalaId(salaPreseleccionada(salas, leerUltimaSala()))
  }, [salas, salaId])

  useEffect(() => {
    campoNombre.current?.focus()
  }, [])

  // El aviso con Deshacer se va solo a los 8 s.
  useEffect(() => {
    if (!ultimo) return
    const reloj = window.setTimeout(() => setUltimo(null), MS_PARA_DESHACER)
    return () => window.clearTimeout(reloj)
  }, [ultimo])

  const unaSola = salas.length === 1

  function revisar(): Errores {
    const e: Errores = {}
    const n = problemaDelNombre(nombre, 'nombre')
    const a = problemaDelNombre(apellido, 'apellido')
    if (n) e.nombre = n
    if (a) e.apellido = a
    if (!salaId) e.sala = 'Elige la sala a la que va.'
    return e
  }

  async function registrar(confirmarRepetido = false) {
    if (enviando) return
    const e = revisar()
    setErrores(e)
    if (e.nombre) return campoNombre.current?.focus()
    if (e.apellido) return campoApellido.current?.focus()
    if (e.sala || !salaId) return
    setEnviando(true)
    try {
      const r = registroDesdeBackend(
        await pedir<unknown>(RUTA_REGISTRAR_PERSONA, { method: 'POST', body: JSON.stringify(cuerpoDeRegistro(nombre, apellido, salaId, confirmarRepetido)) }),
      )
      guardarUltimaSala(salaId)
      setRepetido(null)
      if (r?.tipo === 'registrada') setUltimo({ persona: r.persona, texto: avisoDeRegistro(r.persona, r.antes) })
      setNombre('')
      setApellido('')
      setErrores({})
      campoNombre.current?.focus()
      alCambiar?.()
    } catch (err) {
      const ya = err instanceof ErrorApi ? repetidoDesdeError(err.status, err.cuerpo) : null
      if (ya) {
        setRepetido(ya)
        return
      }
      // El mensaje de la API va junto al campo que nombra; si no nombra ninguno, abajo.
      const mensaje = mensajeDeError(err) ?? 'No se pudo registrar. Intenta de nuevo.'
      if (/apellido/i.test(mensaje)) setErrores({ apellido: mensaje })
      else if (/nombre/i.test(mensaje)) setErrores({ nombre: mensaje })
      else if (/sala/i.test(mensaje)) setErrores({ sala: mensaje })
      else setErrores({ general: mensaje })
    } finally {
      setEnviando(false)
    }
  }

  async function deshacer() {
    if (!ultimo || deshaciendo) return
    setDeshaciendo(true)
    try {
      await pedir(rutaParaAnular(ultimo.persona.id), { method: 'POST' })
      toast.info('Registro deshecho', ultimo.persona.nombreCompleto)
      setUltimo(null)
      alCambiar?.()
    } catch (err) {
      toast.error('No se pudo deshacer', mensajeDeError(err))
    } finally {
      setDeshaciendo(false)
      campoNombre.current?.focus()
    }
  }

  function alEnterEnNombre(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter') return
    e.preventDefault()
    campoApellido.current?.focus()
  }

  function enviar(e: FormEvent) {
    e.preventDefault()
    void registrar()
  }

  if (salas.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center">
        <p className="text-base font-semibold text-tinta">No hay salas con puestos de admisión</p>
        <p className="mt-1 text-sm text-slate-500">Pide al administrador que cree un puesto en Salas y televisores.</p>
      </div>
    )
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-5">
      {!compacto ? (
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white">
            <UserPlus size={22} weight="fill" />
          </span>
          <div>
            <h2 className="text-xl font-semibold tracking-[-0.01em] text-tinta">Registrar persona</h2>
            <p className="text-sm text-slate-500">Nombre, apellido y Enter. La sala se queda para la siguiente.</p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <CampoGrande
          id="registro-nombre"
          etiqueta="Nombre"
          valor={nombre}
          onCambio={(v) => {
            setNombre(v)
            if (errores.nombre) setErrores((x) => ({ ...x, nombre: undefined }))
          }}
          onKeyDown={alEnterEnNombre}
          error={errores.nombre}
          campo={campoNombre}
          autoComplete="given-name"
        />
        <CampoGrande
          id="registro-apellido"
          etiqueta="Apellido"
          valor={apellido}
          onCambio={(v) => {
            setApellido(v)
            if (errores.apellido) setErrores((x) => ({ ...x, apellido: undefined }))
          }}
          error={errores.apellido}
          campo={campoApellido}
          autoComplete="family-name"
        />
      </div>

      {unaSola ? (
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <MapPin size={16} weight="fill" className="text-brand-600" aria-hidden="true" />
          Va a <strong className="font-semibold text-tinta">{salas[0].nombre}</strong>
          {salas[0].piso ? <span className="text-slate-500">({salas[0].piso})</span> : null}
        </p>
      ) : (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-tinta">¿A qué sala va?</legend>
          <div role="radiogroup" className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {salas.map((s) => {
              const elegida = s.id === salaId
              return (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={elegida}
                  onClick={() => {
                    setSalaId(s.id)
                    setErrores((x) => ({ ...x, sala: undefined }))
                  }}
                  className={cn(
                    'flex min-h-[4rem] items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
                    elegida ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-white hover:border-brand-300',
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-base font-semibold text-tinta">{s.nombre}</span>
                    <span className="block text-xs text-slate-500">
                      {s.piso ?? 'Sin piso'}
                      {s.mia ? ' · tu sala' : ''}
                    </span>
                  </span>
                  <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold', s.esperando > 0 ? 'bg-brand-100 text-brand-800' : 'bg-slate-100 text-slate-500')}>
                    {s.esperando === 1 ? '1 esperando' : `${s.esperando} esperando`}
                  </span>
                </button>
              )
            })}
          </div>
          {errores.sala ? (
            <p role="alert" className="mt-2 text-sm font-medium text-red-600">
              {errores.sala}
            </p>
          ) : null}
        </fieldset>
      )}

      {errores.general ? (
        <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">
          {errores.general}
        </p>
      ) : null}

      <Button type="submit" size="lg" loading={enviando} className="h-14 w-full text-lg sm:w-auto sm:min-w-[14rem]">
        <UserPlus size={20} weight="bold" aria-hidden="true" />
        Registrar
      </Button>

      {/* El aviso verde de lo ultimo registrado, con Deshacer unos segundos. */}
      <div aria-live="polite">
        {ultimo ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
            <p className="flex items-center gap-2.5 text-base font-medium text-emerald-900">
              <CheckCircle size={22} weight="fill" className="shrink-0 text-emerald-600" aria-hidden="true" />
              {ultimo.texto}
            </p>
            <Button type="button" variant="secondary" onClick={() => void deshacer()} loading={deshaciendo} className="min-h-12">
              <ArrowCounterClockwise size={16} weight="bold" aria-hidden="true" />
              Deshacer
            </Button>
          </div>
        ) : null}
      </div>

      <VentanaDeRepetido
        persona={repetido}
        enviando={enviando}
        onNo={() => {
          setRepetido(null)
          campoNombre.current?.focus()
        }}
        onSi={() => void registrar(true)}
      />
    </form>
  )
}

function CampoGrande({
  id,
  etiqueta,
  valor,
  onCambio,
  onKeyDown,
  error,
  campo,
  autoComplete,
}: {
  id: string
  etiqueta: string
  valor: string
  onCambio: (v: string) => void
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void
  error?: string
  campo: React.RefObject<HTMLInputElement | null>
  autoComplete: string
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-tinta">
        {etiqueta}
      </label>
      <input
        ref={campo}
        id={id}
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        onKeyDown={onKeyDown}
        autoComplete={autoComplete}
        autoCapitalize="words"
        spellCheck={false}
        enterKeyHint={id === 'registro-nombre' ? 'next' : 'done'}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(
          'h-14 w-full rounded-xl border-2 bg-white px-4 text-lg text-tinta placeholder:text-slate-400 focus:outline-none focus:ring-4',
          error ? 'border-red-400 focus:border-red-500 focus:ring-red-100' : 'border-slate-200 focus:border-brand-500 focus:ring-brand-100',
        )}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm font-medium text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function VentanaDeRepetido({ persona, enviando, onNo, onSi }: { persona: PersonaEnAdmision | null; enviando: boolean; onNo: () => void; onSi: () => void }) {
  // El Modal enfoca su caja en el siguiente cuadro; [No] va despues, para que Enter no registre por error.
  useEffect(() => {
    if (!persona) return
    // Se reintenta unos cuadros: el Modal monta y enfoca su caja despues de este efecto.
    const relojes = [60, 160, 320].map((ms) => window.setTimeout(() => document.getElementById(ID_BOTON_NO)?.focus(), ms))
    return () => relojes.forEach((r) => window.clearTimeout(r))
  }, [persona])

  return (
    <Modal
      open={persona !== null}
      onClose={onNo}
      size="sm"
      title="Ya está registrado"
      footer={
        <div className="flex w-full justify-end gap-2">
          <Button id={ID_BOTON_NO} type="button" variant="secondary" onClick={onNo} className="min-h-12 min-w-[6rem]">
            No
          </Button>
          <Button type="button" onClick={onSi} loading={enviando} className="min-h-12">
            Sí, registrar
          </Button>
        </div>
      }
    >
      <p className="text-base text-slate-700">{persona ? preguntaDeRepetido(persona) : ''}</p>
    </Modal>
  )
}
