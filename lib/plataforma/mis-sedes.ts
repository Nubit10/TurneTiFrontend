/** Lo que se dice de las sedes de un dueño (SPEC-68). TypeScript puro. */
import type { MiSede } from '@/lib/contratos/plataforma'

/** Avisa a las otras pestañas que la sesion paso a otra sede. */
export const CLAVE_DE_LA_SEDE = 'turnetix-sede-actual'

/** Los totales de arriba. Una sede apagada no cuenta. */
export function resumenDeLasSedes(sedes: readonly MiSede[]) {
  const activas = sedes.filter((s) => s.isActive)
  const suma = (cuanto: (s: MiSede) => number) => activas.reduce((n, s) => n + cuanto(s), 0)
  const masLarga = activas.reduce<{ sede: string; minutos: number } | null>((mayor, s) => {
    const minutos = s.today.longestWait
    return minutos !== null && (mayor === null || minutos > mayor.minutos) ? { sede: s.name, minutos } : mayor
  }, null)
  return {
    activas: activas.length,
    esperando: suma((s) => s.today.waiting),
    enAtencion: suma((s) => s.today.inService),
    atendidos: suma((s) => s.today.attended),
    vinculados: suma((s) => s.linkedScreens),
    conectados: suma((s) => s.connectedScreens),
    masLarga,
  }
}
