'use client'

/**
 * Los 4 bloques del conector (SPEC-42): credenciales, petición, lectura y
 * calendario. Solo pinta y avisa cambios: guardar y probar los hace
 * `PanelDelConector`.
 *
 * Cada dato lleva `data-campo` con la ruta del Backend (`mapping.listPath`):
 * el error de un 400 se pinta junto a él y la página baja hasta ahí.
 */
import { Plus, Trash } from '@phosphor-icons/react'
import { Entrada, InterruptorConAyuda, Seleccion } from '@/components/admin/Campos'
import { CONTROL, ROTULO_DE_CAMPO } from '@/components/ui/estilos'
import type { EstadoDeCita, FormatoDeFecha, NombreDeSecreto, TipoDeCredencial, TipoDePaginacion } from '@/lib/contratos/conector-de-agenda'
import type { Integracion } from '@/lib/contratos/integraciones'
import {
  CAMPOS_DE_LA_CITA,
  FORMATOS_DE_FECHA,
  SECRETO_DEL_TIPO,
  TEXTO_DEL_ESTADO,
  TEXTO_DEL_SECRETO,
  TIPOS_DE_CREDENCIAL,
  campoObligatorio,
  marcadoresDeLaUrl,
  type ErroresDelFormulario,
  type FilaClaveValor,
  type FormularioDelConector,
} from '@/lib/integraciones/conector'
import { cn } from '@/lib/ui'

interface Props {
  formulario: FormularioDelConector
  cambiar: (cambios: Partial<FormularioDelConector>) => void
  errores: ErroresDelFormulario
  secretosGuardados: Record<NombreDeSecreto, boolean> | null
  conexiones: Integracion[]
  hoy: string
}

const AREA = cn(CONTROL, 'h-auto min-h-[84px] py-2 font-mono text-xs leading-5')

