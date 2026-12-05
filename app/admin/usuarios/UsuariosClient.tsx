'use client'

/**
 * Administracion de usuarios internos (requerimiento seccion 16).
 *
 * No se borran usuarios, se desactivan: el historico de turnos guarda quien
 * llamo cada uno y ese rastro no puede quedar huerfano.
 */

import { useCallback, useEffect, useState } from 'react'
import { CaretLeft, CaretRight, Plus, UsersThree } from '@phosphor-icons/react/dist/ssr'
import { Paginacion, usePaginacion } from '@/components/ui/Paginacion'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import Modal from '@/components/ui/Modal'
import { PasosDeVentana } from '@/components/ui/PasosDeVentana'
import { Casilla } from '@/components/ui/casilla'
import EmptyState from '@/components/ui/EmptyState'
import { toast } from '@/components/ui/toast'
import { Campo, Entrada, Interruptor, Seleccion, Tabla, TablaSkeleton } from '@/components/admin/Campos'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { agruparSecciones, seccionesRepartibles as catalogoSecciones, seccionesDelRol } from '@/lib/permissions/rutas'
import { conNombresPersonalizados, nombreDeSeccion, type NombresSecciones } from '@/lib/permissions/nombres-secciones'
import type { RolUsuario, Usuario } from '@/lib/usuarios/types'

type Formulario = {
  nombre: string
  usuario: string
  rol: RolUsuario
  area: string
  password: string
  /** `null` = acceso a todas las secciones de operador. */
  secciones: string[] | null
  /** Cuenta de demostracion: trabaja sobre el hospital de prueba, nunca sobre los datos reales. */
  esDemostracion: boolean
}

const FORMULARIO_VACIO: Formulario = {
  nombre: '',
  usuario: '',
  rol: 'OPERADOR',
  area: '',
  password: '',
  secciones: null,
  esDemostracion: false,
}

const COLUMNAS = ['Nombre', 'Usuario', 'Rol', 'Acceso', 'Area', 'Creado', 'Estado']

/** Las que se pueden repartir; el nombre a mostrar sale de `nombreDeSeccion`. */
const hrefsRepartibles = new Set(catalogoSecciones.map((seccion) => seccion.href))

/** Cuantas secciones se nombran en la tabla antes de resumir el resto. */
const SECCIONES_VISIBLES = 3

/** Una linea que dice a que queda entrando el funcionario. */
function resumenDeAcceso(formulario: Formulario) {
  if (formulario.rol === 'ADMINISTRADOR') return 'acceso a todo el sistema'
  if (!formulario.secciones) return 'todas las secciones de operador'
  return `${formulario.secciones.length} seccion(es)`
}

/**
 * Si cambio el nombre de entrada, se dice en el aviso.
 *
 * Es el dato que el funcionario necesita para volver a entrar mañana, y quien
 * lo cambio tiene que salir de esta pantalla sabiendo cual quedo.
 */
function avisoDeRenombrado(anterior: Usuario, formulario: Formulario) {
  if (anterior.usuario === formulario.usuario) return ''
  return ` · ahora inicia sesion como "${formulario.usuario}"`
}

/**
 * Que puede usar cada funcionario, en la tabla.
 *
 * FALTABA, Y ESO HACIA PARECER QUE NADIE TENIA PERMISOS RECORTADOS. La lista
 * solo mostraba el rol y la columna "Estado" —que es si la cuenta esta
 * habilitada, no a que entra—, asi que dos operadores con accesos distintos se
 * veian exactamente igual: despues de guardar no habia forma de comprobar que
 * lo elegido se hubiera aplicado, y lo razonable era suponer que no.
 */
function Acceso({ usuario, nombresSecciones }: { usuario: Usuario; nombresSecciones: NombresSecciones }) {
  if (usuario.rol === 'ADMINISTRADOR') {
    return <span className="text-sm font-semibold text-slate-500">Todo el sistema</span>
  }

  if (!usuario.secciones || usuario.secciones.length === 0) {
    return (
      <div className="flex flex-col gap-0.5">
        <Badge tone="slate">Su rol</Badge>
        <span className="text-xs font-semibold text-slate-400">
          las {seccionesDelRol('OPERADOR').length} secciones de operador
        </span>
      </div>
    )
  }

  const nombres = usuario.secciones.map((href) => nombreDeSeccion(href, nombresSecciones))
  const visibles = nombres.slice(0, SECCIONES_VISIBLES)
  const resto = nombres.length - visibles.length

  return (
    // El listado completo va en el `title`: en la tabla no caben seis nombres,
    // pero quien quiera comprobarlos no deberia tener que abrir la ficha.
    <div className="flex flex-col gap-0.5" title={nombres.join(', ')}>
      <Badge tone="blue">{nombres.length} secciones</Badge>
      <span className="text-xs font-semibold text-slate-400">
        {visibles.join(', ')}
        {resto > 0 ? ` y ${resto} mas` : ''}
      </span>
    </div>
  )
}

