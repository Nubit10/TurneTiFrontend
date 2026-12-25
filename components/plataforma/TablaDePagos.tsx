'use client'

/** Los pagos, en la ficha del cliente y en Pagos (SPEC-67): cuando se pago, que cubre y si fue a tiempo. */
import Link from 'next/link'
import { Tabla } from '@/components/admin/Campos'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import type { Pago } from '@/lib/contratos/plataforma'
import { SECCION_CLIENTES } from '@/lib/permissions/rutas'
import { pesos } from '@/lib/plataforma/precios'
import { CONCEPTO_DEL_PAGO, cuantos, detalleDelMomento, fechaCorta, MOMENTO_DEL_PAGO } from '@/lib/plataforma/textos'
import { cn } from '@/lib/utils'

type PagoEnLista = Pago & { client?: { id: string; name: string } }

function EstadoDelPago({ pago }: { pago: Pago }) {
  if (pago.voidedAt)
    return (
      <span title={pago.voidReason ?? undefined}>
        <Badge tone="slate">Anulado</Badge>
      </span>
    )
  if (!pago.timing) return null
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
      <Badge tone={MOMENTO_DEL_PAGO[pago.timing].tono}>{MOMENTO_DEL_PAGO[pago.timing].nombre}</Badge>
      <span className="text-xs text-slate-500">{detalleDelMomento(pago)}</span>
    </span>
  )
}

const concepto = (p: Pago) => (p.concept === 'SUBSCRIPTION' ? cuantos(p.months, 'mes', 'meses') : CONCEPTO_DEL_PAGO[p.concept])

function BotonDeAnular({ pago, alAnular }: { pago: Pago; alAnular: (pago: Pago) => void }) {
  return (
    <Button size="sm" variant="ghost" onClick={() => alAnular(pago)} aria-label={`Anular el pago de ${pesos(pago.amount)} del ${fechaCorta(pago.paidOn)}`}>
      Anular
    </Button>
  )
}

/** Los mismos pagos en poco ancho (la ficha del cliente, el celular): un renglon cada uno, sin columnas. */
export function PagosEnRenglones({ pagos, alAnular, className }: { pagos: PagoEnLista[]; alAnular: (pago: Pago) => void; className?: string }) {
  return (
    <ul className={cn('divide-y divide-slate-100', className)}>
      {pagos.map((p) => (
        <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-5 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto_6rem_5rem]">
          <div className="min-w-0">
            {p.client ? (
              <Link href={`${SECCION_CLIENTES}/${p.client.id}`} className="text-sm font-semibold text-slate-900 hover:underline">
                {p.client.name}
              </Link>
            ) : null}
            <p className={cn('text-sm font-medium', p.voidedAt ? 'text-slate-400' : 'text-slate-900')}>
              {concepto(p)}
              {p.coversTo ? <span className={cn('font-normal', !p.voidedAt && 'text-slate-600')}>, hasta el {fechaCorta(p.coversTo)}</span> : null}
            </p>
            <p className="mt-0.5 text-[13px] text-slate-500">{[`Pagó el ${fechaCorta(p.paidOn)}`, p.method, p.reference].filter(Boolean).join(' · ')}</p>
          </div>
          <span className={cn('self-start text-right text-sm font-semibold tabular-nums sm:order-2 sm:self-center', p.voidedAt ? 'text-slate-400 line-through' : 'text-slate-900')}>{pesos(p.amount)}</span>
          <span className="sm:order-1">
            <EstadoDelPago pago={p} />
          </span>
          <span className="flex justify-end sm:order-3">{p.voidedAt ? null : <BotonDeAnular pago={p} alAnular={alAnular} />}</span>
        </li>
      ))}
    </ul>
  )
}

export const COLUMNAS_DE_PAGOS = ['Fecha', 'Cliente', 'Concepto', 'Valor', 'Cómo pagó', '¿A tiempo?', '']

export function TablaDePagos({ pagos, alAnular }: { pagos: PagoEnLista[]; alAnular: (pago: Pago) => void }) {
  return (
    <Tabla columnas={COLUMNAS_DE_PAGOS}>
      {pagos.map((p) => (
        <tr key={p.id} className={cn(p.voidedAt && 'text-slate-400')}>
          <td className="whitespace-nowrap px-4 py-3 tabular-nums">{fechaCorta(p.paidOn)}</td>
          <td className="px-4 py-3">
            {p.client ? (
              <Link href={`${SECCION_CLIENTES}/${p.client.id}`} className="font-semibold text-slate-900 hover:underline">
                {p.client.name}
              </Link>
            ) : null}
          </td>
          <td className="px-4 py-3">
            {concepto(p)}
            {p.coversTo ? <span className="block text-xs text-slate-500">Hasta el {fechaCorta(p.coversTo)}</span> : null}
          </td>
          <td className={cn('whitespace-nowrap px-4 py-3 font-semibold tabular-nums', p.voidedAt ? 'line-through' : 'text-slate-900')}>{pesos(p.amount)}</td>
          <td className="px-4 py-3">
            {p.method ?? '—'}
            {p.reference ? <span className="block text-xs text-slate-500">{p.reference}</span> : null}
          </td>
          <td className="px-4 py-3">{p.voidedAt || p.timing ? <EstadoDelPago pago={p} /> : '—'}</td>
          <td className="px-4 py-3 text-right">{p.voidedAt ? null : <BotonDeAnular pago={p} alAnular={alAnular} />}</td>
        </tr>
      ))}
    </Tabla>
  )
}
