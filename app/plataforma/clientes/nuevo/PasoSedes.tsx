'use client'

/**
 * Paso 2 de «Nuevo cliente» (SPEC-79): el plan y sus sedes. La principal existe siempre: va en el plan, con sus
 * televisores y su propio administrador. Las demas son opcionales, cada una es un paquete con su propio valor, y las
 * administra esa misma persona u otra. El dueño nunca se ofrece: no administra sedes.
 */
import { Plus, Trash } from '@phosphor-icons/react'
import { Campo, Entrada } from '@/components/admin/Campos'
import { CampoDeTelevisores, CamposDeLugar } from '@/components/plataforma/CamposDeLaSede'
import { TarjetasDePlan, type PlanElegido } from '@/components/plataforma/EleccionDelPlan'
import { CamposDeLaCuenta, OpcionesEnTarjetas } from '@/components/plataforma/formularios'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import type { Plan } from '@/lib/contratos/plataforma'
import { cambiarQuienAdministra, MAXIMO_DE_SEDES, nombreDeLaSede, quitarSede, type ErrorDeCampo, type SedeNueva } from '@/lib/plataforma/cliente-nuevo'
import { incluidosDe, pesos, precioDeLaSede } from '@/lib/plataforma/precios'
import { cuantos, usuarioSugerido } from '@/lib/plataforma/textos'

/** Los `id` de las sedes empiezan en 1. */
const OTRA_PERSONA = 0

export function PasoSedes({
  elegido,
  alElegirPlan,
  planes,
  plan,
  sedes,
  alCambiar,
  alAgregar,
  institucion,
  error,
}: {
  elegido: PlanElegido
  alElegirPlan: (plan: PlanElegido) => void
  planes: readonly Plan[]
  plan: Plan
  /** La primera es la principal. */
  sedes: SedeNueva[]
  alCambiar: (sedes: SedeNueva[]) => void
  alAgregar: () => void
  institucion: string
  error: ErrorDeCampo | null
}) {
  const poner = (sede: SedeNueva) => alCambiar(sedes.map((s) => (s.id === sede.id ? sede : s)))
  const nombre = (i: number) => nombreDeLaSede(sedes[i], i, institucion)

  const datosDeLaSede = (sede: SedeNueva, i: number) => {
    const fallo = error?.campo === `sites.${i}.name` ? error.mensaje : undefined
    return (
      <>
        <Campo etiqueta="Nombre de la sede" ayuda={i ? undefined : 'Es el que ven los pacientes en el televisor. Vacío, el de la institución.'} error={fallo}>
          <Entrada
            data-campo={`sites.${i}.name`}
            aria-invalid={fallo ? true : undefined}
            value={sede.nombre}
            onChange={(e) => poner({ ...sede, nombre: e.target.value })}
            placeholder={i ? 'Ej.: Sede Norte' : institucion}
            required={i > 0}
            minLength={3}
            maxLength={120}
            autoComplete="off"
          />
        </Campo>
        <CamposDeLugar sede={sede} alCambiar={poner} campo={`sites.${i}`} />
        <CampoDeTelevisores sede={sede} alCambiar={poner} campo={`sites.${i}`} nombre={nombre(i)} esPrincipal={i === 0} incluidos={incluidosDe(plan, i === 0)} precio={plan.extraScreenPrice} />
      </>
    )
  }

  const cuentaDelAdministrador = (sede: SedeNueva, i: number) => (
    <CamposDeLaCuenta cuenta={sede.cuenta} alCambiar={(cuenta) => poner({ ...sede, cuenta })} sugerido={usuarioSugerido(sede.cuenta.nombre)} campo={`admins.${i}`} error={error} />
  )

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h3 data-inicio tabIndex={-1} className="text-sm font-semibold text-slate-900 outline-none">
          Plan
        </h3>
        <TarjetasDePlan elegido={elegido} alCambiar={alElegirPlan} planes={planes} />
        {error?.campo === 'planId' ? (
          <p role="alert" className="text-xs font-medium leading-5 text-red-700">
            {error.mensaje}
          </p>
        ) : null}
      </section>

      <section aria-label="Sede principal" className="space-y-4 rounded-2xl border border-slate-200 p-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h3 className="text-sm font-semibold text-slate-900">Sede principal</h3>
          <Badge tone="blue">Incluida en el plan</Badge>
        </div>
        {datosDeLaSede(sedes[0], 0)}
        <div className="space-y-4 border-t border-slate-100 pt-4">
          <div>
            <h4 className="text-sm font-semibold text-slate-900">Su administrador</h4>
            <p className="mt-0.5 text-[13px] leading-5 text-slate-600">Quien configura y maneja esta sede. Entra con su propia cuenta.</p>
          </div>
          {cuentaDelAdministrador(sedes[0], 0)}
        </div>
      </section>

      {sedes.slice(1).map((sede, n) => {
        const i = n + 1
        // El de la principal, o quien ya se escribio en otra de arriba: nadie se escribe dos veces.
        const yaEscritos = sedes.slice(0, i).filter((s) => s.laDe === null)
        return (
          <section key={sede.id} aria-label={nombre(i)} className="space-y-4 rounded-2xl border border-slate-200 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="break-words text-sm font-semibold text-slate-900">{nombre(i)}</h3>
                <p className="mt-0.5 text-[13px] leading-5 text-slate-600">
                  Sede adicional: <span className="font-semibold tabular-nums text-slate-900">{pesos(precioDeLaSede(plan, sede.adicionales, false))}</span> al mes
                </p>
              </div>
              <Button type="button" size="sm" variant="ghost" className="shrink-0" onClick={() => alCambiar(quitarSede(sedes, sede.id))} aria-label={`Quitar ${nombre(i)}`}>
                <Trash size={15} aria-hidden="true" />
                Quitar
              </Button>
            </div>
            {datosDeLaSede(sede, i)}
            <div className="space-y-4 border-t border-slate-100 pt-4">
              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-slate-900">¿Quién la administra?</h4>
                <OpcionesEnTarjetas
                  etiqueta={`Quién administra ${nombre(i)}`}
                  opciones={[
                    ...yaEscritos.map((s) => ({
                      valor: s.id,
                      titulo: s.cuenta.nombre.trim() || 'El mismo administrador',
                      detalle: `El de ${s.id === sedes[0].id ? 'la sede principal' : nombre(sedes.indexOf(s))}, con su misma cuenta`,
                    })),
                    { valor: OTRA_PERSONA, titulo: 'Otra persona', detalle: 'Con su propio usuario y contraseña' },
                  ]}
                  valor={sede.laDe ?? OTRA_PERSONA}
                  alElegir={(quien) => alCambiar(cambiarQuienAdministra(sedes, sede.id, quien === OTRA_PERSONA ? null : quien))}
                />
              </div>
              {sede.laDe === null ? cuentaDelAdministrador(sede, i) : null}
            </div>
          </section>
        )
      })}

      <button
        type="button"
        disabled={sedes.length >= MAXIMO_DE_SEDES}
        onClick={alAgregar}
        className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white p-4 text-left transition-colors hover:border-brand-500 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-500/25 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">
          <Plus size={18} weight="bold" />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-slate-900">Agregar otra sede (opcional)</span>
          <span className="block text-[13px] leading-5 text-slate-600">
            {pesos(plan.extraSitePrice)} al mes, con {cuantos(plan.siteIncludedScreens, 'televisor incluido', 'televisores incluidos')}
          </span>
        </span>
      </button>
    </div>
  )
}
