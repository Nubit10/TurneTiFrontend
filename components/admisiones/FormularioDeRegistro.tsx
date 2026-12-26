'use client'

/**
 * Registrar a quien llega sin cita (SPEC-39, SPEC-53): Nombre y Apellido
 * grandes y a qué ventanilla va (SPEC-75): piso, sala y, en cada una, sus
 * ventanillas con lo que hace cada una. Objetivo: menos de 5 segundos por persona.
 *
 * - Foco en Nombre al abrir; Enter en Nombre pasa a Apellido.
 * - Los errores van junto a su campo y lo escrito nunca se borra por un error.
 * - Con varias ventanillas NINGUNA viene marcada: tocar una registra.
 *   Enter en Apellido lleva a elegirla, no elige por nadie.
 * - Con una sola, o si la sala de la cuenta tiene una sola, va a esa:
 *   Enter en Apellido registra, y se puede cambiar.
 * - Al registrar: a dónde va, en grande, con Deshacer (20 s, llama a anular);
 *   el formulario queda limpio y con el foco en Nombre.
 * - Repetido (409 `already_waiting`): una ventana con [No] enfocado y
 *   [Sí, registrar] que reenvia con `confirmDuplicate`.
 */

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Armchair, ArrowCounterClockwise, CheckCircle, CircleNotch, MapPin, UserPlus } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { toast } from '@/components/ui/toast'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import { cn } from '@/lib/ui'
import { agruparPorPiso, nombreDelPiso, pisoYSala } from '@/lib/pantallas/pisos'
import CampoGrande from './CampoGrande'
import ChipsDeFunciones from './ChipsDeFunciones'
import { RUTA_REGISTRAR_PERSONA, rutaParaAnular } from '@/lib/contratos/admisiones'
import {
  colaEnPalabras,
  cuerpoDeRegistro,
  destinoSinPreguntar,
  destinosDeRegistro,
  lugarEnGrande,
  ocupacionDeLaVentanilla,
  ocupacionDelModulo,
  preguntaDeRepetido,
  problemaDelNombre,
  registroDesdeBackend,
  repetidoDesdeError,
  type DestinoDeRegistro,
  type PersonaEnAdmision,
  type SalaParaRegistrar,
} from '@/lib/admisiones/backend'

/** Lo que alcanza a leerlo y decírselo a la persona. */
const MS_PARA_DESHACER = 20_000

/** El [No] del repetido: recibe el foco para que un Enter de mas no registre dos veces. */
const ID_BOTON_NO = 'registro-repetido-no'

type Errores = { nombre?: string; apellido?: string; destino?: string; general?: string }

