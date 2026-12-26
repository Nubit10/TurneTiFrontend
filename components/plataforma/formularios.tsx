'use client'

/** Las piezas de los formularios del panel del dueño (SPEC-67): la ventana, la plata, la contraseña y las opciones en tarjetas. */
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { ArrowsClockwise, Check, Copy, Eye, EyeSlash } from '@phosphor-icons/react'
import { Campo, Entrada } from '@/components/admin/Campos'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { CONTROL } from '@/components/ui/estilos'
import { toast } from '@/components/ui/toast'
import { mensajeDeError } from '@/lib/api/cliente'
import type { CuentaNueva } from '@/lib/plataforma/cliente-nuevo'
import { contrasenaNueva } from '@/lib/plataforma/contrasena'
import { conPuntos, numeroDe } from '@/lib/plataforma/precios'
import { cn } from '@/lib/utils'

/** Guarda y deja el error dentro de la ventana, sin perder lo escrito. */
export function useGuardar(porDefecto: string) {
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function guardar(evento: React.FormEvent | null, accion: () => Promise<void>) {
    evento?.preventDefault()
    setGuardando(true)
    setError(null)
    try {
      await accion()
    } catch (falla) {
      setError(mensajeDeError(falla) ?? porDefecto)
    } finally {
      setGuardando(false)
    }
  }

  return { guardando, error, setError, guardar }
}

type VentanaProps = {
  titulo: string
  descripcion?: string
  formulario: string
  textoGuardar: string
  guardando: boolean
  sinCambios?: boolean
  size?: 'md' | 'lg' | 'xl' | '2xl'
  onClose: () => void
  children: React.ReactNode
}

export function Ventana({ titulo, descripcion, formulario, textoGuardar, guardando, sinCambios, size = 'lg', onClose, children }: VentanaProps) {
  return (
    <Modal
      open
      onClose={guardando ? () => {} : onClose}
      size={size}
      title={titulo}
      description={descripcion}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={guardando}>
            Cancelar
          </Button>
          <Button type="submit" form={formulario} loading={guardando} disabled={sinCambios}>
            {textoGuardar}
          </Button>
        </div>
      }
    >
      {children}
    </Modal>
  )
}

export function ErrorDelFormulario({ mensaje }: { mensaje: string | null }) {
  const aviso = useRef<HTMLParagraphElement>(null)
  // En una ventana larga el error queda abajo: se trae a la vista.
  useLayoutEffect(() => {
    if (mensaje) aviso.current?.scrollIntoView({ block: 'nearest' })
  }, [mensaje])
  if (!mensaje) return null
  return (
    <p ref={aviso} role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
      {mensaje}
    </p>
  )
}

/** Pesos con sus puntos mientras se escriben: "400.000". Vacio es `null`, no cero. */
export function CampoDePesos({
  valor,
  alCambiar,
  className,
  ...props
}: Omit<React.ComponentProps<'input'>, 'value' | 'onChange' | 'type'> & { valor: number | null; alCambiar: (valor: number | null) => void }) {
  const campo = useRef<HTMLInputElement>(null)
  /** Cuantas cifras quedan a la derecha del cursor: al poner los puntos, no se corre. */
  const aLaDerecha = useRef<number | null>(null)
  const texto = conPuntos(valor)

  useLayoutEffect(() => {
    const entrada = campo.current
    if (!entrada || aLaDerecha.current === null) return
    let lugar = texto.length
    for (let faltan = aLaDerecha.current; lugar > 0 && faltan > 0; lugar--) if (/\d/.test(texto[lugar - 1])) faltan--
    entrada.setSelectionRange(lugar, lugar)
    aLaDerecha.current = null
  }, [texto])

  return (
    <span className="relative block">
      <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-400">
        $
      </span>
      <input
        {...props}
        ref={campo}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={texto}
        onChange={(e) => {
          const escrito = e.target.value
          aLaDerecha.current = escrito.slice(e.target.selectionStart ?? escrito.length).replace(/\D/g, '').length
          alCambiar(numeroDe(escrito))
        }}
        className={cn(CONTROL, 'pl-7 tabular-nums', className)}
      />
    </span>
  )
}

export async function copiar(texto: string, que: string) {
  try {
    await navigator.clipboard.writeText(texto)
    toast.success('Copiado', que)
  } catch {
    toast.error('No se pudo copiar', 'Selecciónalo y cópialo a mano.')
  }
}

