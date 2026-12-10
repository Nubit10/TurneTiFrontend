'use client'

/**
 * Entrada de los medicos: el codigo del hospital y el PIN de 6 digitos
 * (SPEC-19, `POST /api/doctor/session { businessCode, pin }`). El codigo se
 * recuerda en el equipo; el token lo guarda `proxy.ts` en una cookie
 * `HttpOnly` y esta pantalla no lo ve.
 *
 * El PIN ya dice quien es: no se elige el nombre ni se autoriza el equipo. Al
 * acertar, la pantalla saluda al medico por su nombre y lo lleva a su
 * consultorio, con sus pacientes de hoy.
 *
 * EQUIPO COMPARTIDO. Si en este navegador ya hay un medico dentro (el de la
 * mañana), se ofrece seguir como el o entrar como otro: el de la tarde pone
 * su PIN y no ve nada del anterior.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Backspace, ShieldCheck, SignIn, UserSwitch } from '@phosphor-icons/react'
import { Isotipo, NOMBRE_INSTITUCION } from '@/components/brand/Marca'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import { useEsperaDePin, type EstadoDeEspera } from '@/components/pin/useEsperaDePin'
import { useTecladoFisico } from '@/components/pin/useTecladoFisico'
import { recordarCodigo, useCodigoDelNegocio } from '@/components/pin/useCodigoDelNegocio'
import { DIGITOS_PIN } from '@/lib/turnos/forma-pin'
import { cn } from '@/lib/ui'
import { MENSAJE_SESION_INACTIVA } from '@/lib/consultorio/inactividad-reglas'
import { RUTA_SESION_DEL_MEDICO, rutaDelBloqueoDelPin } from '@/lib/contratos/consultorio-del-medico'
import { nombreDelMedico } from '@/lib/consultorio/sesion-del-medico'

export default function MedicoClient({
  conPin,
  cerradaPorInactividad,
  codigoPorDefecto,
}: {
  conPin: boolean
  cerradaPorInactividad: boolean
  codigoPorDefecto: string
}) {
  // Aqui arriba: el logo de la cabecera es el del negocio de ese codigo (SPEC-29).
  const { codigo, setCodigo } = useCodigoDelNegocio(codigoPorDefecto)
  return (
    <main className="grid min-h-screen place-items-center bg-[var(--turnos-bg)] px-4 py-10">
      <div className="w-full max-w-md">
        <div className="text-center">
          <Isotipo size={88} className="mx-auto" fuente={{ tipo: 'codigo', codigo }} />
          <h1 className="mt-4 text-2xl font-semibold tracking-[-0.03em] text-slate-900">Entrada de medicos</h1>
          <p className="mt-1 text-sm font-medium text-slate-500">{NOMBRE_INSTITUCION}</p>
        </div>

        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-[var(--sombra-sm)] sm:p-8">
          {conPin ? <EntradaConPin cerradaPorInactividad={cerradaPorInactividad} codigo={codigo} setCodigo={setCodigo} /> : <SoloEnlaces />}
        </div>

        <div className="mt-5 flex justify-center">
          <Link
            href="/auth/login"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-brand-700"
          >
            <ArrowLeft size={15} weight="bold" />
            Soy funcionario: iniciar sesion
          </Link>
        </div>
      </div>
    </main>
  )
}

function SoloEnlaces() {
  return (
    <div className="text-center">
      <p className="text-base font-semibold text-slate-900">El hospital esta usando enlaces</p>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Por ahora se entra al consultorio con el enlace que te envian. Si el hospital activa la entrada con PIN, la
        podras usar desde aqui.
      </p>
    </div>
  )
}

/** ¿Hay un medico dentro en este equipo? Lo dice el propio consultorio. */
function useSesionAbierta() {
  const [sesion, setSesion] = useState<{ nombre: string } | null | undefined>(undefined)
  useEffect(() => {
    let vigente = true
    pedir<unknown>(RUTA_SESION_DEL_MEDICO, { sinRedirigirAlLogin: true })
      .then((datos) => vigente && setSesion({ nombre: nombreDelMedico(datos) ?? 'Médico' }))
      .catch(() => vigente && setSesion(null))
    return () => {
      vigente = false
    }
  }, [])
  return [sesion, setSesion] as const
}

/**
 * El PIN escrito y su envio. Lo escrito vive tambien en una ref: dos teclas
 * seguidas del teclado fisico no pueden pisarse antes del siguiente render.
 */
function useEscrituraDelPin({ alCompletar, bloqueado }: { alCompletar: (pin: string) => void; bloqueado: boolean }) {
  const [pin, setPin] = useState('')
  const pinRef = useRef('')
  const cambiar = useCallback((siguiente: string) => {
    pinRef.current = siguiente
    setPin(siguiente)
  }, [])
  const escribir = useCallback(
    (valor: string) => {
      if (bloqueado) return
      const limpio = valor.replace(/\D/g, '').slice(0, DIGITOS_PIN)
      cambiar(limpio)
      if (limpio.length === DIGITOS_PIN) alCompletar(limpio)
    },
    [bloqueado, cambiar, alCompletar],
  )
  return { pin, pinRef, escribir, vaciar: () => cambiar('') }
}

