/**
 * Las cuentas de los planes (SPEC-67). Las mismas de `helpers/billing.ts` del
 * Backend: aqui solo sirven para mostrar el precio mientras se escribe; lo que
 * vale es lo que responde el servidor. TypeScript puro.
 */
import type { Cobro, Cotizacion, Periodo, Plan } from '@/lib/contratos/plataforma'

export const PERIODOS: readonly Periodo[] = ['MONTHLY', 'QUARTERLY', 'SEMIANNUAL', 'ANNUAL']
export const MESES_DEL_PERIODO: Record<Periodo, number> = { MONTHLY: 1, QUARTERLY: 3, SEMIANNUAL: 6, ANNUAL: 12 }

type Descuentos = Pick<Cobro, 'quarterlyDiscount' | 'semiannualDiscount' | 'annualDiscount'>
type Precios = Pick<Plan, 'monthlyPrice' | 'extraScreenPrice' | 'extraSitePrice' | 'adsPrice'>

export function descuentoDe(periodo: Periodo, descuentos: Descuentos): number {
  if (periodo === 'QUARTERLY') return descuentos.quarterlyDiscount
  if (periodo === 'SEMIANNUAL') return descuentos.semiannualDiscount
  return periodo === 'ANNUAL' ? descuentos.annualDiscount : 0
}

/** La primera sede paga el plan; las demas, el valor de sede. Las dos traen un televisor. */
export function precioDeLaSede(plan: Precios, televisores: number, esLaPrimera: boolean): number {
  return (esLaPrimera ? plan.monthlyPrice : plan.extraSitePrice) + Math.max(0, televisores - 1) * plan.extraScreenPrice
}

export function cotizar(
  plan: Precios,
  pedido: { televisores: readonly number[]; publicidad: boolean; periodo: Periodo; acordado?: number | null },
  descuentos: Descuentos,
): Cotizacion {
  const listMonthly = pedido.televisores.reduce((suma, tv, i) => suma + precioDeLaSede(plan, tv, i === 0), 0) + (pedido.publicidad ? plan.adsPrice : 0)
  const monthly = pedido.acordado ?? listMonthly
  const months = MESES_DEL_PERIODO[pedido.periodo]
  const discountPercent = descuentoDe(pedido.periodo, descuentos)
  const bruto = monthly * months
  const discount = Math.round((bruto * discountPercent) / 100)
  return { listMonthly, monthly, months, discountPercent, discount, total: bruto - discount }
}

const MILES = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 })

/** 400000 -> "$400.000". */
export const pesos = (valor: number) => `${valor < 0 ? '−' : ''}$${MILES.format(Math.abs(valor))}`
/** 400000 -> "400.000", para escribir dentro de un campo. */
export const conPuntos = (valor: number | null) => (valor === null ? '' : MILES.format(valor))
/** "$ 1.200.000" -> 1200000; sin numeros, `null`. */
export function numeroDe(texto: string): number | null {
  const cifras = texto.replace(/\D/g, '').slice(0, 10)
  return cifras ? Number(cifras) : null
}

/** Los meses que se ofrecen al registrar un pago. */
export const MESES_DE_PAGO: readonly number[] = [1, 2, 3, 6, 12]

/** Lo que vale pagar esos meses de una vez: 3, 6 y 12 llevan su descuento. */
export function valorDeLosMeses(mensual: number, meses: number, descuentos: Descuentos): number {
  const periodo = PERIODOS.find((p) => MESES_DEL_PERIODO[p] === meses)
  const bruto = mensual * meses
  return bruto - Math.round((bruto * (periodo ? descuentoDe(periodo, descuentos) : 0)) / 100)
}

/** Suma meses sin saltarse el mes: 31 ene + 1 = 28 feb. `ancla` es el dia de inicio del plan. */
export function sumarMeses(dia: string, meses: number, ancla = Number(dia.slice(8, 10))): string {
  const total = Number(dia.slice(0, 4)) * 12 + Number(dia.slice(5, 7)) - 1 + meses
  const [anio, mes] = [Math.floor(total / 12), total % 12]
  const ultimo = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate()
  return `${anio}-${String(mes + 1).padStart(2, '0')}-${String(Math.min(ancla, ultimo)).padStart(2, '0')}`
}

/** El dia de hoy en Colombia, "AAAA-MM-DD". */
export const hoyEnColombia = (ahora = new Date()) => new Date(ahora.getTime() - 5 * 3_600_000).toISOString().slice(0, 10)

/** Dias de `desde` a `hasta`; negativo si ya paso. */
export const diasEntre = (desde: string, hasta: string) => Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000)
