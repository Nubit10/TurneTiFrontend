'use client'

/**
 * Administracion de usuarios internos (requerimiento seccion 16), contra
 * `/api/users` del Backend (SPEC-39).
 *
 * Roles: Administrador, Admisionista (antes Operador) y Portero. La ficha va por
 * pasos (SPEC-56, SPEC-65): la cuenta, donde atiende y, en la admisionista, sus
 * permisos. Al portero se le dice a que salas puede mandar; a la admisionista, si
 * atiende en una ventanilla (SPEC-53) y a que consultorios envia (SPEC-47), o si
 * solo trabaja con los consultorios. El portero no tiene secciones.
 *
 * Todos entran con el usuario y la contraseña de esta ficha. La cuenta propia se
 * cambia tambien aqui (reemplaza a «Mi cuenta», SPEC-65).
 *
 * No se borran usuarios, se desactivan: el historico de turnos guarda quien
 * llamo cada uno y ese rastro no puede quedar huerfano.
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CaretLeft, CaretRight, MapPin, Plus, UsersThree } from '@phosphor-icons/react/dist/ssr'
import { releerMiCuenta, salirTrasCambiarLaContrasena } from '@/app/actions/auth'
import { Paginacion, usePaginacion } from '@/components/ui/Paginacion'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import Modal from '@/components/ui/Modal'
import { PasosDeVentana } from '@/components/ui/PasosDeVentana'
import EmptyState from '@/components/ui/EmptyState'
import { toast } from '@/components/ui/toast'
import { Campo, Entrada, Interruptor, InterruptorConAyuda, Tabla, TablaSkeleton } from '@/components/admin/Campos'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import {
  ACCION_ADMISIONES_EN_CUALQUIER_ORDEN,
  SECCION_ATENCION,
  SECCION_ADMISION,
  seccionesRepartibles as catalogoSecciones,
  seccionesDelRol,
} from '@/lib/permissions/rutas'
import { conNombresPersonalizados, nombreDeSeccion, type NombresSecciones } from '@/lib/permissions/nombres-secciones'
import { RUTA_ROLES_DE_USUARIO, RUTA_USUARIOS, rutaDelUsuario } from '@/lib/contratos/admisiones'
import { RUTA_SALAS } from '@/lib/contratos/salas'
import { pisoYSala } from '@/lib/pantallas/pisos'
import { salasDesdeElBackend, type Sala } from '@/lib/pantallas/salas-del-backend'
import {
  ROLES_DE_RESPALDO,
  cuerpoDeMiCuenta,
  cuerpoDeUsuario,
  porterosActivos,
  rolesDesdeBackend,
  type RolDisponible,
} from '@/lib/usuarios/backend'
import { atiendeEnVentanilla, conPermiso, conVentanilla, pantallasEncendidas, permisosDeLaFicha } from '@/lib/usuarios/permisos'
import type { RolDelNegocioLocal, RolUsuario, Usuario } from '@/lib/usuarios/types'
import { consultoriosParaEnviar, type CatalogoDeTelevisores } from '@/app/admin/pantallas/useSalas'
import { pedirConsultorios, pedirServicios } from '@/lib/api/catalogos-del-backend'
import { pedirUsuarios } from '@/lib/api/usuarios-del-backend'
import { ComoAtiende, ConsultoriosParaEnviar, SalasDelPortero, SinVentanilla, VentanillaDeLaAdmisionista } from './DondeTrabaja'
import { PermisosDeLaCuenta } from './PermisosDeLaCuenta'
import { EntradaDeContrasena, TarjetasDeRol } from './PiezasDeLaFicha'

type Formulario = {
  nombre: string
  usuario: string
  rol: RolDelNegocioLocal
  area: string
  password: string
  /** Solo al cambiar la contraseña propia. */
  passwordActual: string
  /** Rutas del menu de la admisionista; `null` = las de su rol. */
  secciones: string[] | null
  /** Portero: a que admisiones manda; null = a todas. */
  admisionIds: string[] | null
  /** Admisionista: su ventanilla; null = la elige al entrar. */
  ventanillaId: string | null
  /** Si la elige al entrar, de que admision; null = de cualquiera. */
  salaId: string | null
  /** SPEC-47: consultorios a los que envia la admisionista. */
  consultorioIds: string[]
}

