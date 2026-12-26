/**
 * Ajustes del negocio contra el Backend DigiTurno (SPEC-07, ajustes): la
 * traduccion entre las rutas en ingles del Backend y la configuracion en
 * español que usan las pantallas.
 *
 *   GET/PUT /api/settings              sonido, volumen, pie, horarios, nombres
 *   GET/PUT /api/settings/close-rules  cierre automatico de turnos
 *   GET     /api/settings/section-names  nombres de las secciones renombradas
 *
 * El negocio sale del token. Cada PUT de `/settings` lleva la `version` del
 * ultimo GET/PUT: si otro administrador guardo entretanto, el Backend responde
 * 409 y la pantalla recarga.
 *
 * Lo que `/settings` NO guarda se llena con los valores de fabrica
 * (`CONFIGURACION_INICIAL`) y se marca en `CAMPOS_SIN_BACKEND`. Columnas,
 * abreviaturas y fondo de la cartelera van por `/settings/board`
 * (`lib/cartelera/backend.ts`, SPEC-22); voz, diseño y acceso de los medicos
 * el Backend aun no los guarda.
 *
 * TypeScript puro: sin red ni React. Pruebas en `tests/ajustes-del-negocio.test.mjs`.
 */
import { CONFIGURACION_INICIAL } from '@/lib/turnos/configuracion-inicial'
import type { ReglasDeCierre } from '@/lib/turnos/cierre-fin-de-jornada'
import type { ConfiguracionGuardada, ConfiguracionSistema } from '@/lib/turnos/types'

/** Lo que devuelven `GET /api/settings` y `PUT /api/settings`. */
export interface AjustesDelBackend {
  soundEnabled: boolean
  volume: number
  footerMessage: string
  appointmentMinutes: number
  morningStart: string
  morningEnd: string
  afternoonStart: string
  afternoonEnd: string
  sectionNames: Record<string, string>
  version: number
  updatedAt: string
}

/** Lo que devuelve `GET /api/settings/close-rules`. */
export interface ReglasDeCierreDelBackend {
  morningCutoff: string
  afternoonCutoff: string
  closeGraceMinutes: number
  updatedAt?: string
}

/** La configuracion que ven las pantallas, con la `version` que pide el siguiente PUT. */
export type AjustesDelNegocio = ConfiguracionGuardada & { version: number }

export const URL_AJUSTES = '/api/settings'
export const URL_REGLAS_DE_CIERRE = '/api/settings/close-rules'
export const URL_NOMBRES_DE_SECCIONES = '/api/settings/section-names'

/**
 * Llave de seccion del Backend -> ruta del menu del Frontend.
 *
 * Estan TODAS las pantallas de `GET /api/auth/sections` (SPEC-49). Una llave
 * nueva del Backend hay que agregarla aqui: sin ella la seccion no se ve, no se
 * reparte desde Usuarios y no se puede renombrar.
 */
export const RUTA_DE_LA_LLAVE: Readonly<Record<string, string>> = {
  services: '/admin/servicios',
  offices: '/admin/consultorios',
  professionals: '/admin/profesionales',
  appointments: '/admin/citas',
  agenda: '/operador/agenda',
  settings: '/admin/ajustes',
  display: '/admin/pantalla',
  // SPEC-31: "Informes y registros".
  history: '/admin/historial',
  reports: '/admin/reportes',
  // SPEC-33.
  statistics: '/admin/estadisticas',
  // SPEC-32: filas por orden de llegada.
  counter: '/operador/turnos-por-servicio',
  // SPEC-39 (SPEC-36 del Backend): admisiones sin cita.
  'admission-register': '/operador/admision',
  admissions: '/operador/atencion',
  // SPEC-49: las que faltaban. Sin ellas, editar a una admisionista le quitaba la seccion.
  tickets: '/admin/turnos',
  users: '/admin/usuarios',
  'professional-pins': '/admin/pines',
  'blocked-devices': '/admin/equipos-bloqueados',
  integrations: '/admin/integraciones',
  screens: '/admin/pantallas',
  arrivals: '/operador/llegada',
  'open-screen': '/operador/pantalla',
}

/** Llaves del Backend cuya pantalla se quito (SPEC-50: Entregar turno). Una cuenta que las tenga las pierde al leerla. */
export const LLAVES_RETIRADAS: ReadonlySet<string> = new Set(['walk-in'])

const LLAVE_DE_LA_RUTA: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(RUTA_DE_LA_LLAVE).map(([llave, ruta]) => [ruta, llave]),
)