function EntradaConPin({
  cerradaPorInactividad,
  codigo,
  setCodigo,
}: {
  cerradaPorInactividad: boolean
  codigo: string
  setCodigo: (valor: string) => void
}) {
  const router = useRouter()
  const codigoLimpio = codigo.trim()
  // En una ref: el envio sale del teclado y siempre usa el codigo escrito al final.
  const codigoRef = useRef(codigoLimpio)
  useEffect(() => {
    codigoRef.current = codigoLimpio
  })
  const [sesion, setSesion] = useSesionAbierta()
  const [enviando, setEnviando] = useState(false)
  const enviandoRef = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const [bienvenido, setBienvenido] = useState<string | null>(null)
  const entrada = useRef<HTMLInputElement>(null)
  const espera = useEsperaDePin(rutaDelBloqueoDelPin(codigoLimpio))
  const { bloquearSegun } = espera
  const vaciarRef = useRef<() => void>(() => {})

  const entrar = useCallback(
    async (completo: string) => {
      if (enviandoRef.current) return
      enviandoRef.current = true
      setEnviando(true)
      setError(null)
      try {
        const businessCode = codigoRef.current
        if (!businessCode) throw new Error('Escribe el código del hospital antes del PIN.')
        const sesion = await pedir<unknown>(RUTA_SESION_DEL_MEDICO, {
          method: 'POST',
          body: JSON.stringify({ businessCode, pin: completo }),
          sinRedirigirAlLogin: true,
        })
        recordarCodigo(businessCode)
        setBienvenido(nombreDelMedico(sesion) ?? 'Médico')
        // Un instante para que lea su nombre: asi sabe que entro como el.
        setTimeout(() => router.replace('/consultorio'), 1200)
      } catch (falla) {
        vaciarRef.current()
        // Si el servidor dice que el equipo quedo bloqueado, el aviso lo da la espera.
        const seBloqueo = falla instanceof ErrorApi && bloquearSegun(falla.cuerpo)
        setError(seBloqueo ? null : (mensajeDeError(falla) ?? 'No se pudo entrar. Intenta de nuevo.'))
      } finally {
        enviandoRef.current = false
        setEnviando(false)
      }
    },
    [router, bloquearSegun],
  )

  const { pin, pinRef, escribir, vaciar } = useEscrituraDelPin({ alCompletar: entrar, bloqueado: espera.estaBloqueado })
  useEffect(() => {
    vaciarRef.current = vaciar
  })
  const puedeEscribir = sesion === null && !bienvenido && !enviando && !espera.estaBloqueado

  // El foco vuelve al campo real cada vez que se puede escribir (al cargar,
  // tras un error, al terminar el bloqueo): el campo deshabilitado lo pierde.
  useEffect(() => {
    if (puedeEscribir) entrada.current?.focus()
  }, [puedeEscribir])

  useTecladoFisico({
    activo: puedeEscribir,
    // El campo del PIN y el del codigo del hospital reciben sus propias teclas.
    esPropia: (evento) => evento.target === entrada.current || (evento.target as HTMLElement | null)?.id === 'codigo-del-hospital',
    alEscribir: (digito) => {
      setError(null)
      escribir(pinRef.current + digito)
      entrada.current?.focus()
    },
    alBorrar: () => escribir(pinRef.current.slice(0, -1)),
  })

  async function soyOtro() {
    await pedir(RUTA_SESION_DEL_MEDICO, { method: 'DELETE', sinRedirigirAlLogin: true }).catch(() => {})
    setSesion(null)
  }

  if (bienvenido) return <Bienvenida nombre={bienvenido} />
  if (sesion === undefined) return <p className="py-10 text-center text-sm text-slate-500">Cargando...</p>
  if (sesion) {
    return <SesionAbierta nombre={sesion.nombre} alContinuar={() => router.replace('/consultorio')} alSerOtro={() => void soyOtro()} />
  }

  const deshabilitado = enviando || espera.estaBloqueado
  const idAviso = espera.estaBloqueado ? 'pin-bloqueo' : error ? 'pin-error' : undefined
  return (
    <div>
      {cerradaPorInactividad && (
        <p role="status" className="mb-5 rounded-xl bg-amber-50 px-3.5 py-2.5 text-center text-sm font-semibold text-amber-800">
          {MENSAJE_SESION_INACTIVA}
        </p>
      )}
      <label htmlFor="codigo-del-hospital" className="block text-sm font-semibold text-slate-900">
        Código del hospital
      </label>
      <input
        id="codigo-del-hospital"
        value={codigo}
        onChange={(e) => {
          setError(null)
          setCodigo(e.target.value)
        }}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        disabled={deshabilitado}
        placeholder="hospital-chinu"
        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
      />
      <label htmlFor="pin" className="mt-5 block text-center text-sm font-semibold text-slate-900">
        Escribe tu PIN de {DIGITOS_PIN} digitos
      </label>
      {/* Un solo campo real (teclado numerico, pegar, autocompletar) y los puntos como dibujo. */}
      <div className="relative mt-4" onClick={() => entrada.current?.focus()}>
        <input
          ref={entrada}
          id="pin"
          value={pin}
          onChange={(e) => {
            setError(null)
            escribir(e.target.value)
          }}
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={DIGITOS_PIN}
          disabled={deshabilitado}
          aria-describedby={idAviso}
          className="absolute inset-0 h-full w-full opacity-0"
        />
        <Casillas escritas={pin.length} activa={!deshabilitado} />
      </div>

      <AvisoDelPin espera={espera} error={error} enviando={enviando} />

      <Teclado alPulsar={(cifra) => escribir(pin + cifra)} alBorrar={() => escribir(pin.slice(0, -1))} deshabilitado={deshabilitado} />
    </div>
  )
}

