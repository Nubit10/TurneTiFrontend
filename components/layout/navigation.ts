import type { Icon } from '@phosphor-icons/react'
import {
  Buildings,
  CalendarBlank,
  CalendarPlus,
  ChartBar,
  ClockCounterClockwise,
  FileText,
  Flask,
  GearSix,
  Headset,
  Key,
  LockKey,
  MapPinArea,
  Pulse,
  Receipt,
  ShieldCheck,
  SlidersHorizontal,
  SquaresFour,
  MonitorPlay,
  PlugsConnected,
  Stack,
  Stethoscope,
  Storefront,
  Tag,
  Television,
  Ticket,
  User,
  UserFocus,
  UserPlus,
  Microphone,
  Users,
} from '@phosphor-icons/react'
import { agruparSecciones, seccionesDeLaBarra, seccionesDelMenu, type GrupoDeSeccion, type SeccionSistema } from '@/lib/permissions/rutas'
import { conNombresPersonalizados, type NombresSecciones } from '@/lib/permissions/nombres-secciones'
import type { ModoAccesoProfesional } from '@/lib/turnos/types'
import type { RolUsuario } from '@/lib/usuarios/types'

export type NavItem = SeccionSistema & { icon: Icon }

export type NavSection = {
  label: GrupoDeSeccion
  /** Icono pequeno junto al rotulo del grupo. */
  icon: Icon
  items: NavItem[]
}

export const rolLabels: Record<RolUsuario, string> = {
  ADMINISTRADOR: 'Administrador',
  ADMISIONISTA: 'Admisionista',
  PORTERO: 'Portero',
  PLATAFORMA: 'Super administrador',
}

/**
 * Icono de cada seccion. El catalogo (href, etiqueta, grupo, rol) vive en
 * `lib/permissions/rutas.ts`; aqui solo se le pone la cara, porque los iconos
 * no se pueden importar desde el servidor.
 */
const iconos: Record<string, Icon> = {
  '/plataforma': SquaresFour,
  '/plataforma/clientes': Buildings,
  '/plataforma/pagos': Receipt,
  '/plataforma/planes': Tag,
  '/plataforma/usuarios': Users,
  '/plataforma/soporte': Headset,
  '/admin/turnos': Ticket,
  '/admin/citas': CalendarBlank,
  '/admin/sedes': MapPinArea,
  '/admin/pines': Key,
  '/admin/equipos-bloqueados': LockKey,
  '/admin/reportes': FileText,
  '/admin/historial': ClockCounterClockwise,

  '/admin/servicios': Stack,
  '/admin/consultorios': Stethoscope,
  '/admin/ventanillas': Headset,
  '/admin/profesionales': User,
  '/admin/usuarios': Users,
  '/admin/pantalla': MonitorPlay,
  '/admin/ajustes': GearSix,
  '/admin/integraciones': PlugsConnected,
  '/admin/pantallas': Television,
  '/admin/simulacion': Flask,
  '/operador/agenda': CalendarPlus,
  '/operador/llegada': UserFocus,
  '/operador/pantalla': MonitorPlay,
  '/operador/turnos-por-servicio': Storefront,
  '/operador/atencion': Microphone,
  '/operador/admision': UserPlus,
}

/** Icono de cada grupo del menu: acompana al rotulo, del mismo color. */
const iconosDeGrupo: Record<GrupoDeSeccion, Icon> = {
  Plataforma: Buildings,
  Operación: Pulse,
  Administración: Buildings,
  Seguridad: ShieldCheck,
  'Informes y registros': ChartBar,
  Sistema: SlidersHorizontal,
  Pruebas: Flask,
  Atención: Headset,
  'Permisos especiales': Key,
}

/** Icono de respaldo: una seccion sin icono no debe romper el menu. */
const ICONO_POR_DEFECTO: Icon = Ticket

/** Quien pide el menu y con que nombres de seccion. */
export type UsuarioDelMenu = {
  rol: RolUsuario
  secciones?: string[] | null
  usuarioDePrueba?: boolean
  esDueno?: boolean
  modoAcceso?: ModoAccesoProfesional
  nombresSecciones?: NombresSecciones
}

/**
 * Menu que le corresponde a un usuario, agrupado como en el catalogo y con
 * los nombres que el hospital le puso a cada seccion en Ajustes.
 *
 * Que secciones entran lo decide `seccionesDelMenu` (permisos, modo de acceso
 * y las que viven dentro de Ajustes), que se prueba sin iconos. Los grupos que
 * quedan vacios no se devuelven.
 */
export function navDelUsuario(usuario: UsuarioDelMenu): NavSection[] {
  const { rol, secciones, usuarioDePrueba = false, esDueno = false, modoAcceso, nombresSecciones } = usuario
  const visibles = conNombresPersonalizados(seccionesDelMenu(rol, secciones, usuarioDePrueba, modoAcceso, esDueno), nombresSecciones)
  return agruparSecciones(visibles).map(({ grupo, items }) => ({
    label: grupo,
    icon: iconosDeGrupo[grupo],
    items: items.map(conIcono),
  }))
}

/** Las mismas secciones, en fila, para quien no tiene menu lateral (SPEC-57). */
export function navDeLaBarra(usuario: UsuarioDelMenu): NavItem[] {
  const { rol, secciones, usuarioDePrueba = false, modoAcceso, nombresSecciones } = usuario
  return conNombresPersonalizados(seccionesDeLaBarra(rol, secciones, usuarioDePrueba, modoAcceso), nombresSecciones).map(conIcono)
}

function conIcono(seccion: SeccionSistema): NavItem {
  return { ...seccion, icon: iconos[seccion.href] ?? ICONO_POR_DEFECTO }
}
