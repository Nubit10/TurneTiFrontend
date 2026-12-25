'use client'

/** Nombre, municipio y televisores de una sede (SPEC-67). Pasar del maximo del plan pide una autorizacion a proposito. */
import { Campo, Entrada, InterruptorConAyuda, Seleccion } from '@/components/admin/Campos'
import { DEPARTAMENTOS } from '@/lib/plataforma/textos'

export interface DatosDeLaSede {
  nombre: string
  municipio: string
  departamento: string
  televisores: number
  autorizados: boolean
}

export const SEDE_VACIA: DatosDeLaSede = { nombre: '', municipio: '', departamento: '', televisores: 1, autorizados: false }

export const cuerpoDeLaSede = (s: DatosDeLaSede, maximo: number | null) => ({
  name: s.nombre.trim(),
  city: s.municipio.trim() || null,
  department: s.departamento || null,
  contractedScreens: s.televisores,
  authorizeExtraScreens: maximo !== null && s.televisores > maximo ? s.autorizados : undefined,
})

/** Falta prender «Autorizar» para guardar. */
export const faltaAutorizar = (s: DatosDeLaSede, maximo: number | null) => maximo !== null && s.televisores > maximo && !s.autorizados

export function CamposDeLugar({ sede, alCambiar }: { sede: DatosDeLaSede; alCambiar: (sede: DatosDeLaSede) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Campo etiqueta="Municipio">
        <Entrada value={sede.municipio} onChange={(e) => alCambiar({ ...sede, municipio: e.target.value })} required maxLength={80} autoComplete="off" />
      </Campo>
      <Campo etiqueta="Departamento">
        <Seleccion value={sede.departamento} onChange={(e) => alCambiar({ ...sede, departamento: e.target.value })}>
          <option value="" disabled>
            Elige uno
          </option>
          {DEPARTAMENTOS.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </Seleccion>
      </Campo>
    </div>
  )
}

export function CampoDeTelevisores({ sede, alCambiar, maximo }: { sede: DatosDeLaSede; alCambiar: (sede: DatosDeLaSede) => void; maximo: number | null }) {
  return (
    <div className="space-y-3">
      <Campo etiqueta="Televisores contratados" ayuda={maximo === null ? 'Cuántas pantallas puede conectar esta sede.' : `El plan admite hasta ${maximo} por sede.`}>
        <Entrada
          type="number"
          min={1}
          max={100}
          value={sede.televisores}
          onChange={(e) => alCambiar({ ...sede, televisores: Math.min(100, Math.max(1, Math.round(Number(e.target.value)) || 1)) })}
          className="max-w-44"
        />
      </Campo>
      {maximo !== null && sede.televisores > maximo ? (
        <InterruptorConAyuda
          titulo="Autorizar más televisores que el plan"
          ayuda={`Pasa del máximo de ${maximo}. Se cobra cada uno al precio de televisor adicional.`}
          etiqueta="Autorizar más televisores que el plan"
          activo={sede.autorizados}
          onChange={(autorizados) => alCambiar({ ...sede, autorizados })}
        />
      ) : null}
    </div>
  )
}