function Casillas({ escritas, activa }: { escritas: number; activa: boolean }) {
  return (
    <div className="flex justify-center gap-2.5" aria-hidden="true">
      {Array.from({ length: DIGITOS_PIN }, (_, i) => (
        <span
          key={i}
          className={cn(
            'grid h-14 w-11 place-items-center rounded-xl border-2 text-2xl font-bold transition',
            i < escritas ? 'border-brand-500 bg-brand-50 text-brand-900' : 'border-slate-200 bg-white text-transparent',
            i === escritas && activa && 'border-brand-300',
          )}
        >
          •
        </span>
      ))}
    </div>
  )
}

function AvisoDelPin({ espera, error, enviando }: { espera: EstadoDeEspera; error: string | null; enviando: boolean }) {
  if (espera.estaBloqueado) {
    return (
      <div id="pin-bloqueo" role="alert" className="mt-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-center text-sm font-semibold text-red-700">
        <p>{espera.mensaje}</p>
        <p className="mt-1 font-medium tabular-nums">Puedes volver a intentarlo en {espera.restante}</p>
      </div>
    )
  }
  if (error) {
    return (
      <p id="pin-error" role="alert" className="mt-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-center text-sm font-semibold text-red-700">
        {error}
      </p>
    )
  }
  return (
    <p className="mt-4 text-center text-xs font-medium text-slate-500">
      {enviando ? 'Comprobando...' : 'El PIN te lo entrega el administrador del sistema.'}
    </p>
  )
}

function Bienvenida({ nombre }: { nombre: string }) {
  return (
    <div className="py-6 text-center" role="status">
      <ShieldCheck size={44} weight="fill" className="mx-auto text-emerald-600" />
      <p className="mt-3 text-sm font-medium text-slate-500">Bienvenido</p>
      <p className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-slate-900">{nombre}</p>
      <p className="mt-2 text-sm text-slate-500">Abriendo tus pacientes de hoy...</p>
    </div>
  )
}

function SesionAbierta({ nombre, alContinuar, alSerOtro }: { nombre: string; alContinuar: () => void; alSerOtro: () => void }) {
  return (
    <div className="text-center">
      <p className="text-sm font-medium text-slate-500">En este equipo esta dentro</p>
      <p className="mt-1 text-xl font-semibold tracking-[-0.02em] text-slate-900">{nombre}</p>
      <div className="mt-6 grid gap-3">
        <button
          type="button"
          onClick={alContinuar}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 text-sm font-semibold text-white transition hover:bg-brand-700 active:scale-[.98]"
        >
          <SignIn size={18} weight="bold" />
          Continuar como {nombre}
        </button>
        <button
          type="button"
          onClick={alSerOtro}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-semibold text-brand-800 transition hover:bg-slate-50 active:scale-[.98]"
        >
          <UserSwitch size={18} weight="bold" />
          Soy otro medico
        </button>
      </div>
    </div>
  )
}

/** Teclado en pantalla, para equipos tactiles o sin teclado numerico. */
function Teclado({ alPulsar, alBorrar, deshabilitado }: { alPulsar: (cifra: string) => void; alBorrar: () => void; deshabilitado: boolean }) {
  const tecla =
    'h-14 rounded-xl bg-slate-50 text-xl font-semibold text-slate-900 transition hover:bg-slate-100 active:scale-95 disabled:opacity-50'
  return (
    <div className="mx-auto mt-5 grid max-w-[17rem] grid-cols-3 gap-2.5">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((cifra) => (
        <button key={cifra} type="button" className={tecla} onClick={() => alPulsar(cifra)} disabled={deshabilitado}>
          {cifra}
        </button>
      ))}
      <span />
      <button type="button" className={tecla} onClick={() => alPulsar('0')} disabled={deshabilitado}>
        0
      </button>
      <button type="button" className={cn(tecla, 'grid place-items-center')} onClick={alBorrar} disabled={deshabilitado} aria-label="Borrar">
        <Backspace size={22} />
      </button>
    </div>
  )
}
