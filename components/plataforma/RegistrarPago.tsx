'use client'

/**
 * Registrar un pago (SPEC-67). El valor sale solo del plan y de los meses, y se
 * puede cambiar; antes de guardar se dice hasta cuando queda pagado y si fue
 * anticipado o atrasado.
 */
import { useMemo, useState } from 'react'
import { CalendarCheck } from '@phosphor-icons/react'
import { Campo, Entrada, Seleccion } from '@/components/admin/Campos'
import { ControlSegmentado } from '@/components/admin/ControlSegmentado'
import { toast } from '@/components/ui/toast'
import { enviar, useLectura } from '@/lib/api/plataforma'
import { RUTA_CLIENTES, RUTA_PLANES, rutaDePagosDelCliente, type Cliente, type ConceptoDelPago, type Pago, type PlanesYCobro } from '@/lib/contratos/plataforma'
import { diasEntre, hoyEnColombia, MESES_DE_PAGO, pesos, sumarMeses, valorDeLosMeses } from '@/lib/plataforma/precios'
import { CONCEPTO_DEL_PAGO, cuantos, fechaCorta } from '@/lib/plataforma/textos'
import { CampoDePesos, ErrorDelFormulario, OpcionesEnTarjetas, useGuardar, Ventana } from './formularios'

const MEDIOS = ['Transferencia', 'Consignación', 'PSE', 'Nequi', 'Daviplata', 'Efectivo', 'Cheque', 'Otro']
const CONCEPTOS: { valor: ConceptoDelPago; texto: string }[] = [
  { valor: 'SUBSCRIPTION', texto: CONCEPTO_DEL_PAGO.SUBSCRIPTION },
  { valor: 'OTHER', texto: 'Otro cobro' },
]

/** "Pago anticipado, 10 días antes". */
function comoLlega(pagado: string, vence: string): string {
  const dias = diasEntre(pagado, vence)
  if (dias === 0) return 'Pago a tiempo'
  return dias > 0 ? `Pago anticipado, ${cuantos(dias, 'día', 'días')} antes de vencer` : `Pago atrasado, ${cuantos(-dias, 'día', 'días')} después de vencer`
}

export default function RegistrarPago({ clienteId, onClose, onGuardado }: { clienteId?: string; onClose: () => void; onGuardado: () => void }) {
  const { datos: lista, error: falloDeClientes } = useLectura<{ clients: Cliente[] }>(RUTA_CLIENTES)
  const { datos: planes, error: falloDePlanes } = useLectura<PlanesYCobro>(RUTA_PLANES)
  const [elegido, setElegido] = useState(clienteId ?? '')
  const cliente = lista?.clients.find((c) => c.id === elegido) ?? null
  const listo = lista && planes

  return listo ? (
    <Formulario
      // Otro cliente, otro valor: se empieza de nuevo.
      key={elegido}
      cliente={cliente}
      planes={planes}
      onClose={onClose}
      onGuardado={onGuardado}
      selector={
        clienteId ? null : (
          <Campo etiqueta="Cliente">
            <Seleccion value={elegido} onChange={(e) => setElegido(e.target.value)} required>
              <option value="" disabled>
                Elige quién pagó
              </option>
              {lista.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Seleccion>
          </Campo>
        )
      }
    />
  ) : (
    <Ventana titulo="Registrar un pago" formulario="pago" textoGuardar="Registrar pago" guardando={false} sinCambios onClose={onClose}>
      {falloDeClientes || falloDePlanes ? (
        <ErrorDelFormulario mensaje={falloDeClientes ?? falloDePlanes} />
      ) : (
        <div aria-busy="true" aria-label="Cargando" className="space-y-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100" />
          ))}
        </div>
      )}
    </Ventana>
  )
}

