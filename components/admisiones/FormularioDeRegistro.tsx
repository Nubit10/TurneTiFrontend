'use client'

/**
 * Registrar a quien llega sin cita (SPEC-39, SPEC-47, SPEC-53): Nombre y Apellido
 * grandes y a qué admisión va. Objetivo: menos de 5 segundos por persona.
 *
 * - Foco en Nombre al abrir; Enter en Nombre pasa a Apellido.
 * - Los errores van junto a su campo y lo escrito nunca se borra por un error.
 * - Con varias admisiones (portero) NINGUNA viene marcada: tocar una registra.
 *   Enter en Apellido lleva a elegirla, no elige por nadie.
 * - Con una sola, con la fija de la cuenta o dentro de una ventanilla va a esa:
 *   Enter en Apellido registra, y se puede cambiar.
 * - Al registrar: a dónde va, en grande, con Deshacer (20 s, llama a anular);
 *   el formulario queda limpio y con el foco en Nombre.
 * - Repetido (409 `already_waiting`): una ventana con [No] enfocado y
 *   [Sí, registrar] que reenvia con `confirmDuplicate`.
 */

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { ArrowCounterClockwise, CaretDown, CheckCircle, CircleNotch, MapPin, UserPlus } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { toast } from '@/components/ui/toast'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import { cn } from '@/lib/ui'
import CampoGrande from './CampoGrande'
import DestinosParaEnviar, { type Destinos } from './DestinosParaEnviar'
import { RUTA_REGISTRAR_PERSONA, rutaParaAnular } from '@/lib/contratos/admisiones'
import {
  colaEnPalabras,
  cuerpoDeRegistro,
  lugarEnGrande,
  ocupacionDelModulo,
  preguntaDeRepetido,
  problemaDelNombre,
  registroDesdeBackend,
  repetidoDesdeError,
  marcaRecomendada,
  salaSinPreguntar,
  type DestinoParaEnviar,
  type PersonaEnAdmision,
  type SalaParaRegistrar,
} from '@/lib/admisiones/backend'

/** Lo que alcanza a leerlo y decírselo a la persona. */
const MS_PARA_DESHACER = 20_000

/** El [No] del repetido: recibe el foco para que un Enter de mas no registre dos veces. */
const ID_BOTON_NO = 'registro-repetido-no'

type Errores = { nombre?: string; apellido?: string; sala?: string; general?: string }