/** Las rutas del menu que se pueden renombrar hoy (las que tienen llave en el Backend). */
export const RUTAS_RENOMBRABLES: readonly string[] = Object.values(RUTA_DE_LA_LLAVE)

/** Campos que `PUT /api/settings` no guarda (los de la cartelera van por `/settings/board`). */
export const CAMPOS_SIN_BACKEND = [
  'vozLlamado',
  'columnasCartelera',
  'abreviaturas',
  'fondoPantalla',
  'disenoPantalla',
  'accesoProfesionales',
] as const satisfies readonly (keyof ConfiguracionSistema)[]

/** `{ offices: "Salas" }` -> `{ "/admin/consultorios": "Salas" }`. Las llaves desconocidas se ignoran. */
export function nombresDesdeElBackend(sectionNames: unknown): Record<string, string> {
  if (typeof sectionNames !== 'object' || sectionNames === null) return {}
  const nombres: Record<string, string> = {}
  for (const [llave, nombre] of Object.entries(sectionNames)) {
    const ruta = RUTA_DE_LA_LLAVE[llave]
    if (ruta && typeof nombre === 'string' && nombre.trim()) nombres[ruta] = nombre
  }
  return nombres
}

/** El objeto ENTERO para `sectionNames`: lo que no va vuelve al nombre de fabrica. */
export function nombresParaElBackend(nombres: Record<string, string>): Record<string, string> {
  const sectionNames: Record<string, string> = {}
  for (const [ruta, nombre] of Object.entries(nombres)) {
    const llave = LLAVE_DE_LA_RUTA[ruta]
    if (llave) sectionNames[llave] = nombre
  }
  return sectionNames
}

/** La respuesta del Backend como la configuracion de las pantallas. */
export function ajustesDesdeElBackend(ajustes: AjustesDelBackend): AjustesDelNegocio {
  return {
    ...CONFIGURACION_INICIAL,
    audioActivo: ajustes.soundEnabled,
    volumen: ajustes.volume,
    mensajePie: ajustes.footerMessage,
    duracionCitaMinutos: ajustes.appointmentMinutes,
    jornadaMananaInicio: ajustes.morningStart,
    jornadaMananaFin: ajustes.morningEnd,
    jornadaTardeInicio: ajustes.afternoonStart,
    jornadaTardeFin: ajustes.afternoonEnd,
    nombresSecciones: nombresDesdeElBackend(ajustes.sectionNames),
    actualizadoEn: ajustes.updatedAt,
    version: ajustes.version,
  }
}

const CAMPO_DEL_BACKEND = {
  audioActivo: 'soundEnabled',
  volumen: 'volume',
  mensajePie: 'footerMessage',
  duracionCitaMinutos: 'appointmentMinutes',
  jornadaMananaInicio: 'morningStart',
  jornadaMananaFin: 'morningEnd',
  jornadaTardeInicio: 'afternoonStart',
  jornadaTardeFin: 'afternoonEnd',
} as const satisfies Partial<Record<keyof ConfiguracionSistema, keyof AjustesDelBackend>>

/**
 * El cuerpo de `PUT /api/settings`: la `version` y SOLO los campos que
 * cambian. Los campos que el Backend no guarda se dejan fuera.
 */
export function cuerpoDeAjustes(cambios: Partial<ConfiguracionSistema>, version: number): Record<string, unknown> {
  const cuerpo: Record<string, unknown> = { version }
  for (const [campo, valor] of Object.entries(cambios)) {
    if (campo === 'nombresSecciones') cuerpo.sectionNames = nombresParaElBackend(valor as Record<string, string>)
    else if (campo in CAMPO_DEL_BACKEND) cuerpo[CAMPO_DEL_BACKEND[campo as keyof typeof CAMPO_DEL_BACKEND]] = valor
  }
  return cuerpo
}

export function reglasDesdeElBackend(reglas: ReglasDeCierreDelBackend): ReglasDeCierre {
  return { topeManana: reglas.morningCutoff, topeTarde: reglas.afternoonCutoff, minutosDeEspera: reglas.closeGraceMinutes }
}

/** `PUT /api/settings/close-rules` pide los tres campos. */
export function reglasParaElBackend(reglas: ReglasDeCierre): Omit<ReglasDeCierreDelBackend, 'updatedAt'> {
  return { morningCutoff: reglas.topeManana, afternoonCutoff: reglas.topeTarde, closeGraceMinutes: reglas.minutosDeEspera }
}
