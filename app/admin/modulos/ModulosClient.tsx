'use client'

/**
 * Administracion de modulos: consultorios y ventanillas (seccion 15).
 *
 * Un modulo con servicio es un consultorio de ese servicio; un modulo sin
 * servicio es una ventanilla generica que sirve para cualquier fila compartida.
 *
 * SOLO HOY (nov. 2026), con el mismo diseno que Profesionales: las cuatro
 * cifras arriba y la fecha fija. Lo que se uso en dias anteriores se consulta
 * en Historial (`/admin/historial`).
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Copy, DoorOpen, Gear, Hash, MagnifyingGlass, Plus } from '@phosphor-icons/react/dist/ssr'
import FranjaDeAviso from '@/components/ui/FranjaDeAviso'
import { Paginacion, usePaginacion } from '@/components/ui/Paginacion'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import Modal from '@/components/ui/Modal'
import { PieDeVentana } from '@/components/ui/PasosDeVentana'
import ConfirmModal from '@/components/ui/ConfirmModal'
import EmptyState from '@/components/ui/EmptyState'
import { toast } from '@/components/ui/toast'
import { Campo, Entrada, Interruptor, Seleccion, Tabla, TablaSkeleton } from '@/components/admin/Campos'
import { CeldaActividad, useActividadDelDia } from '@/components/admin/ActividadDelDia'
import { EtiquetaDeHoy } from '@/components/admin/EtiquetaDeHoy'
import { TarjetasDeResumen } from '@/components/admin/TarjetasDeResumen'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { resumirCatalogo } from '@/lib/turnos/resumen-catalogo'
import type { Modulo, Servicio } from '@/lib/turnos/types'
import { ordenarModulos } from '@/lib/turnos/orden-consultorios'
import { RUTA_CONSULTORIOS } from '@/lib/contratos/agenda-y-consultorios'
import { RUTA_SERVICIOS } from '@/lib/contratos/catalogo-de-servicios'
import { cuerpoDeConsultorio, idDelConsultorioCreado, modulosDesdeBackend } from '@/lib/citas/backend'
import { serviciosDesdeBackend } from '@/lib/catalogo-del-medico/backend'
import { RUTA_SALAS } from '@/lib/contratos/salas'
import { idsDePuestos, salasDesdeElBackend, type Sala } from '@/lib/pantallas/salas-del-backend'
import { consultoriosSinNumero, numeroDelFormulario, numeroDelNombre, numerosRepetidos } from '@/lib/turnos/nombre-consultorio'
import { NumerosQueFaltan } from '@/components/admin/NumerosQueFaltan'
import { UnificarConsultorios } from '@/components/admin/UnificarConsultorios'
import { CeldaMedicoDeLaJornada, HoyEnEsteConsultorio, useOcupacionDeHoy } from '@/components/admin/OcupacionDeConsultorios'
import { PanelDeJornada, PestanasDeJornada } from '@/components/ui/PestanasDeJornada'
import { jornadaDeAhora, porCadaJornada, type JornadaDePestana, type RangoDePestana } from '@/lib/turnos/pestanas-de-jornada'
import { consultoriosDeLaJornada, contarOcupados } from '@/lib/turnos/ocupacion-de-consultorios'
import { FILTRO_VACIO, filtrarConsultorios, hayFiltro, opcionesDeServicio } from '@/lib/turnos/filtro-de-consultorios'
import { BarraDeFiltros } from '@/components/admin/BarraDeFiltros'
import { useValorConRetraso } from '@/lib/hooks'

const COLUMNAS = ['Consultorio', 'Servicio', 'Médico en la jornada', 'Hoy', 'Estado']

const CONSULTORIOS_OCUPADOS = { singular: 'consultorio ocupado', plural: 'consultorios ocupados' }

/** `salaId` '' = sin sala (SPEC-43). */
type Formulario = { nombre: string; servicioId: string; numero: string; salaId: string }

const FORMULARIO_VACIO: Formulario = { nombre: '', servicioId: '', numero: '', salaId: '' }

