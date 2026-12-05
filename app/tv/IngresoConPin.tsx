'use client'

/**
 * La entrada del PIN en el televisor, pensada para el CONTROL REMOTO.
 *
 * En un televisor no hay mouse ni teclado. Se puede escribir de dos maneras:
 *   - con las teclas numericas del control, si las tiene (llegan como 0-9);
 *   - con las flechas sobre el teclado de la pantalla, y OK para pulsar.
 * Las flechas se manejan aqui y no se le dejan al navegador: no todos los
 * navegadores de televisor mueven el foco entre botones por su cuenta.
 *
 * Al completar los 3 digitos se envia solo, sin buscar un boton de "Entrar".
 *
 * El mismo PIN sirve para el hospital y para la DEMOSTRACION: lo decide el
 * servidor. Con uno de demostracion la respuesta trae una sesion que se pasa a
 * `alIngresar` y vive solo en la memoria de la pagina.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { DIGITOS_PIN_PANTALLA, sesionDeDemostracionDe } from '@/lib/pantallas/forma'
import { Isotipo, LEMA_INSTITUCION, NOMBRE_ENTIDAD, NOMBRE_SEDE } from '@/components/brand/Marca'
import { useEsperaDePin } from '@/components/pin/useEsperaDePin'
import { accionDeTecla } from '@/components/pin/teclas'
import { anotarInicioDePeticion } from '@/lib/version/actividad'

const RUTA_INGRESO = '/api/pantallas/ingresar'

/** El teclado de la pantalla, en filas: tres columnas, como un telefono. */
const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'borrar', '0', 'entrar'] as const
type Tecla = (typeof TECLAS)[number]
const COLUMNAS = 3

const ETIQUETA: Partial<Record<Tecla, string>> = { borrar: '⌫', entrar: '✓' }
const NOMBRE_ACCESIBLE: Partial<Record<Tecla, string>> = { borrar: 'Borrar', entrar: 'Entrar' }

/** A donde va el foco con cada flecha, sin salirse del teclado. */
function mover(indice: number, tecla: string): number {
  const fila = Math.floor(indice / COLUMNAS)
  const columna = indice % COLUMNAS
  const filas = TECLAS.length / COLUMNAS
  if (tecla === 'ArrowLeft') return fila * COLUMNAS + Math.max(0, columna - 1)
  if (tecla === 'ArrowRight') return fila * COLUMNAS + Math.min(COLUMNAS - 1, columna + 1)
  if (tecla === 'ArrowUp') return Math.max(0, fila - 1) * COLUMNAS + columna
  if (tecla === 'ArrowDown') return Math.min(filas - 1, fila + 1) * COLUMNAS + columna
  return indice
}

/** El texto de error de una respuesta, si trae uno. */
function errorDe(cuerpo: unknown): string | null {
  if (typeof cuerpo !== 'object' || cuerpo === null || !('error' in cuerpo)) return null
  return typeof cuerpo.error === 'string' ? cuerpo.error : null
}

