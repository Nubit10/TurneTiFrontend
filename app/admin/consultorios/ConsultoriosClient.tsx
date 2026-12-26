'use client'

/**
 * Los consultorios (seccion 15). Las de admisiones, en Ventanillas.
 *
 * Todo consultorio nuevo es de un servicio (SPEC-54). Uno viejo sin servicio
 * sirve para cualquier fila por orden de llegada.
 *
 * SOLO HOY (nov. 2026), con el mismo diseno que Profesionales: las cuatro
 * cifras arriba y la fecha fija. Lo que se uso en dias anteriores se consulta
 * en Historial (`/admin/historial`).
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Armchair, Copy, DoorOpen, Gear, Hash, MagnifyingGlass, Plus } from '@phosphor-icons/react/dist/ssr'
import FranjaDeAviso from '@/components/ui/FranjaDeAviso'
import { Paginacion, usePaginacion } from '@/components/ui/Paginacion'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import ConfirmModal from '@/components/ui/ConfirmModal'
import EmptyState from '@/components/ui/EmptyState'
import { toast } from '@/components/ui/toast'
import { Interruptor, Tabla, TablaSkeleton } from '@/components/admin/Campos'
import { CeldaActividad, useMedicosDeHoy } from '@/components/admin/ActividadDelDia'
import { EtiquetaDeHoy } from '@/components/admin/EtiquetaDeHoy'
import { TarjetasDeResumen } from '@/components/admin/TarjetasDeResumen'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { resumirCatalogo } from '@/lib/turnos/resumen-catalogo'
import type { Modulo, Servicio } from '@/lib/turnos/types'
import { ordenarModulos } from '@/lib/turnos/orden-consultorios'
import { RUTA_CONSULTORIOS } from '@/lib/contratos/agenda-y-consultorios'
import { RUTA_SERVICIOS } from '@/lib/contratos/catalogo-de-servicios'
import { cuerpoDeConsultorio, modulosDesdeBackend } from '@/lib/citas/backend'
import { serviciosDesdeBackend } from '@/lib/catalogo-del-medico/backend'
import { RUTA_SALAS } from '@/lib/contratos/salas'
import { nombreDelPiso } from '@/lib/pantallas/pisos'
import { salasDesdeElBackend, type Sala } from '@/lib/pantallas/salas-del-backend'
import { consultoriosSinNumero, numerosRepetidos } from '@/lib/turnos/nombre-consultorio'
import { NumerosQueFaltan } from '@/components/admin/NumerosQueFaltan'
import { CeldaMedicoDeLaJornada } from '@/components/admin/OcupacionDeConsultorios'
import { PanelDeJornada, PestanasDeJornada } from '@/components/ui/PestanasDeJornada'
import { jornadaDeAhora, porCadaJornada, type JornadaDePestana, type RangoDePestana } from '@/lib/turnos/pestanas-de-jornada'
import { actividadDeHoy, consultoriosDeLaJornada, contarOcupados, ocupantesDeHoy } from '@/lib/turnos/ocupacion-de-consultorios'
import { FILTRO_VACIO, filtrarConsultorios, hayFiltro, NOMBRE_SIN_SERVICIO, opcionesDeServicio } from '@/lib/turnos/filtro-de-consultorios'
import { BarraDeFiltros } from '@/components/admin/BarraDeFiltros'
import { useValorConRetraso } from '@/lib/hooks'
import ModalDelConsultorio, { type DatosDelConsultorio } from './ModalDelConsultorio'

const COLUMNAS = ['Consultorio', 'Servicio', 'Sala de espera', 'Médico en la jornada', 'Hoy', 'Estado']

const CONSULTORIOS_OCUPADOS = { singular: 'consultorio ocupado', plural: 'consultorios ocupados' }

export default function ConsultoriosClient({ jornadas }: { jornadas: readonly RangoDePestana[] }) {
  const [todos, setModulos] = useState<Modulo[]>([])
  const [servicios, setServicios] = useState<Servicio[]>([])
  // Donde esperan sus pacientes (SPEC-74). null = no se pudieron leer.
  const [salas, setSalas] = useState<Sala[] | null>(null)
  // Las ventanillas de admisiones se manejan solo en Ventanillas (SPEC-50).
  const modulos = useMemo(() => todos.filter((m) => !m.esVentanilla), [todos])
  const [cargando, setCargando] = useState(true)
  const [abierto, setAbierto] = useState(false)
  const [editando, setEditando] = useState<Modulo | null>(null)
  const [guardando, setGuardando] = useState(false)
  // Que consultorio esta a punto de apagarse, esperando confirmacion.
  const [aDesactivar, setADesactivar] = useState<Modulo | null>(null)
  const [desactivando, setDesactivando] = useState(false)
  const [asignandoNumeros, setAsignandoNumeros] = useState(false)
  /** Los que creo la carga de la agenda y siguen sin sala: no salen en ningun televisor. */
  const sinSala = useMemo(() => modulos.filter((m) => m.activo && !m.sala), [modulos])
  const repetidos = useMemo(() => numerosRepetidos(modulos), [modulos])
  const sinNumero = useMemo(
    () => consultoriosSinNumero(modulos, new Set(servicios.filter((s) => s.activo).map((s) => s.id))),
    [modulos, servicios],
  )

  /**
   * Hoy, y lo que cada consultorio tiene agendado hoy.
   *
   * El catalogo lo va llenando la carga del reporte del hospital y ahi todo
   * entra activo y ahi se queda, asi que "Activo" acaba queriendo decir "existe
   * en el hospital". La pregunta de todos los dias es otra —"que consultorios
   * trabajan hoy"— y sin esto la tabla no la podia contestar.
   */
  const { fecha, dia, error: errorDelDia } = useMedicosDeHoy()
  /** `null` mientras carga o si fallo: ninguno de los dos quiere decir "libre". */
  const ocupantes = useMemo(() => (dia ? ocupantesDeHoy(dia.medicos, dia.jornadas) : null), [dia])
  const actividad = useMemo(
    () => actividadDeHoy((ocupantes ?? []).map((o) => ({ donde: o.moduloId, jornada: o.jornada }))),
    [ocupantes],
  )

  // Cada pestaña con todos los consultorios y quien los ocupa hoy en esa
  // jornada: el orden del hospital se conserva y los inactivos van al final.
  const [jornadaActiva, setJornadaActiva] = useState<JornadaDePestana>(jornadaDeAhora)

  const nombreServicio = useCallback(
    (id?: string | null) =>
      id ? (servicios.find((s) => s.id === id)?.nombre ?? 'Servicio eliminado') : NOMBRE_SIN_SERVICIO,
    [servicios],
  )

  // Filtros de la tabla, como en Profesionales. Se aplican antes de repartir
  // por jornada para que los contadores de las pestañas cuenten lo filtrado.
  const [busqueda, setBusqueda] = useState(FILTRO_VACIO.texto)
  const [servicioFiltro, setServicioFiltro] = useState(FILTRO_VACIO.servicioId)
  const busquedaDiferida = useValorConRetraso(busqueda, 250)
  const filtro = useMemo(() => ({ texto: busquedaDiferida, servicioId: servicioFiltro }), [busquedaDiferida, servicioFiltro])
  const filtrando = hayFiltro(filtro)
  const opcionesDelFiltro = useMemo(() => opcionesDeServicio(modulos, servicios), [modulos, servicios])
  const filtrados = useMemo(
    () => filtrarConsultorios(modulos, filtro, { nombreServicio, ocupantes: ocupantes ?? [] }),
    [modulos, filtro, nombreServicio, ocupantes],
  )

  function limpiarFiltros() {
    setBusqueda(FILTRO_VACIO.texto)
    setServicioFiltro(FILTRO_VACIO.servicioId)
  }

  const porJornada = useMemo(
    () => porCadaJornada((jornada) => consultoriosDeLaJornada(filtrados, ocupantes ?? [], jornada)),
    [filtrados, ocupantes],
  )
  const pestanas = jornadas.map((rango) => ({
    ...rango,
    contador: ocupantes ? contarOcupados(porJornada[rango.jornada]) : null,
  }))
  const pagina = usePaginacion(porJornada[jornadaActiva], [jornadaActiva, filtro])

  /** Los de un servicio por orden de llegada no llevan citas: no son "sin agenda". */
  const llevaCitas = useCallback((modulo: Modulo) => servicios.find((s) => s.id === modulo.servicioId)?.modoFila === 'POR_PROFESIONAL', [servicios])
  const resumen = useMemo(
    () => resumirCatalogo(modulos, (modulo) => Boolean(actividad[modulo.id]), llevaCitas),
    [modulos, actividad, llevaCitas],
  )

  const cargar = useCallback(async () => {
    try {
      // `all=true`: tambien los inactivos, que es la unica forma de volver a activarlos.
      const [m, s, r] = await Promise.all([
        pedir<unknown>(`${RUTA_CONSULTORIOS}?all=true`),
        pedir<unknown>(`${RUTA_SERVICIOS}?all=true`),
        pedir<unknown>(RUTA_SALAS).catch(() => null),
      ])
      setSalas(r === null ? null : salasDesdeElBackend(r))
      const lista = serviciosDesdeBackend(s)
      setModulos(ordenarModulos(modulosDesdeBackend(m), lista))
      setServicios(lista)
    } catch (error) {
      toast.error('No se pudieron cargar los consultorios', mensajeDeError(error))
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  /** Tras crear una sala desde la ventana del consultorio, sin cerrarla. */
  const releerSalas = useCallback(async () => {
    const r = await pedir<unknown>(RUTA_SALAS).catch(() => null)
    if (r !== null) setSalas(salasDesdeElBackend(r))
  }, [])

  function abrirNuevo() {
    if (salas === null) void releerSalas()
    setEditando(null)
    setAbierto(true)
  }

  function abrirEdicion(modulo: Modulo) {
    if (salas === null) void releerSalas()
    setEditando(modulo)
    setAbierto(true)
  }

  async function guardar({ nombreEnPantalla, ...datos }: DatosDelConsultorio) {
    setGuardando(true)
    try {
      if (editando) {
        const cambioNombre = nombreEnPantalla !== undefined && nombreEnPantalla !== (editando.nombreEnPantalla ?? null)
        await pedir(`${RUTA_CONSULTORIOS}/${editando.id}`, {
          method: 'PATCH',
          body: JSON.stringify(cuerpoDeConsultorio({ ...datos, ...(cambioNombre ? { nombreEnPantalla } : {}) }, false)),
        })
        toast.success('Consultorio actualizado', datos.nombre)
      } else {
        // Todo en una peticion: si algo es invalido, no se crea nada.
        await pedir(RUTA_CONSULTORIOS, {
          method: 'POST',
          body: JSON.stringify(cuerpoDeConsultorio({ ...datos, nombreEnPantalla, activo: true }, true)),
        })
        toast.success('Consultorio creado', datos.nombre)
      }
      setAbierto(false)
      await cargar()
    } catch (error) {
      toast.error('No se pudo guardar', mensajeDeError(error))
    } finally {
      setGuardando(false)
    }
  }

  /**
   * Se avisa ANTES de apagarlo, no despues. Desactivar un consultorio lo borra
   * del televisor de la sala de espera, que es por donde el paciente sabe a que
   * puerta entrar; el servidor ademas lo rechaza si hay un turno siendo
   * atendido ahi, pero el resto de las veces el efecto es silencioso y el
   * interruptor no lo deja ver.
   *
   * Con el `ConfirmModal` del sistema, no con el cuadro del navegador: era la
   * unica confirmacion del sistema que se salia del patron, y la del navegador
   * ni se puede leer con el estilo del resto ni respeta el foco de la pantalla.
   */
  async function cambiarEstado(modulo: Modulo, activo: boolean) {
    if (!activo) {
      setADesactivar(modulo)
      return
    }

    await aplicarEstado(modulo, true)
  }

  async function aplicarEstado(modulo: Modulo, activo: boolean) {
    try {
      await pedir(`${RUTA_CONSULTORIOS}/${modulo.id}`, { method: 'PATCH', body: JSON.stringify(cuerpoDeConsultorio({ activo }, false)) })
      setModulos((previos) => previos.map((m) => (m.id === modulo.id ? { ...m, activo } : m)))
      toast.info(activo ? 'Consultorio activado' : 'Consultorio desactivado', modulo.nombre)
    } catch (error) {
      toast.error('No se pudo cambiar el estado', mensajeDeError(error))
    }
  }

  async function confirmarDesactivar() {
    if (!aDesactivar) return

    setDesactivando(true)
    try {
      await aplicarEstado(aDesactivar, false)
      setADesactivar(null)
    } finally {
      setDesactivando(false)
    }
  }

  return (
    <>
      <TarjetasDeResumen
        resumen={resumen}
        iconoTotal={DoorOpen}
        detalles={{ total: 'Consultorios', inactivos: 'No se les asignan turnos' }}
      />

      <Card padded={false} className="mb-5 overflow-hidden rounded-xl">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-4 md:px-5">
          <EtiquetaDeHoy fecha={fecha} />
          <p className="min-w-0 flex-1 basis-60 text-xs leading-5 text-slate-500">
            La columna &laquo;Hoy&raquo; sale de las citas del día, no del interruptor: un consultorio puede
            estar activo y no tener citas hoy.
          </p>
        </div>
        <BarraDeFiltros
          etiqueta="Consultorio"
          placeholder="Consultorio, servicio o médico"
          descripcionBusqueda="Buscar consultorio"
          busqueda={busqueda}
          alBuscar={setBusqueda}
          servicioId={servicioFiltro}
          alElegirServicio={setServicioFiltro}
          servicios={opcionesDelFiltro}
          filtrando={filtrando}
          alLimpiar={limpiarFiltros}
        />
      </Card>

      {sinSala.length > 0 || sinNumero.length > 0 || repetidos.length > 0 ? (
        <div className="mb-5 space-y-3">
          {sinSala.length > 0 ? (
            <FranjaDeAviso
              icono={Armchair}
              cuenta={sinSala.length}
              titulo={sinSala.length === 1 ? '1 consultorio no tiene sala de espera' : `${sinSala.length} consultorios no tienen sala de espera`}
              descripcion="Sus llamados no salen en ningún televisor hasta que le elijas una."
              elementos={sinSala.map((m) => m.nombre)}
              accion={{ texto: sinSala.length === 1 ? 'Elegir su sala' : `Elegir la de ${sinSala[0].nombre}`, onClick: () => abrirEdicion(sinSala[0]) }}
            />
          ) : null}
          {sinNumero.length > 0 ? (
            <FranjaDeAviso
              icono={Hash}
              titulo={sinNumero.length === 1 ? '1 consultorio sale en el televisor solo con su nombre' : `${sinNumero.length} consultorios salen en el televisor solo con su nombre`}
              descripcion="Si así se conocen, no tienes que hacer nada. Si la puerta tiene número, escríbelo para que el paciente la encuentre."
              elementos={sinNumero.map((m) => m.nombre)}
              accion={{ texto: 'Poner números', onClick: () => setAsignandoNumeros(true) }}
            />
          ) : null}
          {repetidos.length > 0 ? (
            <FranjaDeAviso
              icono={Copy}
              cuenta={repetidos.length}
              titulo={repetidos.length === 1 ? 'Hay un número repetido en el mismo servicio' : `Hay ${repetidos.length} números repetidos en el mismo servicio`}
              descripcion="En el televisor se verían dos puertas con el mismo número. Corrige el número de uno; si son la misma puerta escrita de dos formas, desactiva la que no se use."
              elementos={repetidos.map((r) => `N.º ${r.numero}: ${r.nombres.join(' y ')}`)}
              maxElementos={2}
              accion={{ texto: 'Ver el repetido', onClick: () => setBusqueda(repetidos[0].nombres[0]) }}
            />
          ) : null}
        </div>
      ) : null}

      <NumerosQueFaltan
        todos={modulos}
        modulos={sinNumero}
        abierto={asignandoNumeros}
        onClose={() => setAsignandoNumeros(false)}
        onGuardado={() => {
          setAsignandoNumeros(false)
          void cargar()
        }}
      />

      <Card padded={false}>
        <CardHeader>
          <div className="min-w-0">
            <CardTitle>Consultorios ({filtrados.length})</CardTitle>
            <CardDescription>Los puntos donde se llama y se atiende a los pacientes</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={abrirNuevo}>
              <Plus size={17} weight="bold" />
              Nuevo consultorio
            </Button>
          </div>
        </CardHeader>
        <div className="px-6 pt-2">
          <PestanasDeJornada
            idBase="modulos-jornada"
            pestanas={pestanas}
            activa={jornadaActiva}
            alCambiar={setJornadaActiva}
            queSeCuenta={CONSULTORIOS_OCUPADOS}
          />
        </div>
        <PanelDeJornada idBase="modulos-jornada" activa={jornadaActiva}>
          <CardContent padded={false}>
            {cargando ? (
              <TablaSkeleton columnas={COLUMNAS} />
            ) : modulos.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={Gear}
                  title="Sin consultorios"
                  description="Crea los consultorios donde se atiende a los pacientes. Las ventanillas se crean aparte, en el menú Ventanillas."
                />
              </div>
            ) : filtrados.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={MagnifyingGlass}
                  title="Ningún consultorio coincide"
                  description="Prueba con otro nombre, otro servicio o quita algún filtro."
                  action={
                    <Button variant="secondary" onClick={limpiarFiltros}>
                      Limpiar filtros
                    </Button>
                  }
                />
              </div>
            ) : (
              <>
                <Tabla columnas={COLUMNAS}>
                  {pagina.visibles.map(({ modulo, medicos }) => (
                    <tr
                      key={modulo.id}
                      onClick={() => abrirEdicion(modulo)}
                      className="cursor-pointer hover:bg-slate-50"
                    >
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {modulo.nombre}
                        {modulo.nombreEnPantalla ? (
                          <span className="mt-0.5 block text-xs font-normal text-slate-500">En la pantalla: {modulo.nombreEnPantalla}</span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{nombreServicio(modulo.servicioId)}</td>
                      <td className="px-4 py-3">
                        {modulo.sala ? (
                          <>
                            <span className="block font-medium text-slate-700">{modulo.sala.nombre}</span>
                            <span className="block text-xs text-slate-500">{nombreDelPiso(modulo.sala.piso)}</span>
                          </>
                        ) : (
                          <span className={modulo.activo ? 'font-medium text-amber-800' : 'text-slate-400'}>Sin sala</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <CeldaMedicoDeLaJornada
                          medicos={medicos}
                          cargando={ocupantes === null}
                          error={errorDelDia}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <CeldaActividad
                          actividad={actividad[modulo.id]}
                          cargando={ocupantes === null}
                          error={errorDelDia}
                          sinCitas={!llevaCitas(modulo)}
                        />
                      </td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-3">
                          <Interruptor
                            activo={modulo.activo}
                            onChange={(valor) => cambiarEstado(modulo, valor)}
                            etiqueta={`Activar ${modulo.nombre}`}
                          />
                          <Badge tone={modulo.activo ? 'green' : 'slate'}>
                            {modulo.activo ? 'Activo' : 'Inactivo'}
                          </Badge>
                        </div>
                      </td>
                    </tr>
                  ))}
                </Tabla>
                <Paginacion {...pagina} />
              </>
            )}
          </CardContent>
        </PanelDeJornada>
      </Card>

      {abierto ? (
        <ModalDelConsultorio
          key={editando?.id ?? 'nuevo'}
          modulo={editando}
          modulos={modulos}
          servicios={servicios}
          salas={salas}
          alCrearSala={releerSalas}
          guardando={guardando}
          ocupantes={ocupantes}
          errorDeOcupacion={errorDelDia}
          onGuardar={(datos) => void guardar(datos)}
          onClose={() => setAbierto(false)}
        />
      ) : null}

      <ConfirmModal
        open={!!aDesactivar}
        onClose={() => setADesactivar(null)}
        onConfirm={confirmarDesactivar}
        loading={desactivando}
        title={`Desactivar ${aDesactivar?.nombre ?? ''}`}
        description="Deja de aparecer en la pantalla de la sala de espera y no se le podrán asignar turnos. Los médicos asignados aquí no podrán llamar pacientes. Si alguno tiene pacientes en la sala, no se podrá desactivar hasta cerrar su atención. El histórico no se pierde y se puede volver a activar cuando haga falta."
        confirmLabel="Desactivar consultorio"
        danger
      />
    </>
  )
}
