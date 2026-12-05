'use client'

/**
 * La pestana "Historial": un equipo por fila con sus PIN equivocados de las
 * ultimas horas, se haya bloqueado o no. El filtro corre aqui, sobre lo que
 * ya mando el servidor (`lib/seguridad/filtro-de-intentos.ts`).
 */
import { useState } from 'react'
import { ClockCounterClockwise, MagnifyingGlass } from '@phosphor-icons/react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import EmptyState from '@/components/ui/EmptyState'
import { Campo, Entrada, Seleccion, Tabla, TablaSkeleton } from '@/components/admin/Campos'
import { filtrarIntentos, LARGO_MAXIMO_BUSQUEDA, type PuertaDelFiltro } from '@/lib/seguridad/filtro-de-intentos'
import { HORAS_DE_HISTORIAL, type IntentoVisto } from './useEquiposBloqueados'
import { CeldaEquipo, CeldaOrigen, CeldaQuienEra, momento } from './CeldasDeBloqueo'
import { PUERTA } from './puertas'

const COLUMNAS = ['Último intento', 'Puerta', 'Equipo', 'Quién era', 'Red e IP', 'Intentos', 'Bloqueo']
const OPCIONES_DE_PUERTA: Array<{ valor: PuertaDelFiltro; etiqueta: string }> = [
  { valor: 'todos', etiqueta: 'Todos' },
  { valor: 'medico', etiqueta: 'Médicos' },
  { valor: 'televisor', etiqueta: 'Televisores' },
]
const esPuertaDelFiltro = (valor: string): valor is PuertaDelFiltro => OPCIONES_DE_PUERTA.some((opcion) => opcion.valor === valor)

export function HistorialDeIntentos({ intentos }: { intentos: IntentoVisto[] | null }) {
  const [puerta, setPuerta] = useState<PuertaDelFiltro>('todos')
  const [busqueda, setBusqueda] = useState('')
  const visibles = intentos ? filtrarIntentos(intentos, { puerta, busqueda }) : null
  return (
    <Card padded={false}>
      <CardHeader className="space-y-1 px-5 pt-5">
        <CardTitle>Intentos de las últimas {HORAS_DE_HISTORIAL} horas</CardTitle>
        <p className="text-sm text-slate-500">
          Un equipo por fila, se haya bloqueado o no. Nunca se guarda el PIN que escribieron. Se borra si el servidor se reinicia.
        </p>
      </CardHeader>
      <CardContent padded={false}>
        <div className="grid gap-3 px-5 py-4 sm:grid-cols-[12rem_minmax(0,22rem)]">
          <Campo etiqueta="Puerta">
            <Seleccion value={puerta} onChange={(evento) => esPuertaDelFiltro(evento.target.value) && setPuerta(evento.target.value)}>
              {OPCIONES_DE_PUERTA.map((opcion) => (
                <option key={opcion.valor} value={opcion.valor}>
                  {opcion.etiqueta}
                </option>
              ))}
            </Seleccion>
          </Campo>
          <Campo etiqueta="Buscar código o IP">
            <Entrada
              type="search"
              value={busqueda}
              maxLength={LARGO_MAXIMO_BUSQUEDA}
              placeholder="Ej. AB12CD o 203.0.113.5"
              onChange={(evento) => setBusqueda(evento.target.value)}
            />
          </Campo>
        </div>
        <ContenidoDelHistorial intentos={intentos} visibles={visibles} />
      </CardContent>
    </Card>
  )
}

function ContenidoDelHistorial({ intentos, visibles }: { intentos: IntentoVisto[] | null; visibles: IntentoVisto[] | null }) {
  if (visibles === null) return <TablaSkeleton columnas={COLUMNAS} />
  if (intentos?.length === 0) {
    return (
      <EmptyState
        icon={ClockCounterClockwise}
        title="Nadie se ha equivocado con el PIN"
        description={`En las últimas ${HORAS_DE_HISTORIAL} horas ningún equipo escribió mal el PIN. El historial se vacía si el servidor se reinicia.`}
      />
    )
  }
  if (visibles.length === 0) {
    return <EmptyState icon={MagnifyingGlass} title="Ningún equipo coincide" description="Prueba con otra puerta o con otro código o IP." />
  }
  return (
    <Tabla columnas={COLUMNAS}>
      {visibles.map((fila) => (
        <FilaDeIntentos key={fila.clave} fila={fila} />
      ))}
    </Tabla>
  )
}

function FilaDeIntentos({ fila }: { fila: IntentoVisto }) {
  return (
    <tr className="hover:bg-slate-50">
      <td className="px-4 py-3 text-slate-600">{momento(fila.ultimoIntento)}</td>
      <td className="px-4 py-3 font-medium">{PUERTA[fila.puerta]}</td>
      <CeldaEquipo bloqueo={fila} />
      <CeldaQuienEra bloqueo={fila} despuesEntro={fila.despuesEntro} />
      <CeldaOrigen bloqueo={fila} cantidadIps={fila.cantidadIps} />
      <td className="px-4 py-3 text-slate-600">
        <p className="font-semibold text-slate-900">{fila.intentosFallidos === 1 ? '1 fallido' : `${fila.intentosFallidos} fallidos`}</p>
        <p className="text-xs text-slate-500">Primero: {momento(fila.primerIntento)}</p>
      </td>
      <CeldaDeBloqueo fila={fila} />
    </tr>
  )
}

function CeldaDeBloqueo({ fila }: { fila: IntentoVisto }) {
  const veces = fila.vecesBloqueado === 1 ? '1 vez' : `${fila.vecesBloqueado} veces`
  return (
    <td className="px-4 py-3 text-slate-600">
      {fila.bloqueadoAhora ? <Badge tone="red">Bloqueado ahora</Badge> : null}
      <p className="mt-1 text-xs">{fila.vecesBloqueado === 0 ? 'No llegó a bloquearse' : `Se bloqueó ${veces}`}</p>
      {fila.desbloqueo ? (
        <p className="text-xs text-slate-500">
          Desbloqueó: {fila.desbloqueo.por}, {momento(fila.desbloqueo.cuando)}
        </p>
      ) : null}
    </td>
  )
}