const FORMULARIO_VACIO: Formulario = {
  nombre: '',
  usuario: '',
  rol: 'ADMISIONISTA',
  area: '',
  password: '',
  passwordActual: '',
  secciones: null,
  admisionIds: null,
  ventanillaId: null,
  salaId: null,
  consultorioIds: [],
}

const COLUMNAS = ['Nombre', 'Usuario', 'Rol', 'Dónde atiende', 'Permisos', 'Creado', 'Estado']

/** Las que se pueden repartir; el nombre a mostrar sale de `nombreDeSeccion`. */
const hrefsRepartibles = new Set(catalogoSecciones.map((seccion) => seccion.href))

/** Los que una cuenta nueva no trae encendidos: registrar es del portero, y el orden de llegada es la regla. */
const APAGADAS_AL_CREAR = new Set([SECCION_ADMISION, ACCION_ADMISIONES_EN_CUALQUIER_ORDEN])

/** Cuantos permisos se nombran en la tabla antes de resumir el resto. */
const SECCIONES_VISIBLES = 3

function resumenDeAcceso(formulario: Formulario) {
  if (formulario.rol === 'ADMINISTRADOR') return 'acceso a todo el sistema'
  if (formulario.rol === 'PORTERO') return 'solo registra personas'
  if (!formulario.secciones) return 'los permisos de admisionista'
  const cuantos = pantallasEncendidas(formulario.secciones)
  return cuantos === 1 ? '1 permiso' : `${cuantos} permisos`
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

  // Sin lista propia tiene los de su rol: se dicen igual, que es lo que puede hacer.
  const suyas = usuario.secciones?.length ? usuario.secciones : seccionesDelRol('ADMISIONISTA').map((s) => s.href)
  const nombres = suyas.map((href) => nombreDeSeccion(href, nombresSecciones))
  const visibles = nombres.slice(0, SECCIONES_VISIBLES)
  const resto = nombres.length - visibles.length
  return (
    <div className="flex flex-col items-start gap-0.5" title={nombres.join(', ')}>
      <Badge tone="blue">{nombres.length === 1 ? '1 permiso' : `${nombres.length} permisos`}</Badge>
      <span className="text-xs font-medium text-slate-500">
        {visibles.join(', ')}
        {resto > 0 ? ` y ${resto} más` : ''}
      </span>
    </div>
  )
}

/** Donde trabaja, en la tabla: la ventanilla de la admisionista o las admisiones del portero. */
function dondeTrabaja(usuario: Usuario): string {
  if (usuario.rol === 'PORTERO') return usuario.admisiones?.length ? usuario.admisiones.map((s) => pisoYSala(s.piso, s.nombre)).join(' · ') : 'Todas las salas'
  if (usuario.secciones?.length && !atiendeEnVentanilla(usuario.secciones)) return 'Solo consultorios'
  if (usuario.ventanilla) return [usuario.ventanilla.nombre, pisoYSala(usuario.sala?.piso, usuario.sala?.nombre)].filter(Boolean).join(' · ')
  return usuario.sala ? `Elige ventanilla en ${pisoYSala(usuario.sala.piso, usuario.sala.nombre)}` : 'Elige ventanilla al entrar'
}

function fechaCorta(iso: string) {
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return '—'
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'America/Bogota' }).format(fecha)
}