export default function FormularioDeRegistro({
  salas,
  alCambiar,
  estado,
}: {
  salas: SalaParaRegistrar[]
  /** Se registro o se deshizo: quien lo usa relee "Mis registros". */
  alCambiar?: () => void
  /** A la derecha del titulo: si la pantalla esta en vivo. */
  estado?: ReactNode
}) {
  const [nombre, setNombre] = useState('')
  const [apellido, setApellido] = useState('')
  /** La clave del destino que se tocó para esta persona. */
  const [elegido, setElegido] = useState<string | null>(null)
  const [errores, setErrores] = useState<Errores>({})
  const [enviando, setEnviando] = useState(false)
  /** El destino que se tocó y se está registrando (o espera el «ya está registrado»). */
  const [tocado, setTocado] = useState<DestinoDeRegistro | null>(null)
  const [repetido, setRepetido] = useState<PersonaEnAdmision | null>(null)
  const [ultimo, setUltimo] = useState<{ persona: PersonaEnAdmision; antes: number } | null>(null)
  const [deshaciendo, setDeshaciendo] = useState(false)
  const campoNombre = useRef<HTMLInputElement>(null)
  const campoApellido = useRef<HTMLInputElement>(null)
  const grupoDeDestinos = useRef<HTMLFieldSetElement>(null)

  const destinos = destinosDeRegistro(salas)
  const conDestinos = salas.filter((s) => destinos.some((d) => d.sala.id === s.id))
  const sinPreguntar = destinoSinPreguntar(salas)
  /** Varias y ninguna obvia: tocar la tarjeta registra. */
  const tocarRegistra = sinPreguntar === null
  // Si el que se tocó ya no existe, vuelve al de siempre.
  const destino = destinos.find((d) => d.clave === elegido) ?? sinPreguntar

  useEffect(() => {
    campoNombre.current?.focus()
  }, [])

  // El aviso con Deshacer se va solo.
  useEffect(() => {
    if (!ultimo) return
    const reloj = window.setTimeout(() => setUltimo(null), MS_PARA_DESHACER)
    return () => window.clearTimeout(reloj)
  }, [ultimo])

  const unica = destinos.length === 1 ? destinos[0] : null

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
    return !e.nombre && !e.apellido
  }

  async function registrar(a: DestinoDeRegistro | null, confirmarRepetido = false) {
    if (enviando || !listos()) return
    if (!a) {
      setErrores({ destino: 'Toca la ventanilla a la que va.' })
      grupoDeDestinos.current?.focus()
      return
    }
    setTocado(a)
    setEnviando(true)
    try {
      const r = registroDesdeBackend(
        await pedir<unknown>(RUTA_REGISTRAR_PERSONA, { method: 'POST', body: JSON.stringify(cuerpoDeRegistro(nombre, apellido, a, confirmarRepetido)) }),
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
      else if (!unica && /sala|ventanilla|admisi[oó]n/i.test(mensaje)) {
        setErrores({ destino: mensaje })
        // La que se tocó ya no sirve (la apagaron o la movieron): se releen.
        alCambiar?.()
      } else setErrores({ general: mensaje })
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
    if (e.key !== 'Enter' || !tocarRegistra) return
    e.preventDefault()
    void registrar(null)
  }

  function enviar(e: FormEvent) {
    e.preventDefault()
    void registrar(destino)
  }

  if (destinos.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center">
        <p className="text-base font-semibold text-tinta">No hay ventanillas para mandar personas</p>
        <p className="mt-1 text-sm text-slate-500">Pide al administrador que cree una en Ventanillas, o que te habilite su sala en Usuarios.</p>
      </div>
    )
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.01em] text-tinta">¿Quién llegó?</h2>
          <p className="text-sm text-slate-500">{tocarRegistra ? 'Escribe el nombre y toca la ventanilla a la que va.' : 'Nombre, apellido y Enter.'}</p>
        </div>
        {estado}
      </div>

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

      {unica ? (
        <p className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <MapPin size={16} weight="fill" className="text-brand-600" aria-hidden="true" />
          <span>
            Va a <strong className="font-semibold text-tinta">{[pisoYSala(unica.sala.piso, unica.sala.nombre), unica.ventanilla?.nombre].filter(Boolean).join(' · ')}</strong>
          </span>
          {unica.ventanilla ? <ChipsDeFunciones funciones={unica.ventanilla.funciones} /> : null}
        </p>
      ) : (
        <fieldset ref={grupoDeDestinos} tabIndex={-1} className="min-w-0 focus:outline-none">
          <legend className="mb-2 text-base font-semibold text-tinta">
            ¿A qué ventanilla va?
            {tocarRegistra ? <span className="ml-2 text-sm font-normal text-slate-500">Al tocarla queda registrada.</span> : null}
          </legend>
          {/* Encima de las tarjetas: en el celular, debajo queda fuera de la vista. */}
          {errores.destino ? (
            <p role="alert" className="mb-2 text-sm font-medium text-red-600">
              {errores.destino}
            </p>
          ) : null}
          <div role={tocarRegistra ? 'group' : 'radiogroup'} aria-label="¿A qué ventanilla va?" className="space-y-5">
            {agruparPorPiso(conDestinos).map((grupo) => {
              const piso = grupo.piso === null ? 'Sin piso' : nombreDelPiso(grupo.piso)
              return (
                <div key={grupo.piso} role="group" aria-label={piso}>
                  <p className="mb-2 text-sm font-bold text-tinta">{piso}</p>
                  <div className="space-y-4 border-l-2 border-slate-200 pl-3 sm:pl-4">
                    {grupo.elementos.map((sala) => (
                      <div key={sala.id} role="group" aria-label={sala.nombre}>
                        <p className="mb-1.5 flex items-start gap-1.5 text-sm font-semibold text-slate-600">
                          <Armchair size={16} weight="fill" className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
                          <span className="min-w-0 break-words">{sala.nombre}</span>
                        </p>
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {destinos
                            .filter((d) => d.sala.id === sala.id)
                            .map((d) => (
                              <TarjetaDelDestino
                                key={d.clave}
                                destino={d}
                                comoRadio={!tocarRegistra}
                                elegida={!tocarRegistra && d.clave === destino?.clave}
                                registrando={tocarRegistra && enviando && tocado?.clave === d.clave}
                                deshabilitada={enviando}
                                onTocar={() => {
                                  setErrores((x) => ({ ...x, destino: undefined }))
                                  if (tocarRegistra) void registrar(d)
                                  else setElegido(d.clave)
                                }}
                              />
                            ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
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

      {!tocarRegistra ? (
        <Button type="submit" size="lg" loading={enviando} className="h-14 w-full text-lg sm:w-auto sm:min-w-[14rem]">
          <UserPlus size={20} weight="bold" aria-hidden="true" />
          Registrar
        </Button>
      ) : null}

      {/* A dónde va la última persona, en grande, con Deshacer unos segundos. Se queda pegada abajo, a la
          vista aunque haya muchas ventanillas, hasta que se escribe a la siguiente: no tapa la elección. */}
      <div aria-live="polite" className={!ultimo ? 'sr-only' : nombre || apellido ? undefined : 'sticky bottom-4 z-10'}>
        {ultimo ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 shadow-lg shadow-emerald-900/10">
            <div className="min-w-0 text-emerald-900">
              <p className="flex items-center gap-2 text-base font-medium">
                <CheckCircle size={22} weight="fill" className="shrink-0 text-emerald-600" aria-hidden="true" />
                {ultimo.persona.nombreCompleto} va a
              </p>
              <p className="mt-1 break-words text-2xl font-bold sm:text-3xl leading-tight tracking-[-0.02em]">{lugarEnGrande(ultimo.persona.sala)}</p>
              {ultimo.persona.ventanilla ? <p className="mt-1 text-lg font-semibold">Espera el llamado de {ultimo.persona.ventanilla.nombre}</p> : null}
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
        onSi={() => void registrar(tocado, true)}
      />
    </form>
  )
}

/** Una ventanilla: su nombre, lo que hace y cuántos esperan. Con una API anterior, la sala. */
function TarjetaDelDestino({
  destino,
  comoRadio,
  elegida,
  registrando,
  deshabilitada,
  onTocar,
}: {
  destino: DestinoDeRegistro
  comoRadio: boolean
  elegida: boolean
  registrando: boolean
  deshabilitada: boolean
  onTocar: () => void
}) {
  const { sala, ventanilla } = destino
  return (
    <button
      type="button"
      role={comoRadio ? 'radio' : undefined}
      aria-checked={comoRadio ? elegida : undefined}
      aria-busy={registrando || undefined}
      disabled={deshabilitada}
      onClick={onTocar}
      className={cn(
        'flex min-h-[4rem] min-w-0 flex-col gap-1 rounded-xl border-2 px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
        elegida || registrando ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-white hover:border-brand-300',
      )}
    >
      <span className="flex w-full items-center justify-between gap-2">
        <span className="min-w-0 break-words text-base font-semibold text-tinta">{ventanilla?.nombre ?? sala.nombre}</span>
        {registrando ? <CircleNotch size={20} weight="bold" className="shrink-0 animate-spin text-brand-600" aria-label="Registrando" /> : null}
      </span>
      {ventanilla ? <ChipsDeFunciones funciones={ventanilla.funciones} /> : null}
      <span className="text-[13px] text-slate-600">{ventanilla ? ocupacionDeLaVentanilla(ventanilla) : ocupacionDelModulo(sala)}</span>
    </button>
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