export default function FormularioDelConector({ formulario: f, cambiar, errores, secretosGuardados, conexiones, hoy }: Props) {
  const secreto = SECRETO_DEL_TIPO[f.credencial]
  const tipo = TIPOS_DE_CREDENCIAL.find((t) => t.tipo === f.credencial)
  return (
    <div className="space-y-5">
      <Bloque numero={1} titulo="Credenciales" descripcion="Con qué entra DigiTurno al sistema del negocio.">
        <div className="grid gap-4 md:grid-cols-2">
          <Dato campo="integrationId" etiqueta="Conexión que usa" obligatorio errores={errores} ayuda="Las citas entran a nombre de esta conexión.">
            <Seleccion value={f.integracionId} onChange={(e) => cambiar({ integracionId: e.target.value })}>
              {conexiones.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.isActive ? '' : ' (apagada)'}
                </option>
              ))}
            </Seleccion>
          </Dato>
          <Dato campo="auth.type" etiqueta="Tipo de credencial" errores={errores} ayuda={tipo?.ayuda}>
            <Seleccion value={f.credencial} onChange={(e) => cambiar({ credencial: e.target.value as TipoDeCredencial })}>
              {TIPOS_DE_CREDENCIAL.map((t) => (
                <option key={t.tipo} value={t.tipo}>
                  {t.texto}
                </option>
              ))}
            </Seleccion>
          </Dato>

          {f.credencial === 'basic' || f.credencial === 'login' ? (
            <Dato campo="auth.username" etiqueta="Usuario" obligatorio errores={errores}>
              <Entrada value={f.usuario} onChange={(e) => cambiar({ usuario: e.target.value })} autoComplete="off" />
            </Dato>
          ) : null}
          {f.credencial === 'header' ? (
            <Dato campo="auth.headerName" etiqueta="Nombre de la cabecera" obligatorio errores={errores}>
              <Entrada value={f.nombreDeCabecera} onChange={(e) => cambiar({ nombreDeCabecera: e.target.value })} placeholder="X-Api-Key" className="font-mono" />
            </Dato>
          ) : null}
          {f.credencial === 'oauth2' ? (
            <>
              <Dato campo="auth.tokenUrl" etiqueta="Dirección del token" obligatorio errores={errores}>
                <Entrada value={f.urlDelToken} onChange={(e) => cambiar({ urlDelToken: e.target.value })} placeholder="https://his.x.com/oauth/token" className="font-mono" />
              </Dato>
              <Dato campo="auth.clientId" etiqueta="Id del cliente" obligatorio errores={errores}>
                <Entrada value={f.clienteId} onChange={(e) => cambiar({ clienteId: e.target.value })} autoComplete="off" className="font-mono" />
              </Dato>
              <Dato campo="auth.scope" etiqueta="Alcance (scope)" errores={errores} ayuda="Opcional.">
                <Entrada value={f.alcance} onChange={(e) => cambiar({ alcance: e.target.value })} className="font-mono" />
              </Dato>
            </>
          ) : null}
          {secreto ? (
            <CampoSecreto
              nombre={secreto}
              valor={f.secretos[secreto]}
              guardado={secretosGuardados?.[secreto] === true}
              errores={errores}
              alCambiar={(valor) => cambiar({ secretos: { ...f.secretos, [secreto]: valor } })}
            />
          ) : null}
        </div>

        {f.credencial === 'login' ? (
          <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 md:grid-cols-2">
            <Dato campo="auth.loginUrl" etiqueta="Dirección para iniciar sesión" obligatorio errores={errores} className="md:col-span-2">
              <Entrada value={f.urlDeIngreso} onChange={(e) => cambiar({ urlDeIngreso: e.target.value })} placeholder="https://his.x.com/api/login" className="font-mono" />
            </Dato>
            <Dato campo="auth.loginBody" etiqueta="Lo que se manda al iniciar sesión" errores={errores} className="md:col-span-2" ayuda="Usa {{username}} y {{password}}: DigiTurno pone los guardados.">
              <textarea className={AREA} value={f.cuerpoDeIngreso} onChange={(e) => cambiar({ cuerpoDeIngreso: e.target.value })} spellCheck={false} />
            </Dato>
            <Dato campo="auth.tokenPath" etiqueta="Dónde viene el token" obligatorio errores={errores} ayuda="Por ejemplo $.data.token">
              <Entrada value={f.rutaDelToken} onChange={(e) => cambiar({ rutaDelToken: e.target.value })} className="font-mono" />
            </Dato>
            <Dato campo="auth.tokenTtlMinutes" etiqueta="El token dura (minutos)" errores={errores} ayuda="De 1 a 1440.">
              <Entrada inputMode="numeric" value={f.minutosDelToken} onChange={(e) => cambiar({ minutosDelToken: e.target.value })} />
            </Dato>
          </div>
        ) : null}
      </Bloque>

      <Bloque numero={2} titulo="Petición" descripcion="A qué dirección se pide la agenda de cada día.">
        <div className="grid gap-4 md:grid-cols-[140px_minmax(0,1fr)]">
          <Dato campo="request.method" etiqueta="Método" errores={errores}>
            <Seleccion value={f.metodo} onChange={(e) => cambiar({ metodo: e.target.value as 'GET' | 'POST' })}>
              <option value="GET">GET</option>
              <option value="POST">POST</option>
            </Seleccion>
          </Dato>
          <Dato campo="request.url" etiqueta="Dirección (URL)" obligatorio errores={errores}>
            <Entrada
              value={f.url}
              onChange={(e) => cambiar({ url: e.target.value })}
              placeholder="https://his.x.com/citas?fecha={{dateFormatted}}"
              className="font-mono"
              spellCheck={false}
            />
          </Dato>
        </div>
        <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
          <p className="mb-1.5 font-medium text-slate-700">Puedes poner en la dirección, las cabeceras y el cuerpo:</p>
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {marcadoresDeLaUrl(f, hoy).map((m) => (
              <li key={m.marcador}>
                <code className="font-mono text-brand-700">{m.marcador}</code> <span className="text-slate-500">→ {m.ejemplo}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div data-campo="request.headers">
            <p className={ROTULO_DE_CAMPO}>Cabeceras</p>
            <FilasClaveValor filas={f.cabeceras} alCambiar={(cabeceras) => cambiar({ cabeceras })} clave="Accept" valor="application/json" agregar="Agregar cabecera" />
          </div>
          <div data-campo="request.variables">
            <p className={ROTULO_DE_CAMPO}>Variables</p>
            <FilasClaveValor filas={f.variables} alCambiar={(variables) => cambiar({ variables })} clave="sede" valor="principal" agregar="Agregar variable" />
          </div>
        </div>

        {f.metodo === 'POST' ? (
          <Dato campo="request.body" etiqueta="Cuerpo" errores={errores} className="mt-4" ayuda='Por ejemplo {"fecha":"{{date}}"}'>
            <textarea className={AREA} value={f.cuerpo} onChange={(e) => cambiar({ cuerpo: e.target.value })} spellCheck={false} />
          </Dato>
        ) : null}

        <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 md:grid-cols-3">
          <Dato campo="request.pagination.type" etiqueta="Paginación" errores={errores}>
            <Seleccion value={f.paginacion} onChange={(e) => cambiar({ paginacion: e.target.value as TipoDePaginacion })}>
              <option value="none">Todo en una respuesta</option>
              <option value="page">Por número de página</option>
              <option value="cursor">Por cursor</option>
            </Seleccion>
          </Dato>
          {f.paginacion === 'page' ? (
            <Dato campo="request.pagination.startAt" etiqueta="La primera página es" errores={errores}>
              <Seleccion value={String(f.empiezaEn)} onChange={(e) => cambiar({ empiezaEn: e.target.value === '0' ? 0 : 1 })}>
                <option value="1">1</option>
                <option value="0">0</option>
              </Seleccion>
            </Dato>
          ) : null}
          {f.paginacion === 'cursor' ? (
            <Dato campo="request.pagination.cursorPath" etiqueta="Dónde viene el cursor" obligatorio errores={errores}>
              <Entrada value={f.rutaDelCursor} onChange={(e) => cambiar({ rutaDelCursor: e.target.value })} placeholder="$.next" className="font-mono" />
            </Dato>
          ) : null}
          {f.paginacion !== 'none' ? (
            <Dato campo="request.pagination.maxPages" etiqueta="Máximo de páginas" errores={errores}>
              <Entrada inputMode="numeric" value={f.maxPaginas} onChange={(e) => cambiar({ maxPaginas: e.target.value })} />
            </Dato>
          ) : null}
        </div>
      </Bloque>

      <Bloque numero={3} titulo="Lectura" descripcion="Dónde está cada dato de la cita en la respuesta. Rutas como $.data.citas o $.paciente.documento.">
        <div className="grid gap-4 md:grid-cols-2">
          <Dato campo="mapping.listPath" etiqueta="Ruta de la lista" obligatorio errores={errores} ayuda="Donde viene la lista de citas, por ejemplo $.data.citas">
            <Entrada value={f.rutaDeLaLista} onChange={(e) => cambiar({ rutaDeLaLista: e.target.value })} placeholder="$.data.citas" className="font-mono" />
          </Dato>
          <Dato campo="mapping.dateFormat" etiqueta="Formato de la fecha" errores={errores}>
            <Seleccion value={f.formatoDeFecha} onChange={(e) => cambiar({ formatoDeFecha: e.target.value as FormatoDeFecha })}>
              {FORMATOS_DE_FECHA.map((x) => (
                <option key={x.formato} value={x.formato}>
                  {x.formato} · {x.ejemplo}
                </option>
              ))}
            </Seleccion>
          </Dato>
        </div>

        <div className="mt-5 overflow-hidden rounded-lg border border-slate-200">
          <div className="hidden grid-cols-[220px_minmax(0,1fr)] gap-4 bg-slate-50 px-4 py-2 text-xs font-medium text-slate-500 md:grid">
            <span>Dato de DigiTurno</span>
            <span>Dónde viene en cada cita</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {CAMPOS_DE_LA_CITA.map(({ campo, texto, ejemplo }) => {
              const llave = `mapping.fields.${campo}`
              const obligatorio = campoObligatorio(campo, f.formatoDeFecha)
              const error = errores[llave]
              return (
                <li key={campo} data-campo={llave} className="grid gap-1.5 px-4 py-2.5 md:grid-cols-[220px_minmax(0,1fr)] md:items-center md:gap-4">
                  <label htmlFor={`conector-${campo}`} className="text-sm text-slate-700">
                    {texto}
                    {obligatorio ? <span className="text-red-600"> *</span> : <span className="text-xs text-slate-400"> (opcional)</span>}
                  </label>
                  <div>
                    <Entrada
                      id={`conector-${campo}`}
                      value={f.campos[campo]}
                      onChange={(e) => cambiar({ campos: { ...f.campos, [campo]: e.target.value } })}
                      placeholder={campo === 'time' && f.formatoDeFecha === 'ISO' ? 'Viene con la fecha (ISO)' : ejemplo}
                      aria-invalid={Boolean(error)}
                      className={cn('font-mono', error && 'border-red-300')}
                      spellCheck={false}
                    />
                    {error ? (
                      <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                        {error}
                      </p>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        </div>

        <div className="mt-5" data-campo="mapping.statusMap">
          <p className={ROTULO_DE_CAMPO}>Estados</p>
          <p className="mb-2 text-xs text-slate-500">Cómo llama su sistema a cada estado. Lo que no esté aquí entra como Programada.</p>
          <TablaDeEstados filas={f.estados} alCambiar={(estados) => cambiar({ estados })} />
          {errores['mapping.statusMap'] ? (
            <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
              {errores['mapping.statusMap']}
            </p>
          ) : null}
        </div>
      </Bloque>

      <BloqueDelCalendario numero={4} formulario={f} cambiar={cambiar} errores={errores} />
    </div>
  )
}

/** Cuándo la pide sola: el mismo en los dos sistemas (SPEC-42 y SPEC-46). */
export function BloqueDelCalendario({
  numero,
  formulario: f,
  cambiar,
  errores,
}: {
  numero: number
  formulario: FormularioDelConector
  cambiar: (cambios: Partial<FormularioDelConector>) => void
  errores: ErroresDelFormulario
}) {
  return (
    <Bloque numero={numero} titulo="Calendario" descripcion="Cuándo la pide sola. Probar y Sincronizar ahora funcionan siempre.">
      <div className="grid gap-4 md:grid-cols-4">
        <Dato campo="schedule.everyMinutes" etiqueta="Cada (minutos)" errores={errores} ayuda="De 5 a 60.">
          <Entrada inputMode="numeric" value={f.cadaMinutos} onChange={(e) => cambiar({ cadaMinutos: e.target.value })} />
        </Dato>
        <Dato campo="schedule.from" etiqueta="Desde" errores={errores}>
          <Entrada type="time" value={f.desde} onChange={(e) => cambiar({ desde: e.target.value })} />
        </Dato>
        <Dato campo="schedule.to" etiqueta="Hasta" errores={errores}>
          <Entrada type="time" value={f.hasta} onChange={(e) => cambiar({ hasta: e.target.value })} />
        </Dato>
        <Dato campo="schedule.days" etiqueta="Qué días trae" errores={errores}>
          <Seleccion value={f.dias} onChange={(e) => cambiar({ dias: e.target.value as FormularioDelConector['dias'] })}>
            <option value="today">Solo hoy</option>
            <option value="todayAndTomorrow">Hoy y mañana</option>
          </Seleccion>
        </Dato>
      </div>
      <div className="mt-4" data-campo="isActive">
        <InterruptorConAyuda
          titulo={f.encendido ? 'Encendido' : 'Apagado'}
          ayuda={f.encendido ? 'Trae la agenda sola en el horario de arriba.' : 'No corre solo; Probar y Sincronizar ahora sí funcionan.'}
          activo={f.encendido}
          onChange={(encendido) => cambiar({ encendido })}
          etiqueta="Traer la agenda sola"
        />
      </div>
    </Bloque>
  )
}

export function Bloque({ numero, titulo, descripcion, children }: { numero: number; titulo: string; descripcion: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-borde bg-superficie p-5 shadow-sm" aria-labelledby={`bloque-${numero}`}>
      <header className="mb-4 flex items-start gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700" aria-hidden>
          {numero}
        </span>
        <div>
          <h3 id={`bloque-${numero}`} className="text-base font-semibold text-tinta">
            {titulo}
          </h3>
          <p className="text-sm text-slate-500">{descripcion}</p>
        </div>
      </header>
      {children}
    </section>
  )
}

export function Dato({
  campo,
  etiqueta,
  obligatorio,
  ayuda,
  errores,
  className,
  children,
}: {
  campo: string
  etiqueta: string
  obligatorio?: boolean
  ayuda?: string
  errores: ErroresDelFormulario
  className?: string
  children: React.ReactNode
}) {
  const error = errores[campo]
  return (
    <div data-campo={campo} className={className}>
      <label className="block">
        <span className={ROTULO_DE_CAMPO}>
          {etiqueta}
          {obligatorio ? <span className="text-red-600"> *</span> : null}
        </span>
        {children}
      </label>
      {error ? (
        <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
          {error}
        </p>
      ) : ayuda ? (
        <p className="mt-1.5 text-xs leading-5 text-slate-500">{ayuda}</p>
      ) : null}
    </div>
  )
}

function CampoSecreto({
  nombre,
  valor,
  guardado,
  errores,
  alCambiar,
}: {
  nombre: NombreDeSecreto
  valor: string
  guardado: boolean
  errores: ErroresDelFormulario
  alCambiar: (valor: string) => void
}) {
  const campo = `secrets.${nombre}`
  const error = errores[campo]
  return (
    <div data-campo={campo}>
      <label className="block">
        <span className={cn(ROTULO_DE_CAMPO, 'flex items-center gap-2')}>
          {TEXTO_DEL_SECRETO[nombre]}
          {guardado ? <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">Guardado ✓</span> : null}
        </span>
        <Entrada
          type="password"
          value={valor}
          onChange={(e) => alCambiar(e.target.value)}
          autoComplete="new-password"
          placeholder={guardado ? '••••••••' : ''}
          aria-invalid={Boolean(error)}
        />
      </label>
      {error ? (
        <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
          {error}
        </p>
      ) : (
        <p className="mt-1.5 text-xs text-slate-500">{guardado ? 'Escribe uno nuevo para cambiarlo. Vacío, se queda el guardado.' : 'Se guarda cifrado y no se vuelve a mostrar.'}</p>
      )}
    </div>
  )
}

export function FilasClaveValor({
  filas,
  alCambiar,
  clave,
  valor,
  agregar,
}: {
  filas: FilaClaveValor[]
  alCambiar: (filas: FilaClaveValor[]) => void
  clave: string
  valor: string
  agregar: string
}) {
  const poner = (i: number, cambio: Partial<FilaClaveValor>) => alCambiar(filas.map((f, j) => (j === i ? { ...f, ...cambio } : f)))
  return (
    <div className="space-y-2">
      {filas.map((fila, i) => (
        <div key={i} className="flex items-center gap-2">
          <Entrada aria-label="Nombre" value={fila.clave} onChange={(e) => poner(i, { clave: e.target.value })} placeholder={clave} className="font-mono" />
          <Entrada aria-label="Valor" value={fila.valor} onChange={(e) => poner(i, { valor: e.target.value })} placeholder={valor} className="font-mono" />
          <BotonQuitar alQuitar={() => alCambiar(filas.filter((_, j) => j !== i))} />
        </div>
      ))}
      <BotonAgregar texto={agregar} alAgregar={() => alCambiar([...filas, { clave: '', valor: '' }])} />
    </div>
  )
}

function TablaDeEstados({ filas, alCambiar }: { filas: Array<{ valor: string; estado: EstadoDeCita }>; alCambiar: (filas: Array<{ valor: string; estado: EstadoDeCita }>) => void }) {
  return (
    <div className="space-y-2">
      {filas.map((fila, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2 sm:max-w-xl">
          <Entrada
            aria-label="Su valor"
            value={fila.valor}
            onChange={(e) => alCambiar(filas.map((f, j) => (j === i ? { ...f, valor: e.target.value } : f)))}
            placeholder="ANULADA"
            className="font-mono"
          />
          <Seleccion value={fila.estado} onChange={(e) => alCambiar(filas.map((f, j) => (j === i ? { ...f, estado: e.target.value as EstadoDeCita } : f)))}>
            {(Object.keys(TEXTO_DEL_ESTADO) as EstadoDeCita[]).map((e) => (
              <option key={e} value={e}>
                {TEXTO_DEL_ESTADO[e]}
              </option>
            ))}
          </Seleccion>
          <BotonQuitar alQuitar={() => alCambiar(filas.filter((_, j) => j !== i))} />
        </div>
      ))}
      <BotonAgregar texto="Agregar estado" alAgregar={() => alCambiar([...filas, { valor: '', estado: 'CANCELLED' }])} />
    </div>
  )
}

export function BotonQuitar({ alQuitar }: { alQuitar: () => void }) {
  return (
    <button
      type="button"
      onClick={alQuitar}
      aria-label="Quitar"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
    >
      <Trash size={16} aria-hidden />
    </button>
  )
}

export function BotonAgregar({ texto, alAgregar }: { texto: string; alAgregar: () => void }) {
  return (
    <button type="button" onClick={alAgregar} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-brand-700 hover:bg-brand-50">
      <Plus size={14} weight="bold" aria-hidden />
      {texto}
    </button>
  )
}
