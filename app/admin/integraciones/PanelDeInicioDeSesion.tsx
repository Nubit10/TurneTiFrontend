'use client'

/**
 * «Inicio de sesión» (SPEC-44; SPEC-33 del Backend): el personal entra a
 * DigiTurno con el usuario y la contraseña del sistema del negocio. Aquí se
 * dice cómo validarlos (su «API de login»). Uno por negocio.
 *
 * A la izquierda el formulario; a la derecha (fija en pantallas anchas)
 * Guardar y Probar. Probar usa lo GUARDADO (el Backend no prueba borradores):
 * con cambios sin guardar se apaga.
 */
import { useEffect, useRef, useState } from 'react'
import { CheckCircle, FloppyDisk, Flask, Plus, SignIn, Warning, XCircle } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { Entrada, InterruptorConAyuda, Seleccion } from '@/components/admin/Campos'
import { CONTROL, ROTULO_DE_CAMPO } from '@/components/ui/estilos'
import { ErrorApi, mensajeDeError } from '@/lib/api/cliente'
import type { FormatoDelCuerpo, ResultadoDeLaPruebaDeIngreso } from '@/lib/contratos/inicio-de-sesion-externo'
import { errorDelCampo } from '@/lib/integraciones/conector'
import {
  MARCADOR_CLAVE,
  MARCADOR_USUARIO,
  PLANTILLA_DEL_CUERPO,
  cuerpoDelFormulario,
  formularioDesdeProveedor,
  formularioVacio,
  insertarMarcador,
  lecturaDeLaPrueba,
  quitarSecreta,
  revisarFormulario,
  textoDeActiva,
  type CabeceraSecreta,
  type ErroresDelIngresoExterno,
  type FormularioDeIngresoExterno as Formulario,
  type TonoDeLaPrueba,
} from '@/lib/integraciones/inicio-de-sesion'
import { cn } from '@/lib/ui'
import { Bloque, BotonAgregar, BotonQuitar, Dato, FilasClaveValor } from './FormularioDelConector'
import { useInicioDeSesionExterno } from './useInicioDeSesionExterno'

const AREA = cn(CONTROL, 'h-auto min-h-[84px] py-2 font-mono text-xs leading-5')

export default function PanelDeInicioDeSesion() {
  const { proveedor, error, recargar, guardar, probar } = useInicioDeSesionExterno()
  const [formulario, setFormulario] = useState<Formulario | null>(null)
  const [cambiado, setCambiado] = useState(false)
  const [errores, setErrores] = useState<ErroresDelIngresoExterno>({})
  const [guardando, setGuardando] = useState(false)

  // El formulario se llena con lo guardado la primera vez que llega.
  useEffect(() => {
    if (proveedor && !formulario) setFormulario(formularioDesdeProveedor(proveedor))
  }, [proveedor, formulario])

  function cambiar(cambios: Partial<Formulario>) {
    setFormulario((actual) => (actual ? { ...actual, ...cambios } : actual))
    setCambiado(true)
    setErrores({})
  }

  async function alGuardar() {
    if (!formulario) return
    const encontrados = revisarFormulario(formulario)
    setErrores(encontrados)
    const primero = Object.keys(encontrados)[0]
    if (primero) {
      bajarHasta(primero)
      toast.error('Revisa el formulario', encontrados[primero])
      return
    }
    setGuardando(true)
    try {
      const guardado = await guardar(cuerpoDelFormulario(formulario))
      setFormulario(formularioDesdeProveedor(guardado))
      setCambiado(false)
      toast.success(
        'Inicio de sesión guardado',
        guardado.isActive ? `Las cuentas marcadas entran con ${guardado.displayName}.` : 'Está apagado: nadie entra con el otro sistema por ahora.',
      )
    } catch (e) {
      const delCampo = e instanceof ErrorApi && e.status === 400 ? errorDelCampo(e.cuerpo) : null
      if (delCampo) {
        setErrores({ [delCampo.campo]: delCampo.mensaje })
        if (!bajarHasta(delCampo.campo)) toast.error('No se pudo guardar', delCampo.mensaje)
      } else toast.error('No se pudo guardar', mensajeDeError(e))
    } finally {
      setGuardando(false)
    }
  }

  if (error && proveedor === undefined) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between">
        <span>{error}</span>
        <Button size="sm" variant="secondary" onClick={() => void recargar()}>
          Reintentar
        </Button>
      </div>
    )
  }
  if (proveedor === undefined) return <Skeleton className="h-[420px] rounded-xl" aria-busy="true" aria-label="Cargando el inicio de sesión" />

  if (!formulario) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-superficie">
        <EmptyState
          icon={SignIn}
          title="Entrar con el usuario de su sistema"
          description="El personal puede entrar a DigiTurno con el usuario y la contraseña que ya usa en Salud Plus u otro sistema. Configura una vez cómo se validan y luego, en Usuarios, marca qué cuentas entran así."
          action={
            <Button onClick={() => setFormulario(formularioVacio())}>
              <Plus size={16} weight="bold" aria-hidden />
              Configurar
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <aside className="space-y-4 self-start xl:sticky xl:top-4 xl:order-2">
        <TarjetaDeEstado encendido={proveedor?.isActive ?? null} nombre={proveedor?.displayName ?? null} />
        <div className="space-y-2 rounded-xl border border-borde bg-superficie p-4 shadow-sm">
          {cambiado ? <p className="text-xs font-medium text-amber-700">Hay cambios sin guardar.</p> : null}
          <Button className="w-full" loading={guardando} disabled={!cambiado && proveedor !== null} onClick={() => void alGuardar()}>
            <FloppyDisk size={16} aria-hidden />
            Guardar
          </Button>
          {!proveedor ? (
            <button
              type="button"
              onClick={() => {
                setFormulario(null)
                setCambiado(false)
                setErrores({})
              }}
              className="inline-flex h-9 w-full items-center justify-center rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancelar
            </button>
          ) : null}
        </div>
        <Probador probar={probar} bloqueo={!proveedor ? 'Guarda primero para poder probar.' : cambiado ? 'Guarda los cambios primero: Probar usa lo guardado.' : null} />
      </aside>

      <div className="min-w-0 xl:order-1">
        <FormularioDelIngreso formulario={formulario} cambiar={cambiar} errores={errores} />
      </div>
    </div>
  )
}

