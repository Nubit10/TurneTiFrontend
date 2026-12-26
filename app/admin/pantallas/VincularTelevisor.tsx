'use client'

/**
 * Vincular un televisor con el codigo de 6 digitos que muestra (SPEC-40).
 *
 *   - «Vincular televisor» en un piso: crea el televisor, dice que salas
 *     muestra y le conecta el aparato (`POST /api/screens/pair`).
 *   - «Agregar aparato» a un televisor que ya existe
 *     (`POST /api/screens/:id/pair`, SPEC-43): se suma a los que ya tiene
 *     (hasta 3); los otros siguen.
 *
 * El codigo va en 6 casillas grandes; acepta pegar `482 193` o `482-193`. El
 * 400 del servidor se dice junto al campo que toca (con un nombre repetido el
 * codigo no se gasta: se corrige el nombre y se vuelve a enviar). Al terminar
 * se dice que aparato se vinculo.
 */
import { useId, useRef, useState } from 'react'
import { Browser, CheckCircle, Television } from '@phosphor-icons/react'
import Modal from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { BOTONES_DEL_PIE } from '@/components/ui/PasosDeVentana'
import { Campo, Entrada } from '@/components/admin/Campos'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import { MAXIMO_DE_APARATOS, RUTA_VINCULAR_TELEVISOR, rutaAgregarAparato } from '@/lib/contratos/salas'
import { MAXIMO_NOMBRE_DEL_TELEVISOR, errorDelNombreDelTelevisor, siguienteNombreDeTelevisor } from '@/lib/pantallas/diseno-del-televisor'
import { nombreDelPiso, pisoYSala } from '@/lib/pantallas/pisos'
import { errorDeLasSalas, loQueMuestraEnPalabras, salasDeEntrada, salasDelPiso } from '@/lib/pantallas/que-muestra'
import type { Sala, TelevisorDelPiso } from '@/lib/pantallas/salas-del-backend'
import {
  DIGITOS_DEL_CODIGO,
  cuerpoDeAgregarAparato,
  cuerpoDeVincularTelevisor,
  esCodigoCompleto,
  formasDeAbrirLaCartelera,
  limpiarCodigo,
  textoDelAparato,
  vinculacionRespondida,
  type AparatoVinculado,
} from '@/lib/pantallas/vinculacion'
import { cn } from '@/lib/ui'
import QueMuestra from './QueMuestra'

// --- El campo del codigo --------------------------------------------------------------------

/**
 * Un solo campo real (pegar, teclado numerico, autocompletar del celular)
 * dibujado como 6 casillas: el "autoavance" es el cursor del propio campo.
 */
export function CampoDelCodigo({
  valor,
  onChange,
  error,
  autoFocus = false,
  disabled = false,
}: {
  valor: string
  onChange: (codigo: string) => void
  error?: string | null
  autoFocus?: boolean
  disabled?: boolean
}) {
  const id = useId()
  const campo = useRef<HTMLInputElement>(null)
  const [conFoco, setConFoco] = useState(false)
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-[13px] font-medium text-slate-700">
        Código de vinculación
      </label>
      <div className="relative" onClick={() => campo.current?.focus()}>
        <input
          ref={campo}
          id={id}
          value={valor}
          onChange={(e) => onChange(limpiarCodigo(e.target.value))}
          onFocus={() => setConFoco(true)}
          onBlur={() => setConFoco(false)}
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus={autoFocus}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : `${id}-ayuda`}
          // 11: deja pegar "482 193" o "482-193" antes de limpiarlo.
          maxLength={11}
          className="absolute inset-0 h-full w-full cursor-text opacity-0"
        />
        <div className="flex items-center justify-center gap-2 sm:gap-2.5" aria-hidden>
          {Array.from({ length: DIGITOS_DEL_CODIGO }, (_, i) => (
            <span key={i} className="contents">
              {i === 3 ? <span className="w-2 text-center text-2xl font-bold text-slate-300">-</span> : null}
              <span
                className={cn(
                  'grid h-16 w-12 place-items-center rounded-xl border-2 bg-white font-mono text-3xl font-bold text-slate-900 transition sm:h-[4.5rem] sm:w-14',
                  error ? 'border-red-300' : valor[i] ? 'border-brand-400' : 'border-slate-200',
                  conFoco && i === Math.min(valor.length, DIGITOS_DEL_CODIGO - 1) && !error && 'border-brand-500 ring-4 ring-brand-100',
                  disabled && 'opacity-60',
                )}
              >
                {valor[i] ?? ''}
              </span>
            </span>
          ))}
        </div>
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-2 text-center text-sm font-semibold text-red-600">
          {error}
        </p>
      ) : (
        <p id={`${id}-ayuda`} className="mt-2 text-center text-xs text-slate-500">
          Son los 6 números que muestra el televisor. Cambian cada 10 minutos.
        </p>
      )}
    </div>
  )
}

