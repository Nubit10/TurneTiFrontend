'use client'

/**
 * Administracion de servicios (requerimiento secciones 15 y RF-002).
 *
 * El modo de fila decide si el servicio atiende
 * por orden de llegada o por cita asignada a un profesional.
 *
 * Cada fila abre el modal del servicio (`ModalDelServicio`): sus datos,
 * eliminarlo y, solo si es de consultorio, sus programas y especialidades. En la fila solo queda el
 * interruptor de activo, que es lo que se toca a diario.
 *
 * SOLO HOY (nov. 2026), con el mismo diseno que Profesionales: las cuatro
 * cifras arriba y la fecha fija. Lo que se atendio en dias anteriores se
 * consulta en Historial (`/admin/historial`).
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { CaretRight, Plus, Stack } from '@phosphor-icons/react/dist/ssr'
import { Paginacion, usePaginacion } from '@/components/ui/Paginacion'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import EmptyState from '@/components/ui/EmptyState'
import { toast } from '@/components/ui/toast'
import { Interruptor, Tabla, TablaSkeleton } from '@/components/admin/Campos'
import { CeldaActividad, useActividadPorServicio } from '@/components/admin/ActividadDelDia'
import { EtiquetaDeHoy } from '@/components/admin/EtiquetaDeHoy'
import { TarjetasDeResumen } from '@/components/admin/TarjetasDeResumen'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { resumirCatalogo } from '@/lib/turnos/resumen-catalogo'
import type { Servicio } from '@/lib/turnos/types'
import { RUTA_ESPECIALIDADES, RUTA_PROGRAMAS, RUTA_SERVICIOS } from '@/lib/contratos/catalogo-de-servicios'
import { cuerpoDeServicio, elementosDesdeBackend, serviciosDesdeBackend } from '@/lib/catalogo-del-medico/backend'
import type { ElementoDelCatalogo } from '@/lib/catalogo-del-medico/elemento'
import { ETIQUETA_MODO } from './FormularioDelServicio'
import ModalDelServicio from './ModalDelServicio'

const COLUMNAS = ['Servicio', 'Cómo atiende', 'Hoy', 'Estado']

/** Por orden de llegada (y Admisiones) no hay citas: "sin agenda" no dice nada de el. */
const llevaCitas = (servicio: Servicio) => servicio.modoFila === 'POR_PROFESIONAL'

/** Que modal esta abierto: ninguno, el alta, o el de un servicio. */
type Abierto = { servicio: Servicio | null } | null

