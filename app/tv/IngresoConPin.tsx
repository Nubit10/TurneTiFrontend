'use client'

/**
 * La vinculacion del televisor (SPEC-23), pensada para el CONTROL REMOTO.
 *
 * Dos campos: el CODIGO DEL NEGOCIO (texto, con el teclado del televisor; se
 * recuerda en el equipo) y el PIN de 3 digitos que da el administrador en el
 * menu Televisores. El PIN se escribe:
 *   - con las teclas numericas del control, si las tiene (llegan como 0-9);
 *   - con las flechas sobre el teclado de la pantalla, y OK para pulsar.
 * Las flechas se manejan aqui y no se le dejan al navegador: no todos los
 * navegadores de televisor mueven el foco entre botones por su cuenta. Desde
 * la fila de arriba del teclado, la flecha arriba lleva al codigo; desde el
 * codigo, la flecha abajo vuelve al teclado.
 *
 * Al completar los 3 digitos se envia solo. Cada peticion lleva `X-Device-Id`:
 * si el equipo quedo bloqueado (tambien al reabrir la app) no se escribe hasta
 * que pase, con la cuenta atras. El token no llega aqui: lo guarda `proxy.ts`.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Isotipo, LEMA_INSTITUCION, NOMBRE_ENTIDAD, NOMBRE_SEDE } from '@/components/brand/Marca'
import { useEsperaDePin } from '@/components/pin/useEsperaDePin'
import { recordarCodigo, useCodigoDelNegocio } from '@/components/pin/useCodigoDelNegocio'
import { accionDeTecla } from '@/components/pin/teclas'
import { DIGITOS_PIN_PANTALLA } from '@/lib/pantallas/forma'
import { CABECERA_ID_DEL_EQUIPO, RUTA_VINCULAR_TELEVISOR } from '@/lib/contratos/televisores'
import {
  esperaDelEquipo,
  esperaTrasDemasiadosIntentos,
  mensajeDelBackend,
  nombreDelVinculo,
} from '@/lib/pantallas/televisores-del-backend'
import { anotarInicioDePeticion } from '@/lib/version/actividad'
import { idDelEquipo } from './id-del-equipo'

/** El teclado de la pantalla, en filas: tres columnas, como un telefono. */
const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'borrar', '0', 'entrar'] as const
type Tecla = (typeof TECLAS)[number]
const COLUMNAS = 3
/** El foco en el campo del codigo, encima del teclado. */
const FOCO_EN_EL_CODIGO = -1

const ETIQUETA: Partial<Record<Tecla, string>> = { borrar: '⌫', entrar: '✓' }
const NOMBRE_ACCESIBLE: Partial<Record<Tecla, string>> = { borrar: 'Borrar', entrar: 'Entrar' }

/** Lo que se ve el nombre del televisor antes de pasar a la cartelera. */
const MS_MOSTRANDO_EL_NOMBRE = 3500

/** A donde va el foco con cada flecha, sin salirse del teclado (arriba de la primera fila, el codigo). */
function mover(indice: number, tecla: string): number {
  if (indice === FOCO_EN_EL_CODIGO) return tecla === 'ArrowDown' ? 1 : indice
  const fila = Math.floor(indice / COLUMNAS)
  const columna = indice % COLUMNAS
  const filas = TECLAS.length / COLUMNAS
  if (tecla === 'ArrowLeft') return fila * COLUMNAS + Math.max(0, columna - 1)
  if (tecla === 'ArrowRight') return fila * COLUMNAS + Math.min(COLUMNAS - 1, columna + 1)
  if (tecla === 'ArrowUp') return fila === 0 ? FOCO_EN_EL_CODIGO : (fila - 1) * COLUMNAS + columna
  if (tecla === 'ArrowDown') return Math.min(filas - 1, fila + 1) * COLUMNAS + columna
  return indice
}

