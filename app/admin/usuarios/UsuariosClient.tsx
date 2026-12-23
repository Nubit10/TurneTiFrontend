'use client'

/**
 * Administracion de usuarios internos (requerimiento seccion 16), contra
 * `/api/users` del Backend (SPEC-39).
 *
 * Roles: Administrador, Admisionista (antes Operador) y Portero. El rol se
 * elige con tarjetas grandes. Al portero se le dice a que admisiones puede mandar
 * y a la admisionista su ventanilla, o que la elija al entrar (SPEC-53). Ella tiene dos interruptores claros
 * ("Tambien registra personas" y "Puede llamar en cualquier orden") y el
 * resto de sus secciones plegado en "Opciones avanzadas". El portero no tiene
 * secciones: solo registra personas.
 *
 * No se borran usuarios, se desactivan: el historico de turnos guarda quien
 * llamo cada uno y ese rastro no puede quedar huerfano.
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { CaretLeft, CaretRight, Key, MapPin, Plus, SignIn, UsersThree } from '@phosphor-icons/react/dist/ssr'
import { Paginacion, usePaginacion } from '@/components/ui/Paginacion'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import Modal from '@/components/ui/Modal'
import { PasosDeVentana } from '@/components/ui/PasosDeVentana'
import EmptyState from '@/components/ui/EmptyState'
import { toast } from '@/components/ui/toast'
import { Campo, Entrada, Interruptor, Tabla, TablaSkeleton } from '@/components/admin/Campos'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import {
  ACCION_ADMISIONES_EN_CUALQUIER_ORDEN,
  SECCION_REGISTRAR_PERSONA,
  agruparSecciones,
  seccionesRepartibles as catalogoSecciones,
  seccionesDelRol,
} from '@/lib/permissions/rutas'
import { conNombresPersonalizados, nombreDeSeccion, type NombresSecciones } from '@/lib/permissions/nombres-secciones'
import { RUTA_ROLES_DE_USUARIO, RUTA_USUARIOS, rutaDelUsuario } from '@/lib/contratos/admisiones'
import { RUTA_SALAS } from '@/lib/contratos/salas'
import { salasDesdeElBackend, type Sala } from '@/lib/pantallas/salas-del-backend'
import {
  ROLES_DE_RESPALDO,
  cuerpoDeUsuario,
  motivoDeRegistrar,
  porterosActivos,
  rolesDesdeBackend,
  type RolDisponible,
} from '@/lib/usuarios/backend'
import type { RolDelNegocioLocal, RolUsuario, Usuario } from '@/lib/usuarios/types'
import { consultoriosParaEnviar, type CatalogoDeTelevisores } from '@/app/admin/pantallas/useSalas'
import { pedirConsultorios, pedirServicios } from '@/lib/api/catalogos-del-backend'
import { pedirUsuarios } from '@/lib/api/usuarios-del-backend'
import { ConsultoriosParaEnviar, AdmisionesDelPortero, QueHaceLaAdmisionista, TarjetasDeRol, VentanillaDeLaAdmisionista } from './PiezasDeLaFicha'
import type { FuenteDeIngreso } from '@/lib/contratos/inicio-de-sesion-externo'
import { nombreDelSistema } from '@/lib/integraciones/inicio-de-sesion'
import { useProveedorDeIngreso } from '@/app/admin/integraciones/useInicioDeSesionExterno'
import { cn } from '@/lib/ui'

type Formulario = {
  nombre: string
  usuario: string
  rol: RolDelNegocioLocal
  area: string
  password: string
  /** Rutas del menu de la admisionista; `null` = las de su rol. */
  secciones: string[] | null
  /** Portero: a que admisiones manda; null = a todas. */
  admisionIds: string[] | null
  /** Admisionista: su ventanilla fija, o que la elija al entrar. */
  ventanillaFija: boolean
  ventanillaId: string | null
  /** Si la elige al entrar, de que admision; null = de cualquiera. */
  salaId: string | null
  /** SPEC-47: consultorios a los que envia la admisionista. */
  consultorioIds: string[]
  /** SPEC-44: contrasena de DigiTurno o usuario del sistema del negocio. */
  entraCon: FuenteDeIngreso
  /** Su usuario alla; vacio = el mismo de DigiTurno. */
  usuarioExterno: string
}