/** Baja hasta el campo con esa ruta y le pasa el foco. `false` si no está a la vista. */
function bajarHasta(campo: string): boolean {
  const caja = document.querySelector<HTMLElement>(`[data-campo="${CSS.escape(campo)}"]`)
  if (!caja) return false
  caja.scrollIntoView({ behavior: 'smooth', block: 'center' })
  caja.querySelector<HTMLElement>('input, textarea, button')?.focus({ preventScroll: true })
  return true
}

function TarjetaDeEstado({ encendido, nombre }: { encendido: boolean | null; nombre: string | null }) {
  if (encendido === null) {
    return (
      <section className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700" aria-label="Estado del inicio de sesión">
        <p className="font-semibold">Sin guardar todavía</p>
        <p className="mt-1 text-xs leading-5">Nadie entra con el otro sistema hasta que lo guardes.</p>
      </section>
    )
  }
  return (
    <section
      className={cn('rounded-xl border p-4 text-sm', encendido ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900')}
      aria-label="Estado del inicio de sesión"
    >
      <p className="flex items-center gap-2 font-semibold">
        {encendido ? <CheckCircle size={18} weight="fill" aria-hidden /> : <Warning size={18} weight="fill" aria-hidden />}
        {encendido ? `Encendido: se entra con ${nombre}` : 'Apagado'}
      </p>
      <p className="mt-1 text-xs leading-5 opacity-90">
        {encendido
          ? 'Las cuentas marcadas en Usuarios validan su contraseña allá. Las demás siguen con la de DigiTurno.'
          : 'Las cuentas que entran con el otro sistema ven un error y no pueden entrar. Las de DigiTurno, sí.'}
      </p>
    </section>
  )
}

function FormularioDelIngreso({ formulario: f, cambiar, errores }: { formulario: Formulario; cambiar: (c: Partial<Formulario>) => void; errores: ErroresDelIngresoExterno }) {
  const cuerpo = useRef<HTMLTextAreaElement>(null)

  function insertar(marcador: string) {
    const area = cuerpo.current
    const inicio = area?.selectionStart ?? f.cuerpo.length
    const fin = area?.selectionEnd ?? f.cuerpo.length
    const r = insertarMarcador(f.cuerpo, inicio, fin, marcador, f.formato)
    cambiar({ cuerpo: r.texto })
    requestAnimationFrame(() => {
      area?.focus()
      area?.setSelectionRange(r.cursor, r.cursor)
    })
  }

  return (
    <div className="space-y-5">
      <Bloque numero={1} titulo="Sistema" descripcion="Cómo se llama y si está encendido. El nombre sale en los mensajes al personal.">
        <div className="grid gap-4 md:grid-cols-2">
          <Dato campo="displayName" etiqueta="Nombre del sistema" obligatorio errores={errores} ayuda="Por ejemplo Salud Plus. El personal verá «Entra con Salud Plus».">
            <Entrada value={f.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} placeholder="Salud Plus" maxLength={60} />
          </Dato>
          <div data-campo="isActive" className="md:pt-6">
            <InterruptorConAyuda
              titulo={f.encendido ? 'Encendido' : 'Apagado'}
              ayuda={f.encendido ? 'Las cuentas marcadas entran con este sistema.' : 'Nadie entra con este sistema; las cuentas de DigiTurno sí.'}
              activo={f.encendido}
              onChange={(encendido) => cambiar({ encendido })}
              etiqueta="Entrar con este sistema"
            />
          </div>
        </div>
      </Bloque>

      <Bloque numero={2} titulo="Petición" descripcion="A dónde manda DigiTurno el usuario y la contraseña para validarlos.">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_200px]">
          <Dato campo="config.url" etiqueta="Dirección del login (URL)" obligatorio errores={errores} ayuda="Se manda con POST.">
            <Entrada value={f.url} onChange={(e) => cambiar({ url: e.target.value })} placeholder="https://his.x.com/api/login" className="font-mono" spellCheck={false} />
          </Dato>
          <Dato campo="config.format" etiqueta="Formato" errores={errores}>
            <Seleccion
              value={f.formato}
              onChange={(e) => {
                const formato = e.target.value as FormatoDelCuerpo
                // Si el cuerpo sigue siendo la plantilla, se cambia con el formato.
                const esPlantilla = f.cuerpo.trim() === PLANTILLA_DEL_CUERPO[f.formato] || !f.cuerpo.trim()
                cambiar({ formato, ...(esPlantilla ? { cuerpo: PLANTILLA_DEL_CUERPO[formato] } : {}) })
              }}
            >
              <option value="json">JSON</option>
              <option value="form">Formulario</option>
            </Seleccion>
          </Dato>
        </div>

        <div data-campo="config.body" className="mt-4">
          <div className="mb-1.5 flex flex-wrap items-end justify-between gap-2">
            <label htmlFor="ingreso-cuerpo" className={cn(ROTULO_DE_CAMPO, 'mb-0')}>
              Cuerpo <span className="text-red-600">*</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[
                { marcador: MARCADOR_USUARIO, texto: 'Usuario' },
                { marcador: MARCADOR_CLAVE, texto: 'Contraseña' },
              ].map((m) => (
                <button
                  key={m.marcador}
                  type="button"
                  onClick={() => insertar(m.marcador)}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 hover:border-brand-300 hover:bg-brand-50"
                >
                  <Plus size={12} weight="bold" aria-hidden />
                  {m.texto} <code className="font-mono text-brand-700">{m.marcador}</code>
                </button>
              ))}
              <button
                type="button"
                onClick={() => cambiar({ cuerpo: PLANTILLA_DEL_CUERPO[f.formato] })}
                className="inline-flex h-8 items-center rounded-md px-2 text-xs font-medium text-brand-700 hover:bg-brand-50"
              >
                Usar plantilla
              </button>
            </div>
          </div>
          <textarea
            id="ingreso-cuerpo"
            ref={cuerpo}
            className={cn(AREA, errores['config.body'] && 'border-red-300')}
            value={f.cuerpo}
            onChange={(e) => cambiar({ cuerpo: e.target.value })}
            spellCheck={false}
            aria-invalid={Boolean(errores['config.body'])}
          />
          {errores['config.body'] ? (
            <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
              {errores['config.body']}
            </p>
          ) : (
            <p className="mt-1.5 text-xs leading-5 text-slate-500">
              DigiTurno pone ahí lo que escribe la persona al entrar. Los dos son obligatorios
              {f.formato === 'json' ? '; en JSON van entre comillas.' : '.'}
            </p>
          )}
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div data-campo="config.headers">
            <p className={ROTULO_DE_CAMPO}>Cabeceras fijas</p>
            <FilasClaveValor filas={f.cabeceras} alCambiar={(cabeceras) => cambiar({ cabeceras })} clave="Accept" valor="application/json" agregar="Agregar cabecera" />
            {errores['config.headers'] ? (
              <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                {errores['config.headers']}
              </p>
            ) : (
              <p className="mt-1 text-xs text-slate-500">Sin secretos: estas se ven al volver.</p>
            )}
          </div>
          <CabecerasSecretas formulario={f} cambiar={cambiar} error={errores['secrets.headers']} />
        </div>
      </Bloque>

      <Bloque numero={3} titulo="Cómo saber que entró" descripcion="Qué responde el sistema cuando el usuario y la contraseña están bien.">
        <div className="grid gap-4 md:grid-cols-3">
          <Dato campo="config.success.status" etiqueta="Códigos de éxito" obligatorio errores={errores} ayuda="Separados por coma. De fábrica 200.">
            <Entrada value={f.codigos} onChange={(e) => cambiar({ codigos: e.target.value })} inputMode="numeric" placeholder="200" className="font-mono" />
          </Dato>
          <Dato campo="config.success.path" etiqueta="Y además, esta ruta…" errores={errores} ayuda="Opcional. Por ejemplo $.ok">
            <Entrada value={f.rutaDeExito} onChange={(e) => cambiar({ rutaDeExito: e.target.value })} placeholder="$.ok" className="font-mono" spellCheck={false} />
          </Dato>
          <Dato campo="config.success.equals" etiqueta="…vale" errores={errores} ayuda="Por ejemplo true. Sin importar mayúsculas.">
            <Entrada
              value={f.valorDeExito}
              onChange={(e) => cambiar({ valorDeExito: e.target.value })}
              placeholder="true"
              className="font-mono"
              disabled={!f.rutaDeExito.trim()}
              spellCheck={false}
            />
          </Dato>
        </div>
      </Bloque>

      <Bloque numero={4} titulo="Opcional" descripcion="El nombre de la persona, si la cuenta sigue activa allá y cuánto esperar.">
        <div className="grid gap-4 md:grid-cols-2">
          <Dato campo="config.namePath" etiqueta="Ruta al nombre completo" errores={errores} ayuda="El nombre se actualiza en DigiTurno al entrar. Por ejemplo $.data.nombreCompleto">
            <Entrada value={f.rutaDelNombre} onChange={(e) => cambiar({ rutaDelNombre: e.target.value })} placeholder="$.data.nombreCompleto" className="font-mono" spellCheck={false} />
          </Dato>
          <Dato campo="config.timeoutMs" etiqueta="Tiempo máximo (segundos)" errores={errores} ayuda="De 1 a 15. Si no responde a tiempo, la persona ve un error.">
            <Entrada value={f.segundos} onChange={(e) => cambiar({ segundos: e.target.value })} inputMode="numeric" />
          </Dato>
          <Dato campo="config.active.path" etiqueta="Ruta al estado de la cuenta" errores={errores} ayuda="Por ejemplo $.data.estado. Vacío: no se revisa.">
            <Entrada value={f.rutaDeActiva} onChange={(e) => cambiar({ rutaDeActiva: e.target.value })} placeholder="$.data.estado" className="font-mono" spellCheck={false} />
          </Dato>
          <Dato campo="config.active.equals" etiqueta="Valor(es) de «activa»" errores={errores} ayuda="Separados por coma, por ejemplo ACTIVO, A. Con otro valor no entra.">
            <Entrada value={f.valorDeActiva} onChange={(e) => cambiar({ valorDeActiva: e.target.value })} placeholder="ACTIVO" className="font-mono" spellCheck={false} />
          </Dato>
        </div>
      </Bloque>
    </div>
  )
}