const etiquetaRol: Record<RolUsuario, string> = {
  ADMINISTRADOR: 'Administrador',
  OPERADOR: 'Operador',
}

function fechaCorta(iso: string) {
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'America/Bogota' }).format(
    new Date(iso),
  )
}

export default function UsuariosClient({
  usuarioActualId,
  esAdministrador,
  seccionesPropias,
  nombresSecciones,
}: {
  usuarioActualId: string
  esAdministrador: boolean
  /** A que alcanza quien esta mirando. Es el tope de lo que puede repartir. */
  seccionesPropias: string[]
  /** Los nombres que el hospital le puso a las secciones en Ajustes. */
  nombresSecciones: NombresSecciones
}) {
  /** Secciones marcables, agrupadas como en el menu y con el nombre que se ve en el. */
  const gruposDePermisos = agruparSecciones(conNombresPersonalizados(catalogoSecciones, nombresSecciones))

  /**
   * Las secciones que este funcionario PUEDE repartir.
   *
   * Un administrador reparte todo. A cualquier otro se le muestran solo las
   * suyas, porque el servidor rechaza lo demas: ofrecerselo era hacerle
   * rellenar la ficha entera para darle un error al guardar.
   */
  // Las llaves de accion solo las reparte el administrador (el servidor
  // rechaza lo demas, ver `revisarLlavesDeAccion`): a otro no se le ofrecen.
  const gruposQuePuedeDar = esAdministrador
    ? gruposDePermisos
    : gruposDePermisos
        .map(({ grupo, items }) => ({
          grupo,
          items: items.filter((item) => !item.esAccion && seccionesPropias.includes(item.href)),
        }))
        .filter(({ items }) => items.length > 0)

  /** Cuantas hay para repartir, que es contra lo que se cuenta lo marcado. */
  const seccionesRepartibles = gruposQuePuedeDar.flatMap(({ items }) => items)

  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const pagina = usePaginacion(usuarios)
  const [cargando, setCargando] = useState(true)
  const [abierto, setAbierto] = useState(false)
  /** Paso visible del modal: 1 cuenta, 2 rol y permisos. */
  const [pasoDelUsuario, setPasoDelUsuario] = useState(1)
  // Ventana cerrada: la proxima abre en "Cuenta". Se ajusta al pintar.
  if (!abierto && pasoDelUsuario !== 1) setPasoDelUsuario(1)
  const [editando, setEditando] = useState<Usuario | null>(null)
  const [formulario, setFormulario] = useState<Formulario>(FORMULARIO_VACIO)
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    try {
      const { usuarios: lista } = await pedir<{ usuarios: Usuario[] }>('/api/usuarios')
      setUsuarios(lista)
    } catch (error) {
      toast.error('No se pudieron cargar los usuarios', mensajeDeError(error))
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  function abrirNuevo() {
    setEditando(null)
    setFormulario(FORMULARIO_VACIO)
    setAbierto(true)
  }

  function abrirEdicion(usuario: Usuario) {
    setEditando(usuario)
    setFormulario({
      nombre: usuario.nombre,
      usuario: usuario.usuario,
      rol: usuario.rol,
      area: usuario.area ?? '',
      password: '',
      // Sin las que ya no se reparten (Ajustes es solo del administrador): una
      // cuenta que la tenia marcada de antes no podria guardarse.
      secciones: usuario.secciones?.filter((href) => hrefsRepartibles.has(href)) ?? null,
      esDemostracion: usuario.esDemostracion ?? false,
    })
    setAbierto(true)
  }

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault()

    if (formulario.rol === 'OPERADOR' && formulario.secciones && formulario.secciones.length === 0) {
      toast.error('Selecciona al menos una seccion', 'El operador necesita acceso a algo para poder trabajar.')
      return
    }

    setGuardando(true)

    try {
      const secciones = formulario.rol === 'OPERADOR' ? formulario.secciones : null

      if (editando) {
        const cuerpo: Record<string, unknown> = {
          nombre: formulario.nombre,
          usuario: formulario.usuario,
          rol: formulario.rol,
          area: formulario.area || null,
          secciones,
          esDemostracion: formulario.esDemostracion,
        }
        // La contrasena solo se envia si el administrador escribio una nueva.
        if (formulario.password) cuerpo.password = formulario.password

        await pedir(`/api/usuarios/${editando.id}`, { method: 'PATCH', body: JSON.stringify(cuerpo) })
        // El aviso dice QUE QUEDO GUARDADO, no solo que se guardo: los permisos
        // son lo que mas se revisa dos veces, y confirmarlos aqui evita tener
        // que volver a abrir la ficha para comprobarlo.
        toast.success(
          'Usuario actualizado',
          `${formulario.nombre} · ${resumenDeAcceso(formulario)}${avisoDeRenombrado(editando, formulario)}`,
        )
      } else {
        await pedir('/api/usuarios', {
          method: 'POST',
          body: JSON.stringify({ ...formulario, area: formulario.area || null, secciones }),
        })
        toast.success(
          'Usuario creado',
          `${formulario.nombre} ya puede iniciar sesion, con ${resumenDeAcceso(formulario)}.`,
        )
      }
      setAbierto(false)
      await cargar()
    } catch (error) {
      toast.error('No se pudo guardar', mensajeDeError(error))
    } finally {
      setGuardando(false)
    }
  }

  async function cambiarEstado(usuario: Usuario, activo: boolean) {
    try {
      await pedir(`/api/usuarios/${usuario.id}`, { method: 'PATCH', body: JSON.stringify({ activo }) })
      setUsuarios((previos) => previos.map((u) => (u.id === usuario.id ? { ...u, activo } : u)))
      toast.info(activo ? 'Usuario activado' : 'Usuario desactivado', usuario.nombre)
    } catch (error) {
      toast.error('No se pudo cambiar el estado', mensajeDeError(error))
    }
  }

  return (
    <>
      <Card padded={false}>
        <CardHeader>
          <div className="min-w-0">
            <CardTitle>Funcionarios ({usuarios.length})</CardTitle>
            <CardDescription>Cuentas del personal, su rol y las secciones a las que entra</CardDescription>
          </div>
          <Button size="sm" onClick={abrirNuevo}>
            <Plus size={17} weight="bold" />
            Nuevo usuario
          </Button>
        </CardHeader>
        <CardContent padded={false}>
          {cargando ? (
            <TablaSkeleton columnas={COLUMNAS} filas={4} />
          ) : usuarios.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={UsersThree} title="Sin usuarios" description="Crea las cuentas de los funcionarios." />
            </div>
          ) : (
            <>
              <Tabla columnas={COLUMNAS}>
                {pagina.visibles.map((usuario) => {
                  const esYo = usuario.id === usuarioActualId
                  return (
                    <tr
                      key={usuario.id}
                      onClick={() => abrirEdicion(usuario)}
                      className="cursor-pointer hover:bg-slate-50"
                    >
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {usuario.nombre}
                        {esYo ? <span className="ml-2 text-xs font-bold text-slate-400">(tu cuenta)</span> : null}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-700">{usuario.usuario}</td>
                      <td className="px-4 py-3">
                        <Badge tone={usuario.rol === 'ADMINISTRADOR' ? 'blue' : 'slate'}>
                          {etiquetaRol[usuario.rol]}
                        </Badge>
                        {usuario.esDemostracion ? (
                          <Badge tone="amber" className="ml-2">
                            Demostracion
                          </Badge>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <Acceso usuario={usuario} nombresSecciones={nombresSecciones} />
                      </td>
                      <td className="px-4 py-3 text-slate-600">{usuario.area ?? '—'}</td>
                      <td className="px-4 py-3 text-slate-500">{fechaCorta(usuario.fechaCreacion)}</td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-3">
                          <Interruptor
                            activo={usuario.activo}
                            onChange={(valor) => cambiarEstado(usuario, valor)}
                            etiqueta={`Activar ${usuario.nombre}`}
                            disabled={esYo}
                          />
                          <Badge tone={usuario.activo ? 'green' : 'slate'}>
                            {usuario.activo ? 'Activo' : 'Inactivo'}
                          </Badge>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </Tabla>
              <Paginacion {...pagina} />
            </>
          )}
        </CardContent>
      </Card>

      <Modal
        open={abierto}
        onClose={() => setAbierto(false)}
        size="xl"
        title={editando ? 'Editar usuario' : 'Nuevo usuario'}
        description="Los funcionarios entran con usuario y contrasena."
        footer={
          // Spec §6: atras/cancelar a la izquierda; siguiente y guardar a la derecha.
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            {pasoDelUsuario > 1 ? (
              <Button type="button" variant="secondary" onClick={() => setPasoDelUsuario(1)}>
                <CaretLeft size={16} weight="bold" aria-hidden="true" />
                Atras
              </Button>
            ) : (
              <Button type="button" variant="secondary" onClick={() => setAbierto(false)}>
                Cancelar
              </Button>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {pasoDelUsuario === 1 ? (
                <Button type="button" variant="ghost" onClick={() => setPasoDelUsuario(2)}>
                  Siguiente
                  <CaretRight size={16} weight="bold" aria-hidden="true" />
                </Button>
              ) : null}
              <Button type="submit" form="formulario-usuario" loading={guardando}>
                {editando ? 'Guardar cambios' : 'Crear usuario'}
              </Button>
            </div>
          </div>
        }
      >
        <form
          id="formulario-usuario"
          onSubmit={guardar}
          // Todo lo obligatorio esta en "Cuenta": si falta algo, se vuelve ahi.
          onInvalidCapture={() => setPasoDelUsuario(1)}
          className="space-y-5"
        >
          <PasosDeVentana pasos={['Cuenta', 'Rol y permisos']} actual={pasoDelUsuario} alElegir={setPasoDelUsuario} />

          <div hidden={pasoDelUsuario !== 1} className="space-y-4">
          <Campo etiqueta="Nombre completo">
            <Entrada
              value={formulario.nombre}
              onChange={(e) => setFormulario((f) => ({ ...f, nombre: e.target.value }))}
              placeholder="Maria Fernanda Gomez"
              required
              minLength={3}
            />
          </Campo>

          <div className="grid gap-4 sm:grid-cols-2">
            {/*
              EL NOMBRE DE ENTRADA SE PUEDE CAMBIAR, y la ayuda lo dice.
              Cambiarlo edita la cuenta, no la reemplaza: el historico de turnos
              y el registro de actividad siguen colgando de la misma cuenta, y
              el cambio queda apuntado con el nombre anterior y el nuevo. Sin
              esa aclaracion, lo que se hacia era crear una cuenta nueva y
              desactivar la vieja, que es justo lo que deja el rastro partido.
            */}
            <Campo
              etiqueta="Usuario"
              ayuda={
                editando
                  ? 'Con este nombre inicia sesion. Si lo cambias, la cuenta y su historico siguen siendo los mismos.'
                  : undefined
              }
            >
              <Entrada
                value={formulario.usuario}
                onChange={(e) => setFormulario((f) => ({ ...f, usuario: e.target.value.toLowerCase() }))}
                placeholder="mgomez"
                autoCapitalize="none"
                required
                minLength={3}
              />
            </Campo>

            <Campo etiqueta="Area" ayuda="Opcional. Por ejemplo: Facturacion, SIAU, Sistemas.">
              <Entrada
                value={formulario.area}
                onChange={(e) => setFormulario((f) => ({ ...f, area: e.target.value }))}
                placeholder="Facturacion"
              />
            </Campo>
          </div>

          <Campo
            etiqueta={editando ? 'Nueva contrasena' : 'Contrasena'}
            ayuda={
              editando
                ? 'Dejala vacia para no cambiarla. Cada funcionario puede cambiar la suya desde "Mi cuenta", sin que nadie mas la conozca.'
                : 'Minimo 8 caracteres.'
            }
          >
            <Entrada
              type="password"
              value={formulario.password}
              onChange={(e) => setFormulario((f) => ({ ...f, password: e.target.value }))}
              autoComplete="new-password"
              required={!editando}
              minLength={editando && !formulario.password ? undefined : 8}
            />
          </Campo>
          </div>

          <div hidden={pasoDelUsuario !== 2} className="space-y-4">
          <Campo etiqueta="Rol">
            <Seleccion
              value={formulario.rol}
              onChange={(e) => setFormulario((f) => ({ ...f, rol: e.target.value as RolUsuario }))}
              disabled={editando?.id === usuarioActualId}
            >
              <option value="OPERADOR">Operador</option>
              <option value="ADMINISTRADOR">Administrador</option>
            </Seleccion>
          </Campo>

          {/*
            LA CUENTA DE DEMOSTRACION ve el sistema entero, pero sobre un
            hospital de prueba en memoria: sus doctores, pacientes y turnos son
            inventados, y sus llamados no llegan a los televisores de las salas.
            Es la que se usa para mostrar el sistema y la simulacion de carga.
          */}
          <div className="flex items-start justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/50 p-3.5">
            <div>
              <p className="text-sm font-medium text-slate-900">Cuenta de demostracion</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Trabaja sobre un hospital de prueba con datos inventados, nunca sobre los datos reales. Sirve para
                mostrar el sistema y la simulacion de carga.
              </p>
            </div>
            <Interruptor
              activo={formulario.esDemostracion}
              onChange={(valor) => setFormulario((f) => ({ ...f, esDemostracion: valor }))}
              etiqueta="Cuenta de demostracion"
              disabled={editando?.id === usuarioActualId}
            />
          </div>

          {formulario.rol === 'OPERADOR' ? (
            <div className="rounded-lg border border-slate-200 p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">Secciones que puede usar</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Deja el interruptor encendido para darle solo las secciones de operador, o apagalo para
                    elegir a mano, incluidas las de administracion.
                  </p>
                </div>
                <Interruptor
                  activo={formulario.secciones === null}
                  onChange={(valor) =>
                    setFormulario((f) => ({
                      ...f,
                      // Al pasar a manual, se parte de las secciones propias de
                      // su rol: quitarle todo de golpe seria un mal comienzo.
                      // Pero solo las que quien edita puede repartir, o el
                      // formulario arrancaria ya con algo que el servidor va a
                      // rechazar al guardar.
                      secciones: valor
                        ? null
                        : seccionesDelRol('OPERADOR')
                            .map((s) => s.href)
                            .filter((href) => esAdministrador || seccionesPropias.includes(href)),
                    }))
                  }
                  etiqueta="Secciones de operador por defecto"
                />
              </div>

              {formulario.secciones === null ? (
                <p className="mt-3 text-sm font-medium text-brand-700">
                  Acceso a todas las secciones de operador.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {/*
                    LO ELEGIDO, ARRIBA Y EN UNA LINEA. Con trece casillas
                    repartidas en varios grupos, saber que quedo marcado obliga
                    a recorrer la lista entera, y al volver a abrir la ficha
                    para comprobar que se guardo pasa lo mismo. Aqui se lee de
                    un vistazo, antes de guardar y despues.
                  */}
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                    <p className="text-xs font-medium text-slate-900">
                      {formulario.secciones.length} de {seccionesRepartibles.length} secciones marcadas
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-slate-500">
                      {formulario.secciones.length === 0
                        ? 'Marca al menos una: sin ninguna, el funcionario entra y no tiene a donde ir.'
                        : formulario.secciones
                            .map((href) => nombreDeSeccion(href, nombresSecciones))
                            .join(' · ')}
                    </p>
                  </div>

                  {gruposQuePuedeDar.map(({ grupo, items }) => (
                    <div key={grupo}>
                      <p className="mb-1.5 text-xs font-medium text-slate-500">
                        {grupo}
                        {items[0].rol === 'ADMINISTRADOR' && !items[0].esAccion ? ' · del administrador' : ''}
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {items.map((item) => {
                          const marcado = formulario.secciones?.includes(item.href) ?? false
                          return (
                            <label
                              key={item.href}
                              className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 has-[:checked]:border-brand-300 has-[:checked]:bg-brand-50/60"
                            >
                              <Casilla
                                checked={marcado}
                                onChange={(e) =>
                                  setFormulario((f) => {
                                    const actuales = f.secciones ?? []
                                    // Se rehace en el ORDEN DEL CATALOGO, no en
                                    // el orden en que se fue marcando: asi el
                                    // resumen y la tabla nombran las secciones
                                    // como estan en el menu, y no en un orden
                                    // que depende de por donde empezo cada
                                    // administrador.
                                    const siguientes = catalogoSecciones
                                      .map((seccion) => seccion.href)
                                      .filter((href) =>
                                        href === item.href
                                          ? e.target.checked
                                          : actuales.includes(href),
                                      )
                                    return { ...f, secciones: siguientes }
                                  })
                                }
                              />
                              <span>
                                {item.label}
                                {item.descripcion ? (
                                  <span className="block text-xs font-normal text-slate-500">{item.descripcion}</span>
                                ) : null}
                              </span>
                            </label>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          </div>
        </form>
      </Modal>
    </>
  )
}