export default function ServiciosClient({ puedeEditar }: { puedeEditar: boolean }) {
  const [servicios, setServicios] = useState<Servicio[]>([])
  const [cargando, setCargando] = useState(true)
  const [abierto, setAbierto] = useState<Abierto>(null)
  const pagina = usePaginacion(servicios)
  const [programas, setProgramas] = useState<ElementoDelCatalogo[]>([])
  const [especialidades, setEspecialidades] = useState<ElementoDelCatalogo[]>([])

  /**
   * Hoy, y lo que cada servicio tiene agendado hoy.
   *
   * Un dia el hospital atiende odontologia y consulta externa, y otro solo
   * odontologia; los servicios registrados son los mismos, porque el catalogo
   * lo llena la carga del reporte y de ahi nada se apaga. Sin esta columna la
   * pantalla solo sabia decir cuales EXISTEN.
   */
  const actividadDelDia = useActividadPorServicio()
  const { fecha, actividad } = actividadDelDia

  const resumen = useMemo(
    () => resumirCatalogo(servicios, (servicio) => Boolean(actividad[servicio.id]), llevaCitas),
    [servicios, actividad],
  )

  const cargar = useCallback(async () => {
    try {
      // `all=true`: tambien los inactivos, para poder reactivarlos.
      setServicios(serviciosDesdeBackend(await pedir<unknown>(`${RUTA_SERVICIOS}?all=true`)))
    } catch (error) {
      toast.error('No se pudieron cargar los servicios', mensajeDeError(error))
    } finally {
      setCargando(false)
    }
  }, [])

  // Todos los programas y especialidades de una vez (activos e inactivos); el
  // modal de cada servicio filtra los suyos por `servicioId`. Si la lectura
  // falla se dice: una lista vacia haria creer que el servicio no tiene nada.
  const cargarProgramas = useCallback(async () => {
    try {
      setProgramas(elementosDesdeBackend(await pedir<unknown>(RUTA_PROGRAMAS)))
    } catch (error) {
      toast.error('No se pudieron cargar los programas', mensajeDeError(error))
    }
  }, [])

  const cargarEspecialidades = useCallback(async () => {
    try {
      setEspecialidades(elementosDesdeBackend(await pedir<unknown>(RUTA_ESPECIALIDADES)))
    } catch (error) {
      toast.error('No se pudieron cargar las especialidades', mensajeDeError(error))
    }
  }, [])

  useEffect(() => {
    cargar()
    cargarProgramas()
    cargarEspecialidades()
  }, [cargar, cargarProgramas, cargarEspecialidades])

  async function cambiarEstado(servicio: Servicio, activo: boolean) {
    try {
      await pedir(`${RUTA_SERVICIOS}/${servicio.id}`, {
        method: 'PATCH',
        body: JSON.stringify(cuerpoDeServicio({ activo })),
      })
      setServicios((previos) => previos.map((s) => (s.id === servicio.id ? { ...s, activo } : s)))
      toast.info(activo ? 'Servicio activado' : 'Servicio desactivado', servicio.nombre)
    } catch (error) {
      toast.error('No se pudo cambiar el estado', mensajeDeError(error))
    }
  }

  return (
    <>
      <TarjetasDeResumen
        resumen={resumen}
        iconoTotal={Stack}
        detalles={{ total: 'Servicios registrados', inactivos: 'Fuera de uso' }}
      />

      <Card padded={false} className="mb-5 overflow-hidden rounded-xl">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-4 md:px-5">
          <EtiquetaDeHoy fecha={fecha} />
          <p className="min-w-0 flex-1 basis-60 text-xs leading-5 text-slate-500">
            La columna &laquo;Hoy&raquo; sale de las citas del día, no del interruptor: un servicio puede
            estar activo y no tener citas hoy.
          </p>
        </div>
      </Card>

      <Card padded={false}>
        <CardHeader>
          <div className="min-w-0">
            <CardTitle>Servicios de atención ({servicios.length})</CardTitle>
            <CardDescription>Toca un servicio para editarlo</CardDescription>
          </div>
          {puedeEditar ? (
            <Button size="sm" onClick={() => setAbierto({ servicio: null })}>
              <Plus size={17} weight="bold" />
              Nuevo servicio
            </Button>
          ) : null}
        </CardHeader>
        <CardContent padded={false}>
          {cargando ? (
            <TablaSkeleton columnas={COLUMNAS} />
          ) : servicios.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={Stack}
                title="Sin servicios"
                description="Crea el primero, por ejemplo Medicina general. Después creas sus consultorios y sus médicos."
              />
            </div>
          ) : (
            <>
              <Tabla columnas={COLUMNAS}>
                {pagina.visibles.map((servicio) => (
                  <FilaDelServicio
                    key={servicio.id}
                    servicio={servicio}
                    actividadDelDia={actividadDelDia}
                    puedeEditar={puedeEditar}
                    onAbrir={() => setAbierto({ servicio })}
                    onCambiarEstado={(activo) => cambiarEstado(servicio, activo)}
                  />
                ))}
              </Tabla>
              <Paginacion {...pagina} />
            </>
          )}
        </CardContent>
      </Card>

      {abierto ? (
        <ModalDelServicio
          key={abierto.servicio?.id ?? 'nuevo'}
          servicio={abierto.servicio}
          programas={programas}
          especialidades={especialidades}
          puedeEditar={puedeEditar}
          onClose={() => setAbierto(null)}
          recargar={{ servicios: cargar, programas: cargarProgramas, especialidades: cargarEspecialidades }}
        />
      ) : null}
    </>
  )
}

interface PropsDeLaFila {
  servicio: Servicio
  actividadDelDia: ReturnType<typeof useActividadPorServicio>
  puedeEditar: boolean
  onAbrir: () => void
  onCambiarEstado: (activo: boolean) => Promise<void>
}

/**
 * El nombre es el boton que abre el modal: el teclado y el lector de pantalla
 * llegan a el y leen cada celda por su cuenta. El clic en el resto de la fila
 * tambien lo abre, salvo en el interruptor.
 */
function FilaDelServicio({ servicio, actividadDelDia, puedeEditar, onAbrir, onCambiarEstado }: PropsDeLaFila) {
  return (
    <tr onClick={onAbrir} className="group cursor-pointer transition-colors hover:bg-slate-50">
      <td className="px-4 py-3 font-semibold text-slate-900">
        <button
          type="button"
          onClick={(evento) => {
            evento.stopPropagation()
            onAbrir()
          }}
          className="inline-flex items-center gap-1.5 rounded-md text-left font-semibold text-slate-900 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--turnos-acento)]"
        >
          {servicio.nombre}
          <CaretRight size={14} weight="bold" aria-hidden="true" className="text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-brand-600 motion-reduce:transition-none" />
        </button>
      </td>
      <td className="px-4 py-3 text-slate-600">{servicio.esAdmisiones ? 'Ventanillas de admisiones' : ETIQUETA_MODO[servicio.modoFila]}</td>
      <td className="px-4 py-3">
        <CeldaActividad
          actividad={actividadDelDia.actividad[servicio.id]}
          cargando={actividadDelDia.cargando}
          error={actividadDelDia.error}
          sinCitas={!llevaCitas(servicio)}
        />
      </td>
      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3">
          {/* Admisiones se enciende y se apaga con sus ventanillas, en Admisiones (SPEC-52). */}
          {puedeEditar && !servicio.esAdmisiones ? (
            <Interruptor activo={servicio.activo} onChange={onCambiarEstado} etiqueta={`Activar ${servicio.nombre}`} />
          ) : null}
          <Badge tone={servicio.activo ? 'green' : 'slate'}>{servicio.activo ? 'Activo' : 'Inactivo'}</Badge>
        </div>
      </td>
    </tr>
  )
}