const FORMULARIO_VACIO: Formulario = {
  nombre: '',
  usuario: '',
  rol: 'ADMISIONISTA',
  area: '',
  password: '',
  secciones: null,
  admisionIds: null,
  ventanillaFija: true,
  ventanillaId: null,
  salaId: null,
  consultorioIds: [],
  entraCon: 'LOCAL',
  usuarioExterno: '',
}

const COLUMNAS = ['Nombre', 'Usuario', 'Rol', 'Dónde', 'Acceso', 'Creado', 'Estado']

/** Las que se pueden repartir; el nombre a mostrar sale de `nombreDeSeccion`. */
const hrefsRepartibles = new Set(catalogoSecciones.map((seccion) => seccion.href))

/** Las que van en interruptores propios y no en "Opciones avanzadas". */
const CON_INTERRUPTOR = new Set([SECCION_REGISTRAR_PERSONA, ACCION_ADMISIONES_EN_CUALQUIER_ORDEN])

/** Cuantas secciones se nombran en la tabla antes de resumir el resto. */
const SECCIONES_VISIBLES = 3

function resumenDeAcceso(formulario: Formulario) {
  if (formulario.rol === 'ADMINISTRADOR') return 'acceso a todo el sistema'
  if (formulario.rol === 'PORTERO') return 'solo registra personas'
  if (!formulario.secciones) return 'las secciones de admisionista'
  return `${formulario.secciones.length} sección(es)`
}

/** Si cambio el nombre de entrada, se dice en el aviso: es lo que necesita para volver a entrar. */
function avisoDeRenombrado(anterior: Usuario, formulario: Formulario) {
  if (anterior.usuario === formulario.usuario) return ''
  return ` · ahora inicia sesión como "${formulario.usuario}"`
}

/** Que puede usar cada funcionario, en la tabla. */
function Acceso({ usuario, nombresSecciones }: { usuario: Usuario; nombresSecciones: NombresSecciones }) {
  if (usuario.rol === 'ADMINISTRADOR') return <span className="text-sm font-semibold text-slate-500">Todo el sistema</span>
  if (usuario.rol === 'PORTERO') return <span className="text-sm font-semibold text-slate-500">Registra personas</span>

  if (!usuario.secciones || usuario.secciones.length === 0) {
    return (
      <div className="flex flex-col gap-0.5">
        <Badge tone="slate">Su rol</Badge>
        <span className="text-xs font-semibold text-slate-400">las {seccionesDelRol('ADMISIONISTA').length} secciones de admisionista</span>
      </div>
    )
  }

  const nombres = usuario.secciones.map((href) => nombreDeSeccion(href, nombresSecciones))
  const visibles = nombres.slice(0, SECCIONES_VISIBLES)
  const resto = nombres.length - visibles.length
  return (
    <div className="flex flex-col gap-0.5" title={nombres.join(', ')}>
      <Badge tone="blue">{nombres.length} secciones</Badge>
      <span className="text-xs font-semibold text-slate-400">
        {visibles.join(', ')}
        {resto > 0 ? ` y ${resto} más` : ''}
      </span>
    </div>
  )
}

/** Donde trabaja, en la tabla: la ventanilla de la admisionista o las admisiones del portero. */
function dondeTrabaja(usuario: Usuario): string {
  if (usuario.rol === 'PORTERO') return usuario.admisiones?.length ? usuario.admisiones.map((s) => s.nombre).join(', ') : 'Todas las admisiones'
  if (usuario.ventanilla) return [usuario.ventanilla.nombre, usuario.sala?.nombre].filter(Boolean).join(' · ')
  return usuario.sala ? `Elige ventanilla en ${usuario.sala.nombre}` : 'Elige ventanilla al entrar'
}

function fechaCorta(iso: string) {
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return '—'
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'America/Bogota' }).format(fecha)
}

