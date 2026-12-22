/**
 * El contenido de un paso de la ficha del profesional: su titulo, una linea
 * que dice para que sirve y sus campos.
 */

import { useId } from 'react'

export default function GrupoDeLaFicha({ titulo, descripcion, children }: { titulo: string; descripcion?: string; children: React.ReactNode }) {
  const idTitulo = useId()
  return (
    <section aria-labelledby={idTitulo} className="space-y-4">
      <div>
        <h3 id={idTitulo} className="text-sm font-semibold text-tinta">
          {titulo}
        </h3>
        {descripcion ? <p className="mt-0.5 text-xs leading-5 text-slate-500">{descripcion}</p> : null}
      </div>
      {children}
    </section>
  )
}
