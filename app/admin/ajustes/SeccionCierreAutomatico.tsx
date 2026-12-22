'use client'

/**
 * Seccion "Cierre automatico de turnos" de Ajustes (SPEC-27): hasta que hora se cierran
 * solos los turnos que un medico deja abiertos y cuanto se espera. Solo pinta:
 * lee y guarda con `useReglasDeCierre`; la regla vive en
 * `lib/turnos/cierre-fin-de-jornada.ts`.
 */
import { useEffect, useState } from 'react'
import { WarningCircle } from '@phosphor-icons/react/dist/ssr'
import EmptyState from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Loader'
import { Campo, Entrada } from '@/components/admin/Campos'
import { MINUTOS_DE_ESPERA_MAXIMOS, REGLAS_DE_CIERRE_INICIALES, type ReglasDeCierre } from '@/lib/turnos/cierre-fin-de-jornada'
import { useReglasDeCierre } from './useReglasDeCierre'
import { TarjetaDeAjuste } from './piezas'

/** Lo que se escribe: los minutos pueden quedar vacios mientras se edita. */
type Borrador = Omit<ReglasDeCierre, 'minutosDeEspera'> & { minutosDeEspera: number | null }

const PARTIDA = `${REGLAS_DE_CIERRE_INICIALES.topeManana}, ${REGLAS_DE_CIERRE_INICIALES.topeTarde} y ${REGLAS_DE_CIERRE_INICIALES.minutosDeEspera} minutos`

function reglasDelBorrador(borrador: Borrador | null): ReglasDeCierre | null {
  const minutos = borrador?.minutosDeEspera
  if (!borrador || minutos === null || minutos === undefined || !Number.isInteger(minutos)) return null
  if (minutos < 0 || minutos > MINUTOS_DE_ESPERA_MAXIMOS) return null
  return { ...borrador, minutosDeEspera: minutos }
}

export default function SeccionCierreAutomatico() {
  const { lectura, fallo, guardando, guardar, reintentar } = useReglasDeCierre(true)
  const [borrador, setBorrador] = useState<Borrador | null>(null)
  const listas = reglasDelBorrador(borrador)

  useEffect(() => {
    if (lectura) setBorrador(lectura.reglas)
  }, [lectura])

  async function alGuardar() {
    if (listas) await guardar(listas)
  }

  function descartar() {
    if (lectura) setBorrador(lectura.reglas)
  }

  return (
    <TarjetaDeAjuste
      titulo="Hora de cierre y espera"
      className="max-w-3xl"
      pie={
        <>
          <Button variant="secondary" onClick={descartar} disabled={guardando || !lectura}>
            Descartar
          </Button>
          <Button onClick={() => void alGuardar()} loading={guardando} disabled={!listas || lectura?.faltaMigrar}>
            Guardar
          </Button>
        </>
      }
    >
      <ContenidoDeLaSeccion fallo={fallo} reintentar={() => void reintentar()} borrador={borrador} cambiar={setBorrador} faltaMigrar={lectura?.faltaMigrar === true} />
    </TarjetaDeAjuste>
  )
}

type ContenidoProps = {
  fallo: string | null
  reintentar: () => void
  borrador: Borrador | null
  cambiar: (borrador: Borrador) => void
  faltaMigrar: boolean
}

function ContenidoDeLaSeccion({ fallo, reintentar, borrador, cambiar, faltaMigrar }: ContenidoProps) {
  if (fallo) {
    return (
      <EmptyState
        icon={WarningCircle}
        title="No se pudo cargar el cierre automático"
        description={fallo}
        action={<Button variant="secondary" onClick={reintentar}>Reintentar</Button>}
      />
    )
  }
  if (!borrador) return <Skeleton className="h-48 w-full" />
  return <FormularioDeCierre borrador={borrador} cambiar={cambiar} faltaMigrar={faltaMigrar} />
}

type FormularioProps = { borrador: Borrador; cambiar: (borrador: Borrador) => void; faltaMigrar: boolean }

function FormularioDeCierre({ borrador, cambiar, faltaMigrar }: FormularioProps) {
  const minutosValidos = reglasDelBorrador(borrador) !== null
  return (
    <div className="space-y-5">
      {faltaMigrar ? (
        <p role="alert" className="rounded-xl bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800">
          Falta aplicar la actualización de la base para guardar estos valores. Mientras tanto se usan los de partida: {PARTIDA}.
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Cerrar los turnos de la mañana a más tardar a las">
          <Entrada type="time" value={borrador.topeManana} onChange={(e) => cambiar({ ...borrador, topeManana: e.target.value })} />
        </Campo>
        <Campo etiqueta="Cerrar los turnos de la tarde a más tardar a las" ayuda="Vale también para día completo y ventanillas.">
          <Entrada type="time" value={borrador.topeTarde} onChange={(e) => cambiar({ ...borrador, topeTarde: e.target.value })} />
        </Campo>
      </div>

      <Campo
        etiqueta="Minutos de espera después de la última cita"
        ayuda={minutosValidos ? `De 0 a ${MINUTOS_DE_ESPERA_MAXIMOS} minutos.` : `Escribe un número entero de 0 a ${MINUTOS_DE_ESPERA_MAXIMOS}.`}
      >
        <Entrada
          type="number"
          inputMode="numeric"
          min={0}
          max={MINUTOS_DE_ESPERA_MAXIMOS}
          value={borrador.minutosDeEspera ?? ''}
          aria-invalid={!minutosValidos}
          onChange={(e) => cambiar({ ...borrador, minutosDeEspera: e.target.value === '' ? null : Number(e.target.value) })}
          className="max-w-[160px]"
        />
      </Campo>

      <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600">
        Al terminar la jornada de cada médico, más la espera, sus turnos en <strong className="font-semibold">Llamado</strong> o{' '}
        <strong className="font-semibold">En atención</strong> se cierran solos y salen del televisor. Los pacientes{' '}
        <strong className="font-semibold">En espera</strong> nunca se tocan. Quedan como{' '}
        <strong className="font-semibold text-brand-800">Sin confirmar · fin de jornada</strong>, y el médico los corrige el
        mismo día; pasada la medianoche ya no se pueden cambiar. La espera también vale después de un llamado tardío, sin
        pasar de la hora de arriba.
      </div>
    </div>
  )
}
