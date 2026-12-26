/** Los dias gratis que el dueño de Turnetix le puede dar a un cliente antes de su primer pago (SPEC-78). TypeScript puro. */
import type { Cliente } from '@/lib/contratos/plataforma'
import { sumarDias, sumarMeses } from './precios'

export type Duracion = 'QUINCE' | 'MES' | 'OTRA'

export interface PeriodoGratuito {
  duracion: Duracion
  /** Solo con `OTRA`: el ultimo dia, escrito a mano. */
  hasta: string
}

export const DURACIONES: readonly { valor: Duracion; titulo: string }[] = [
  { valor: 'QUINCE', titulo: '15 días' },
  { valor: 'MES', titulo: '1 mes' },
  { valor: 'OTRA', titulo: 'Otra fecha' },
]

/** El ultimo dia gratis, contado desde `desde`; vacio si falta escribir la fecha. */
export function terminaLoGratis({ duracion, hasta }: PeriodoGratuito, desde: string): string {
  if (duracion === 'QUINCE') return sumarDias(desde, 15)
  return duracion === 'MES' ? sumarMeses(desde, 1) : hasta
}

type Cuenta = Pick<Cliente, 'startsOn' | 'expiresOn' | 'trialEndsOn' | 'isTrial' | 'awaitingFirstPayment'>

/** Solo antes del primer pago: a quien ya pago se le corre «Pagado hasta». */
export const admitePeriodoGratuito = (c: Cuenta) => !c.expiresOn || c.isTrial || c.awaitingFirstPayment

/** El que tiene ahora, dicho como se eligio. */
export function periodoGratuitoDe(c: Cuenta): PeriodoGratuito | null {
  if (!c.isTrial || !c.trialEndsOn || !c.startsOn) return null
  const hasta = c.trialEndsOn
  const duracion = (['QUINCE', 'MES'] as const).find((d) => terminaLoGratis({ duracion: d, hasta }, c.startsOn!) === hasta)
  return { duracion: duracion ?? 'OTRA', hasta }
}

/** Desde cuando se cuenta: a quien lleva dias sin pagar, los gratis le empiezan hoy y no en el pasado. */
export const desdeCuandoEsGratis = (c: Pick<Cuenta, 'isTrial'>, empieza: string, hoy: string) => (c.isTrial || empieza > hoy ? empieza : hoy)
