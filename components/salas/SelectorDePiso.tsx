'use client'

/**
 * El piso (SPEC-74): siempre una lista, nunca escrito. Ofrece 1, 2 y 3; al usar
 * o elegir el ultimo aparecen los tres siguientes. Es el mismo en todo el
 * sistema: salas, consultorios, ventanillas y televisores.
 */
import { Campo, Seleccion } from '@/components/admin/Campos'
import { nombreDelPiso, pisosParaElegir } from '@/lib/pantallas/pisos'

interface Props {
  /** null = todavia no lo eligen. */
  valor: number | null
  onChange: (piso: number) => void
  /** Los que ya tienen salas o televisores: de ellos sale hasta donde llega la lista. */
  enUso: readonly number[]
  ayuda?: string
  disabled?: boolean
  className?: string
}

export default function SelectorDePiso({ valor, onChange, enUso, ayuda, disabled, className }: Props) {
  return (
    <Campo etiqueta="Piso" ayuda={ayuda} className={className}>
      <Seleccion value={valor === null ? '' : String(valor)} onChange={(e) => onChange(Number(e.target.value))} disabled={disabled}>
        {valor === null ? (
          <option value="" disabled>
            Elige el piso
          </option>
        ) : null}
        {pisosParaElegir(enUso, valor).map((piso) => (
          <option key={piso} value={String(piso)}>
            {nombreDelPiso(piso)}
          </option>
        ))}
      </Seleccion>
    </Campo>
  )
}
