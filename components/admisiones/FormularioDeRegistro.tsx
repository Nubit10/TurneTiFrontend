'use client'

/**
 * Registrar a quien llega sin cita (SPEC-39, SPEC-53) por pasos (SPEC-76):
 * quién llegó, a qué ventanilla va y confirmar. Nada se registra sin confirmar.
 *
 * - Foco en Nombre al abrir; Enter en Nombre pasa a Apellido, y en Apellido, al paso que sigue.
 * - Tocar la ventanilla la elige y pasa a confirmar. Ninguna viene con el foco:
 *   un Enter de más no elige por nadie.
 * - Con una sola, o si la sala de la cuenta tiene una sola, se pasa derecho a
 *   confirmar, y allí se puede cambiar si hay otras.
 * - Los errores van junto a su campo y lo escrito nunca se borra por un error.
 * - Al registrar vuelve al primer paso, limpio, y dice a dónde va la persona, en
 *   grande, con Deshacer (20 s, llama a anular).
 * - Repetido (409 `already_waiting`): una ventana con [No] enfocado y
 *   [Sí, registrar] que reenvia con `confirmDuplicate`.
 */

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { ArrowCounterClockwise, ArrowRight, CheckCircle, PencilSimple } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { PasosDeVentana } from '@/components/ui/PasosDeVentana'
import { toast } from '@/components/ui/toast'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import { iniciales } from '@/lib/consultorio/vista-del-medico'
import CampoGrande from './CampoGrande'
import ConfirmarRegistro from './ConfirmarRegistro'
import ElegirVentanilla from './ElegirVentanilla'
import { RUTA_REGISTRAR_PERSONA, rutaParaAnular } from '@/lib/contratos/admisiones'
import {
  colaEnPalabras,
  cuerpoDeRegistro,
  destinoSinPreguntar,
  destinosDeRegistro,
  lugarEnGrande,
  preguntaDeRepetido,
  problemaDelNombre,
  registroDesdeBackend,
  repetidoDesdeError,
  type PersonaEnAdmision,
  type SalaParaRegistrar,
} from '@/lib/admisiones/backend'

/** Lo que alcanza a leerlo y decírselo a la persona. */
const MS_PARA_DESHACER = 20_000

/** El [No] del repetido: recibe el foco para que un Enter de mas no registre dos veces. */
const ID_BOTON_NO = 'registro-repetido-no'

/** Un doble toque en la ventanilla, o un Enter que se queda hundido, no alcanza a confirmar. */
const MS_SIN_CONFIRMAR = 500

type Paso = 'datos' | 'ventanilla' | 'confirmar'
const NOMBRE_DEL_PASO: Record<Paso, string> = { datos: 'Datos', ventanilla: 'Ventanilla', confirmar: 'Confirmar' }