function Formulario({ cliente, planes, selector, onClose, onGuardado }: { cliente: Cliente | null; planes: PlanesYCobro; selector: React.ReactNode; onClose: () => void; onGuardado: () => void }) {
  const conPlan = Boolean(cliente?.quote && cliente.expiresOn)
  const [concepto, setConcepto] = useState<ConceptoDelPago>(conPlan || !cliente ? 'SUBSCRIPTION' : 'OTHER')
  const [meses, setMeses] = useState(cliente?.quote?.months ?? 1)
  /** `null` = no lo han tocado: sigue al plan y a los meses. */
  const [escrito, setEscrito] = useState<{ valor: number | null } | null>(null)
  const [pagadoEl, setPagadoEl] = useState(hoyEnColombia())
  const [medio, setMedio] = useState(MEDIOS[0])
  const [factura, setFactura] = useState('')
  const [nota, setNota] = useState('')
  const { guardando, error, guardar } = useGuardar('No se pudo registrar el pago.')

  const mensual = cliente?.quote?.monthly ?? 0
  const sugerido = concepto === 'SUBSCRIPTION' && conPlan ? valorDeLosMeses(mensual, meses, planes.settings) : null
  const valor = escrito ? escrito.valor : sugerido
  const opciones = useMemo(
    () =>
      MESES_DE_PAGO.map((m) => {
        const total = valorDeLosMeses(mensual, m, planes.settings)
        const ahorro = mensual * m - total
        return { valor: m, titulo: cuantos(m, 'mes', 'meses'), detalle: pesos(total), nota: ahorro ? `Ahorra ${pesos(ahorro)}` : undefined }
      }),
    [mensual, planes.settings],
  )
  // Con periodo gratuito, los meses pagados se cuentan desde que termino.
  const inicioDelCobro = cliente?.trialEndsOn ?? cliente?.startsOn
  const ancla = inicioDelCobro ? Number(inicioDelCobro.slice(8, 10)) : undefined
  const pagadoHasta = cliente?.expiresOn ? sumarMeses(cliente.expiresOn, meses, ancla) : null

  async function registrar() {
    if (!cliente || !valor) return
    const r = await enviar<{ payment: Pago; expiresOn: string | null }>(rutaDePagosDelCliente(cliente.id), 'POST', {
      concept: concepto,
      amount: valor,
      months: concepto === 'SUBSCRIPTION' ? meses : undefined,
      paidOn: pagadoEl,
      method: medio,
      reference: factura.trim() || undefined,
      note: nota.trim() || undefined,
    })
    toast.success('Pago registrado', r.expiresOn ? `${cliente.name} queda pagado hasta el ${fechaCorta(r.expiresOn)}.` : `${cliente.name}: ${pesos(valor)}`)
    onGuardado()
  }

  return (
    <Ventana
      titulo="Registrar un pago"
      descripcion={selector ? undefined : cliente?.name}
      formulario="pago"
      textoGuardar={valor ? `Registrar ${pesos(valor)}` : 'Registrar pago'}
      guardando={guardando}
      sinCambios={!cliente || !valor || (concepto === 'SUBSCRIPTION' && !conPlan)}
      onClose={onClose}
    >
      <form id="pago" onSubmit={(e) => void guardar(e, registrar)} className="space-y-5">
        {selector}
        {cliente ? (
          <>
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-slate-700">¿Qué pagó?</p>
              <ControlSegmentado
                etiqueta="Qué pagó"
                opciones={CONCEPTOS}
                valor={concepto}
                alElegir={(c) => {
                  setConcepto(c)
                  setEscrito(null)
                }}
              />
            </div>

            {concepto === 'SUBSCRIPTION' && conPlan ? (
              <div>
                <p className="mb-1.5 text-[13px] font-medium text-slate-700">¿Cuántos meses?</p>
                <OpcionesEnTarjetas
                  etiqueta="Meses que paga"
                  opciones={opciones}
                  valor={meses}
                  alElegir={(m) => {
                    setMeses(m)
                    setEscrito(null)
                  }}
                  columnas="grid-cols-2 sm:grid-cols-3"
                />
                {cliente.expiresOn && pagadoHasta ? (
                  <p role="status" className="mt-3 flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-50 p-3.5 text-sm text-brand-950">
                    <CalendarCheck size={20} weight="duotone" aria-hidden="true" className="mt-0.5 shrink-0 text-brand-700" />
                    <span>
                      Queda pagado hasta el <strong className="font-semibold">{fechaCorta(pagadoHasta)}</strong>.
                      <span className="block text-[13px] text-brand-900/80">
                        {cliente.awaitingFirstPayment
                          ? `Es su primer pago: cuenta desde el ${fechaCorta(cliente.expiresOn)}.`
                          : cliente.isTrial
                            ? `Es su primer pago: cuenta desde el ${fechaCorta(cliente.expiresOn)}, cuando termina su periodo gratuito.`
                            : `${comoLlega(pagadoEl, cliente.expiresOn)}. Estaba pagado hasta el ${fechaCorta(cliente.expiresOn)}.`}
                      </span>
                    </span>
                  </p>
                ) : null}
              </div>
            ) : null}
            {concepto === 'SUBSCRIPTION' && !conPlan ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">Este cliente todavía no tiene plan. Asígnale uno en su ficha para registrar sus mensualidades.</p>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Campo etiqueta="Valor pagado">
                    <CampoDePesos valor={valor} alCambiar={(v) => setEscrito({ valor: v })} required />
                  </Campo>
                  <Campo etiqueta="Fecha del pago">
                    <Entrada type="date" value={pagadoEl} max={hoyEnColombia()} onChange={(e) => setPagadoEl(e.target.value)} />
                  </Campo>
                  <Campo etiqueta="Medio de pago">
                    <Seleccion value={medio} onChange={(e) => setMedio(e.target.value)}>
                      {MEDIOS.map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </Seleccion>
                  </Campo>
                  <Campo etiqueta="Factura o recibo (opcional)">
                    <Entrada value={factura} onChange={(e) => setFactura(e.target.value)} maxLength={60} autoComplete="off" />
                  </Campo>
                </div>
                <Campo etiqueta="Nota (opcional)">
                  <Entrada value={nota} onChange={(e) => setNota(e.target.value)} maxLength={500} autoComplete="off" />
                </Campo>
              </>
            )}
          </>
        ) : null}
        <ErrorDelFormulario mensaje={error} />
      </form>
    </Ventana>
  )
}
