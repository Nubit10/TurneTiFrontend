'use client'

/**
 * "Nombres del sistema": como se llama cada seccion en el menu, en el titulo
 * de su pagina, en Usuarios y en las pestanas de pantallas. Edita una copia;
 * la guarda `AjustesClient` con la marca de version de la configuracion.
 *
 * Solo cambia el texto. Que entra cada funcionario lo sigue decidiendo la
 * llave de la seccion (su direccion), que no se toca desde aqui.
 */

import { ArrowCounterClockwise, WarningCircle } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { Entrada } from '@/components/admin/Campos'
import { agruparSecciones } from '@/lib/permissions/rutas'
import {
  MAXIMO_NOMBRE_SECCION,
  problemaDeNombres,
  seccionesRenombrables,
  type NombresSecciones,
} from '@/lib/permissions/nombres-secciones'
import { RUTAS_RENOMBRABLES } from '@/lib/ajustes-del-negocio/backend'

type Props = {
  nombres: NombresSecciones
  onChange: (nombres: NombresSecciones) => void
}

/**
 * Solo las secciones que el Backend sabe nombrar (llave confirmada en
 * `RUTA_DE_LA_LLAVE`). Las demas se agregan cuando se mapeen todas las llaves
 * de `GET /api/auth/sections` (T-03.1).
 */
const GRUPOS = agruparSecciones(seccionesRenombrables.filter((seccion) => RUTAS_RENOMBRABLES.includes(seccion.href)))

/** Un campo en blanco es "el de fabrica": se quita la llave en vez de guardar un nombre vacio. */
function conNombre(nombres: NombresSecciones, href: string, nombre: string): NombresSecciones {
  const { [href]: _anterior, ...resto } = nombres
  return nombre.trim() ? { ...resto, [href]: nombre } : resto
}

export default function EditorNombres({ nombres, onChange }: Props) {
  const problema = problemaDeNombres(nombres)
  const hayCambiados = Object.keys(nombres).length > 0

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <p className="text-sm leading-6 text-slate-600">
          Como se llama cada seccion en el menu, en el titulo de su pagina y en Usuarios. Deja un campo en blanco para
          usar el nombre de fabrica. Los permisos de cada funcionario no cambian.
        </p>
        <Button type="button" variant="secondary" size="sm" onClick={() => onChange({})} disabled={!hayCambiados}>
          <ArrowCounterClockwise size={16} weight="bold" />
          Restaurar todos
        </Button>
      </div>

      {GRUPOS.map(({ grupo, items }) => (
        <fieldset key={grupo}>
          <legend className="mb-2 text-[13px] font-medium text-slate-700">{grupo}</legend>
          <ul className="space-y-2">
            {items.map((seccion) => (
              <FilaDeNombre
                key={seccion.href}
                deFabrica={seccion.label}
                valor={nombres[seccion.href] ?? ''}
                alCambiar={(nombre) => onChange(conNombre(nombres, seccion.href, nombre))}
              />
            ))}
          </ul>
        </fieldset>
      ))}

      {problema ? (
        <p role="alert" className="flex items-start gap-2 text-sm font-semibold text-red-600">
          <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" />
          {problema}
        </p>
      ) : null}
    </div>
  )
}

type FilaProps = { deFabrica: string; valor: string; alCambiar: (nombre: string) => void }

function FilaDeNombre({ deFabrica, valor, alCambiar }: FilaProps) {
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-end">
      <label className="min-w-0 flex-1">
        <span className="mb-1 block text-xs font-medium text-slate-500">
          De fabrica: <span className="font-semibold text-slate-700">{deFabrica}</span>
        </span>
        <Entrada
          value={valor}
          maxLength={MAXIMO_NOMBRE_SECCION}
          placeholder={deFabrica}
          aria-label={`Nombre de la seccion ${deFabrica}`}
          onChange={(e) => alCambiar(e.target.value)}
        />
      </label>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => alCambiar('')}
        disabled={!valor}
        aria-label={`Restaurar el nombre de fabrica de ${deFabrica}`}
      >
        Restaurar
      </Button>
    </li>
  )
}