/** En una pantalla táctil, enfocar un campo abre el teclado y tapa lo que se acaba de registrar. */
const esTactil = () => window.matchMedia('(pointer: coarse)').matches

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
  const [pasoPedido, setPasoPedido] = useState<Paso>('datos')
  /** La clave de la ventanilla elegida: lo demás se lee de `salas`, que cambia en vivo. */
  const [clave, setClave] = useState<string | null>(null)
  const [errores, setErrores] = useState<Errores>({})
  const [enviando, setEnviando] = useState(false)
  const [repetido, setRepetido] = useState<PersonaEnAdmision | null>(null)
  const [ultimo, setUltimo] = useState<{ persona: PersonaEnAdmision; antes: number } | null>(null)
  const [deshaciendo, setDeshaciendo] = useState(false)
  const campoNombre = useRef<HTMLInputElement>(null)
  const campoApellido = useRef<HTMLInputElement>(null)
  const tituloDeVentanilla = useRef<HTMLHeadingElement>(null)
  const botonConfirmar = useRef<HTMLButtonElement>(null)
  const formulario = useRef<HTMLFormElement>(null)
  const avisoDeRegistro = useRef<HTMLDivElement>(null)
  /** El campo que recibe el foco al volver a los datos; `null`, ninguno. */
  const alVolver = useRef<'nombre' | 'apellido' | null>('nombre')
  const anterior = useRef<Paso>('datos')
  const llegoAConfirmar = useRef(0)
  /** Dos toques seguidos llegan antes de que `enviando` se repinte. */
  const ocupado = useRef(false)

  const destinos = destinosDeRegistro(salas)
  /** A donde va sin preguntar; con null, se elige. */
  const directo = destinoSinPreguntar(salas)
  const hayQueElegir = destinos.length > 1
  const elegido = destinos.find((d) => d.clave === clave) ?? null
  // Si mientras tanto apagaron la elegida, se elige otra; si quedó una sola, no hay qué elegir.
  const conVentanilla: Paso = pasoPedido === 'confirmar' && !elegido ? 'ventanilla' : pasoPedido
  const paso: Paso = conVentanilla === 'ventanilla' && !hayQueElegir ? 'datos' : conVentanilla
  const pasos: Paso[] = hayQueElegir ? ['datos', 'ventanilla', 'confirmar'] : ['datos', 'confirmar']
  /** Si apagan la elegida mientras tanto, el paso cambia solo: se dice por qué. */
  const avisoDelDestino = errores.destino ?? (clave && !elegido ? 'La ventanilla elegida ya no está disponible.' : null)
  const nombreCompleto = `${nombre.trim()} ${apellido.trim()}`

  useEffect(() => {
    if (anterior.current !== paso) {
      anterior.current = paso
      // El paso se ve desde su comienzo si se venía de más abajo, y al confirmar, si no cabe entero:
      // los botones de abajo no pueden tapar a dónde va la persona.
      const caja = formulario.current?.getBoundingClientRect()
      if (caja && (caja.top < 0 || (paso === 'confirmar' && caja.bottom > window.innerHeight))) formulario.current?.scrollIntoView({ block: 'start' })
    }
    if (paso === 'ventanilla') tituloDeVentanilla.current?.focus({ preventScroll: true })
    else if (paso === 'confirmar') {
      llegoAConfirmar.current = Date.now()
      botonConfirmar.current?.focus({ preventScroll: true })
    } else if (alVolver.current) (alVolver.current === 'apellido' ? campoApellido : campoNombre).current?.focus()
    alVolver.current = 'nombre'
  }, [paso])

  // El aviso con Deshacer queda a la vista, también en un celular pequeño, y se va solo.
  useEffect(() => {
    if (!ultimo) return
    avisoDeRegistro.current?.scrollIntoView({ block: 'nearest' })
    const reloj = window.setTimeout(() => setUltimo(null), MS_PARA_DESHACER)
    return () => window.clearTimeout(reloj)
  }, [ultimo])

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

  function irADatos(campo: 'nombre' | 'apellido' | null = 'nombre') {
    alVolver.current = campo
    setPasoPedido('datos')
  }

  function irAVentanilla() {
    if (!listos()) return
    setPasoPedido('ventanilla')
  }

  /** Con la ventanilla ya sabida (se eligió antes, o hay una sola), derecho a confirmar. */
  function continuar() {
    if (!listos()) return
    const destino = elegido ?? directo
    setClave(destino?.clave ?? null)
    setPasoPedido(destino ? 'confirmar' : 'ventanilla')
  }

  function irA(destino: Paso) {
    if (destino === 'datos') irADatos()
    else if (destino === 'ventanilla') irAVentanilla()
    else if (paso !== 'confirmar') continuar()
  }

  /** Limpio y listo para la siguiente persona. */
  function otraPersona() {
    setNombre('')
    setApellido('')
    setClave(null)
    setErrores({})
    irADatos(esTactil() ? null : 'nombre')
  }

  async function registrar(confirmarRepetido = false) {
    const a = elegido
    if (ocupado.current || !a || !listos()) return
    ocupado.current = true
    setEnviando(true)
    try {
      const r = registroDesdeBackend(
        await pedir<unknown>(RUTA_REGISTRAR_PERSONA, { method: 'POST', body: JSON.stringify(cuerpoDeRegistro(nombre, apellido, a, confirmarRepetido)) }),
      )
      setRepetido(null)
      if (r?.tipo === 'registrada') setUltimo({ persona: r.persona, antes: r.antes })
      otraPersona()
      alCambiar?.()
    } catch (err) {
      const ya = err instanceof ErrorApi ? repetidoDesdeError(err.status, err.cuerpo) : null
      if (ya) {
        setRepetido(ya)
        return
      }
      // El mensaje de la API va junto a lo que nombra; si no nombra nada, en el resumen.
      const mensaje = mensajeDeError(err) ?? 'No se pudo registrar. Intenta de nuevo.'
      if (/apellido/i.test(mensaje)) {
        setErrores({ apellido: mensaje })
        irADatos('apellido')
      } else if (/nombre/i.test(mensaje)) {
        setErrores({ nombre: mensaje })
        irADatos()
      } else if (hayQueElegir && /sala|ventanilla|admisi[oó]n/i.test(mensaje)) {
        setErrores({ destino: mensaje })
        // La elegida ya no sirve (la apagaron o la movieron): se releen.
        setClave(null)
        setPasoPedido('ventanilla')
        alCambiar?.()
      } else setErrores({ general: mensaje })
    } finally {
      ocupado.current = false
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
      if (!esTactil()) campoNombre.current?.focus()
    }
  }

  function alEnterEnNombre(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter') return
    e.preventDefault()
    campoApellido.current?.focus()
  }

  /** Enter en Apellido, o el botón. */
  function enviar(e: FormEvent) {
    e.preventDefault()
    if (paso === 'datos') continuar()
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
    <form ref={formulario} onSubmit={enviar} noValidate className="scroll-mt-20 space-y-6">
      <div className="flex flex-col-reverse items-end gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PasosDeVentana
          pasos={pasos.map((p) => NOMBRE_DEL_PASO[p])}
          actual={pasos.indexOf(paso) + 1}
          alElegir={enviando ? undefined : (n) => irA(pasos[n - 1])}
          className="w-full min-w-0 sm:max-w-md sm:flex-1"
        />
        <div className="shrink-0">{estado}</div>
      </div>

      {paso === 'ventanilla' ? (
        <div className="space-y-5">
          <div className="flex items-start gap-3 sm:items-center">
            <span aria-hidden="true" className="hidden h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-600 text-base font-bold text-white sm:grid">
              {iniciales(nombreCompleto)}
            </span>
            <div className="min-w-0 flex-1">
              <h2 ref={tituloDeVentanilla} tabIndex={-1} className="break-words text-xl font-semibold leading-7 tracking-[-0.01em] text-tinta focus:outline-none">
                ¿A dónde va {nombreCompleto}?
              </h2>
              <p className="text-sm text-slate-500">Toca la ventanilla. Luego la confirmas.</p>
            </div>
            <Button type="button" variant="secondary" onClick={() => irADatos()} className="min-h-11 shrink-0">
              <PencilSimple size={16} weight="bold" aria-hidden="true" />
              Cambiar<span className="max-sm:sr-only"> datos</span>
            </Button>
          </div>
          <AvisoDelDestino texto={avisoDelDestino} />
          <ElegirVentanilla
            destinos={destinos}
            elegida={clave}
            alElegir={(d) => {
              setErrores({})
              setRepetido(null)
              setClave(d.clave)
              setPasoPedido('confirmar')
            }}
          />
        </div>
      ) : paso === 'confirmar' && elegido ? (
        <ConfirmarRegistro
          nombreCompleto={nombreCompleto}
          destino={elegido}
          enviando={enviando}
          error={errores.general}
          boton={botonConfirmar}
          alCambiarDatos={() => irADatos()}
          alCambiarVentanilla={hayQueElegir ? irAVentanilla : undefined}
          alVolver={() => irA(pasos[pasos.length - 2])}
          alConfirmar={() => {
            if (Date.now() - llegoAConfirmar.current >= MS_SIN_CONFIRMAR) void registrar()
          }}
        />
      ) : (
        <div className="space-y-5">
          <div>
            <h2 className="text-2xl font-semibold tracking-[-0.01em] text-tinta">¿Quién llegó?</h2>
            <p className="mt-0.5 text-sm text-slate-500">Escribe el nombre y el apellido de la persona.</p>
          </div>
          <AvisoDelDestino texto={avisoDelDestino} />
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
            autoComplete="off"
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
            error={errores.apellido}
            campo={campoApellido}
            autoComplete="off"
            enterKeyHint="next"
          />
          <Button type="submit" size="lg" className="h-14 w-full text-lg">
            Continuar
            <ArrowRight size={20} weight="bold" aria-hidden="true" />
          </Button>
        </div>
      )}

      {/* A dónde va la última persona, en grande, con Deshacer unos segundos. En los demás pasos ya se está
          con otra: no se muestra, y se puede anular en «Mis registros». */}
      <div ref={avisoDeRegistro} aria-live="polite" className={ultimo && paso === 'datos' ? 'scroll-mb-4' : 'sr-only'}>
        {ultimo && paso === 'datos' ? (
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-emerald-200 sm:flex-row sm:items-center bg-emerald-50 px-5 py-4">
            <div className="min-w-0 text-emerald-900">
              <p className="flex items-center gap-2 text-base font-medium">
                <CheckCircle size={22} weight="fill" className="shrink-0 text-emerald-600" aria-hidden="true" />
                {ultimo.persona.nombreCompleto} va a
              </p>
              <p className="mt-1 break-words text-2xl font-bold leading-tight tracking-[-0.02em]">{lugarEnGrande(ultimo.persona.sala)}</p>
              {ultimo.persona.ventanilla ? <p className="mt-1 text-lg font-semibold">Espera el llamado de {ultimo.persona.ventanilla.nombre}</p> : null}
              <p className="mt-1 text-sm">{colaEnPalabras(ultimo.antes)}</p>
            </div>
            <Button type="button" variant="secondary" onClick={() => void deshacer()} loading={deshaciendo} className="min-h-12 shrink-0">
              <ArrowCounterClockwise size={16} weight="bold" aria-hidden="true" />
              Deshacer
            </Button>
          </div>
        ) : null}
      </div>

      <VentanaDeRepetido
        persona={elegido ? repetido : null}
        enviando={enviando}
        onNo={() => {
          // Ya estaba en la fila: no hay nada que registrar.
          setRepetido(null)
          otraPersona()
        }}
        onSi={() => void registrar(true)}
      />
    </form>
  )
}

function AvisoDelDestino({ texto }: { texto: string | null }) {
  if (!texto) return null
  return (
    <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">
      {texto}
    </p>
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
