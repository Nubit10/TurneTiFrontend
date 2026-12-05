'use client'

/**
 * La pregunta del cupo de consultorio (ver `lib/turnos/cupo-de-consultorio.ts`):
 * el destino ya tiene un medico con citas en esa jornada. La usan Cambiar
 * consultorio (Citas) y la ficha de Profesionales, para que los dos caminos
 * pregunten lo mismo y con los mismos botones.
 */
import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { ErrorApi } from '@/lib/api/cliente'
import { ETIQUETA_CORTA_JORNADA } from '@/lib/turnos/tiempo'
import type { AlChocar, ChoqueDeConsultorio } from '@/lib/turnos/cupo-de-consultorio'

const choqueSchema = z.object({
  tipo: z.literal('choque'),
  choques: z.array(
    z.object({ id: z.string(), nombre: z.string(), jornada: z.enum(['MANANA', 'TARDE', 'COMPLETA']), pacientes: z.number().int().min(0) }),
  ),
})

/** Los ocupantes del 409 del servidor; `null` si la falla es otra cosa. */
export function choqueDeLaRespuesta(falla: unknown): ChoqueDeConsultorio[] | null {
  if (!(falla instanceof ErrorApi) || falla.status !== 409) return null
  const leido = choqueSchema.safeParse(falla.cuerpo)
  return leido.success ? leido.data.choques : null
}

export function AvisoDeChoque({ choques, destino, plazo }: { choques: ChoqueDeConsultorio[]; destino: string; plazo: string }) {
  return (
    <div role="alert" className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <p className="font-semibold">¿Seguro que quieres moverlo?</p>
      {choques.map((choque) => (
        <p key={choque.id}>
          En el {destino} ya se encuentra {choque.nombre} ({ETIQUETA_CORTA_JORNADA[choque.jornada]}) y tiene{' '}
          {choque.pacientes === 1 ? '1 paciente' : `${choque.pacientes} pacientes`} {plazo}.
        </p>
      ))}
      <p>
        <strong>Intercambiar</strong> pasa a ese medico al consultorio que se deja, por el mismo plazo. <strong>Moverlo igual</strong> deja a
        los dos en la misma puerta (maximo dos medicos por jornada).
      </p>
    </div>
  )
}

/** Cancelar / Moverlo igual / Intercambiar. */
export function BotonesDeChoque({
  enviando,
  onCancelar,
  onDecidir,
}: {
  enviando: boolean
  onCancelar: () => void
  onDecidir: (alChocar: AlChocar) => void
}) {
  return (
    <>
      <Button type="button" variant="secondary" onClick={onCancelar} disabled={enviando}>
        Cancelar
      </Button>
      <Button type="button" variant="secondary" onClick={() => onDecidir('continuar')} loading={enviando}>
        Moverlo igual
      </Button>
      <Button type="button" onClick={() => onDecidir('intercambiar')} loading={enviando}>
        Intercambiar
      </Button>
    </>
  )
}
