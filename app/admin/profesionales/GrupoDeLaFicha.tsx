/**
 * Un bloque con titulo dentro de la ficha del medico (Datos, Consultorio,
 * Programas y especialidades, Estado): la ficha es larga y, sin rotulos, se
 * leia como una sola lista de campos.
 */

import { useId } from 'react'

export default function GrupoDeLaFicha({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  const idTitulo = useId()
  return (
    <section aria-labelledby={idTitulo} className="space-y-3">
      <h3 id={idTitulo} className="text-sm font-semibold text-slate-900">
        {titulo}
      </h3>
      {children}
    </section>
  )
}

/** Sin programas ni especialidades que ofrecer, el bloque entero no sale. */
export function ProgramasYEspecialidadesDeLaFicha({ hayAlgo, children }: { hayAlgo: boolean; children: React.ReactNode }) {
  if (!hayAlgo) return null
  return <GrupoDeLaFicha titulo="Programas y especialidades">{children}</GrupoDeLaFicha>
}
