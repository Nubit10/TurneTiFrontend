'use client'

/** Todos los pagos, con su suma (SPEC-67). Se filtran por fechas, cliente y si llegaron a tiempo. */
import { useState } from 'react'
import { CheckCircle, Clock, HandCoins, Plus, Receipt, WarningCircle } from '@phosphor-icons/react'
import { Campo, Entrada, Seleccion, TablaSkeleton } from '@/components/admin/Campos'
import AnularPago from '@/components/plataforma/AnularPago'
import RegistrarPago from '@/components/plataforma/RegistrarPago'
import { COLUMNAS_DE_PAGOS, PagosEnRenglones, TablaDePagos } from '@/components/plataforma/TablaDePagos'
import { Falla } from '@/components/plataforma/piezas'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import EmptyState from '@/components/ui/EmptyState'
import { Paginacion, usePaginacionDelServidor } from '@/components/ui/Paginacion'
import { TarjetaIndicador, TONOS_INDICADOR } from '@/components/ui/TarjetaIndicador'
import { consulta, useLectura } from '@/lib/api/plataforma'
import { RUTA_CLIENTES, RUTA_PAGOS, type Cliente, type ListaDePagos, type MomentoDelPago, type Pago } from '@/lib/contratos/plataforma'
import { hoyEnColombia, pesos, sumarMeses } from '@/lib/plataforma/precios'
import { cuantos, MOMENTO_DEL_PAGO } from '@/lib/plataforma/textos'

const SIN_FILTROS = { cliente: '', momento: '' as MomentoDelPago | '' }

export default function PagosClient() {
  const hoy = hoyEnColombia()
  // De fabrica, el ultimo año: ahi esta casi todo lo que se busca.
  const [desde, setDesde] = useState(sumarMeses(hoy, -12))
  const [hasta, setHasta] = useState(hoy)
  const [filtros, setFiltros] = useState(SIN_FILTROS)
  const pagina = usePaginacionDelServidor([desde, hasta, filtros])
  const { datos, error, releer } = useLectura<ListaDePagos>(RUTA_PAGOS + consulta({ from: desde, to: hasta, clientId: filtros.cliente, timing: filtros.momento, limit: pagina.limit, offset: pagina.offset }))
  const { datos: clientes } = useLectura<{ clients: Cliente[] }>(RUTA_CLIENTES)
  const [registrando, setRegistrando] = useState(false)
  const [anulando, setAnulando] = useState<Pago | null>(null)
  const conFiltros = Boolean(filtros.cliente || filtros.momento)

  let contenido
  if (error && !datos) contenido = <Falla icono={Receipt} titulo="No se pudieron cargar los pagos" error={error} alReintentar={() => void releer()} />
  else if (!datos) contenido = <TablaSkeleton columnas={COLUMNAS_DE_PAGOS} filas={6} />
  else if (!datos.payments.length)
    contenido = (
      <div className="p-5">
        <EmptyState
          icon={Receipt}
          title={conFiltros ? 'Ningún pago coincide' : 'No hay pagos en estas fechas'}
          description={conFiltros ? 'Prueba con otro cliente o con otras fechas.' : 'Al registrar uno, el vencimiento del cliente se corre solo.'}
          action={
            conFiltros ? (
              <Button variant="secondary" onClick={() => setFiltros(SIN_FILTROS)}>
                Quitar los filtros
              </Button>
            ) : (
              <Button onClick={() => setRegistrando(true)}>Registrar un pago</Button>
            )
          }
        />
      </div>
    )
  else
    contenido = (
      <>
        <div className="hidden xl:block">
          <TablaDePagos pagos={datos.payments} alAnular={setAnulando} />
        </div>
        <PagosEnRenglones pagos={datos.payments} alAnular={setAnulando} className="xl:hidden" />
        <Paginacion {...pagina.barra(datos.total)} />
      </>
    )

  const suma = datos?.summary
  const cifra = (n: number | undefined) => n ?? '—'
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <TarjetaIndicador
          icono={HandCoins}
          etiqueta="Recibido"
          valor={suma ? pesos(suma.amount) : '—'}
          detalle={suma ? cuantos(suma.payments, 'pago', 'pagos') + (datos && !filtros.momento && datos.total > suma.payments ? `, sin contar ${cuantos(datos.total - suma.payments, 'anulado', 'anulados')}` : '') : 'Cargando'}
          tono={TONOS_INDICADOR.acento}
        />
        <TarjetaIndicador icono={CheckCircle} etiqueta="Anticipados" valor={cifra(suma?.advance)} detalle="Antes de su vencimiento" tono={TONOS_INDICADOR.verde} />
        <TarjetaIndicador icono={Clock} etiqueta="A tiempo" valor={cifra(suma?.onTime)} detalle="El día en que vencían" tono={TONOS_INDICADOR.pizarra} />
        <TarjetaIndicador icono={WarningCircle} etiqueta="Atrasados" valor={cifra(suma?.late)} detalle="Después de su vencimiento" tono={suma?.late ? TONOS_INDICADOR.rojo : TONOS_INDICADOR.pizarra} />
      </div>

      <Card padded={false}>
        <CardHeader className="px-5">
          <CardTitle>Pagos{datos ? ` (${datos.total})` : ''}</CardTitle>
          <Button onClick={() => setRegistrando(true)}>
            <Plus size={17} weight="bold" />
            Registrar pago
          </Button>
        </CardHeader>
        <div className="grid gap-3 border-b border-slate-200 px-5 py-4 sm:grid-cols-2 xl:grid-cols-4">
          <Campo etiqueta="Desde">
            <Entrada type="date" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} />
          </Campo>
          <Campo etiqueta="Hasta">
            <Entrada type="date" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} />
          </Campo>
          <Campo etiqueta="Cliente">
            <Seleccion value={filtros.cliente} onChange={(e) => setFiltros({ ...filtros, cliente: e.target.value })}>
              <option value="">Todos</option>
              {clientes?.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Seleccion>
          </Campo>
          <Campo etiqueta="¿A tiempo?">
            <Seleccion value={filtros.momento} onChange={(e) => setFiltros({ ...filtros, momento: e.target.value as MomentoDelPago | '' })}>
              <option value="">Todos</option>
              {(Object.keys(MOMENTO_DEL_PAGO) as MomentoDelPago[]).map((m) => (
                <option key={m} value={m}>
                  {MOMENTO_DEL_PAGO[m].nombre}
                </option>
              ))}
            </Seleccion>
          </Campo>
        </div>
        <CardContent padded={false}>{contenido}</CardContent>
      </Card>

      {registrando ? (
        <RegistrarPago
          onClose={() => setRegistrando(false)}
          onGuardado={() => {
            setRegistrando(false)
            void releer()
          }}
        />
      ) : null}
      {anulando ? (
        <AnularPago
          pago={anulando}
          onClose={() => setAnulando(null)}
          onAnulado={() => {
            setAnulando(null)
            void releer()
          }}
        />
      ) : null}
    </div>
  )
}
