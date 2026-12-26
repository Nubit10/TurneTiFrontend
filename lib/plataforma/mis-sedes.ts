/** Lo que se dice de las sedes que administra una cuenta (SPEC-68, SPEC-79). TypeScript puro. */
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

const sinTildes = (texto: string) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Por nombre o por municipio, sin importar tildes ni mayusculas. */
export function buscarSedes<T extends Pick<MiSede, 'name' | 'city'>>(sedes: readonly T[], buscado: string): T[] {
  const palabras = sinTildes(buscado).split(/\s+/).filter(Boolean)
  return sedes.filter((s) => {
    const donde = sinTildes(`${s.name} ${s.city ?? ''}`)
    return palabras.every((p) => donde.includes(p))
  })
}

/** Dos letras para el menu plegado: «Sede Norte» y «Sede Sur» no pueden quedar iguales. */
export function inicialesDeLaSede(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/).filter(Boolean)
  return ((palabras[0]?.[0] ?? '') + (palabras.length > 1 ? palabras[palabras.length - 1][0] : (palabras[0]?.[1] ?? ''))).toUpperCase()
}
