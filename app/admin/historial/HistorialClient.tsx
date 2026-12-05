'use client'

/**
 * Historial: lo de dias anteriores en un solo lugar, de solo consulta.
 *
 * Dos vistas del mismo periodo: las citas (con su llegada y su llamado) y lo
 * que trabajo cada medico cada dia. No hay boton de buscar: al mover cualquier
 * filtro se recarga sola, con un retraso corto (ver `useValorConRetraso`),
 * igual que Reportes. El tope del periodo lo pone el servidor.
 *
 * MANTENERSE AL DIA SIN RELOJ. Si el periodo incluye hoy, se recarga con los
 * eventos en vivo de los turnos (`useRecargaEnVivo`, el mismo canal de Turnos
 * en curso, que tambien resincroniza al volver a la pestana). Si es solo de
 * dias pasados, basta con recargar al volver a la pestana y con "Actualizar".
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowClockwise, CalendarCheck, UsersThree, Warning } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PanelDePestana, Pestanas, type Pestana } from '@/components/ui/Pestanas'
import { toast } from '@/components/ui/toast'
import { hoyEnColombia, mensajeDeError, pedir } from '@/lib/api/cliente'
import { useCatalogosDeTurnos, useRecargaEnVivo, useUltimaPeticion, useValorConRetraso } from '@/lib/hooks'
import { periodoEnPalabras, rangoDePeriodo, type Periodo } from '@/lib/reportes/resumen'
import { ESTADOS_EN_HISTORIAL, type Historial } from '@/lib/turnos/historial'
import { esFechaValida } from '@/lib/turnos/tiempo'
import { FiltrosDelHistorial, type FiltrosHistorial } from './FiltrosDelHistorial'
import { TablaDeCitas, type NombreDe } from './TablasDelHistorial'
import { VistaDeMedicos } from './VistaDeMedicos'

type Vista = 'citas' | 'medicos'
const ID_BASE = 'historial'

function filtrosIniciales(): FiltrosHistorial {
  const { desde, hasta } = rangoDePeriodo('ayer', hoyEnColombia())
  return { desde, hasta, profesionalId: '', servicioId: '', estado: '' }
}

function consultaDe(filtros: FiltrosHistorial): string {
  const params = new URLSearchParams()
  for (const [clave, valor] of Object.entries(filtros)) if (valor) params.set(clave, valor)
  return `/api/turnos/historial?${params}`
}

/** Solo entra una fecha que existe: mientras se corrige el selector queda vacio. */
function cambioValido(cambio: Partial<FiltrosHistorial>): boolean {
  return [cambio.desde, cambio.hasta].every((fecha) => fecha === undefined || esFechaValida(fecha))
}

function useNombres(lista: ReadonlyArray<{ id: string; nombre: string }>): NombreDe {
  return useMemo(() => {
    const mapa = new Map(lista.map((x) => [x.id, x.nombre]))
    return (id) => (id ? (mapa.get(id) ?? '—') : '—')
  }, [lista])
}

function useHistorial(filtros: FiltrosHistorial) {
  const [historial, setHistorial] = useState<Historial | null>(null)
  const [cargando, setCargando] = useState(true)
  const consultas = useUltimaPeticion()

  const buscar = useCallback(async (activos: FiltrosHistorial) => {
    const consulta = consultas.iniciar()
    setCargando(true)
    try {
      const respuesta = await pedir<Historial>(consultaDe(activos), { signal: consulta.signal })
      if (consulta.esVigente()) setHistorial(respuesta)
    } catch (error) {
      if (!consulta.esVigente()) return
      setHistorial(null)
      toast.error('No se pudo consultar el historial', mensajeDeError(error))
    } finally {
      if (consulta.esVigente()) setCargando(false)
    }
  }, [consultas])

  const diferidos = useValorConRetraso(filtros)
  const recargar = useCallback(() => {
    if (diferidos.desde <= diferidos.hasta) void buscar(diferidos)
  }, [buscar, diferidos])
  useEffect(recargar, [recargar])

  const incluyeHoy = diferidos.hasta >= hoyEnColombia()
  useRecargaEnVivo(recargar, { activo: incluyeHoy })
  useRecargaAlVolver(recargar, !incluyeHoy)

  return { historial, cargando, diferidos, recargar }
}

