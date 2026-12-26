'use client'

/** Paso 1 de «Nuevo cliente»: la institucion y su dueño, que tiene su cuenta y no administra sedes (SPEC-79). */
import { Campo, Entrada } from '@/components/admin/Campos'
import { ControlSegmentado } from '@/components/admin/ControlSegmentado'
import { CamposDeLaCuenta } from '@/components/plataforma/formularios'
import SeccionPlegable from '@/components/ui/SeccionPlegable'
import type { TipoDeCliente } from '@/lib/contratos/plataforma'
import type { CuentaNueva, ErrorDeCampo } from '@/lib/plataforma/cliente-nuevo'
import { TIPO_DE_CLIENTE, usuarioSugerido } from '@/lib/plataforma/textos'

export interface Institucion {
  nombre: string
  nit: string
  tipo: TipoDeCliente
  contacto: string
  telefono: string
  correo: string
}

export const INSTITUCION_VACIA: Institucion = { nombre: '', nit: '', tipo: 'PRIVATE', contacto: '', telefono: '', correo: '' }

export function PasoInstitucion({
  institucion,
  alCambiar,
  dueno,
  alCambiarDueno,
  error,
}: {
  institucion: Institucion
  alCambiar: (institucion: Institucion) => void
  dueno: CuentaNueva
  alCambiarDueno: (cuenta: CuentaNueva) => void
  error: ErrorDeCampo | null
}) {
  const poner = (cambio: Partial<Institucion>) => alCambiar({ ...institucion, ...cambio })
  const de = (campo: string) => (error?.campo === campo ? error.mensaje : undefined)
  return (
    <div className="space-y-5">
      <Campo etiqueta="Nombre completo de la institución" error={de('name')}>
        <Entrada
          data-campo="name"
          data-inicio
          aria-invalid={de('name') ? true : undefined}
          value={institucion.nombre}
          onChange={(e) => poner({ nombre: e.target.value })}
          required
          minLength={3}
          maxLength={120}
          placeholder="ESE Hospital San José"
          autoComplete="off"
          autoFocus
        />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <Campo etiqueta="NIT (opcional)" error={de('taxId')}>
          <Entrada
            data-campo="taxId"
            aria-invalid={de('taxId') ? true : undefined}
            value={institucion.nit}
            onChange={(e) => poner({ nit: e.target.value })}
            maxLength={17}
            pattern="[0-9][0-9.]{4,14}(-[0-9])?"
            title="Solo números, puntos y el dígito tras un guion: 900123456-7"
            placeholder="900123456-7"
            autoComplete="off"
          />
        </Campo>
        <div>
          <p className="mb-1.5 text-[13px] font-medium leading-5 text-slate-700">Tipo</p>
          <ControlSegmentado
            etiqueta="Tipo de institución"
            opciones={(['PRIVATE', 'PUBLIC'] as const).map((valor) => ({ valor, texto: TIPO_DE_CLIENTE[valor] }))}
            valor={institucion.tipo}
            alElegir={(tipo) => poner({ tipo })}
          />
        </div>
      </div>
      <section aria-label="El dueño" className="space-y-4 border-t border-slate-100 pt-5">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">El dueño</h3>
          <p className="mt-0.5 text-[13px] leading-5 text-slate-600">Con esta cuenta ve el plan de su institución. No administra las sedes: eso lo hace otra cuenta, que creas en el paso siguiente.</p>
        </div>
        <CamposDeLaCuenta cuenta={dueno} alCambiar={alCambiarDueno} sugerido={usuarioSugerido(dueno.nombre)} campo="owner" error={error} />
      </section>
      <SeccionPlegable titulo="Persona de contacto" detalle="Opcional. También se agrega después, en su ficha.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre" className="sm:col-span-2">
            <Entrada value={institucion.contacto} onChange={(e) => poner({ contacto: e.target.value })} maxLength={80} autoComplete="off" />
          </Campo>
          <Campo etiqueta="Teléfono">
            <Entrada type="tel" value={institucion.telefono} onChange={(e) => poner({ telefono: e.target.value })} maxLength={30} autoComplete="off" />
          </Campo>
          <Campo etiqueta="Correo" error={de('contactEmail')}>
            <Entrada data-campo="contactEmail" type="email" value={institucion.correo} onChange={(e) => poner({ correo: e.target.value })} maxLength={120} autoComplete="off" />
          </Campo>
        </div>
      </SeccionPlegable>
    </div>
  )
}
