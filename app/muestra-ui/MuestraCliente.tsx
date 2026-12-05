'use client'

import { useState } from 'react'
import { CalendarCheck, CheckCircle, Clock, MagnifyingGlass, Plus, Trash, UserCircle, Users } from '@phosphor-icons/react'
import { Campo, Entrada, Interruptor, Seleccion, Tabla } from '@/components/admin/Campos'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Casilla, Opcion } from '@/components/ui/casilla'
import EmptyState from '@/components/ui/EmptyState'
import Modal from '@/components/ui/Modal'
import { Paginacion, usePaginacion } from '@/components/ui/Paginacion'
import { Slider } from '@/components/ui/slider'
import { TarjetaIndicador, TONOS_INDICADOR } from '@/components/ui/TarjetaIndicador'

const FILAS = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  nombre: ['Sirley María Taboada', 'Dagoberto Paternina', 'Lina María Gómez', 'Carlos Ramón De León'][i % 4],
  servicio: i % 3 === 0 ? 'Odontología' : 'Consulta Externa',
  estado: i % 5 === 0 ? 'Inactivo' : 'Activo',
}))

export default function MuestraCliente({ abrir }: { abrir: string }) {
  const [servicio, setServicio] = useState('')
  const [fecha, setFecha] = useState('2026-11-12')
  const [hora, setHora] = useState('12:35')
  const [minutos, setMinutos] = useState(30)
  const [activo, setActivo] = useState(true)
  const [casilla, setCasilla] = useState(true)
  const [opcion, setOpcion] = useState('a')
  const [volumen, setVolumen] = useState(60)
  const [modal, setModal] = useState(abrir === 'modal')
  const pagina = usePaginacion(FILAS)

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header>
        <h1 className="text-xl font-semibold tracking-[-0.02em] text-slate-900">Muestra de la interfaz</h1>
        <p className="mt-1 text-sm text-slate-500">Solo en desarrollo. Los datos son inventados.</p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <TarjetaIndicador icono={Users} etiqueta="En espera" valor={12} detalle="3 llegaron tarde" tono={TONOS_INDICADOR.acento} />
        <TarjetaIndicador icono={CheckCircle} etiqueta="Atendidos" valor={48} detalle="De 64 citas" tono={TONOS_INDICADOR.verde} />
        <TarjetaIndicador icono={Clock} etiqueta="Sin confirmar" valor={3} detalle="Cierre por fin de jornada" tono={TONOS_INDICADOR.ambar} />
        <TarjetaIndicador icono={CalendarCheck} etiqueta="Citas de hoy" valor={64} detalle="Mañana y tarde" tono={TONOS_INDICADOR.pizarra} />
      </section>

      <Card padded={false}>
        <CardHeader>
          <div>
            <CardTitle>Botones e insignias</CardTitle>
            <CardDescription>Variantes y tamaños</CardDescription>
          </div>
          <Button size="sm" variant="secondary">
            <Plus size={14} weight="bold" /> Acción
          </Button>
        </CardHeader>
        <div className="space-y-4 p-6">
          <div className="flex flex-wrap items-center gap-2">
            <Button>Guardar cambios</Button>
            <Button variant="secondary">Cancelar</Button>
            <Button variant="ghost">Limpiar filtros</Button>
            <Button variant="danger">
              <Trash size={16} /> Eliminar
            </Button>
            <Button variant="dark">Oscuro</Button>
            <Button loading>Guardando</Button>
            <Button disabled>Deshabilitado</Button>
            <Button size="sm">Pequeño</Button>
            <Button size="lg">Grande</Button>
            <Button size="icon" variant="secondary" aria-label="Buscar">
              <MagnifyingGlass size={16} />
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="green">Activo</Badge>
            <Badge tone="acento">Programada</Badge>
            <Badge tone="amber">Llegó tarde</Badge>
            <Badge tone="red">No se presentó</Badge>
            <Badge tone="blue">En atención</Badge>
            <Badge>Inactivo</Badge>
          </div>
        </div>
      </Card>

      <Card padded={false}>
        <CardHeader>
          <div>
            <CardTitle>Campos de formulario</CardTitle>
            <CardDescription>Todos propios: ninguno usa el control del navegador</CardDescription>
          </div>
        </CardHeader>
        <div className="grid gap-5 p-6 sm:grid-cols-2 lg:grid-cols-4">
          <Campo etiqueta="Nombre" ayuda="Como aparece en el televisor.">
            <Entrada placeholder="Dra. María Gómez" />
          </Campo>
          <Campo etiqueta="Servicio">
            <Seleccion value={servicio} onChange={(e) => setServicio(e.target.value)} aria-label="Servicio">
              <option value="">Todos los servicios</option>
              <option value="ce">Consulta Externa</option>
              <option value="od">Odontología</option>
              <option value="ur" disabled>
                Urgencias (inactivo)
              </option>
            </Seleccion>
          </Campo>
          <Campo etiqueta="Fecha">
            <Entrada type="date" value={fecha} max="2026-12-31" onChange={(e) => setFecha(e.target.value)} />
          </Campo>
          <Campo etiqueta="Hora de cierre">
            <Entrada type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
          </Campo>
          <Campo etiqueta="Minutos de espera">
            <Entrada type="number" min={0} max={120} value={minutos} onChange={(e) => setMinutos(Number(e.target.value))} />
          </Campo>
          <Campo etiqueta="Deshabilitado">
            <Entrada disabled value="No editable" readOnly />
          </Campo>
          <Campo etiqueta={`Volumen (${volumen}%)`}>
            <Slider valor={volumen} alCambiar={setVolumen} paso={5} aria-label="Volumen" />
          </Campo>
          <div className="space-y-3">
            <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
              <Casilla checked={casilla} onChange={(e) => setCasilla(e.target.checked)} /> Todo el servicio
            </label>
            <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
              <Opcion name="demo" checked={opcion === 'a'} onChange={() => setOpcion('a')} /> Temporal
            </label>
            <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
              <Opcion name="demo" checked={opcion === 'b'} onChange={() => setOpcion('b')} /> Definitivo
            </label>
            <div className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
              <Interruptor activo={activo} onChange={setActivo} etiqueta="Activo" /> Activo
            </div>
          </div>
        </div>
        <p className="border-t border-slate-200 px-6 py-3 text-xs tabular-nums text-slate-500">
          servicio=&quot;{servicio}&quot; · fecha={fecha} · hora={hora} · minutos={minutos} · volumen={volumen}
        </p>
      </Card>

      <Card padded={false} className="overflow-hidden">
        <CardHeader>
          <div>
            <CardTitle>Lista de profesionales ({FILAS.length})</CardTitle>
            <CardDescription>Tabla con paginación</CardDescription>
          </div>
          <Button size="sm" onClick={() => setModal(true)}>
            <Plus size={14} weight="bold" /> Nuevo
          </Button>
        </CardHeader>
        <Tabla columnas={['Profesional', 'Servicio', 'Estado']}>
          {pagina.visibles.map((fila) => (
            <tr key={fila.id}>
              <td className="px-4 py-3">
                <span className="flex items-center gap-2.5 font-medium text-slate-900">
                  <UserCircle size={20} className="text-slate-400" /> {fila.nombre}
                </span>
              </td>
              <td className="px-4 py-3 text-slate-600">{fila.servicio}</td>
              <td className="px-4 py-3">
                <Badge tone={fila.estado === 'Activo' ? 'green' : 'slate'}>{fila.estado}</Badge>
              </td>
            </tr>
          ))}
        </Tabla>
        <Paginacion {...pagina} />
      </Card>

      <EmptyState icon={CalendarCheck} title="Sin citas para hoy" description="Carga la agenda del día en Citas para verla aquí." action={<Button variant="secondary">Ir a Citas</Button>} />

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title="Nuevo profesional"
        description="Los cambios se ven de inmediato en Citas."
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setModal(false)}>
              Cancelar
            </Button>
            <Button onClick={() => setModal(false)}>Guardar</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Campo etiqueta="Nombre">
            <Entrada placeholder="Dra. María Gómez" />
          </Campo>
          <Campo etiqueta="Servicio">
            <Seleccion value={servicio} onChange={(e) => setServicio(e.target.value)}>
              <option value="">Todos los servicios</option>
              <option value="ce">Consulta Externa</option>
              <option value="od">Odontología</option>
            </Seleccion>
          </Campo>
          <Campo etiqueta="Desde">
            <Entrada type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </Campo>
        </div>
      </Modal>
    </main>
  )
}