/** La contraseña de una cuenta que se le entrega a otra persona: se ve, se genera y se copia. */
export function CampoDeContrasena({
  valor,
  alCambiar,
  etiqueta = 'Contraseña',
  ayuda = 'Mínimo 8 caracteres. Al terminar la tendrás para mandarla.',
  opcional = false,
  campo,
  error,
}: {
  valor: string
  alCambiar: (valor: string) => void
  etiqueta?: string
  ayuda?: string
  opcional?: boolean
  /** Como lo nombra el Backend, para enfocarlo si lo rechaza. */
  campo?: string
  error?: string
}) {
  const id = useId()
  // La que nace propuesta se ve de una vez: hay que copiarla.
  const [aLaVista, setALaVista] = useState(Boolean(valor))
  const BOTON = 'grid h-7 w-7 place-items-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:opacity-40'
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-medium leading-5 text-slate-700">
          {etiqueta}
        </label>
        <button
          type="button"
          onClick={() => {
            alCambiar(contrasenaNueva())
            setALaVista(true)
          }}
          className="inline-flex items-center gap-1 rounded text-xs font-semibold text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
        >
          <ArrowsClockwise size={13} weight="bold" aria-hidden="true" />
          {valor ? 'Generar otra' : 'Generar una'}
        </button>
      </div>
      <span className="relative block">
        <input
          id={id}
          data-campo={campo}
          aria-invalid={error ? true : undefined}
          type={aLaVista ? 'text' : 'password'}
          value={valor}
          onChange={(e) => alCambiar(e.target.value)}
          required={!opcional}
          minLength={8}
          maxLength={200}
          autoComplete="new-password"
          autoCapitalize="none"
          spellCheck={false}
          className={cn(CONTROL, 'pr-[4.5rem]')}
        />
        <span className="absolute inset-y-0 right-1.5 flex items-center gap-0.5">
          <button type="button" className={BOTON} onClick={() => setALaVista((v) => !v)} aria-label={aLaVista ? 'Ocultar la contraseña' : 'Ver la contraseña'}>
            {aLaVista ? <EyeSlash size={16} /> : <Eye size={16} />}
          </button>
          <button type="button" className={BOTON} disabled={!valor} onClick={() => void copiar(valor, 'Contraseña')} aria-label="Copiar la contraseña">
            <Copy size={16} />
          </button>
        </span>
      </span>
      {error ? (
        <p role="alert" className="mt-1.5 text-xs font-medium leading-5 text-red-700">
          {error}
        </p>
      ) : ayuda ? (
        <p className="mt-1.5 text-xs leading-5 text-slate-500">{ayuda}</p>
      ) : null}
    </div>
  )
}

/** Opciones en tarjetas: se comparan de un vistazo y se elige una. */
export function OpcionesEnTarjetas<V extends string | number>({
  etiqueta,
  opciones,
  valor,
  alElegir,
  columnas = 'sm:grid-cols-2',
}: {
  etiqueta: string
  opciones: readonly { valor: V; titulo: string; detalle?: string; nota?: string }[]
  valor: V | null
  alElegir: (valor: V) => void
  columnas?: string
}) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className={cn('grid gap-2', columnas)}>
      {opciones.map((opcion) => {
        const elegida = opcion.valor === valor
        return (
          <button
            key={opcion.valor}
            type="button"
            role="radio"
            aria-checked={elegida}
            onClick={() => alElegir(opcion.valor)}
            className={cn(
              'relative min-w-0 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-500/25',
              elegida ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50',
            )}
          >
            <span className={cn('block pr-5 text-sm font-semibold', elegida ? 'text-brand-900' : 'text-slate-900')}>{opcion.titulo}</span>
            {opcion.detalle ? <span className="mt-0.5 block text-xs leading-5 text-slate-600">{opcion.detalle}</span> : null}
            {opcion.nota ? <span className="mt-0.5 block text-xs font-medium text-emerald-700">{opcion.nota}</span> : null}
            {elegida ? (
              <span aria-hidden="true" className="absolute right-2.5 top-2.5 grid h-5 w-5 place-items-center rounded-full bg-brand-600 text-white">
                <Check size={12} weight="bold" />
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

/** Una cuenta por crear, con su contraseña ya propuesta. Va en `useState(cuentaPorCrear)`. */
export const cuentaPorCrear = (): CuentaNueva => ({ nombre: '', usuario: null, password: contrasenaNueva() })

export function CamposDeLaCuenta({
  cuenta,
  alCambiar,
  sugerido,
  campo = 'admin',
  error,
}: {
  cuenta: CuentaNueva
  alCambiar: (cuenta: CuentaNueva) => void
  sugerido: string
  /** Como lo nombra el Backend: `admins.0`. */
  campo?: string
  /** El campo rechazado y por que. */
  error?: { campo: string; mensaje: string } | null
}) {
  const de = (dato: string) => (error?.campo === `${campo}.${dato}` ? error.mensaje : undefined)
  return (
    <div className="space-y-4">
      <Campo etiqueta="Nombre completo" error={de('fullName')}>
        <Entrada data-campo={`${campo}.fullName`} aria-invalid={de('fullName') ? true : undefined} value={cuenta.nombre} onChange={(e) => alCambiar({ ...cuenta, nombre: e.target.value })} required minLength={3} maxLength={80} autoComplete="off" />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Usuario" ayuda="Con este entra. No puede repetirse." error={de('username')}>
          <Entrada
            data-campo={`${campo}.username`}
            aria-invalid={de('username') ? true : undefined}
            value={cuenta.usuario ?? sugerido}
            onChange={(e) => alCambiar({ ...cuenta, usuario: e.target.value.toLowerCase().replace(/\s/g, '') })}
            required
            minLength={3}
            maxLength={40}
            pattern="[a-zA-Z0-9._\-]+"
            title="Solo letras sin tilde, números, punto, guion y guion bajo"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
          />
        </Campo>
        <CampoDeContrasena valor={cuenta.password} alCambiar={(password) => alCambiar({ ...cuenta, password })} campo={`${campo}.password`} error={de('password')} />
      </div>
    </div>
  )
}