export default function FormularioDeRegistro({
  salas,
  alCambiar,
  compacto = false,
  enfocar = true,
  deLaVentanilla = null,
  directo,
}: {
  salas: SalaParaRegistrar[]
  /** Se registro o se deshizo: quien lo usa relee "Mis registros" o la fila. */
  alCambiar?: () => void
  /** Dentro de Admisiones: sin el titulo grande. */
  compacto?: boolean
  /** Lleva el foco a Nombre al abrir. */
  enfocar?: boolean
  /** La sala de la ventanilla desde donde se registra: va a esa si no se toca otra. */
  deLaVentanilla?: string | null
  /**
   * «Registrar y enviar» de la ventanilla: los consultorios bajo el nombre. Con
   * ella, Enter no registra y la fila de admisiones queda plegada.
   */
  directo?: {
    destinos: Destinos
    enviandoA: string | null
    deshabilitado: boolean
    onElegir: (datos: { nombre: string; apellido: string }, destino: DestinoParaEnviar) => void
  }
}) {
  const [nombre, setNombre] = useState('')
  const [apellido, setApellido] = useState('')
  /** La admisión que se tocó para esta persona. */
  const [elegido, setElegido] = useState<string | null>(null)
  const [errores, setErrores] = useState<Errores>({})
  const [enviando, setEnviando] = useState(false)
  /** La admisión que se tocó y se está registrando (o espera el «ya está registrado»). */
  const [tocada, setTocada] = useState<string | null>(null)
  const [repetido, setRepetido] = useState<PersonaEnAdmision | null>(null)
  const [ultimo, setUltimo] = useState<{ persona: PersonaEnAdmision; antes: number } | null>(null)
  const [deshaciendo, setDeshaciendo] = useState(false)
  const [esperaAbierta, setEsperaAbierta] = useState(false)
  const campoNombre = useRef<HTMLInputElement>(null)
  const campoApellido = useRef<HTMLInputElement>(null)
  const grupoDeSalas = useRef<HTMLFieldSetElement>(null)

  const sinPreguntar = salaSinPreguntar(salas, deLaVentanilla)
  /** Varias y ninguna obvia: tocar la tarjeta registra. */
  const tocarRegistra = sinPreguntar === null
  // Si la que se tocó ya no existe, vuelve a la de siempre.
  const salaId = elegido && salas.some((s) => s.id === elegido) ? elegido : sinPreguntar

  useEffect(() => {
    if (enfocar) campoNombre.current?.focus()
  }, [enfocar])

  // El aviso con Deshacer se va solo.
  useEffect(() => {
    if (!ultimo) return
    const reloj = window.setTimeout(() => setUltimo(null), MS_PARA_DESHACER)
    return () => window.clearTimeout(reloj)
  }, [ultimo])

  const unaSola = salas.length === 1
  const conFila = !directo || esperaAbierta

  function revisar(): Errores {
    const e: Errores = {}
    const n = problemaDelNombre(nombre, 'nombre')
    const a = problemaDelNombre(apellido, 'apellido')
    if (n) e.nombre = n
    if (a) e.apellido = a
    return e
  }

  /** Nombre y apellido bien escritos; si no, marca el campo y lleva el foco. */
  function listos() {
    const e = revisar()
    setErrores(e)
    if (e.nombre) campoNombre.current?.focus()
    else if (e.apellido) campoApellido.current?.focus()
    return e.nombre || e.apellido ? null : { nombre, apellido }
  }

  async function registrar(destino: string | null, confirmarRepetido = false) {
    if (enviando || !listos()) return
    if (!destino) {
      setErrores({ sala: 'Toca a qué admisión va.' })
      grupoDeSalas.current?.focus()
      return
    }
    setTocada(destino)
    setEnviando(true)
    try {
      const r = registroDesdeBackend(
        await pedir<unknown>(RUTA_REGISTRAR_PERSONA, { method: 'POST', body: JSON.stringify(cuerpoDeRegistro(nombre, apellido, destino, confirmarRepetido)) }),
      )
      setRepetido(null)
      if (r?.tipo === 'registrada') setUltimo({ persona: r.persona, antes: r.antes })
      setElegido(null)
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
      else if (!unaSola && /sala|admisi[oó]n/i.test(mensaje)) setErrores({ sala: mensaje })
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

  /** Sin boton de registrar, el navegador no envia el formulario con Enter: se pide la admision aqui. */
  function alEnterEnApellido(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter' || !tocarRegistra || directo) return
    e.preventDefault()
    void registrar(null)
  }

  function enviar(e: FormEvent) {
    e.preventDefault()
    // Con consultorios a la vista, Enter no decide por nadie: se toca el destino.
    if (!directo) void registrar(salaId)
  }

  if (salas.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center">
        <p className="text-base font-semibold text-tinta">No hay admisiones para mandar personas</p>
        <p className="mt-1 text-sm text-slate-500">Pide al administrador que cree una con ventanillas activas, o que te habilite una en Usuarios.</p>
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
            <p className="text-sm text-slate-500">{tocarRegistra ? 'Escribe el nombre y toca a qué admisión va.' : 'Nombre, apellido y Enter.'}</p>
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
          enterKeyHint="next"
        />
        <CampoGrande
          id="registro-apellido"
          etiqueta="Apellido"
          valor={apellido}
          onCambio={(v) => {
            setApellido(v)
            if (errores.apellido) setErrores((x) => ({ ...x, apellido: undefined }))
          }}
          onKeyDown={alEnterEnApellido}
          error={errores.apellido}
          campo={campoApellido}
          autoComplete="family-name"
        />
      </div>

      {directo ? (
        <>
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-tinta">Registrar y enviar a</h3>
            <DestinosParaEnviar
              destinos={directo.destinos}
              enviandoA={directo.enviandoA}
              deshabilitado={directo.deshabilitado}
              onElegir={(destino) => {
                const datos = listos()
                if (datos) directo.onElegir(datos, destino)
              }}
            />
          </div>
          <button
            type="button"
            aria-expanded={esperaAbierta}
            onClick={() => setEsperaAbierta((v) => !v)}
            className="flex min-h-12 items-center gap-2 text-sm font-semibold text-brand-700 hover:underline"
          >
            <CaretDown size={16} weight="bold" className={cn('transition-transform', esperaAbierta && 'rotate-180')} aria-hidden="true" />
            Dejarla en la fila de admisiones
          </button>
        </>
      ) : null}

      {!conFila ? null : unaSola ? (
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <MapPin size={16} weight="fill" className="text-brand-600" aria-hidden="true" />
          Va a <strong className="font-semibold text-tinta">{salas[0].nombre}</strong>
          {salas[0].piso ? <span className="text-slate-500">({salas[0].piso})</span> : null}
        </p>
      ) : (
        <fieldset ref={grupoDeSalas} tabIndex={-1} className="min-w-0 focus:outline-none">
          <legend className="mb-2 text-base font-semibold text-tinta">
            ¿A qué admisión va?
            {tocarRegistra ? <span className="ml-2 text-sm font-normal text-slate-500">Al tocarla queda registrada.</span> : null}
          </legend>
          {/* Encima de las tarjetas: en el celular, debajo queda fuera de la vista. */}
          {errores.sala ? (
            <p role="alert" className="mb-2 text-sm font-medium text-red-600">
              {errores.sala}
            </p>
          ) : null}
          <div role={tocarRegistra ? 'group' : 'radiogroup'} className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {salas.map((s) => {
              const elegida = !tocarRegistra && s.id === salaId
              const registrandoAqui = tocarRegistra && enviando && tocada === s.id
              return (
                <button
                  key={s.id}
                  type="button"
                  role={tocarRegistra ? undefined : 'radio'}
                  aria-checked={tocarRegistra ? undefined : elegida}
                  aria-busy={registrandoAqui || undefined}
                  disabled={enviando}
                  onClick={() => {
                    setErrores((x) => ({ ...x, sala: undefined }))
                    if (tocarRegistra) void registrar(s.id)
                    else setElegido(s.id)
                  }}
                  className={cn(
                    'flex min-h-[4rem] items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
                    elegida || registrandoAqui ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-white hover:border-brand-300',
                  )}
                >
                  <span className="min-w-0">
                    <span className="block break-words text-base font-semibold text-tinta">{s.nombre}</span>
                    {s.piso ? <span className="block text-sm text-slate-600">{s.piso}</span> : null}
                    <span className="block text-xs text-slate-500">{ocupacionDelModulo(s)}</span>
                  </span>
                  {registrandoAqui ? (
                    <CircleNotch size={20} weight="bold" className="shrink-0 animate-spin text-brand-600" aria-label="Registrando" />
                  ) : marcaRecomendada(s, salas) ? (
                    <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">Recomendada</span>
                  ) : null}
                </button>
              )
            })}
          </div>
        </fieldset>
      )}

      {errores.general ? (
        <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">
          {errores.general}
        </p>
      ) : null}

      {conFila && !tocarRegistra ? (
        <Button
          type={directo ? 'button' : 'submit'}
          variant={directo ? 'secondary' : 'primary'}
          size="lg"
          loading={enviando}
          onClick={directo ? () => void registrar(salaId) : undefined}
          className="h-14 w-full text-lg sm:w-auto sm:min-w-[14rem]"
        >
          <UserPlus size={20} weight="bold" aria-hidden="true" />
          {directo ? 'Dejar en la fila' : 'Registrar'}
        </Button>
      ) : null}

      {/* A dónde va la última persona, en grande, con Deshacer unos segundos. */}
      <div aria-live="polite">
        {ultimo ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4">
            <div className="min-w-0 text-emerald-900">
              <p className="flex items-center gap-2 text-base font-medium">
                <CheckCircle size={22} weight="fill" className="shrink-0 text-emerald-600" aria-hidden="true" />
                {ultimo.persona.nombreCompleto} va a
              </p>
              <p className="mt-1 text-4xl font-bold leading-tight tracking-[-0.02em]">{lugarEnGrande(ultimo.persona.sala)}</p>
              <p className="mt-1 text-sm">{colaEnPalabras(ultimo.antes)}</p>
            </div>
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
        onSi={() => void registrar(tocada, true)}
      />
    </form>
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
            No registrar
          </Button>
          <Button type="button" onClick={onSi} loading={enviando} className="min-h-12">
            Registrar de todos modos
          </Button>
        </div>
      }
    >
      <p className="text-base text-slate-700">{persona ? preguntaDeRepetido(persona) : ''}</p>
    </Modal>
  )
}
