import { MOTIVO_INACTIVIDAD } from '@/lib/consultorio/inactividad-reglas'
import MedicoClient from './MedicoClient'

export const metadata = { title: 'Entrada de médicos' }
export const dynamic = 'force-dynamic'

/**
 * La entrada de los medicos solo con su PIN `AAA-999999` (SPEC-40).
 * `TURNOS_CODIGO_DEL_NEGOCIO` llena el codigo del hospital que se pide solo
 * con un PIN viejo de 6 digitos (hasta el 2026-12-28).
 *
 * Publica, como la del consultorio: el medico no tiene usuario del sistema.
 * Se abre desde el boton "Acceso medico" del inicio de sesion.
 *
 * `?motivo=inactividad` lo pone la pantalla del consultorio cuando la sesion se
 * cerro por 3 horas sin uso: el medico lee por que tiene que escribir su PIN.
 */
export default async function PaginaMedico({ searchParams }: { searchParams: Promise<{ motivo?: string | string[] }> }) {
  const { motivo } = await searchParams
  return (
    <MedicoClient
      cerradaPorInactividad={motivo === MOTIVO_INACTIVIDAD}
      codigoPorDefecto={process.env.TURNOS_CODIGO_DEL_NEGOCIO?.trim() ?? ''}
    />
  )
}