// --- Como se abre en el televisor -------------------------------------------------------------

const ICONO_DE_LA_FORMA = { app: Television, navegador: Browser } as const

/** Va en las ventanas, que se abren con un clic: aqui siempre hay `window`. */
function ComoAbrirlaEnElTelevisor() {
  return (
    <section>
      <h3 className="text-[13px] font-medium text-slate-700">¿El televisor todavía no muestra un código?</h3>
      <ul className="mt-2 divide-y divide-slate-200 rounded-xl bg-slate-50 px-4">
        {formasDeAbrirLaCartelera(window.location.host).map((forma) => {
          const Icono = ICONO_DE_LA_FORMA[forma.clave]
          return (
            <li key={forma.clave} className="flex items-start gap-3 py-3">
              <Icono size={20} className="mt-0.5 shrink-0 text-brand-600" aria-hidden />
              <div className="min-w-0 text-sm">
                <p className="font-semibold text-slate-800">
                  {forma.titulo}
                  {forma.recomendada ? <span className="ml-2 text-xs font-semibold text-emerald-700">Recomendado</span> : null}
                </p>
                <p className="mt-0.5 break-words text-slate-600">{forma.texto}</p>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// --- Errores del servidor -------------------------------------------------------------------

export interface ErrorDelVinculo {
  /** 'aparato' = el nombre del aparato ("ya tiene un aparato llamado…"). */
  campo: 'codigo' | 'nombre' | 'aparato' | 'general'
  texto: string
}

/** 400 de nombre repetido va al nombre; el del codigo, al codigo; 429 con la espera. */
export function errorDelVinculo(error: unknown): ErrorDelVinculo {
  const texto = mensajeDeError(error) ?? 'No se pudo vincular el televisor. Intenta de nuevo.'
  if (error instanceof ErrorApi && error.status === 429) {
    const minutos = error.reintentarEnSegundos ? Math.max(1, Math.ceil(error.reintentarEnSegundos / 60)) : null
    return { campo: 'codigo', texto: minutos ? `${texto} Vuelve a intentarlo en ${minutos} min.` : texto }
  }
  if (error instanceof ErrorApi && error.status === 400) {
    // Un Backend viejo dice "aparato".
    const repetido = texto.match(/(?:aparato|dispositivo) llamado\s*[«"]?([^»"]+)[»"]?/i)
    if (repetido) return { campo: 'aparato', texto: `Ya hay un dispositivo llamado «${repetido[1].replace(/[.…]+$/, '').trim()}» en este televisor.` }
    // "Este televisor ya tiene 3 aparatos": el codigo no se gasta, pero no es culpa del codigo.
    const lleno = texto.match(/ya tiene (\d+) (?:aparatos|dispositivos)/i)
    if (lleno) return { campo: 'general', texto: `Este televisor ya tiene el máximo de ${lleno[1]} dispositivos. Desvincula uno para agregar otro.` }
    return { campo: /televisor llamado|nombre/i.test(texto) ? 'nombre' : 'codigo', texto }
  }
  return { campo: 'general', texto }
}

// --- La confirmacion ------------------------------------------------------------------------

export function VinculoHecho({ nombre, lugar, aparato }: { nombre: string; /** "Piso 1, Laboratorio". */ lugar: string | null; aparato: AparatoVinculado }) {
  const quien = [aparato.nombre, textoDelAparato(aparato)].filter(Boolean).join(' · ')
  return (
    <div className="py-4 text-center" role="status">
      <CheckCircle size={52} weight="fill" className="mx-auto text-emerald-600" />
      <p className="mt-3 text-lg font-bold text-slate-900">{nombre} quedó vinculado</p>
      {lugar ? <p className="mt-0.5 text-sm text-slate-600">{lugar}</p> : null}
      {quien ? (
        <p className="mx-auto mt-4 flex w-fit items-center gap-2 rounded-xl bg-slate-50 px-4 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200">
          <Television size={18} className="shrink-0 text-slate-500" aria-hidden />
          <span>
            Dispositivo vinculado: <strong className="font-semibold">{quien}</strong>
          </span>
        </p>
      ) : null}
      <p className="mt-4 text-sm text-slate-500">En unos segundos el televisor empieza a mostrar los turnos.</p>
    </div>
  )
}

/** «¿Qué salas muestra?» de un televisor nuevo. */
export function TituloDeQueMuestra() {
  return (
    <div className="mb-2">
      <p className="text-[13px] font-medium text-slate-700">¿Qué salas de espera muestra?</p>
      <p className="text-xs leading-5 text-slate-500">Salen los llamados de sus consultorios y ventanillas. Lo puedes cambiar cuando quieras.</p>
    </div>
  )
}

// --- Vincular un televisor nuevo en un piso ------------------------------------------------

export function VentanaVincularTelevisor({
  piso,
  salas,
  televisores,
  codigoInicial = '',
  onClose,
  alVincular,
  alCrearSala,
}: {
  piso: number
  /** Todas las del negocio. */
  salas: readonly Sala[]
  televisores: readonly TelevisorDelPiso[]
  codigoInicial?: string
  onClose: () => void
  alVincular: (televisor: TelevisorDelPiso | null) => void
  alCrearSala: () => void | Promise<void>
}) {
  const [codigo, setCodigo] = useState(codigoInicial)
  const [nombre, setNombre] = useState(() => siguienteNombreDeTelevisor(televisores.filter((t) => t.piso === piso).map((t) => t.nombre)))
  /** null = sin tocar: va la unica del piso, o las que ningún televisor muestra. */
  const [elegidas, setElegidas] = useState<string[] | null>(null)
  const delPiso = salasDelPiso(salas, piso)
  const salaIds = elegidas ?? salasDeEntrada(delPiso)
  const [nombreDelAparato, setNombreDelAparato] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<ErrorDelVinculo | null>(null)
  const [hecho, setHecho] = useState<{ televisor: TelevisorDelPiso | null; aparato: AparatoVinculado } | null>(null)
  const id = useId()
  const listo = esCodigoCompleto(codigo) && !errorDelNombreDelTelevisor(nombre) && !errorDeLasSalas(salaIds, false)

  async function vincular() {
    if (!listo) return
    setEnviando(true)
    setError(null)
    try {
      const respuesta = await pedir<unknown>(RUTA_VINCULAR_TELEVISOR, {
        method: 'POST',
        body: JSON.stringify(cuerpoDeVincularTelevisor(codigo, nombre, piso, salaIds, nombreDelAparato)),
      })
      const { televisor, aparato } = vinculacionRespondida(respuesta)
      setHecho({ televisor, aparato })
      alVincular(televisor)
    } catch (falla) {
      setError(errorDelVinculo(falla))
    } finally {
      setEnviando(false)
    }
  }

  if (hecho) {
    return (
      <Modal
        open
        onClose={onClose}
        size="md"
        title="Televisor vinculado"
        footer={
          <div className={`flex ${BOTONES_DEL_PIE}`}>
            <Button onClick={onClose}>Cerrar</Button>
          </div>
        }
      >
        <VinculoHecho nombre={hecho.televisor?.nombre ?? nombre.trim()} lugar={pisoYSala(piso, loQueMuestraEnPalabras(salaIds, delPiso))} aparato={hecho.aparato} />
      </Modal>
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={`Vincular televisor en el ${nombreDelPiso(piso)}`}
      description="Escribe el código que aparece en la pantalla del televisor y ponle un nombre. Se conecta solo."
      footer={
        <div className={`flex ${BOTONES_DEL_PIE}`}>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form={`${id}-form`} loading={enviando} disabled={!listo}>
            Vincular televisor
          </Button>
        </div>
      }
    >
      <form
        id={`${id}-form`}
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault()
          void vincular()
        }}
      >
        <CampoDelCodigo
          valor={codigo}
          onChange={(valor) => {
            setCodigo(valor)
            if (error?.campo === 'codigo') setError(null)
          }}
          error={error?.campo === 'codigo' ? error.texto : null}
          autoFocus={!codigoInicial}
          disabled={enviando}
        />
        <ComoAbrirlaEnElTelevisor />
        <Campo etiqueta="Nombre del televisor">
          <Entrada
            aria-invalid={error?.campo === 'nombre'}
            value={nombre}
            maxLength={MAXIMO_NOMBRE_DEL_TELEVISOR}
            autoFocus={Boolean(codigoInicial)}
            onChange={(e) => {
              setNombre(e.target.value)
              if (error?.campo === 'nombre') setError(null)
            }}
          />
          {error?.campo === 'nombre' ? (
            <span role="alert" className="mt-1.5 block text-sm font-semibold text-red-600">
              {error.texto} El código sigue siendo válido: corrige el nombre e inténtalo de nuevo.
            </span>
          ) : null}
        </Campo>
        <div>
          <TituloDeQueMuestra />
          <QueMuestra salas={salas} piso={piso} valor={salaIds} onChange={setElegidas} alCrearSala={alCrearSala} />
        </div>
        <CampoNombreDelAparato
          valor={nombreDelAparato}
          onChange={(valor) => {
            setNombreDelAparato(valor)
            if (error?.campo === 'aparato') setError(null)
          }}
          error={error?.campo === 'aparato' ? error.texto : null}
        />
        {error?.campo === 'general' ? (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {error.texto}
          </p>
        ) : null}
      </form>
    </Modal>
  )
}

// --- Nombre del aparato ----------------------------------------------------------------------

function CampoNombreDelAparato({ valor, onChange, error }: { valor: string; onChange: (valor: string) => void; error: string | null }) {
  return (
    <Campo etiqueta="Nombre del dispositivo (opcional)" ayuda="Sirve para reconocerlo en la lista. Si lo dejas vacío, se le asigna un nombre automático.">
      <Entrada aria-invalid={Boolean(error)} value={valor} maxLength={MAXIMO_NOMBRE_DEL_TELEVISOR} onChange={(e) => onChange(e.target.value)} placeholder="Ej.: TV de la entrada" />
      {error ? (
        <span role="alert" className="mt-1.5 block text-sm font-semibold text-red-600">
          {error} El código sigue siendo válido: cambia el nombre e inténtalo de nuevo.
        </span>
      ) : null}
    </Campo>
  )
}

// --- Agregar un aparato a un televisor que ya existe ----------------------------------------

export function VentanaAgregarAparato({
  televisor,
  lugar,
  onClose,
  alAgregar,
}: {
  televisor: TelevisorDelPiso
  lugar: string
  onClose: () => void
  alAgregar: (televisor: TelevisorDelPiso | null) => void
}) {
  const [codigo, setCodigo] = useState('')
  const [nombre, setNombre] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<ErrorDelVinculo | null>(null)
  const [hecho, setHecho] = useState<AparatoVinculado | null>(null)
  const id = useId()
  const lleno = televisor.aparatos.length >= MAXIMO_DE_APARATOS

  async function agregar() {
    if (!esCodigoCompleto(codigo) || lleno) return
    setEnviando(true)
    setError(null)
    try {
      const respuesta = await pedir<unknown>(rutaAgregarAparato(televisor.id), { method: 'POST', body: JSON.stringify(cuerpoDeAgregarAparato(codigo, nombre)) })
      const { televisor: nuevo, aparato } = vinculacionRespondida(respuesta)
      setHecho(aparato)
      alAgregar(nuevo)
    } catch (falla) {
      const leido = errorDelVinculo(falla)
      setError(leido.campo === 'nombre' ? { campo: 'codigo', texto: leido.texto } : leido)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title={hecho ? 'Dispositivo agregado' : `Agregar un dispositivo a ${televisor.nombre}`}
      description={
        hecho
          ? undefined
          : lleno
            ? undefined
            : televisor.aparatos.length
              ? 'Escribe el código que aparece en la pantalla del televisor. Mostrará la misma información que los demás dispositivos, que siguen funcionando.'
              : 'Escribe el código que aparece en la pantalla del televisor para vincularlo.'
      }
      footer={
        <div className={`flex ${BOTONES_DEL_PIE}`}>
          {hecho || lleno ? (
            <Button onClick={onClose}>Cerrar</Button>
          ) : (
            <>
              <Button variant="secondary" onClick={onClose}>
                Cancelar
              </Button>
              <Button type="submit" form={`${id}-form`} loading={enviando} disabled={!esCodigoCompleto(codigo)}>
                Agregar dispositivo
              </Button>
            </>
          )}
        </div>
      }
    >
      {hecho ? (
        <VinculoHecho nombre={televisor.nombre} lugar={lugar} aparato={hecho} />
      ) : lleno ? (
        <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Este televisor ya tiene el máximo de {MAXIMO_DE_APARATOS} dispositivos. Desvincula uno en «Dispositivos» para agregar otro.
        </p>
      ) : (
        <form
          id={`${id}-form`}
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault()
            void agregar()
          }}
        >
          <CampoDelCodigo
            valor={codigo}
            onChange={(valor) => {
              setCodigo(valor)
              if (error?.campo === 'codigo') setError(null)
            }}
            error={error?.campo === 'codigo' ? error.texto : null}
            autoFocus
            disabled={enviando}
          />
          <ComoAbrirlaEnElTelevisor />
          <CampoNombreDelAparato
            valor={nombre}
            onChange={(valor) => {
              setNombre(valor)
              if (error?.campo === 'aparato') setError(null)
            }}
            error={error?.campo === 'aparato' ? error.texto : null}
          />
          {error?.campo === 'general' ? (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
              {error.texto}
            </p>
          ) : null}
        </form>
      )}
    </Modal>
  )
}
