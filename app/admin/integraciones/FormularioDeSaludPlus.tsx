'use client'

/**
 * SPEC-46 (SPEC-40 del Backend): el conector con Salud Plus. DigiTurno ya
 * sabe hablar con su API: aquí solo van ambiente, Client ID, secreto e
 * institución, más el calendario de SPEC-42.
 *
 * También el selector «¿Qué sistema usa el negocio?», que va arriba de
 * cualquiera de los dos formularios.
 */
import { useState } from 'react'
import { CheckCircle, Info, PlugsConnected, Stethoscope } from '@phosphor-icons/react'
import { Entrada, Seleccion } from '@/components/admin/Campos'
import { ROTULO_DE_CAMPO } from '@/components/ui/estilos'
import type { Adaptador, AmbienteDeSaludPlus } from '@/lib/contratos/conector-de-agenda'
import type { Integracion } from '@/lib/contratos/integraciones'
import { AMBIENTES_DE_SALUD_PLUS, SISTEMAS, type ErroresDelFormulario, type FormularioDelConector } from '@/lib/integraciones/conector'
import { cn } from '@/lib/ui'
import { Bloque, BloqueDelCalendario, Dato } from './FormularioDelConector'

const ICONO: Record<Adaptador, typeof Stethoscope> = { saludplus: Stethoscope, generic: PlugsConnected }

export function SelectorDeSistema({
  sistema,
  alElegir,
  error,
}: {
  sistema: Adaptador | null
  alElegir: (sistema: Adaptador) => void
  error?: string
}) {
  return (
    <section data-campo="adapter" className="rounded-xl border border-borde bg-superficie p-5 shadow-sm" aria-labelledby="que-sistema">
      <h3 id="que-sistema" className="text-base font-semibold text-tinta">
        ¿Qué sistema usa el negocio?
      </h3>
      <p className="text-sm text-slate-500">Cambiar de sistema no se guarda hasta «Guardar».</p>
      <div role="radiogroup" aria-labelledby="que-sistema" className="mt-4 grid gap-3 sm:grid-cols-2">
        {SISTEMAS.map((s) => {
          const elegido = sistema === s.sistema
          const Icono = ICONO[s.sistema]
          return (
            <button
              key={s.sistema}
              type="button"
              role="radio"
              aria-checked={elegido}
              onClick={() => alElegir(s.sistema)}
              className={cn(
                'relative flex items-start gap-3 rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                elegido ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500' : 'border-slate-200 hover:border-brand-300 hover:bg-slate-50',
              )}
            >
              <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', elegido ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600')}>
                <Icono size={20} aria-hidden />
              </span>
              <span className="min-w-0 pr-6">
                <span className="block text-sm font-semibold text-tinta">{s.texto}</span>
                <span className="mt-0.5 block text-xs leading-5 text-slate-500">{s.ayuda}</span>
              </span>
              {elegido ? <CheckCircle size={20} weight="fill" className="absolute right-3 top-3 text-brand-600" aria-hidden /> : null}
            </button>
          )
        })}
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-xs font-medium text-red-700">
          {error}
        </p>
      ) : null}
    </section>
  )
}

interface Props {
  formulario: FormularioDelConector
  cambiar: (cambios: Partial<FormularioDelConector>) => void
  errores: ErroresDelFormulario
  /** El secreto guardado sirve (el conector guardado ya es de Salud Plus). */
  secretoGuardado: boolean
  conexiones: Integracion[]
}

export default function FormularioDeSaludPlus({ formulario: f, cambiar, errores, secretoGuardado, conexiones }: Props) {
  return (
    <div className="space-y-5">
      <Bloque numero={1} titulo="Credenciales de Salud Plus" descripcion="DigiTurno pide el token, las citas del día y el paciente de cada cita.">
        <p className="mb-4 flex gap-2 rounded-lg bg-brand-50 px-3 py-2.5 text-sm text-brand-900">
          <Info size={18} className="mt-0.5 shrink-0" aria-hidden />
          <span>
            Pídele a Salud Plus un usuario de integración (client_credentials) con permiso de <strong>lectura en Asignar Citas</strong>.
          </span>
        </p>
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
          <Dato campo="saludplus.environment" etiqueta="Ambiente" obligatorio errores={errores}>
            <Seleccion value={f.ambiente} onChange={(e) => cambiar({ ambiente: e.target.value as AmbienteDeSaludPlus })}>
              {AMBIENTES_DE_SALUD_PLUS.map((a) => (
                <option key={a.ambiente} value={a.ambiente}>
                  {a.texto}
                </option>
              ))}
            </Seleccion>
          </Dato>
          <Dato campo="saludplus.clientId" etiqueta="Client ID" obligatorio errores={errores}>
            <Entrada value={f.clienteDeSaludPlus} onChange={(e) => cambiar({ clienteDeSaludPlus: e.target.value })} maxLength={200} autoComplete="off" spellCheck={false} className="font-mono" />
          </Dato>
          <SecretoDeSaludPlus valor={f.secretos.clientSecret} guardado={secretoGuardado} error={errores['secrets.clientSecret']} alCambiar={(clientSecret) => cambiar({ secretos: { ...f.secretos, clientSecret } })} />
          <Dato
            campo="saludplus.idInstitucion"
            etiqueta="Institución (opcional)"
            errores={errores}
            ayuda="El idInstitucion que te dio Salud Plus. Déjalo vacío si solo tienes una."
          >
            <Entrada inputMode="numeric" value={f.institucion} onChange={(e) => cambiar({ institucion: e.target.value })} placeholder="Vacío = la del usuario" />
          </Dato>
        </div>
      </Bloque>

      <BloqueDelCalendario numero={2} formulario={f} cambiar={cambiar} errores={errores} />
    </div>
  )
}

/** Guardado: «•••••• guardado» y «Cambiar». Solo se manda si se escribe uno nuevo. */
function SecretoDeSaludPlus({ valor, guardado, error, alCambiar }: { valor: string; guardado: boolean; error?: string; alCambiar: (valor: string) => void }) {
  const [cambiando, setCambiando] = useState(false)
  const escribir = !guardado || cambiando || valor !== ''
  return (
    <div data-campo="secrets.clientSecret">
      <label className="block">
        <span className={ROTULO_DE_CAMPO}>
          Secreto
          {guardado ? null : <span className="text-red-600"> *</span>}
        </span>
        {escribir ? (
          <Entrada
            type="password"
            value={valor}
            onChange={(e) => alCambiar(e.target.value)}
            autoComplete="new-password"
            autoFocus={cambiando}
            aria-invalid={Boolean(error)}
          />
        ) : (
          <span className="flex h-10 items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 pl-3 pr-1 text-sm text-slate-600">
            <span>
              <span className="tracking-widest">••••••</span> guardado
            </span>
            <button type="button" onClick={() => setCambiando(true)} className="h-8 rounded-md px-3 text-sm font-medium text-brand-700 hover:bg-brand-50">
              Cambiar
            </button>
          </span>
        )}
      </label>
      {error ? (
        <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
          {error}
        </p>
      ) : escribir && guardado ? (
        <p className="mt-1.5 text-xs text-slate-500">
          Vacío, se queda el guardado.{' '}
          <button
            type="button"
            className="font-medium text-brand-700 hover:underline"
            onClick={() => {
              alCambiar('')
              setCambiando(false)
            }}
          >
            No cambiarlo
          </button>
        </p>
      ) : (
        <p className="mt-1.5 text-xs text-slate-500">Se guarda cifrado y no se vuelve a mostrar.</p>
      )}
    </div>
  )
}
