'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Eye, EyeSlash, Fingerprint, LockKey, User } from '@phosphor-icons/react'
import { AuthShell, COLORES_INGRESO, FieldIcon, MarcaTurnetix } from '@/components/auth/AuthBrandPanel'
import { loginSchema, type LoginInput } from '@/lib/validators/auth'
import { ingresar } from '@/lib/auth-ingreso'
import { destinoTrasEntrar } from '@/lib/auth-routing'

export default function LoginClient({ conPin }: { conPin: boolean }) {
  const router = useRouter()
  const parametros = useSearchParams()
  // Llega asi cuando una pantalla recibio un 401 (ver `lib/api/cliente.ts`):
  // hay que decirle al funcionario por que esta aqui de vuelta, o va a creer
  // que el sistema se rompio.
  const sesionExpirada = parametros.get('sesion') === 'expirada'
  // Llega asi cuando el computador quedo quieto (ver `VigiaDeInactividad`).
  const sesionInactiva = parametros.get('sesion') === 'inactiva'
  // Acaba de cambiar su contrasena en Mi cuenta: el Backend cierra sus sesiones.
  const contrasenaCambiada = parametros.get('sesion') === 'contrasena'
  const [error, setError] = useState('')
  const [verPassword, setVerPassword] = useState(false)
  const [cargando, setCargando] = useState(false)

  const form = useForm<LoginInput>({
    defaultValues: { usuario: '', password: '' },
    mode: 'onBlur',
  })

  async function iniciarSesion(values: LoginInput) {
    setError('')
    const parsed = loginSchema.safeParse(values)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Revisa los datos de acceso.')
      return
    }

    setCargando(true)
    // No lanza nunca: una red caida, un 429 de nginx o una base caida vuelven
    // como resultado, cada uno con su mensaje (ver `lib/auth-ingreso.ts`). Asi
    // el boton no se queda cargando y la contrasena solo se culpa cuando es ella.
    // Con SPEC-44, un 503 trae el texto del Backend ("No pudimos validar tu
    // usuario con Salud Plus...") y se muestra tal cual.
    const { resultado, mensaje } = await ingresar(parsed.data)

    if (resultado !== 'ingreso') {
      setError(mensaje)
      setCargando(false)
      return
    }

    // Se vuelve a la pantalla donde le caduco la sesion, si venia de una. Solo
    // rutas del mismo sitio (ver `destinoTrasEntrar`): un enlace preparado no
    // puede mandar al funcionario a otro sitio despues de entrar.
    const destino = destinoTrasEntrar(parametros.get('volverA'), window.location.origin)

    router.replace(destino)
    router.refresh()
  }

  const campo =
    'h-[52px] w-full rounded-[10px] border pl-[54px] pr-4 text-base outline-none transition placeholder:text-slate-500 focus:border-brand-600 focus:ring-4 focus:ring-brand-100'
  const estiloCampo = { borderColor: COLORES_INGRESO.borde, backgroundColor: COLORES_INGRESO.lienzo }

  return (
    <AuthShell
      cabecera={
        <>
          {/* El logo y "Volver al inicio" llevan a la pagina de inicio publica (SPEC-06). */}
          <Link href="/" aria-label="Turnetix, volver al inicio" className="rounded-lg transition hover:opacity-80">
            <MarcaTurnetix />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium transition hover:text-brand-600"
            style={{ color: COLORES_INGRESO.tintaSuave }}
          >
            <ArrowLeft size={16} weight="bold" aria-hidden="true" />
            Volver al inicio
          </Link>
        </>
      }
      pie={
        <p className="flex flex-wrap gap-x-4" style={{ color: COLORES_INGRESO.tintaSuave }}>
          <span>© 2026 Turnetix</span>
          <span>turnetix.com</span>
        </p>
      }
    >
      <form onSubmit={form.handleSubmit(iniciarSesion)} className="w-full">
        <span
          className="inline-block rounded-md px-2 py-1 text-[13px] font-bold uppercase"
          style={{ backgroundColor: COLORES_INGRESO.fondoSuave, color: COLORES_INGRESO.primario }}
        >
          Qué bueno tenerte de vuelta
        </span>
        <h1 className="mt-5 text-[40px] font-bold leading-tight tracking-[-0.01em]">
          Entra a <span style={{ color: COLORES_INGRESO.primario }}>Turnetix.</span>
        </h1>
        <p className="mt-3 text-lg leading-snug" style={{ color: COLORES_INGRESO.tintaSuave }}>
          Tu equipo y tus turnos, en un solo lugar, continúa donde lo dejaste.
        </p>

        {sesionInactiva && !error ? (
          <div
            role="status"
            className="mt-6 rounded-[10px] border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm font-semibold text-amber-800"
          >
            Tu sesión se cerró porque el equipo estuvo un rato sin uso. Vuelve a entrar para seguir trabajando.
          </div>
        ) : null}

        {contrasenaCambiada && !error ? (
          <div
            role="status"
            className="mt-6 rounded-[10px] border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-semibold text-emerald-800"
          >
            Tu contraseña cambió. Entra con la nueva.
          </div>
        ) : null}

        {sesionExpirada && !error ? (
          <div
            role="status"
            className="mt-6 rounded-[10px] border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm font-semibold text-amber-800"
          >
            Tu sesión se cerró por seguridad. Vuelve a entrar para seguir trabajando.
          </div>
        ) : null}

        {error ? (
          <div role="alert" className="mt-6 rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700">
            {error}
          </div>
        ) : null}

        <div className="mt-8 space-y-5">
          <label className="block">
            <span className="text-base font-semibold">Usuario</span>
            <span className="relative mt-2 block">
              <FieldIcon>
                <User size={20} />
              </FieldIcon>
              <input
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="Nombre de usuario"
                className={campo}
                style={estiloCampo}
                {...form.register('usuario')}
              />
            </span>
          </label>

          <label className="block">
            <span className="text-base font-semibold">Contraseña</span>
            <span className="relative mt-2 block">
              <FieldIcon>
                <LockKey size={20} />
              </FieldIcon>
              <input
                type={verPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Tu contraseña"
                className={`${campo} pr-12`}
                style={estiloCampo}
                {...form.register('password')}
              />
              <button
                type="button"
                onClick={() => setVerPassword((valor) => !valor)}
                className="absolute right-3 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg transition hover:bg-black/5 active:scale-95"
                aria-label={verPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {verPassword ? <EyeSlash size={20} /> : <Eye size={20} />}
              </button>
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={cargando}
          className="mt-7 flex h-14 w-full items-center justify-between rounded-[10px] px-6 text-xl font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-60"
          style={{ backgroundImage: `linear-gradient(165deg, ${COLORES_INGRESO.primario}, ${COLORES_INGRESO.primarioOscuro})` }}
        >
          {cargando ? 'Validando acceso...' : 'Entrar'}
          <ArrowRight size={22} weight="bold" aria-hidden="true" />
        </button>

        {/*
          PARA EL MEDICO: entra solo con su PIN, sin usuario ni contrasena.
          Solo sale con la entrada por PIN encendida (en Ajustes).
        */}
        {conPin ? (
          <>
            <div className="my-5 flex items-center gap-3 text-sm" style={{ color: COLORES_INGRESO.tintaSuave }}>
              <span className="h-px flex-1" style={{ backgroundColor: COLORES_INGRESO.borde }} />
              o
              <span className="h-px flex-1" style={{ backgroundColor: COLORES_INGRESO.borde }} />
            </div>
            <Link
              href="/medico"
              className="flex h-14 w-full items-center justify-center gap-3 rounded-[10px] border-2 text-lg font-semibold transition hover:bg-[#eff6ff] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200 active:scale-[.99]"
              style={{ borderColor: COLORES_INGRESO.primario, color: COLORES_INGRESO.primario }}
            >
              <Fingerprint size={22} weight="bold" aria-hidden="true" />
              Acceso médico
            </Link>
          </>
        ) : null}

        <p className="mt-6 border-t pt-5 text-base leading-relaxed" style={{ borderColor: COLORES_INGRESO.borde, color: COLORES_INGRESO.tintaSuave }}>
          ¿Necesitas acceso? Comunícate con el administrador de tu institución.
        </p>
      </form>
    </AuthShell>
  )
}