function CabecerasSecretas({ formulario: f, cambiar, error }: { formulario: Formulario; cambiar: (c: Partial<Formulario>) => void; error?: string }) {
  const poner = (i: number, cambio: Partial<CabeceraSecreta>) => cambiar({ secretas: f.secretas.map((s, j) => (j === i ? { ...s, ...cambio } : s)) })
  return (
    <div data-campo="secrets.headers">
      <p className={ROTULO_DE_CAMPO}>Cabeceras secretas</p>
      <div className="space-y-2">
        {f.secretas.map((s, i) => (
          <div key={i} className="flex items-center gap-2">
            {s.guardada ? (
              <span className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm text-slate-700">
                <span className="truncate">{s.nombre}</span>
              </span>
            ) : (
              <Entrada aria-label="Nombre" value={s.nombre} onChange={(e) => poner(i, { nombre: e.target.value })} placeholder="X-Api-Key" className="font-mono" />
            )}
            <Entrada
              aria-label={`Valor de ${s.nombre || 'la cabecera'}`}
              type="password"
              value={s.valor}
              onChange={(e) => poner(i, { valor: e.target.value })}
              placeholder={s.guardada ? 'Guardada ✓ · escribe otra' : 'Valor'}
              autoComplete="new-password"
            />
            <BotonQuitar alQuitar={() => cambiar(quitarSecreta(f, i))} />
          </div>
        ))}
        <BotonAgregar texto="Agregar cabecera secreta" alAgregar={() => cambiar({ secretas: [...f.secretas, { nombre: '', valor: '', guardada: false }] })} />
      </div>
      {error ? (
        <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
          {error}
        </p>
      ) : (
        <p className="mt-1 text-xs text-slate-500">
          {f.secretasQuitadas.length
            ? `Al guardar se borra${f.secretasQuitadas.length === 1 ? '' : 'n'}: ${f.secretasQuitadas.join(', ')}.`
            : 'Se guardan cifradas y no se vuelven a mostrar. Vacías, se quedan las guardadas.'}
        </p>
      )}
    </div>
  )
}

