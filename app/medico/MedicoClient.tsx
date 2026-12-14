'use client'

/**
 * Entrada de los medicos SOLO CON SU PIN (SPEC-40): `AAA-999999`, 3 letras y
 * 6 digitos, sin codigo del negocio. `POST /api/doctor/session { pin }`; el
 * token lo guarda `proxy.ts` en una cookie `HttpOnly` y esta pantalla no lo ve.
 *
 * Un solo campo: acepta `jpg482193`, `JPG-482193` o `JPG 482193`, pone las
 * letras en mayuscula y el guion tras la 3.ª letra; teclado de letras para
 * las 3 primeras y numerico despues. Completo, entra solo.
 *
 * PIN VIEJO (6 digitos, hasta el 2026-12-28): debajo sale el codigo del
 * hospital (se recuerda en el equipo) y se manda `{ pin, businessCode }`.
 *
 * Antes de entrar no se sabe el negocio: va la marca Turnetix. Al acertar,
 * el logo y el nombre de `business` y el nombre del medico.
 *
 * EQUIPO COMPARTIDO. Si en este navegador ya hay un medico dentro (el de la
 * mañana), se ofrece seguir como el o entrar como otro.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ShieldCheck, SignIn, UserSwitch } from '@phosphor-icons/react'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import { useEsperaDePin, type EstadoDeEspera } from '@/components/pin/useEsperaDePin'
import { recordarCodigo, useCodigoDelNegocio } from '@/components/pin/useCodigoDelNegocio'
import { Button } from '@/components/ui/Button'
import { MENSAJE_SESION_INACTIVA } from '@/lib/consultorio/inactividad-reglas'
import { RUTA_BLOQUEO_DEL_PIN, RUTA_SESION_DEL_MEDICO } from '@/lib/contratos/consultorio-del-medico'
import { nombreDelMedico } from '@/lib/consultorio/sesion-del-medico'
import { LARGO_DEL_PIN, cuerpoDelIngreso, negocioDelIngreso, pinAlEscribir, tecladoDelPin, tipoDePin, type NegocioDelMedico } from '@/lib/consultorio/pin-nuevo'

export default function MedicoClient({
  conPin,
  cerradaPorInactividad,
  codigoPorDefecto,
}: {
  conPin: boolean
  cerradaPorInactividad: boolean
  codigoPorDefecto: string
}) {
  return (
    <main className="grid min-h-screen place-items-center bg-[var(--turnos-bg)] px-4 py-10">
      <div className="w-full max-w-md">
        <div className="text-center">
          <span className="mx-auto grid h-[88px] w-[88px] place-items-center rounded-full bg-white shadow-sm ring-1 ring-slate-200">
            <Image src="/img/turnetix-marca.png" alt="" width={256} height={256} priority className="h-14 w-14 object-contain" />
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-[-0.03em] text-slate-900">Entrada de médicos</h1>
          <p className="mt-1 text-sm font-medium text-slate-500">Turnetix</p>
        </div>

        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-[var(--sombra-sm)] sm:p-8">
          {conPin ? <EntradaConPin cerradaPorInactividad={cerradaPorInactividad} codigoPorDefecto={codigoPorDefecto} /> : <SoloEnlaces />}
        </div>

        <div className="mt-5 flex justify-center">
          <Link
            href="/auth/login"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-brand-700"
          >
            <ArrowLeft size={15} weight="bold" />
            Soy funcionario: iniciar sesión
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

function EntradaConPin({ cerradaPorInactividad, codigoPorDefecto }: { cerradaPorInactividad: boolean; codigoPorDefecto: string }) {
  const router = useRouter()
  const { codigo, setCodigo } = useCodigoDelNegocio(codigoPorDefecto)
  const [sesion, setSesion] = useSesionAbierta()
  const [pin, setPin] = useState('')
  const [enviando, setEnviando] = useState(false)
  const enviandoRef = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const [bienvenido, setBienvenido] = useState<{ nombre: string; negocio: NegocioDelMedico | null } | null>(null)
  const entrada = useRef<HTMLInputElement>(null)
  const espera = useEsperaDePin(RUTA_BLOQUEO_DEL_PIN)
  const { bloquearSegun } = espera
  const tipo = tipoDePin(pin)

  const entrar = useCallback(
    async (escrito: string, codigoDelHospital: string) => {
      const cuerpo = cuerpoDelIngreso(escrito, codigoDelHospital)
      if (!cuerpo || enviandoRef.current) return
      enviandoRef.current = true
      setEnviando(true)
      setError(null)
      try {
        const respuesta = await pedir<unknown>(RUTA_SESION_DEL_MEDICO, { method: 'POST', body: JSON.stringify(cuerpo), sinRedirigirAlLogin: true })
        if (cuerpo.businessCode) recordarCodigo(cuerpo.businessCode)
        setBienvenido({ nombre: nombreDelMedico(respuesta) ?? 'Médico', negocio: negocioDelIngreso(respuesta) })
        // Un instante para que lea su nombre y el del hospital: asi sabe que entro como el.
        setTimeout(() => router.replace('/consultorio'), 1600)
      } catch (falla) {
        setPin('')
        // 429: el aviso con la cuenta atras lo da la espera (Retry-After o la fecha del cuerpo).
        const seBloqueo =
          falla instanceof ErrorApi &&
          (bloquearSegun(falla.cuerpo) ||
            (falla.status === 429 && bloquearSegun({ message: falla.message, segundos: falla.reintentarEnSegundos ?? 60 })))
        setError(seBloqueo ? null : (mensajeDeError(falla) ?? 'No se pudo entrar. Intenta de nuevo.'))
      } finally {
        enviandoRef.current = false
        setEnviando(false)
      }
    },
    [router, bloquearSegun],
  )

  const puedeEscribir = sesion === null && !bienvenido && !enviando && !espera.estaBloqueado

  // El foco vuelve al campo cada vez que se puede escribir (al cargar, tras un error, al terminar el bloqueo).
  useEffect(() => {
    if (puedeEscribir) entrada.current?.focus()
  }, [puedeEscribir])

  function escribir(valor: string) {
    setError(null)
    const siguiente = pinAlEscribir(valor)
    setPin(siguiente)
    // El PIN nuevo completo entra solo; el viejo espera el codigo del hospital.
    if (tipoDePin(siguiente) === 'nuevo') void entrar(siguiente, '')
  }

  async function soyOtro() {
    await pedir(RUTA_SESION_DEL_MEDICO, { method: 'DELETE', sinRedirigirAlLogin: true }).catch(() => {})
    setSesion(null)
  }

  if (bienvenido) return <Bienvenida nombre={bienvenido.nombre} negocio={bienvenido.negocio} />
  if (sesion === undefined) return <p className="py-10 text-center text-sm text-slate-500">Cargando...</p>
  if (sesion) {
    return <SesionAbierta nombre={sesion.nombre} alContinuar={() => router.replace('/consultorio')} alSerOtro={() => void soyOtro()} />
  }

  const deshabilitado = enviando || espera.estaBloqueado
  const idAviso = espera.estaBloqueado ? 'pin-bloqueo' : error ? 'pin-error' : 'pin-ayuda'
  const listo = tipo === 'nuevo' || (tipo === 'viejo' && codigo.trim() !== '')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void entrar(pin, codigo)
      }}
    >
      {cerradaPorInactividad && (
        <p role="status" className="mb-5 rounded-xl bg-amber-50 px-3.5 py-2.5 text-center text-sm font-semibold text-amber-800">
          {MENSAJE_SESION_INACTIVA}
        </p>
      )}
      <label htmlFor="pin" className="block text-center text-sm font-semibold text-slate-900">
        Tu PIN
      </label>
      <input
        ref={entrada}
        id="pin"
        value={pin}
        onChange={(e) => escribir(e.target.value)}
        inputMode={tecladoDelPin(pin)}
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        autoFocus
        maxLength={LARGO_DEL_PIN}
        disabled={deshabilitado}
        placeholder="ABC-123456"
        aria-describedby={idAviso}
        className="mt-2 h-16 w-full rounded-xl border-2 border-slate-200 bg-white text-center font-mono text-3xl font-bold uppercase tracking-[0.12em] text-slate-900 outline-none transition placeholder:text-slate-300 focus:border-brand-500 focus:ring-4 focus:ring-brand-100 disabled:opacity-60"
      />

      {tipo === 'viejo' ? (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5">
          <label htmlFor="codigo-del-hospital" className="block text-sm font-semibold text-amber-900">
            ¿Tienes un PIN viejo? Escribe el código del hospital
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
            className="mt-1.5 h-11 w-full rounded-xl border border-amber-200 bg-white px-3.5 text-sm font-medium text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
          <p className="mt-1.5 text-xs text-amber-800">Los PIN de 6 números dejan de servir el 28 de diciembre. Pide el nuevo al administrador.</p>
        </div>
      ) : null}

      <AvisoDelPin espera={espera} error={error} enviando={enviando} />

      <Button type="submit" className="mt-5 h-12 w-full" loading={enviando} disabled={!listo || deshabilitado}>
        Entrar
      </Button>
    </form>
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
    <p id="pin-ayuda" className="mt-3 text-center text-xs font-medium text-slate-500">
      {enviando ? 'Comprobando...' : '3 letras y 6 números, por ejemplo ABC-123456. Te lo entrega el administrador.'}
    </p>
  )
}

function Bienvenida({ nombre, negocio }: { nombre: string; negocio: NegocioDelMedico | null }) {
  return (
    <div className="py-6 text-center" role="status">
      {negocio?.logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo del negocio, servido por Cloudinary
        <img src={negocio.logo} alt="" className="mx-auto h-16 max-w-[12rem] object-contain" decoding="async" />
      ) : (
        <ShieldCheck size={44} weight="fill" className="mx-auto text-emerald-600" />
      )}
      {negocio ? <p className="mt-3 text-sm font-semibold text-slate-700">{negocio.nombre}</p> : null}
      <p className="mt-2 text-sm font-medium text-slate-500">Bienvenido</p>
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