export default function IngresoConPin({ codigoPorDefecto, alVincular }: { codigoPorDefecto: string; alVincular: () => void }) {
  const { codigo, setCodigo } = useCodigoDelNegocio(codigoPorDefecto)
  const codigoLimpio = codigo.trim()
  const codigoRef = useRef(codigoLimpio)
  useEffect(() => {
    codigoRef.current = codigoLimpio
  })
  const [digitos, setDigitos] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [nombre, setNombre] = useState<string | null>(null)
  const [foco, setFoco] = useState(() => (codigoPorDefecto ? 0 : FOCO_EN_EL_CODIGO))
  const botones = useRef<Array<HTMLButtonElement | null>>([])
  const campoDelCodigo = useRef<HTMLInputElement>(null)
  const enviandoRef = useRef(false)

  const [equipo] = useState(idDelEquipo)
  const cabeceras = useMemo(() => ({ [CABECERA_ID_DEL_EQUIPO]: equipo }), [equipo])
  const { estaBloqueado, mensaje: mensajeDeBloqueo, restante, bloquearSegun } = useEsperaDePin(
    `${RUTA_VINCULAR_TELEVISOR}?businessCode=${encodeURIComponent(codigoLimpio)}`,
    { cabeceras, traducir: esperaDelEquipo },
  )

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
      const businessCode = codigoRef.current
      if (!businessCode) {
        setError('Escribe primero el código del negocio.')
        cambiarDigitos('')
        setFoco(FOCO_EN_EL_CODIGO)
        return
      }
      enviandoRef.current = true
      // El ingreso con PIN no pasa por `pedir`: se anota a mano para que el aviso de version no recargue a mitad.
      const terminarPeticion = anotarInicioDePeticion()
      setEnviando(true)
      setError(null)
      try {
        const respuesta = await fetch(RUTA_VINCULAR_TELEVISOR, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json', ...cabeceras },
          body: JSON.stringify({ businessCode, pin }),
        })
        const cuerpo: unknown = await respuesta.json().catch(() => null)
        if (respuesta.ok) {
          recordarCodigo(businessCode)
          setNombre(nombreDelVinculo(cuerpo) ?? 'Televisor')
          setTimeout(alVincular, MS_MOSTRANDO_EL_NOMBRE)
          return
        }
        cambiarDigitos('')
        if (respuesta.status === 429) {
          const espera = esperaTrasDemasiadosIntentos(cuerpo, respuesta.headers.get('retry-after'))
          bloquearSegun({ message: espera.message, segundos: espera.segundos })
          return
        }
        // 401: el mismo mensaje para un PIN malo y para un codigo que no existe. Se muestra tal cual.
        setError(mensajeDelBackend(cuerpo) ?? 'No se pudo vincular el televisor. Intentalo de nuevo.')
      } catch {
        setError('Sin conexion con el servidor. Revisa el internet del televisor e intentalo de nuevo.')
        cambiarDigitos('')
      } finally {
        terminarPeticion()
        enviandoRef.current = false
        setEnviando(false)
      }
    },
    [alVincular, cambiarDigitos, bloquearSegun, cabeceras],
  )

  const escribir = useCallback(
    (digito: string) => {
      if (estaBloqueado || enviandoRef.current || digitosRef.current.length >= DIGITOS_PIN_PANTALLA) return
      setError(null)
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

  // El teclado fisico y el control remoto: numeros, borrar y flechas. En el
  // campo del codigo las teclas son del campo, salvo la flecha abajo.
  useEffect(() => {
    const alPulsar = (evento: KeyboardEvent) => {
      if (evento.target === campoDelCodigo.current) {
        if (evento.key === 'ArrowDown' || evento.key === 'Enter') {
          evento.preventDefault()
          setFoco(mover(FOCO_EN_EL_CODIGO, 'ArrowDown'))
        }
        return
      }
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
    if (nombre) return
    if (foco === FOCO_EN_EL_CODIGO) campoDelCodigo.current?.focus()
    else if (!estaBloqueado) botones.current[foco]?.focus()
  }, [foco, estaBloqueado, nombre])

  if (nombre) return <TelevisorVinculado nombre={nombre} codigo={codigoLimpio} />

  /*
   * DOS COLUMNAS SIEMPRE, MEDIDAS POR EL ALTO DE LA PANTALLA. El navegador del
   * televisor tiene poco ancho en pixeles CSS (unos 960): con columnas que se
   * apilan, el teclado empujaba el texto fuera de la pantalla por arriba. Todo
   * en vh, cabe entero en cualquier televisor horizontal.
   */
  return (
    <main className="grid h-screen grid-cols-[1fr_1.15fr] overflow-hidden bg-slate-50">
      <PanelDeMarca codigo={codigoLimpio} />

      <section className="flex flex-col items-center justify-center px-[4vw]">
        <h1 className="text-[4.2vh] font-semibold tracking-[-0.03em] text-hospital-950">Vincular este televisor</h1>
        <p className="mt-[1vh] max-w-[46vw] text-center text-[2.1vh] font-medium text-slate-500">
          Escribe el código del negocio y el PIN de {DIGITOS_PIN_PANTALLA} dígitos que aparece en el sistema, menú{' '}
          <strong className="font-semibold text-hospital-800">Televisores</strong>. Usa los números del control remoto, o
          las flechas y OK.
        </p>

        <label htmlFor="codigo-del-negocio" className="mt-[2.4vh] text-[2vh] font-semibold text-hospital-950">
          Código del negocio
        </label>
        <input
          id="codigo-del-negocio"
          ref={campoDelCodigo}
          value={codigo}
          onChange={(e) => {
            setError(null)
            setCodigo(e.target.value)
          }}
          onFocus={() => setFoco(FOCO_EN_EL_CODIGO)}
          disabled={enviando}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="mt-[0.8vh] h-[6.5vh] w-[38vh] rounded-[1.4vh] border-[0.3vh] border-slate-200 bg-white px-[2vh] text-center text-[3vh] font-semibold text-hospital-950 outline-none focus:border-acento-600 focus:ring-[0.5vh] focus:ring-acento-200"
        />

        <div className="mt-[2.2vh] flex gap-[1.8vh]" aria-live="polite" aria-label="PIN">
          {Array.from({ length: DIGITOS_PIN_PANTALLA }, (_, i) => (
            <span
              key={i}
              className={`grid h-[10vh] w-[8.5vh] place-items-center rounded-[1.6vh] border-[0.4vh] bg-white text-[6vh] font-black text-hospital-950 shadow-sm ${
                digitos[i] ? 'border-hospital-500' : 'border-slate-200'
              }`}
            >
              {digitos[i] ? '•' : ''}
            </span>
          ))}
        </div>

        <p className="mt-[1.4vh] min-h-[3.4vh] max-w-[46vw] text-center text-[2.2vh] font-semibold" role="status">
          {enviando ? <span className="text-hospital-700">Comprobando...</span> : null}
          {error && !enviando ? <span className="text-red-600">{error}</span> : null}
          {estaBloqueado ? (
            <span className="block text-red-600">
              {mensajeDeBloqueo}
              <span className="mt-[0.6vh] block font-medium tabular-nums">Puedes volver a intentarlo en {restante}</span>
            </span>
          ) : null}
        </p>

        <div className="mt-[1vh] grid grid-cols-3 gap-[1.3vh]" role="group" aria-label="Teclado numérico">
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
              className={`grid h-[8.5vh] w-[12vh] place-items-center rounded-[1.6vh] text-[4.2vh] font-bold shadow-sm outline-none ring-1 transition focus:scale-110 focus:bg-acento-600 focus:text-white focus:ring-[0.6vh] focus:ring-acento-200 disabled:opacity-50 ${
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

/** Con el codigo del negocio ya escrito, su logo (SPEC-29); con uno inventado, el de fabrica. */
function PanelDeMarca({ codigo }: { codigo: string }) {
  return (
    <section className="flex flex-col items-center justify-center gap-[3vh] bg-gradient-to-br from-hospital-700 to-hospital-950 px-[4vw] text-center text-white">
      <Isotipo size="34vh" className="shadow-2xl" fuente={{ tipo: 'codigo', codigo }} />
      <div>
        <p className="text-[2.6vh] font-semibold uppercase tracking-[0.2em] text-hospital-100">{NOMBRE_ENTIDAD}</p>
        <p className="text-[4.4vh] font-bold leading-tight">{NOMBRE_SEDE}</p>
      </div>
      <div className="rounded-full bg-white/10 px-[3vh] py-[1.2vh] ring-1 ring-white/20">
        <span className="text-[3.6vh] font-black tracking-tight">Turnos TV</span>
      </div>
      <p className="text-[2.2vh] font-medium italic text-hospital-100">{LEMA_INSTITUCION}</p>
    </section>
  )
}

/** Unos segundos con el nombre que le dio el sistema, para saber cual es en el panel. */
function TelevisorVinculado({ nombre, codigo }: { nombre: string; codigo: string }) {
  return (
    <main className="grid h-screen grid-cols-[1fr_1.15fr] overflow-hidden bg-slate-50">
      <PanelDeMarca codigo={codigo} />
      <section className="flex flex-col items-center justify-center px-[4vw] text-center" role="status">
        <p className="text-[3vh] font-semibold text-hospital-700">Televisor vinculado. Este es el</p>
        <p className="mt-[1.6vh] text-[7vh] font-black leading-tight tracking-[-0.03em] text-hospital-950">{nombre}</p>
        <p className="mt-[2vh] text-[2.4vh] font-medium text-slate-500">En un momento aparece la cartelera.</p>
      </section>
    </main>
  )
}