export default function ModulosClient({ jornadas }: { jornadas: readonly RangoDePestana[] }) {
  const [modulos, setModulos] = useState<Modulo[]>([])
  const [servicios, setServicios] = useState<Servicio[]>([])
  // Las salas (SPEC-43), para el campo «Sala»; sin ellas el campo no sale.
  const [salas, setSalas] = useState<Sala[]>([])
  const puestos = useMemo(() => idsDePuestos(salas), [salas])
  const [cargando, setCargando] = useState(true)
  const [abierto, setAbierto] = useState(false)
  const [editando, setEditando] = useState<Modulo | null>(null)
  const [formulario, setFormulario] = useState<Formulario>(FORMULARIO_VACIO)
  const [guardando, setGuardando] = useState(false)
  // Que consultorio esta a punto de apagarse, esperando confirmacion.
  const [aDesactivar, setADesactivar] = useState<Modulo | null>(null)
  const [desactivando, setDesactivando] = useState(false)
  const [asignandoNumeros, setAsignandoNumeros] = useState(false)
  const [unificando, setUnificando] = useState(false)
  const cerrarUnificar = useCallback(() => setUnificando(false), [])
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
  const {
    fecha,
    actividad,
    cargando: cargandoActividad,
    error: errorActividad,
  } = useActividadDelDia('porModulo')

  // Cada pestaña con todos los consultorios y quien los ocupa hoy en esa
  // jornada: el orden del hospital se conserva y los inactivos van al final.
  const [jornadaActiva, setJornadaActiva] = useState<JornadaDePestana>(jornadaDeAhora)
  const ocupacion = useOcupacionDeHoy(fecha)

  const nombreServicio = useCallback(
    (id?: string | null) =>
      id ? (servicios.find((s) => s.id === id)?.nombre ?? 'Servicio eliminado') : 'Ventanilla general',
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
    () => filtrarConsultorios(modulos, filtro, { nombreServicio, ocupantes: ocupacion.ocupantes ?? [] }),
    [modulos, filtro, nombreServicio, ocupacion.ocupantes],
  )

  function limpiarFiltros() {
    setBusqueda(FILTRO_VACIO.texto)
    setServicioFiltro(FILTRO_VACIO.servicioId)
  }

  const porJornada = useMemo(
    () => porCadaJornada((jornada) => consultoriosDeLaJornada(filtrados, ocupacion.ocupantes ?? [], jornada)),
    [filtrados, ocupacion.ocupantes],
  )
  const pestanas = jornadas.map((rango) => ({
    ...rango,
    contador: ocupacion.ocupantes ? contarOcupados(porJornada[rango.jornada]) : null,
  }))
  const pagina = usePaginacion(porJornada[jornadaActiva], [jornadaActiva, filtro])

  const resumen = useMemo(
    () => resumirCatalogo(modulos, (modulo) => Boolean(actividad[modulo.id])),
    [modulos, actividad],
  )

  const cargar = useCallback(async () => {
    try {
      // `all=true`: tambien los inactivos, que es la unica forma de volver a activarlos.
      const [m, s, r] = await Promise.all([
        pedir<unknown>(`${RUTA_CONSULTORIOS}?all=true`),
        pedir<unknown>(`${RUTA_SERVICIOS}?all=true`),
        pedir<unknown>(RUTA_SALAS).catch(() => null),
      ])
      setSalas(r === null ? [] : salasDesdeElBackend(r))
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

  /** El campo «Sala»: hay salas y no es un puesto de admision. */
  const conSala = salas.length > 0 && !(editando && puestos.has(editando.id))

  function abrirNuevo() {
    setEditando(null)
    setFormulario(FORMULARIO_VACIO)
    setAbierto(true)
  }

  function abrirEdicion(modulo: Modulo) {
    setEditando(modulo)
    // Solo el puesto a mano: el leido del nombre va de pista. Asi renombrar
    // CONS 01 -> CONS 02 sin tocar el campo no deja fijo el 1.
    setFormulario({ nombre: modulo.nombre, servicioId: modulo.servicioId ?? '', numero: modulo.numero ? String(modulo.numero) : '', salaId: modulo.salaId ?? '' })
    setAbierto(true)
  }

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault()
    setGuardando(true)

    const leido = numeroDelFormulario(formulario.numero, formulario.nombre)
    if ('error' in leido) {
      toast.error('Revisa el numero', leido.error)
      setGuardando(false)
      return
    }
    const datos = { nombre: formulario.nombre, servicioId: formulario.servicioId || null, numero: leido.numero }
    // La sala va en el PATCH, y solo si cambio (un puesto de admision no la lleva: 400).
    const sala = conSala ? formulario.salaId || null : undefined

    try {
      if (editando) {
        const cambioSala = sala !== undefined && sala !== (editando.salaId ?? null)
        await pedir(`${RUTA_CONSULTORIOS}/${editando.id}`, {
          method: 'PATCH',
          body: JSON.stringify(cuerpoDeConsultorio({ ...datos, ...(cambioSala ? { salaId: sala } : {}) }, false)),
        })
        toast.success('Consultorio actualizado', formulario.nombre)
      } else {
        const creado = await pedir<unknown>(RUTA_CONSULTORIOS, {
          method: 'POST',
          body: JSON.stringify(cuerpoDeConsultorio({ ...datos, activo: true }, true)),
        })
        // El alta no recibe el numero: va aparte, con el id que devolvio.
        const id = idDelConsultorioCreado(creado)
        if ((datos.numero !== null || sala) && id) {
          await pedir(`${RUTA_CONSULTORIOS}/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(cuerpoDeConsultorio({ ...(datos.numero !== null ? { numero: datos.numero } : {}), ...(sala ? { salaId: sala } : {}) }, false)),
          })
        }
        toast.success('Consultorio creado', formulario.nombre)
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
        detalles={{ total: 'Consultorios y ventanillas', inactivos: 'No se les asignan turnos' }}
      />

      <Card padded={false} className="mb-5 overflow-hidden rounded-xl">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-4 md:px-5">
          <EtiquetaDeHoy fecha={fecha} />
          <p className="min-w-0 flex-1 basis-60 text-xs leading-5 text-slate-500">
            Un consultorio puede estar activo en el catalogo y no usarse hoy: la columna
            &laquo;Hoy&raquo; sale de las citas, no del interruptor.
          </p>
        </div>
        <BarraDeFiltros
          etiqueta="Consultorio"
          placeholder="Consultorio, servicio o medico"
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

      {sinNumero.length > 0 || repetidos.length > 0 ? (
        <div className="mb-5 space-y-3">
          {sinNumero.length > 0 ? (
            <FranjaDeAviso
              icono={Hash}
              cuenta={sinNumero.length}
              titulo={sinNumero.length === 1 ? '1 consultorio en uso no tiene número' : `${sinNumero.length} consultorios en uso no tienen número`}
              descripcion="El televisor no puede decirle al paciente a qué puerta ir. Ponle a cada uno el número que tiene en la puerta."
              elementos={sinNumero.map((m) => m.nombre)}
              accion={{ texto: 'Poner números', onClick: () => setAsignandoNumeros(true) }}
            />
          ) : null}
          {repetidos.length > 0 ? (
            <FranjaDeAviso
              icono={Copy}
              cuenta={repetidos.length}
              titulo={repetidos.length === 1 ? 'Hay un número repetido en el mismo servicio' : `Hay ${repetidos.length} números repetidos en el mismo servicio`}
              descripcion="En el televisor se verían dos puertas con el mismo número. Si son la misma puerta escrita de dos formas, únelas."
              elementos={repetidos.map((r) => `N.º ${r.numero}: ${r.nombres.join(' y ')}`)}
              maxElementos={2}
              accion={{ texto: 'Revisar y unir', onClick: () => setUnificando(true) }}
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

      <UnificarConsultorios
        abierto={unificando}
        onClose={cerrarUnificar}
        onUnificado={() => {
          void cargar()
          void ocupacion.recargar()
        }}
      />

      <Card padded={false}>
        <CardHeader>
          <div className="min-w-0">
            <CardTitle>Consultorios y ventanillas ({filtrados.length})</CardTitle>
            <CardDescription>Los puntos donde se llama y se atiende a los pacientes</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setUnificando(true)}>
              Unificar consultorios
            </Button>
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
                  description="Crea los consultorios y ventanillas donde se atiende a los pacientes."
                />
              </div>
            ) : filtrados.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={MagnifyingGlass}
                  title="Ningun consultorio coincide"
                  description="Prueba con otro nombre, otro servicio o quita algun filtro."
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
                      <td className="px-4 py-3 font-semibold text-slate-900">{modulo.nombre}</td>
                      <td className="px-4 py-3 text-slate-600">{nombreServicio(modulo.servicioId)}</td>
                      <td className="px-4 py-3">
                        <CeldaMedicoDeLaJornada
                          medicos={medicos}
                          cargando={ocupacion.ocupantes === null}
                          error={ocupacion.error}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <CeldaActividad
                          actividad={actividad[modulo.id]}
                          cargando={cargandoActividad}
                          error={errorActividad}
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

      <Modal
        open={abierto}
        onClose={() => setAbierto(false)}
        title={editando ? 'Editar consultorio' : 'Nuevo consultorio'}
        description="Es el lugar al que se dirige el paciente: un consultorio o una ventanilla."
      >
        <form onSubmit={guardar} className="space-y-4">
          {editando ? (
            <HoyEnEsteConsultorio modulo={editando} ocupantes={ocupacion.ocupantes} error={ocupacion.error} />
          ) : null}

          <Campo etiqueta="Nombre">
            <Entrada
              value={formulario.nombre}
              onChange={(e) => setFormulario((f) => ({ ...f, nombre: e.target.value }))}
              placeholder="Consultorio 5"
              required
              minLength={3}
            />
          </Campo>

          <Campo
            etiqueta="Número en el televisor"
            // Lo que se OYE no se pone aqui: va en Ajustes > Voz del llamado, por consultorio.
            ayuda={`${
              formulario.numero.trim() || numeroDelNombre(formulario.nombre) !== null
                ? `En el televisor: Consultorio ${formulario.numero.trim() || numeroDelNombre(formulario.nombre)}.`
                : 'Sin número: el paciente no encontrará este consultorio en el televisor.'
            } Lo que dice la voz se cambia en Ajustes > Voz del llamado.`}
          >
            <Entrada
              inputMode="numeric"
              maxLength={3}
              value={formulario.numero}
              onChange={(e) => setFormulario((f) => ({ ...f, numero: e.target.value }))}
              placeholder={numeroDelNombre(formulario.nombre) !== null ? `Leido del nombre: ${numeroDelNombre(formulario.nombre)}` : 'Sin numero en el nombre'}
            />
          </Campo>

          <Campo
            etiqueta="Servicio"
            ayuda="Deja 'Ventanilla general' si sirve para cualquier fila por orden de llegada."
          >
            <Seleccion
              value={formulario.servicioId}
              onChange={(e) => setFormulario((f) => ({ ...f, servicioId: e.target.value }))}
            >
              <option value="">Ventanilla general</option>
              {/*
                Solo servicios ACTIVOS: el catalogo se pide completo para poder
                mostrar el nombre de un servicio apagado en la tabla, pero
                asignarle un consultorio nuevo no tendria sentido. Si el modulo
                que se esta editando ya cuelga de uno apagado, se mantiene en la
                lista para no cambiarselo sin querer al guardar.
              */}
              {servicios
                .filter((servicio) => servicio.activo || servicio.id === formulario.servicioId)
                .map((servicio) => (
                  <option key={servicio.id} value={servicio.id}>
                    {servicio.nombre}
                    {servicio.activo ? '' : ' (inactivo)'}
                  </option>
                ))}
            </Seleccion>
          </Campo>

          {conSala ? (
            <Campo etiqueta="Sala" ayuda="Los televisores que muestran «Los consultorios de su sala» muestran este consultorio.">
              <Seleccion value={formulario.salaId} onChange={(e) => setFormulario((f) => ({ ...f, salaId: e.target.value }))}>
                <option value="">Sin sala</option>
                {salas.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.piso ? `${s.piso} · ${s.nombre}` : s.nombre}
                  </option>
                ))}
              </Seleccion>
            </Campo>
          ) : null}

          <PieDeVentana>
            <Button type="button" variant="secondary" onClick={() => setAbierto(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={guardando}>
              {editando ? 'Guardar cambios' : 'Crear consultorio'}
            </Button>
          </PieDeVentana>
        </form>
      </Modal>

      <ConfirmModal
        open={!!aDesactivar}
        onClose={() => setADesactivar(null)}
        onConfirm={confirmarDesactivar}
        loading={desactivando}
        title={`Desactivar ${aDesactivar?.nombre ?? ''}`}
        description="Deja de aparecer en la pantalla de la sala de espera y no se le podran asignar turnos. Los doctores asignados aqui no podran llamar pacientes: si alguno tiene pacientes hoy, primero asignale otro consultorio en Profesionales. El historico no se pierde y se puede volver a activar cuando haga falta."
        confirmLabel="Desactivar"
        danger
      />
    </>
  )
}