/** Dias pasados: sin canal en vivo, se relee al volver a la pestana. */
function useRecargaAlVolver(recargar: () => void, activo: boolean) {
  useEffect(() => {
    if (!activo) return
    const alVolver = () => {
      if (document.visibilityState === 'visible') recargar()
    }
    document.addEventListener('visibilitychange', alVolver)
    return () => document.removeEventListener('visibilitychange', alVolver)
  }, [recargar, activo])
}

export default function HistorialClient() {
  const [periodo, setPeriodo] = useState<Periodo>('ayer')
  const [filtros, setFiltros] = useState<FiltrosHistorial>(filtrosIniciales)
  const [vista, setVista] = useState<Vista>('citas')
  const { servicios, profesionales, nombres } = useCatalogosDeTurnos()
  const { historial, cargando, diferidos, recargar } = useHistorial(filtros)
  const medico = useNombres(nombres.profesionales)
  const consultorio = useNombres(nombres.modulos)

  function elegirPeriodo(valor: Periodo) {
    setPeriodo(valor)
    if (valor === 'personalizado') return
    const { desde, hasta } = rangoDePeriodo(valor, hoyEnColombia())
    setFiltros((f) => ({ ...f, desde, hasta }))
  }

  function cambiar(cambio: Partial<FiltrosHistorial>) {
    if (cambioValido(cambio)) setFiltros((f) => ({ ...f, ...cambio }))
  }

  const pestanas: Pestana<Vista>[] = [
    { id: 'citas', etiqueta: 'Citas', icono: CalendarCheck, contador: cargando ? null : (historial?.citas.length ?? 0) },
    { id: 'medicos', etiqueta: 'Medicos', icono: UsersThree, contador: cargando ? null : (historial?.medicosPorDia.length ?? 0) },
  ]

  return (
    <div className="space-y-5">
      <FiltrosDelHistorial
        periodo={periodo}
        filtros={filtros}
        servicios={servicios}
        profesionales={profesionales}
        alElegirPeriodo={elegirPeriodo}
        alCambiar={cambiar}
      />
      {filtros.desde > filtros.hasta ? <Aviso>La fecha inicial no puede ser posterior a la final.</Aviso> : null}
      {historial?.truncado ? <Aviso>Hay mas citas de las que se muestran. Acota el periodo o los filtros.</Aviso> : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{periodoEnPalabras(filtros.desde, filtros.hasta)}</p>
        <Button variant="secondary" size="sm" onClick={recargar} loading={cargando}>
          {cargando ? null : <ArrowClockwise size={16} weight="bold" />}
          Actualizar
        </Button>
      </div>
      <Pestanas idBase={ID_BASE} etiqueta="Vistas del historial" pestanas={pestanas} activa={vista} alCambiar={setVista} />
      <Card padded={false}>
        <PanelDePestana idBase={ID_BASE} id="citas" activa={vista}>
          <TablaDeCitas citas={historial?.citas ?? []} cargando={cargando} reinicio={diferidos} medico={medico} consultorio={consultorio} />
        </PanelDePestana>
        <PanelDePestana idBase={ID_BASE} id="medicos" activa={vista}>
          <VistaDeMedicos
            medicos={historial?.medicosPorDia ?? []}
            cargando={cargando}
            reinicio={diferidos}
            medico={medico}
            estado={ESTADOS_EN_HISTORIAL.find((e) => e === diferidos.estado)}
          />
        </PanelDePestana>
      </Card>
    </div>
  )
}

function Aviso({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
      <Warning size={18} weight="fill" className="mt-0.5 shrink-0 text-amber-500" />
      <span>{children}</span>
    </p>
  )
}