/** Los permisos por defecto de una admisionista nueva, segun el Backend o el catalogo. */
function seccionesIniciales(roles: readonly RolDisponible[], conRegistrar: boolean): string[] {
  const delBackend = roles.find((r) => r.rol === 'ADMISIONISTA')?.seccionesPorDefecto ?? []
  const base = delBackend.length > 0 ? delBackend : seccionesDelRol('ADMISIONISTA').map((s) => s.href)
  const suyas = base.filter((href) => !APAGADAS_AL_CREAR.has(href))
  return conRegistrar ? [...suyas, SECCION_ADMISION] : suyas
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
  const lasQuePuedeDar = useMemo(() => {
    const todas = conNombresPersonalizados(catalogoSecciones, nombresSecciones)
    return esAdministrador ? todas : todas.filter((s) => !s.esAccion && seccionesPropias.includes(s.href))
  }, [esAdministrador, nombresSecciones, seccionesPropias])
  const puedeDar = (href: string) => lasQuePuedeDar.some((s) => s.href === href)

  const router = useRouter()
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const pagina = usePaginacion(usuarios)
  const [cargando, setCargando] = useState(true)
  const [roles, setRoles] = useState<RolDisponible[]>([...ROLES_DE_RESPALDO])
  const [salas, setSalas] = useState<Sala[] | null>(null)
  const [errorSalas, setErrorSalas] = useState<string | null>(null)
  const [abierto, setAbierto] = useState(false)
  /** Paso visible: 1 la cuenta, 2 donde atiende, 3 los permisos. */
  const [paso, setPaso] = useState(1)
  if (!abierto && paso !== 1) setPaso(1)
  const [editando, setEditando] = useState<Usuario | null>(null)
  const [formulario, setFormulario] = useState<Formulario>(FORMULARIO_VACIO)
  const [guardando, setGuardando] = useState(false)
  const [catalogo, setCatalogo] = useState<CatalogoDeTelevisores | null>(null)
  const [errorCatalogo, setErrorCatalogo] = useState<string | null>(null)

  const porteros = porterosActivos(usuarios)
  const rolActual = roles.find((r) => r.rol === formulario.rol)
  /** Sin las salas a la vista no se cambia donde trabaja nadie. */
  const salasListas = salas !== null && !errorSalas
  /** Solo si el Backend lo dice (`usesReferralOffices`, SPEC-47). */
  const enviaAConsultorios = formulario.rol === 'ADMISIONISTA' && rolActual?.enviaAConsultorios === true
  const esYoEditando = editando?.id === usuarioActualId
  /** La cuenta propia y la de un administrador no tienen donde atiende ni permisos que elegir. */
  const soloLaCuenta = esYoEditando || formulario.rol === 'ADMINISTRADOR'
  const pasos = soloLaCuenta ? ['Cuenta'] : formulario.rol === 'PORTERO' ? ['Rol y cuenta', 'Salas'] : ['Rol y cuenta', 'Dónde atiende', 'Permisos']
  /** Una cuenta nueva pasa por todos los pasos antes de crearse; una que se edita se guarda desde cualquiera. */
  const faltaUnPaso = !editando && paso < pasos.length
  const destinos = useMemo(() => (catalogo ? consultoriosParaEnviar(catalogo) : null), [catalogo])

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
      setErrorSalas(`No se pudieron cargar las salas: ${mensajeDeError(e) ?? 'sin respuesta del servidor'}.`)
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
    setFormulario({ ...FORMULARIO_VACIO, secciones: seccionesIniciales(roles, porteros === 0) })
    setAbierto(true)
  }

  /** `enPaso` abre de una vez donde atiende (2) o sus permisos (3): se toca esa celda en la tabla. */
  function abrirEdicion(usuario: Usuario, enPaso = 1) {
    setEditando(usuario)
    setPaso(usuario.id === usuarioActualId ? 1 : enPaso)
    setFormulario({
      nombre: usuario.nombre,
      usuario: usuario.usuario,
      rol: usuario.rol,
      area: usuario.area ?? '',
      password: '',
      passwordActual: '',
      secciones: usuario.secciones?.filter((href) => hrefsRepartibles.has(href)) ?? null,
      admisionIds: usuario.admisiones?.length ? usuario.admisiones.map((s) => s.id) : null,
      ventanillaId: usuario.ventanilla?.id ?? null,
      salaId: usuario.rol === 'ADMISIONISTA' ? (usuario.sala?.id ?? null) : null,
      consultorioIds: usuario.consultoriosQueEnvia?.map((c) => c.id) ?? [],
    })
    setAbierto(true)
  }

  function elegirRol(rol: RolDelNegocioLocal) {
    setFormulario((f) => {
      if (f.rol === rol) return f
      // Al pasar a Admisionista se parte de sus permisos de siempre.
      const secciones = rol === 'ADMISIONISTA' ? (f.secciones ?? seccionesIniciales(roles, porteros === 0)) : f.secciones
      return { ...f, rol, secciones }
    })
  }

  /** Lo que se guarda: si el catalogo cargo, sin los que ya no se pueden usar; sin el campo, no se manda. */
  function consultoriosPorGuardar(): string[] | undefined {
    if (!enviaAConsultorios) return undefined
    if (!atiende) return []
    return destinos ? formulario.consultorioIds.filter((id) => destinos.some((d) => d.id === id)) : formulario.consultorioIds
  }

  const seccionesDe = (f: Formulario) => f.secciones ?? seccionesDelRol('ADMISIONISTA').map((s) => s.href)
  const marcar = (href: string, activo: boolean) => setFormulario((f) => ({ ...f, secciones: conPermiso(seccionesDe(f), href, activo) }))
  const cambiarComoAtiende = (enVentanilla: boolean) => setFormulario((f) => ({ ...f, secciones: conVentanilla(seccionesDe(f), enVentanilla) }))
  const marcadas = seccionesDe(formulario)
  /** Con «Atención» lleva ventanilla y consultorios; sin ella, no hay nada que asignarle. */
  const atiende = atiendeEnVentanilla(marcadas)

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault()
    if (faltaUnPaso) {
      setPaso(paso + 1)
      return
    }
    if (esYoEditando) {
      await guardarMiCuenta(editando)
      return
    }
    if (formulario.rol === 'ADMISIONISTA' && pantallasEncendidas(marcadas) === 0) {
      setPaso(3)
      toast.error('Activa al menos un permiso', 'Sin ninguno, la admisionista entra y no tiene a dónde ir.')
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
          ventanillaId: !atiende ? null : salasListas ? formulario.ventanillaId : undefined,
          salaId: atiende ? formulario.salaId : null,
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

  /** La cuenta propia (SPEC-65): sus datos y, si la escribió, la contraseña nueva con la actual. */
  async function guardarMiCuenta(yo: Usuario) {
    setGuardando(true)
    try {
      await pedir(rutaDelUsuario(yo.id), { method: 'PATCH', body: JSON.stringify(cuerpoDeMiCuenta(formulario)) })
    } catch (error) {
      toast.error('No se pudo guardar', mensajeDeError(error))
      setGuardando(false)
      return
    }
    if (formulario.password) {
      // El Backend ya cerró todas sus sesiones, esta incluida: se entra con la nueva.
      await salirTrasCambiarLaContrasena()
      return
    }
    toast.success('Tu cuenta quedó actualizada', avisoDeRenombrado(yo, formulario).replace(' · ahora inicia sesión', 'Desde ahora entras') || undefined)
    setAbierto(false)
    setGuardando(false)
    // El menú muestra el nombre de la sesión: vuelve a leerse del Backend.
    await Promise.all([cargar(), releerMiCuenta()])
    router.refresh()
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

  const etiquetaDe = (rol: RolUsuario) => roles.find((r) => r.rol === rol)?.etiqueta ?? rol

  return (
    <>
      <Card padded={false}>
        <CardHeader>
          <div className="min-w-0">
            <CardTitle>Funcionarios ({usuarios.length})</CardTitle>
            <CardDescription>Cuentas del personal: su rol, dónde atiende cada persona y qué puede hacer</CardDescription>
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
                  const seCambia = usuario.sePuedeCambiar !== false
                  return (
                    <tr key={usuario.id} onClick={seCambia ? () => abrirEdicion(usuario) : undefined} className={seCambia ? 'cursor-pointer hover:bg-slate-50' : undefined}>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {usuario.nombre}
                        {esYo ? <span className="ml-2 text-xs font-bold text-slate-400">(tu cuenta)</span> : null}
                        {usuario.llevaVariasSedes ? <span className="mt-0.5 block text-xs font-medium text-slate-500">Lleva varias sedes{seCambia ? '' : '. Su cuenta la cambia Turnetix.'}</span> : null}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-700">
                        {usuario.usuario}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={usuario.rol === 'ADMINISTRADOR' ? 'blue' : usuario.rol === 'PORTERO' ? 'amber' : 'slate'}>{etiquetaDe(usuario.rol)}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        {usuario.rol === 'ADMINISTRADOR' ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <button
                            type="button"
                            title="Cambiar dónde atiende"
                            onClick={(e) => {
                              e.stopPropagation()
                              abrirEdicion(usuario, 2)
                            }}
                            className="inline-flex min-h-8 items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                          >
                            <MapPin size={13} weight="fill" className="shrink-0 text-brand-600" aria-hidden="true" />
                            {dondeTrabaja(usuario)}
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {usuario.rol === 'ADMISIONISTA' && !esYo ? (
                          <button
                            type="button"
                            title="Cambiar sus permisos"
                            onClick={(e) => {
                              e.stopPropagation()
                              abrirEdicion(usuario, 3)
                            }}
                            className="rounded-lg text-left transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                          >
                            <Acceso usuario={usuario} nombresSecciones={nombresSecciones} />
                          </button>
                        ) : (
                          <Acceso usuario={usuario} nombresSecciones={nombresSecciones} />
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-500">{fechaCorta(usuario.fechaCreacion)}</td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-3">
                          {seCambia ? <Interruptor activo={usuario.activo} onChange={(valor) => cambiarEstado(usuario, valor)} etiqueta={`Activar ${usuario.nombre}`} disabled={esYo} /> : null}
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
        title={esYoEditando ? 'Tu cuenta' : editando ? 'Editar usuario' : 'Nuevo usuario'}
        description={esYoEditando ? 'Cambia aquí tu nombre, tu usuario y tu contraseña.' : 'Entra a Turnetix con el usuario y la contraseña que le pongas aquí.'}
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
              {editando && paso < pasos.length ? (
                <Button type="button" variant="ghost" onClick={() => setPaso(paso + 1)}>
                  Siguiente
                  <CaretRight size={16} weight="bold" aria-hidden="true" />
                </Button>
              ) : null}
              <Button type="submit" form="formulario-usuario" loading={guardando}>
                {editando ? 'Guardar cambios' : faltaUnPaso ? 'Siguiente' : 'Crear usuario'}
                {faltaUnPaso ? <CaretRight size={16} weight="bold" aria-hidden="true" /> : null}
              </Button>
            </div>
          </div>
        }
      >
        <form id="formulario-usuario" onSubmit={guardar} onInvalidCapture={() => setPaso(1)} className="space-y-5">
          {pasos.length > 1 ? <PasosDeVentana pasos={pasos} actual={paso} alElegir={setPaso} /> : null}

          <div hidden={paso !== 1} className="space-y-5">
            {esYoEditando ? null : <TarjetasDeRol roles={roles} elegido={formulario.rol} onElegir={elegirRol} />}

            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Nombre completo" className={formulario.rol === 'PORTERO' ? 'sm:col-span-2' : undefined}>
                <Entrada
                  value={formulario.nombre}
                  onChange={(e) => setFormulario((f) => ({ ...f, nombre: e.target.value }))}
                  placeholder="María Fernanda Gómez"
                  required
                  minLength={3}
                />
              </Campo>
              {formulario.rol !== 'PORTERO' ? (
                <Campo etiqueta="Área (opcional)">
                  <Entrada value={formulario.area} onChange={(e) => setFormulario((f) => ({ ...f, area: e.target.value }))} placeholder="Facturación, SIAU, Sistemas…" />
                </Campo>
              ) : null}
              <Campo etiqueta="Usuario" ayuda={editando ? 'Con este nombre entra. Si lo cambias, la cuenta y su historial siguen siendo los mismos.' : 'Con este nombre entra. Sin espacios.'}>
                <Entrada
                  value={formulario.usuario}
                  onChange={(e) => setFormulario((f) => ({ ...f, usuario: e.target.value.toLowerCase() }))}
                  placeholder="mgomez"
                  autoCapitalize="none"
                  autoComplete="off"
                  required
                  minLength={3}
                />
              </Campo>
              <Campo etiqueta={editando ? 'Contraseña nueva' : 'Contraseña'} ayuda={editando && !formulario.password ? 'Déjala vacía para seguir con la misma.' : 'Mínimo 8 caracteres.'}>
                <EntradaDeContrasena
                  value={formulario.password}
                  onChange={(e) => setFormulario((f) => ({ ...f, password: e.target.value }))}
                  autoComplete="new-password"
                  required={!editando}
                  minLength={editando && !formulario.password ? undefined : 8}
                />
              </Campo>
            </div>

            {esYoEditando && formulario.password ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <Campo etiqueta="Tu contraseña actual" ayuda="Se pide para confirmar que eres tú. Al guardar vuelves a entrar con la nueva, aquí y en los demás equipos.">
                  <EntradaDeContrasena
                    value={formulario.passwordActual}
                    onChange={(e) => setFormulario((f) => ({ ...f, passwordActual: e.target.value }))}
                    autoComplete="current-password"
                    required
                  />
                </Campo>
              </div>
            ) : null}

            {formulario.rol === 'ADMINISTRADOR' && !esYoEditando ? (
              <p className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600">El administrador ve todo el sistema: no hace falta darle permisos ni ventanilla.</p>
            ) : null}
          </div>

          {!soloLaCuenta && formulario.rol === 'PORTERO' ? (
            <div hidden={paso !== 2}>
              <SalasDelPortero salas={salas} error={errorSalas} elegidas={formulario.admisionIds} onChange={(admisionIds) => setFormulario((f) => ({ ...f, admisionIds }))} />
            </div>
          ) : null}

          {!soloLaCuenta && formulario.rol === 'ADMISIONISTA' ? (
            <>
              <div hidden={paso !== 2} className="space-y-6">
                <ComoAtiende atiende={atiende} puedeAtender={puedeDar(SECCION_ATENCION)} onChange={cambiarComoAtiende} />
                {atiende ? (
                  <>
                    <VentanillaDeLaAdmisionista
                      salas={salas}
                      error={errorSalas}
                      usuarioId={editando?.id ?? null}
                      valor={{ ventanillaId: formulario.ventanillaId, salaId: formulario.salaId }}
                      onChange={(v) => setFormulario((f) => ({ ...f, ...v }))}
                    />
                    {enviaAConsultorios ? (
                      <ConsultoriosParaEnviar
                        consultorios={destinos}
                        error={errorCatalogo}
                        elegidos={formulario.consultorioIds}
                        onChange={(consultorioIds) => setFormulario((f) => ({ ...f, consultorioIds }))}
                      />
                    ) : null}
                    {puedeDar(ACCION_ADMISIONES_EN_CUALQUIER_ORDEN) ? (
                      <InterruptorConAyuda
                        titulo="Puede llamar en cualquier orden"
                        ayuda="Si está apagado, siempre llama por orden de llegada."
                        activo={marcadas.includes(ACCION_ADMISIONES_EN_CUALQUIER_ORDEN)}
                        onChange={(v) => marcar(ACCION_ADMISIONES_EN_CUALQUIER_ORDEN, v)}
                        etiqueta="Puede llamar en cualquier orden"
                      />
                    ) : null}
                  </>
                ) : (
                  <SinVentanilla dejaLibre={editando?.ventanilla?.nombre ?? null} />
                )}
              </div>
              <div hidden={paso !== 3}>
                <PermisosDeLaCuenta
                  permisos={permisosDeLaFicha(lasQuePuedeDar, marcadas)}
                  marcadas={marcadas}
                  onCambiar={marcar}
                  atiende={atiende}
                  faltaQuienRegistre={porteros === 0 && !marcadas.includes(SECCION_ADMISION)}
                />
              </div>
            </>
          ) : null}
        </form>
      </Modal>
    </>
  )
}