export default function IngresoConPin({ alIngresar }: { alIngresar: (sesionDemostracion: string | null) => void }) {
  const [digitos, setDigitos] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [foco, setFoco] = useState(0)
  const botones = useRef<Array<HTMLButtonElement | null>>([])
  const enviandoRef = useRef(false)
  // Si el televisor quedo bloqueado (tambien al reabrir la app), no se escribe hasta que pase.
  const { estaBloqueado, mensaje: mensajeDeBloqueo, restante, bloquearSegun } = useEsperaDePin(RUTA_INGRESO)

  // Lo escrito al instante (el estado solo lo esta tras el siguiente render):
  // dos teclas seguidas del control no pueden pisarse.
  const digitosRef = useRef('')
  const cambiarDigitos = useCallback((siguiente: string) => {
    digitosRef.current = siguiente
    setDigitos(siguiente)
  }, [])

  const enviar = useCallback(
    async (pin: string) => {
      if (enviandoRef.current) return
      enviandoRef.current = true
      // El ingreso con PIN no pasa por `pedir`: se anota a mano para que el aviso de version no recargue a mitad.
      const terminarPeticion = anotarInicioDePeticion()
      setEnviando(true)
      setError(null)
      try {
        const respuesta = await fetch(RUTA_INGRESO, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ pin }),
        })
        if (respuesta.ok) {
          alIngresar(sesionDeDemostracionDe(await respuesta.json().catch(() => null)))
          return
        }
        const cuerpo: unknown = await respuesta.json().catch(() => null)
        setError(bloquearSegun(cuerpo) ? null : (errorDe(cuerpo) ?? 'No se pudo vincular el televisor. Intentalo de nuevo.'))
        cambiarDigitos('')
      } catch {
        setError('Sin conexion con el servidor. Revisa el internet del televisor e intentalo de nuevo.')
        cambiarDigitos('')
      } finally {
        terminarPeticion()
        enviandoRef.current = false
        setEnviando(false)
      }
    },
    [alIngresar, cambiarDigitos, bloquearSegun],
  )

  const escribir = useCallback(
    (digito: string) => {
      if (estaBloqueado || enviandoRef.current || digitosRef.current.length >= DIGITOS_PIN_PANTALLA) return
      const siguiente = digitosRef.current + digito
      cambiarDigitos(siguiente)
      if (siguiente.length === DIGITOS_PIN_PANTALLA) void enviar(siguiente)
    },
    [enviar, cambiarDigitos, estaBloqueado],
  )

  const borrar = useCallback(() => {
    if (!estaBloqueado) cambiarDigitos(digitosRef.current.slice(0, -1))
  }, [cambiarDigitos, estaBloqueado])

  const pulsar = useCallback(
    (tecla: Tecla) => {
      if (tecla === 'borrar') borrar()
      else if (tecla === 'entrar') {
        if (digitos.length === DIGITOS_PIN_PANTALLA) void enviar(digitos)
      } else escribir(tecla)
    },
    [borrar, enviar, escribir, digitos],
  )

  // El teclado fisico y el control remoto: numeros, borrar y flechas.
  useEffect(() => {
    const alPulsar = (evento: KeyboardEvent) => {
      const accion = accionDeTecla(evento)
      if (accion?.tipo === 'digito') {
        evento.preventDefault()
        escribir(accion.digito)
      } else if (accion?.tipo === 'borrar') {
        evento.preventDefault()
        borrar()
      } else if (evento.key.startsWith('Arrow')) {
        evento.preventDefault()
        setFoco((actual) => mover(actual, evento.key))
      }
      // Enter (el OK del control) lo atiende el boton que tiene el foco.
    }
    window.addEventListener('keydown', alPulsar)
    return () => window.removeEventListener('keydown', alPulsar)
  }, [escribir, borrar])

  // Tambien al terminar el bloqueo: los botones deshabilitados pierden el foco.
  useEffect(() => {
    if (!estaBloqueado) botones.current[foco]?.focus()
  }, [foco, estaBloqueado])

  /*
   * DOS COLUMNAS SIEMPRE, MEDIDAS POR EL ALTO DE LA PANTALLA. El navegador del
   * televisor tiene poco ancho en pixeles CSS (unos 960): con columnas que se
   * apilan, el teclado empujaba el texto fuera de la pantalla por arriba. Todo
   * en vh, cabe entero en cualquier televisor horizontal.
   */
  return (
    <main className="grid h-screen grid-cols-[1fr_1.15fr] overflow-hidden bg-slate-50">
      <section className="flex flex-col items-center justify-center gap-[3vh] bg-gradient-to-br from-hospital-700 to-hospital-950 px-[4vw] text-center text-white">
        <Isotipo size="34vh" className="shadow-2xl" />
        <div>
          <p className="text-[2.6vh] font-semibold uppercase tracking-[0.2em] text-hospital-100">{NOMBRE_ENTIDAD}</p>
          <p className="text-[4.4vh] font-bold leading-tight">{NOMBRE_SEDE}</p>
        </div>
        <div className="rounded-full bg-white/10 px-[3vh] py-[1.2vh] ring-1 ring-white/20">
          <span className="text-[3.6vh] font-black tracking-tight">Turnos TV</span>
        </div>
        <p className="text-[2.2vh] font-medium italic text-hospital-100">{LEMA_INSTITUCION}</p>
      </section>

      <section className="flex flex-col items-center justify-center px-[4vw]">
        <h1 className="text-[4.6vh] font-semibold tracking-[-0.03em] text-hospital-950">Vincular este televisor</h1>
        <p className="mt-[1.2vh] max-w-[46vw] text-center text-[2.3vh] font-medium text-slate-500">
          Escribe el PIN de {DIGITOS_PIN_PANTALLA} digitos que aparece en el sistema, menu{' '}
          <strong className="font-semibold text-hospital-800">Televisores</strong>. Usa los numeros del control remoto, o
          las flechas y OK.
        </p>

        <div className="mt-[3vh] flex gap-[1.8vh]" aria-live="polite">
          {Array.from({ length: DIGITOS_PIN_PANTALLA }, (_, i) => (
            <span
              key={i}
              className={`grid h-[11vh] w-[9vh] place-items-center rounded-[1.6vh] border-[0.4vh] bg-white text-[6.5vh] font-black text-hospital-950 shadow-sm ${
                digitos[i] ? 'border-hospital-500' : 'border-slate-200'
              }`}
            >
              {digitos[i] ? '•' : ''}
            </span>
          ))}
        </div>

        <p className="mt-[1.6vh] min-h-[3.4vh] text-center text-[2.3vh] font-semibold" role="status">
          {enviando ? <span className="text-hospital-700">Comprobando...</span> : null}
          {error && !enviando ? <span className="text-red-600">{error}</span> : null}
          {estaBloqueado ? (
            <span className="block text-red-600">
              {mensajeDeBloqueo}
              <span className="mt-[0.6vh] block font-medium tabular-nums">Puedes volver a intentarlo en {restante}</span>
            </span>
          ) : null}
        </p>

        <div className="mt-[1.2vh] grid grid-cols-3 gap-[1.4vh]" role="group" aria-label="Teclado numerico">
          {TECLAS.map((tecla, indice) => (
            <button
              key={tecla}
              ref={(boton) => {
                botones.current[indice] = boton
              }}
              type="button"
              disabled={enviando || estaBloqueado}
              onClick={() => pulsar(tecla)}
              onFocus={() => setFoco(indice)}
              aria-label={NOMBRE_ACCESIBLE[tecla] ?? tecla}
              className={`grid h-[9.5vh] w-[13vh] place-items-center rounded-[1.6vh] text-[4.6vh] font-bold shadow-sm outline-none ring-1 transition focus:scale-110 focus:bg-acento-600 focus:text-white focus:ring-[0.6vh] focus:ring-acento-200 disabled:opacity-50 ${
                tecla === 'entrar' ? 'bg-hospital-600 text-white ring-hospital-700' : 'bg-white text-hospital-950 ring-slate-200'
              }`}
            >
              {ETIQUETA[tecla] ?? tecla}
            </button>
          ))}
        </div>
      </section>
    </main>
  )
}