const CAJA: Record<TonoDeLaPrueba, string> = {
  green: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  red: 'border-red-200 bg-red-50 text-red-900',
  amber: 'border-amber-200 bg-amber-50 text-amber-900',
}

function Probador({ probar, bloqueo }: { probar: (u: string, p: string) => Promise<ResultadoDeLaPruebaDeIngreso>; bloqueo: string | null }) {
  const [usuario, setUsuario] = useState('')
  const [clave, setClave] = useState('')
  const [probando, setProbando] = useState(false)
  const [resultado, setResultado] = useState<ResultadoDeLaPruebaDeIngreso | null>(null)

  async function alProbar(evento: React.FormEvent) {
    evento.preventDefault()
    if (bloqueo || !usuario.trim() || !clave) return
    setProbando(true)
    setResultado(null)
    try {
      setResultado(await probar(usuario.trim(), clave))
    } catch (e) {
      toast.error('No se pudo probar', mensajeDeError(e))
    } finally {
      // La contraseña de prueba no se queda en pantalla.
      setClave('')
      setProbando(false)
    }
  }

  const lectura = resultado ? lecturaDeLaPrueba(resultado) : null
  const Icono = lectura?.tono === 'green' ? CheckCircle : lectura?.tono === 'amber' ? Warning : XCircle
  const activa = resultado ? textoDeActiva(resultado.active) : null

  return (
    <form onSubmit={alProbar} className="space-y-3 rounded-xl border border-borde bg-superficie p-4 shadow-sm" aria-labelledby="probar-ingreso">
      <div>
        <h3 id="probar-ingreso" className="text-sm font-semibold text-tinta">
          Probar con una cuenta
        </h3>
        <p className="text-xs leading-5 text-slate-500">Un usuario y una contraseña del otro sistema. No se guarda nada.</p>
      </div>
      <label className="block">
        <span className={ROTULO_DE_CAMPO}>Usuario</span>
        <Entrada value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} />
      </label>
      <label className="block">
        <span className={ROTULO_DE_CAMPO}>Contraseña</span>
        <Entrada type="password" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="new-password" />
      </label>
      <Button type="submit" variant="secondary" className="w-full" loading={probando} disabled={Boolean(bloqueo) || !usuario.trim() || !clave}>
        <Flask size={16} aria-hidden />
        Probar
      </Button>
      {bloqueo ? <p className="text-xs text-amber-700">{bloqueo}</p> : null}

      {resultado && lectura ? (
        <div role="status" className={cn('rounded-lg border p-3 text-sm', CAJA[lectura.tono])}>
          <p className="flex items-start gap-2 font-semibold">
            <Icono size={18} weight="fill" aria-hidden className="mt-0.5 shrink-0" />
            <span className="break-words">{lectura.titulo}</span>
          </p>
          {lectura.detalle ? <p className="mt-1 break-words text-xs leading-5 opacity-90">{lectura.detalle}</p> : null}
          <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            <dt className="opacity-75">Respondió</dt>
            <dd className="font-mono font-semibold">{resultado.statusCode ?? 'Nada'}</dd>
            <dt className="opacity-75">Tardó</dt>
            <dd className="font-semibold tabular-nums">{resultado.ms} ms</dd>
            {resultado.ok && resultado.name ? (
              <>
                <dt className="opacity-75">Nombre</dt>
                <dd className="break-words font-semibold">{resultado.name}</dd>
              </>
            ) : null}
            {activa ? (
              <>
                <dt className="opacity-75">Activa</dt>
                <dd className="font-semibold">{activa}</dd>
              </>
            ) : null}
          </dl>
        </div>
      ) : null}
    </form>
  )
}