/** Las secciones por defecto de una admisionista nueva, segun el Backend o el catalogo. */
function seccionesIniciales(roles: readonly RolDisponible[], conRegistrar: boolean): string[] {
  const delBackend = roles.find((r) => r.rol === 'ADMISIONISTA')?.seccionesPorDefecto ?? []
  const base = delBackend.length > 0 ? delBackend : seccionesDelRol('ADMISIONISTA').map((s) => s.href)
  const sinInterruptores = base.filter((href) => !CON_INTERRUPTOR.has(href))
  return conRegistrar ? [...sinInterruptores, SECCION_REGISTRAR_PERSONA] : sinInterruptores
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
  /** Las secciones que este funcionario PUEDE repartir (el administrador, todas). */
  const gruposQuePuedeDar = useMemo(() => {
    const grupos = agruparSecciones(conNombresPersonalizados(catalogoSecciones, nombresSecciones))
    return esAdministrador
      ? grupos
      : grupos
          .map(({ grupo, items }) => ({ grupo, items: items.filter((item) => !item.esAccion && seccionesPropias.includes(item.href)) }))
          .filter(({ items }) => items.length > 0)
  }, [esAdministrador, nombresSecciones, seccionesPropias])

  const avanzadas = useMemo(
    () =>
      gruposQuePuedeDar
        .map(({ grupo, items }) => ({ grupo, items: items.filter((s) => !CON_INTERRUPTOR.has(s.href)) }))
        .filter(({ items }) => items.length > 0),
    [gruposQuePuedeDar],
  )

  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const pagina = usePaginacion(usuarios)
  const [cargando, setCargando] = useState(true)
  const [roles, setRoles] = useState<RolDisponible[]>([...ROLES_DE_RESPALDO])
  const [salas, setSalas] = useState<Sala[] | null>(null)
  const [errorSalas, setErrorSalas] = useState<string | null>(null)
  const [abierto, setAbierto] = useState(false)
  /** Paso visible: 1 rol y cuenta, 2 sala y permisos, 3 consultorios a los que envia. */
  const [paso, setPaso] = useState(1)
  if (!abierto && paso !== 1) setPaso(1)
  const [editando, setEditando] = useState<Usuario | null>(null)
  const [formulario, setFormulario] = useState<Formulario>(FORMULARIO_VACIO)
  const [guardando, setGuardando] = useState(false)
  const [catalogo, setCatalogo] = useState<CatalogoDeTelevisores | null>(null)
  const [errorCatalogo, setErrorCatalogo] = useState<string | null>(null)
  // SPEC-44: `null` = el negocio no configuró el inicio de sesión con su sistema;
  // `false` = no se pudo leer (quien mira no tiene Integraciones): se deja elegir.
  const proveedor = useProveedorDeIngreso()
  /** Se intento guardar sin elegirla: se dice tambien junto a las ventanillas. */
  const [faltaVentanilla, setFaltaVentanilla] = useState(false)
  const sistema = nombreDelSistema(proveedor || null)

  const porteros = porterosActivos(usuarios)
  const rolActual = roles.find((r) => r.rol === formulario.rol)
  /** Sin las salas a la vista no se cambia donde trabaja nadie. */
  const salasListas = salas !== null && !errorSalas
  /** Solo si el Backend lo dice (`usesReferralOffices`, SPEC-47). */
  const enviaAConsultorios = formulario.rol === 'ADMISIONISTA' && rolActual?.enviaAConsultorios === true
  const pasos = [
    'Rol y cuenta',
    formulario.rol === 'PORTERO' ? 'Admisiones' : 'Ventanilla y permisos',
    ...(enviaAConsultorios ? ['Consultorios'] : []),
  ]
  const destinos = useMemo(() => (catalogo ? consultoriosParaEnviar(catalogo, salas ?? []) : null), [catalogo, salas])

  const cargar = useCallback(async () => {
    try {
      setUsuarios(await pedirUsuarios())
    } catch (error) {
      toast.error('No se pudieron cargar los usuarios', mensajeDeError(error))
    } finally {
      setCargando(false)
    }
  }, [])

  const cargarSalas = useCallback(async () => {
    try {
      setSalas(salasDesdeElBackend(await pedir<unknown>(RUTA_SALAS)))
      setErrorSalas(null)
    } catch (e) {
      setSalas([])
      setErrorSalas(`No se pudieron cargar las admisiones: ${mensajeDeError(e) ?? 'sin respuesta del servidor'}.`)
    }
  }, [])

  useEffect(() => {
    void cargar()
    void cargarSalas()
    pedir<unknown>(RUTA_ROLES_DE_USUARIO)
      .then((r) => {
        const leidos = rolesDesdeBackend(r)
        if (leidos.length > 0) setRoles(leidos)
      })
      .catch(() => {
        // Sin la lista del Backend quedan los tres roles de respaldo.
      })
    Promise.all([pedirServicios({ todos: true }), pedirConsultorios({ todos: true })])
      .then(([servicios, consultorios]) => setCatalogo({ servicios, consultorios }))
      .catch((e) => setErrorCatalogo(`No se pudieron cargar los consultorios: ${mensajeDeError(e) ?? 'sin respuesta del servidor'}.`))
  }, [cargar, cargarSalas])

  function abrirNuevo() {
    setEditando(null)
    setFaltaVentanilla(false)
    // Con una ventanilla libre, lo de siempre es darsela; si no hay, la elige al entrar.
    const hayLibre = (salas ?? []).some((s) => s.puestos.some((p) => p.activo && !p.asignadaA))
    setFormulario({ ...FORMULARIO_VACIO, ventanillaFija: hayLibre, secciones: seccionesIniciales(roles, porteros === 0) })
    setAbierto(true)
  }

  function abrirEdicion(usuario: Usuario) {
    setEditando(usuario)
    setFaltaVentanilla(false)
    setFormulario({
      nombre: usuario.nombre,
      usuario: usuario.usuario,
      rol: usuario.rol,
      area: usuario.area ?? '',
      password: '',
      secciones: usuario.secciones?.filter((href) => hrefsRepartibles.has(href)) ?? null,
      admisionIds: usuario.admisiones?.length ? usuario.admisiones.map((s) => s.id) : null,
      ventanillaFija: Boolean(usuario.ventanilla),
      ventanillaId: usuario.ventanilla?.id ?? null,
      salaId: usuario.rol === 'ADMISIONISTA' ? (usuario.sala?.id ?? null) : null,
      consultorioIds: usuario.consultoriosQueEnvia?.map((c) => c.id) ?? [],
      entraCon: usuario.entraCon ?? 'LOCAL',
      usuarioExterno: usuario.usuarioExterno ?? '',
    })
    setAbierto(true)
  }

  function elegirRol(rol: RolDelNegocioLocal) {
    setFormulario((f) => {
      if (f.rol === rol) return f
      // Al pasar a Admisionista se parte de sus secciones de siempre.
      const secciones = rol === 'ADMISIONISTA' ? (f.secciones ?? seccionesIniciales(roles, porteros === 0)) : f.secciones
      return { ...f, rol, secciones }
    })
  }

  /** Lo que se guarda: si el catalogo cargo, sin los que ya no se pueden usar; sin el campo, no se manda. */
  function consultoriosPorGuardar(): string[] | undefined {
    if (!enviaAConsultorios) return undefined
    return destinos ? formulario.consultorioIds.filter((id) => destinos.some((d) => d.id === id)) : formulario.consultorioIds
  }

  /** Marca o desmarca una seccion de la admisionista, en el orden del catalogo. */
  function marcar(href: string, marcada: boolean) {
    setFormulario((f) => {
      const actuales = f.secciones ?? seccionesDelRol('ADMISIONISTA').map((s) => s.href)
      const siguientes = catalogoSecciones.map((s) => s.href).filter((h) => (h === href ? marcada : actuales.includes(h)))
      return { ...f, secciones: siguientes }
    })
  }

  const marcadas = formulario.secciones ?? seccionesDelRol('ADMISIONISTA').map((s) => s.href)

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault()
    if (formulario.rol === 'ADMISIONISTA' && marcadas.filter((h) => h !== ACCION_ADMISIONES_EN_CUALQUIER_ORDEN).length === 0) {
      setPaso(2)
      toast.error('Marca al menos una sección', 'Sin ninguna, la admisionista entra y no tiene a dónde ir.')
      return
    }
    if (salasListas && formulario.rol === 'ADMISIONISTA' && formulario.ventanillaFija && !formulario.ventanillaId) {
      setPaso(2)
      setFaltaVentanilla(true)
      toast.error('Elige su ventanilla', 'O marca «La elige cada vez que entra».')
      return
    }
    if (salasListas && formulario.rol === 'PORTERO' && formulario.admisionIds?.length === 0) {
      setPaso(2)
      toast.error('Marca al menos una admisión', 'O elige «A todas».')
      return
    }
    setGuardando(true)
    try {
      const cuerpo = cuerpoDeUsuario(
        {
          ...formulario,
          secciones: formulario.rol === 'ADMISIONISTA' ? marcadas : null,
          consultorioIds: consultoriosPorGuardar(),
          // Sin las salas a la vista no se manda nada: queda como estaba.
          admisionIds: salasListas ? (formulario.admisionIds ?? []) : undefined,
          ventanillaId: !salasListas ? undefined : formulario.ventanillaFija ? formulario.ventanillaId : null,
        },
        !editando,
      )
      if (editando) {
        await pedir(rutaDelUsuario(editando.id), { method: 'PATCH', body: JSON.stringify(cuerpo) })
        toast.success('Usuario actualizado', `${formulario.nombre} · ${resumenDeAcceso(formulario)}${avisoDeRenombrado(editando, formulario)}`)
      } else {
        await pedir(RUTA_USUARIOS, { method: 'POST', body: JSON.stringify(cuerpo) })
        toast.success('Usuario creado', `${formulario.nombre} ya puede iniciar sesión, con ${resumenDeAcceso(formulario)}.`)
      }
      setAbierto(false)
      await Promise.all([cargar(), cargarSalas()])
    } catch (error) {
      // La ficha queda abierta con todo lo escrito: solo se dice que fallo.
      toast.error('No se pudo guardar', mensajeDeError(error))
    } finally {
      setGuardando(false)
    }
  }

  async function cambiarEstado(usuario: Usuario, activo: boolean) {
    try {
      await pedir(rutaDelUsuario(usuario.id), { method: 'PATCH', body: JSON.stringify({ isActive: activo }) })
      setUsuarios((previos) => previos.map((u) => (u.id === usuario.id ? { ...u, activo } : u)))
      toast.info(activo ? 'Usuario activado' : 'Usuario desactivado', usuario.nombre)
    } catch (error) {
      toast.error('No se pudo cambiar el estado', mensajeDeError(error))
    }
  }

  const esYoEditando = editando?.id === usuarioActualId
  /** Al crear, o al pasar de EXTERNAL a LOCAL, la contraseña es obligatoria. */
  const pideContrasena = formulario.entraCon === 'LOCAL' && (!editando || editando.entraCon === 'EXTERNAL')
  const etiquetaDe = (rol: RolUsuario) => roles.find((r) => r.rol === rol)?.etiqueta ?? rol

  return (
    <>
      <Card padded={false}>
        <CardHeader>
          <div className="min-w-0">
            <CardTitle>Funcionarios ({usuarios.length})</CardTitle>
            <CardDescription>Cuentas del personal, su rol, dónde trabajan y las secciones a las que entra</CardDescription>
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
                    <tr key={usuario.id} onClick={() => abrirEdicion(usuario)} className="cursor-pointer hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {usuario.nombre}
                        {esYo ? <span className="ml-2 text-xs font-bold text-slate-400">(tu cuenta)</span> : null}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-700">
                        {usuario.usuario}
                        {usuario.entraCon === 'EXTERNAL' ? (
                          <span className="mt-1 flex w-fit items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">
                            <SignIn size={12} weight="bold" aria-hidden="true" />
                            Entra con {sistema}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={usuario.rol === 'ADMINISTRADOR' ? 'blue' : usuario.rol === 'PORTERO' ? 'amber' : 'slate'}>{etiquetaDe(usuario.rol)}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        {usuario.rol === 'ADMINISTRADOR' ? (
                          <span className="text-slate-400">—</span>
                        ) : usuario.ventanilla || usuario.admisiones?.length ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                            <MapPin size={13} weight="fill" className="shrink-0 text-brand-600" aria-hidden="true" />
                            {dondeTrabaja(usuario)}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">{dondeTrabaja(usuario)}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Acceso usuario={usuario} nombresSecciones={nombresSecciones} />
                      </td>
                      <td className="px-4 py-3 text-slate-500">{fechaCorta(usuario.fechaCreacion)}</td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-3">
                          <Interruptor activo={usuario.activo} onChange={(valor) => cambiarEstado(usuario, valor)} etiqueta={`Activar ${usuario.nombre}`} disabled={esYo} />
                          <Badge tone={usuario.activo ? 'green' : 'slate'}>{usuario.activo ? 'Activo' : 'Inactivo'}</Badge>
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
        description="Los funcionarios entran con usuario y contraseña de Turnetix o con los de su sistema."
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            {paso > 1 ? (
              <Button type="button" variant="secondary" onClick={() => setPaso(paso - 1)}>
                <CaretLeft size={16} weight="bold" aria-hidden="true" />
                Atrás
              </Button>
            ) : (
              <Button type="button" variant="secondary" onClick={() => setAbierto(false)}>
                Cancelar
              </Button>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {paso < pasos.length && formulario.rol !== 'ADMINISTRADOR' ? (
                <Button type="button" variant="ghost" onClick={() => setPaso(paso + 1)}>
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
        <form id="formulario-usuario" onSubmit={guardar} onInvalidCapture={() => setPaso(1)} className="space-y-5">
          {formulario.rol !== 'ADMINISTRADOR' ? (
            <PasosDeVentana pasos={pasos} actual={paso} alElegir={setPaso} />
          ) : null}

          <div hidden={paso !== 1} className="space-y-5">
            <TarjetasDeRol roles={roles} elegido={formulario.rol} onElegir={elegirRol} bloqueado={esYoEditando} />

            <Campo etiqueta="Nombre completo">
              <Entrada
                value={formulario.nombre}
                onChange={(e) => setFormulario((f) => ({ ...f, nombre: e.target.value }))}
                placeholder="María Fernanda Gómez"
                required
                minLength={3}
              />
            </Campo>

            <div className="grid gap-4 sm:grid-cols-2">
              <Campo
                etiqueta="Usuario"
                ayuda={editando ? 'Con este nombre inicia sesión. Si lo cambias, la cuenta y su histórico siguen siendo los mismos.' : undefined}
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
              {formulario.rol !== 'PORTERO' ? (
                <Campo etiqueta="Área" ayuda="Opcional. Por ejemplo: Facturación, SIAU, Sistemas.">
                  <Entrada value={formulario.area} onChange={(e) => setFormulario((f) => ({ ...f, area: e.target.value }))} placeholder="Facturación" />
                </Campo>
              ) : null}
            </div>

            <ComoEntra
              entraCon={formulario.entraCon}
              sistema={sistema}
              sinProveedor={proveedor === null}
              alElegir={(entraCon) => setFormulario((f) => ({ ...f, entraCon, password: entraCon === 'EXTERNAL' ? '' : f.password }))}
            />

            {formulario.entraCon === 'EXTERNAL' ? (
              <Campo etiqueta={`Usuario en ${sistema}`} ayuda="Opcional. Vacío: el mismo usuario de Turnetix.">
                <Entrada
                  value={formulario.usuarioExterno}
                  onChange={(e) => setFormulario((f) => ({ ...f, usuarioExterno: e.target.value }))}
                  placeholder={formulario.usuario || 'mgomez'}
                  autoCapitalize="none"
                  autoComplete="off"
                  spellCheck={false}
                />
              </Campo>
            ) : (
              <Campo
                etiqueta={pideContrasena ? 'Contraseña' : 'Nueva contraseña'}
                ayuda={
                  pideContrasena
                    ? editando
                      ? 'Para que entre con contraseña de Turnetix, escribe una. Mínimo 8 caracteres.'
                      : 'Mínimo 8 caracteres.'
                    : 'Déjala vacía para no cambiarla.'
                }
              >
                <Entrada
                  type="password"
                  value={formulario.password}
                  onChange={(e) => setFormulario((f) => ({ ...f, password: e.target.value }))}
                  autoComplete="new-password"
                  required={pideContrasena}
                  minLength={!pideContrasena && !formulario.password ? undefined : 8}
                />
              </Campo>
            )}

            {editando && editando.entraCon !== formulario.entraCon ? (
              <p className="rounded-lg bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800">Al guardar se cierran las sesiones abiertas de esta cuenta.</p>
            ) : null}

            {formulario.rol === 'ADMINISTRADOR' ? (
              <p className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600">El administrador ve todo el sistema y no tiene sala.</p>
            ) : null}
          </div>

          {formulario.rol !== 'ADMINISTRADOR' ? (
            <div hidden={paso !== 2} className="space-y-5">
              {formulario.rol === 'PORTERO' ? (
                <AdmisionesDelPortero salas={salas} error={errorSalas} elegidas={formulario.admisionIds} onChange={(admisionIds) => setFormulario((f) => ({ ...f, admisionIds }))} />
              ) : (
                <VentanillaDeLaAdmisionista
                  salas={salas}
                  error={errorSalas}
                  usuarioId={editando?.id ?? null}
                  falta={faltaVentanilla && formulario.ventanillaFija && !formulario.ventanillaId}
                  valor={{ fija: formulario.ventanillaFija, ventanillaId: formulario.ventanillaId, salaId: formulario.salaId }}
                  onChange={(v) => setFormulario((f) => ({ ...f, ventanillaFija: v.fija, ventanillaId: v.ventanillaId, salaId: v.salaId }))}
                />
              )}

              {formulario.rol === 'ADMISIONISTA' ? (
                <QueHaceLaAdmisionista
                  registra={marcadas.includes(SECCION_REGISTRAR_PERSONA)}
                  onRegistra={(v) => marcar(SECCION_REGISTRAR_PERSONA, v)}
                  motivoDeRegistrar={motivoDeRegistrar(porteros)}
                  cualquierOrden={marcadas.includes(ACCION_ADMISIONES_EN_CUALQUIER_ORDEN)}
                  onCualquierOrden={(v) => marcar(ACCION_ADMISIONES_EN_CUALQUIER_ORDEN, v)}
                  avanzadas={avanzadas}
                  marcadas={marcadas}
                  onMarcar={marcar}
                />
              ) : (
                <p className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600">
                  El portero solo registra a quien llega y elige a qué admisión va. No necesita más permisos.
                </p>
              )}
            </div>
          ) : null}

          {enviaAConsultorios ? (
            <div hidden={paso !== 3}>
              <ConsultoriosParaEnviar
                consultorios={destinos}
                error={errorCatalogo}
                elegidos={formulario.consultorioIds}
                onChange={(consultorioIds) => setFormulario((f) => ({ ...f, consultorioIds }))}
              />
            </div>
          ) : null}
        </form>
      </Modal>
    </>
  )
}

/** SPEC-44: «¿Cómo entra?». Sin inicio de sesión configurado, la opción de afuera va apagada. */
function ComoEntra({
  entraCon,
  sistema,
  sinProveedor,
  alElegir,
}: {
  entraCon: FuenteDeIngreso
  sistema: string
  sinProveedor: boolean
  alElegir: (entraCon: FuenteDeIngreso) => void
}) {
  const opciones = [
    { valor: 'LOCAL' as const, icono: Key, titulo: 'Contraseña de Turnetix', ayuda: 'Se la pones aquí.', apagada: false },
    {
      valor: 'EXTERNAL' as const,
      icono: SignIn,
      titulo: `Usuario ${sistema.startsWith('el ') ? `d${sistema}` : `de ${sistema}`}`,
      ayuda: `Usa la contraseña que ya tiene en ${sistema}.`,
      apagada: sinProveedor && entraCon !== 'EXTERNAL',
    },
  ]
  return (
    <fieldset>
      <legend className="mb-1.5 text-[13px] font-medium text-slate-700">¿Cómo entra?</legend>
      <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
        {opciones.map(({ valor, icono: Icono, titulo, ayuda, apagada }) => {
          const elegida = entraCon === valor
          return (
            <button
              key={valor}
              type="button"
              role="radio"
              aria-checked={elegida}
              disabled={apagada}
              onClick={() => alElegir(valor)}
              className={cn(
                'flex items-start gap-2.5 rounded-lg border p-3 text-left transition',
                elegida ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500' : 'border-slate-200 bg-white hover:border-slate-300',
                apagada && 'cursor-not-allowed opacity-60 hover:border-slate-200',
              )}
            >
              <Icono size={18} weight="bold" className={cn('mt-0.5 shrink-0', elegida ? 'text-brand-600' : 'text-slate-400')} aria-hidden="true" />
              <span>
                <span className="block text-sm font-semibold text-slate-900">{titulo}</span>
                <span className="block text-xs text-slate-500">{ayuda}</span>
              </span>
            </button>
          )
        })}
      </div>
      {sinProveedor ? (
        <p className="mt-1.5 text-xs text-slate-500">
          Para que entre con el usuario del sistema del negocio, primero configúralo en{' '}
          <Link href="/admin/integraciones?parte=inicio" className="font-medium text-brand-700 underline-offset-2 hover:underline">
            Integraciones → Inicio de sesión
          </Link>
          .
        </p>
      ) : null}
    </fieldset>
  )
}
