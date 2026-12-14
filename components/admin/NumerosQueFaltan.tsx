'use client'

/**
 * "Estos consultorios no tienen numero": un campo por consultorio para
 * ponerselo a mano. Sin numero, el paciente no lo encuentra en el televisor.
 *
 * Lo abren la carga del reporte (al terminar) y Modulos (el aviso no se pierde
 * si se cierra). Que consultorio falta y que se guarda lo deciden las reglas
 * puras de `lib/turnos/nombre-consultorio.ts`.
 */
import { useEffect, useState } from 'react'
import Modal from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Campo, Entrada } from '@/components/admin/Campos'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { numeroDelFormulario, numerosRepetidos } from '@/lib/turnos/nombre-consultorio'
import type { Modulo } from '@/lib/turnos/types'
import { RUTA_CONSULTORIOS } from '@/lib/contratos/agenda-y-consultorios'
import { cuerpoDeConsultorio } from '@/lib/citas/backend'

export function NumerosQueFaltan({
  modulos,
  todos = modulos,
  abierto,
  onClose,
  onGuardado,
}: {
  modulos: Modulo[]
  /** Todo el catalogo, para avisar si un numero escrito ya lo tiene otro consultorio. */
  todos?: Modulo[]
  abierto: boolean
  onClose: () => void
  onGuardado: () => void
}) {
  const [valores, setValores] = useState<Record<string, string>>({})
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (abierto) {
      setValores({})
      setError(null)
    }
  }, [abierto])

  // Solo aviso: dos puertas con el mismo numero en un servicio confunden al
  // paciente, pero puede ser a proposito (un salon con dos entradas).
  const repetidos = numerosRepetidos(
    todos.map((modulo) => {
      const leido = numeroDelFormulario(valores[modulo.id] ?? '', modulo.nombre)
      return 'numero' in leido && leido.numero !== null ? { ...modulo, numero: leido.numero } : modulo
    }),
  )

  async function guardar() {
    const cambios = modulos.flatMap((modulo) => {
      const leido = numeroDelFormulario(valores[modulo.id] ?? '', modulo.nombre)
      return 'numero' in leido && leido.numero !== null ? [{ modulo, numero: leido.numero }] : []
    })
    const invalido = modulos.find((modulo) => 'error' in numeroDelFormulario(valores[modulo.id] ?? '', modulo.nombre))
    if (invalido) return setError(`${invalido.nombre}: el número va de 1 a 999.`)
    setGuardando(true)
    try {
      for (const { modulo, numero } of cambios) {
        await pedir(`${RUTA_CONSULTORIOS}/${modulo.id}`, { method: 'PATCH', body: JSON.stringify(cuerpoDeConsultorio({ numero }, false)) })
      }
      if (cambios.length > 0) toast.success('Números guardados', cambios.length === 1 ? '1 consultorio' : `${cambios.length} consultorios`)
      onGuardado()
    } catch (falla) {
      setError(mensajeDeError(falla) ?? 'No se pudieron guardar los números.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal
      open={abierto}
      onClose={guardando ? () => {} : onClose}
      title="Ponles número a los consultorios"
      description="Sin número, el paciente no encuentra el consultorio en el televisor. Escribe el que tiene en la puerta."
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button variant="secondary" onClick={onClose} disabled={guardando}>
            Despues
          </Button>
          <Button onClick={() => void guardar()} loading={guardando}>
            Guardar números
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        {modulos.map((modulo) => (
          <Campo key={modulo.id} etiqueta={modulo.nombre}>
            <Entrada
              inputMode="numeric"
              value={valores[modulo.id] ?? ''}
              onChange={(e) => setValores((v) => ({ ...v, [modulo.id]: e.target.value }))}
              placeholder="Número (1 a 999)"
              aria-label={`Número de ${modulo.nombre}`}
              maxLength={3}
            />
          </Campo>
        ))}
        {repetidos.length > 0 ? (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            Números repetidos en un mismo servicio:{' '}
            {repetidos.map((r) => `${r.numero} (${r.nombres.join(', ')})`).join('; ')}. El paciente vería dos puertas iguales.
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}
