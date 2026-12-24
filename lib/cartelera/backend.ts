/**
 * La cartelera de la sala contra el Backend (SPEC-22): traduce la foto
 * (`GET /api/tickets/board`), la casilla de `ticket.called` y los ajustes
 * (`GET/PUT /api/settings/board`) a los tipos internos en español, para que
 * la cartelera, "Turnos en curso" y los editores de Ajustes no cambien.
 *
 * Lo que el Backend ya resolvio (programa y especialidad con su abreviatura,
 * numero del consultorio) viaja en `servicioEnLaSala` y `consultorioEnLaSala`
 * y no se recalcula: por eso la foto llega con `abreviaturas: []`.
 *
 * TypeScript puro: sin red ni React. Pruebas en `tests/cartelera-del-backend.test.mjs`.
 */
import type {
  AjustesDeCarteleraDelBackend,
  CampoDelBackend,
  ColumnaDelBackend,
  CuerpoDeAjustesDeCartelera,
} from '@/lib/contratos/cartelera'
import {
  CAMPOS,
  MAXIMO_COLUMNAS_ACTIVAS,
  type Abreviatura,
  type CampoCartelera,
  type ColumnaCartelera,
} from '@/lib/turnos/columnas-cartelera'
import { SIN_FONDO } from '@/lib/turnos/fondo-pantalla'
import { iconoDesdeElBackend } from '@/lib/turnos/icono-del-lugar'
import type { CasillaPantalla, ConfiguracionSistema } from '@/lib/turnos/types'

type Objeto = Record<string, unknown>

const esObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)
const esTexto = (valor: unknown): valor is string => typeof valor === 'string'
const textoONulo = (valor: unknown): string | null => (esTexto(valor) ? valor : null)

// --- Los campos ---------------------------------------------------------------------

const CAMPO_INTERNO: Record<CampoDelBackend, CampoCartelera> = {
  patient: 'paciente',
  document: 'documento',
  service: 'especialidad',
  office: 'consultorio',
  professional: 'medico',
  calledAt: 'horaLlamado',
  program: 'programa',
  specialty: 'especialidadMedico',
}

const CAMPO_DEL_BACKEND = Object.fromEntries(Object.entries(CAMPO_INTERNO).map(([fuera, dentro]) => [dentro, fuera])) as Record<
  CampoCartelera,
  CampoDelBackend
>

export function campoInterno(campo: unknown): CampoCartelera | null {
  return esTexto(campo) && campo in CAMPO_INTERNO ? CAMPO_INTERNO[campo as CampoDelBackend] : null
}

// --- La casilla ---------------------------------------------------------------------

/** Lo que muestra la columna "N.º": el numero, o el nombre si no tiene. */
function consultorioEnLaSala(slot: Objeto): string {
  return typeof slot.officeNumber === 'number' ? String(slot.officeNumber) : esTexto(slot.officeName) ? slot.officeName : ''
}

/**
 * Una casilla del Backend. `turnoObligatorio` para `ticket.called` (siempre
 * trae `ticketId`); en la foto, `ticketId: null` es un consultorio libre. Mal
 * formada, `null`. Los datos del paciente solo se copian si vienen.
 */
export function casillaDesdeSlot(slot: unknown, turnoObligatorio = false): CasillaPantalla | null {
  if (!esObjeto(slot)) return null
  if (![slot.officeId, slot.officeName, slot.serviceId, slot.serviceName].every(esTexto)) return null
  if (turnoObligatorio ? !esTexto(slot.ticketId) : !(slot.ticketId === null || slot.ticketId === undefined || esTexto(slot.ticketId))) return null
  const casilla: CasillaPantalla = {
    moduloId: slot.officeId as string,
    moduloNombre: slot.officeName as string,
    moduloNumero: typeof slot.officeNumber === 'number' ? slot.officeNumber : null,
    puesto: esTexto(slot.seat) && slot.seat ? slot.seat : (slot.officeId as string),
    servicioId: slot.serviceId as string,
    servicioNombre: slot.serviceName as string,
    servicioEnLaSala: slot.serviceName as string,
    consultorioEnLaSala: consultorioEnLaSala(slot),
    profesionalNombre: textoONulo(slot.professionalName),
    turnoId: textoONulo(slot.ticketId) || null,
    horaLlamado: textoONulo(slot.calledAt),
    vecesLlamado: typeof slot.timesCalled === 'number' ? slot.timesCalled : esTexto(slot.ticketId) ? 1 : 0,
  }
  if (esTexto(slot.voiceId) && slot.voiceId) casilla.vozId = slot.voiceId
  if ('icon' in slot) casilla.icono = iconoDesdeElBackend(slot.icon)
  if ('patientName' in slot) casilla.nombrePaciente = textoONulo(slot.patientName)
  // Ventanilla de admisiones (SPEC-39): trae su sala.
  if (esTexto(slot.roomId) && slot.roomId) {
    casilla.salaId = slot.roomId
    casilla.esAdmision = true
  }
  if ('documentLast4' in slot) casilla.documentoParcial = textoONulo(slot.documentLast4)
  if ('program' in slot) casilla.programa = textoONulo(slot.program)
  if ('specialty' in slot) casilla.especialidad = textoONulo(slot.specialty)
  return casilla
}

// --- Las columnas -------------------------------------------------------------------

/**
 * Las columnas del Backend, en su orden. Lo desconocido se descarta, y tambien
 * `service`: la columna "Servicio" se retiro (SPEC-24, T-24.11). Al guardar los
 * ajustes sale ademas del Backend, porque el PUT manda las que quedan.
 */
export function columnasDesdeElBackend(columnas: unknown): ColumnaCartelera[] {
  if (!Array.isArray(columnas)) return []
  const leidas: ColumnaCartelera[] = []
  for (const columna of columnas) {
    if (!esObjeto(columna)) continue
    const campo = campoInterno(columna.field)
    if (!campo || campo === 'especialidad' || leidas.some((otra) => otra.campo === campo)) continue
    const leida: ColumnaCartelera = {
      campo,
      titulo: esTexto(columna.title) && columna.title.trim() ? columna.title : CAMPOS[campo].titulo,
      activa: columna.active !== false,
    }
    if (campo === 'consultorio' && columna.serviceIcon === true) leida.iconoDelServicio = true
    leidas.push(leida)
  }
  return leidas
}

/** Las columnas como las pide el PUT: todas, en orden. */
export function columnasParaElBackend(columnas: readonly ColumnaCartelera[]): ColumnaDelBackend[] {
  return columnas.map((columna) => {
    const fuera: ColumnaDelBackend = { field: CAMPO_DEL_BACKEND[columna.campo], title: columna.titulo.trim(), active: columna.activa }
    if (columna.campo === 'consultorio' && columna.iconoDelServicio) fuera.serviceIcon = true
    return fuera
  })
}

// --- Abreviaturas y fondo -------------------------------------------------------------

export function abreviaturasDesdeElBackend(valor: unknown): Abreviatura[] {
  if (!Array.isArray(valor)) return []
  return valor
    .filter(esObjeto)
    .filter((a) => esTexto(a.name) && esTexto(a.short))
    .map((a) => ({ nombre: a.name as string, abreviatura: a.short as string }))
}

export function abreviaturasParaElBackend(abreviaturas: readonly Abreviatura[]) {
  return abreviaturas.map(({ nombre, abreviatura }) => ({ name: nombre.trim(), short: abreviatura.trim() }))
}

/** `''` de fabrica, `'none'` liso (`'ninguno'` dentro), o la URL. */
export function fondoDesdeElBackend(valor: unknown): string {
  if (!esTexto(valor)) return ''
  return valor === 'none' ? SIN_FONDO : valor
}

export function fondoParaElBackend(fondo: string): string {
  const limpio = fondo.trim()
  return limpio === SIN_FONDO ? 'none' : limpio
}

/** Lo que el Backend acepta de fondo: `''`, `'none'` o una URL `https://` de hasta 500 letras. */
export const MAXIMO_URL_DEL_FONDO = 500

// --- La foto ------------------------------------------------------------------------

export interface FotoDeLaSala {
  casillas: CasillaPantalla[]
  configuracion: ConfiguracionSistema
  ahora?: string
}

/**
 * La foto del Backend como la que pinta la cartelera. `base` pone lo que el
 * Backend no manda (voz, horarios...). Sin `slots`, `null`.
 */
export function fotoDesdeElBackend(respuesta: unknown, base: ConfiguracionSistema): FotoDeLaSala | null {
  if (!esObjeto(respuesta) || !Array.isArray(respuesta.slots)) return null
  const casillas = respuesta.slots.map((slot) => casillaDesdeSlot(slot)).filter((c): c is CasillaPantalla => c !== null)
  const ajustes = esObjeto(respuesta.settings) ? respuesta.settings : {}
  const columnas = columnasDesdeElBackend(ajustes.columns)
  const configuracion: ConfiguracionSistema = {
    ...base,
    columnasCartelera: columnas.length ? columnas : base.columnasCartelera,
    // Ya vienen aplicadas en `serviceName`.
    abreviaturas: [],
    fondoPantalla: 'background' in ajustes ? fondoDesdeElBackend(ajustes.background) : base.fondoPantalla,
    audioActivo: typeof ajustes.soundEnabled === 'boolean' ? ajustes.soundEnabled : base.audioActivo,
    volumen: typeof ajustes.volume === 'number' ? ajustes.volume : base.volumen,
    mensajePie: esTexto(ajustes.footerMessage) ? ajustes.footerMessage : base.mensajePie,
  }
  return { casillas, configuracion, ...(esTexto(respuesta.now) ? { ahora: respuesta.now } : {}) }
}

// --- Ajustes > Cartelera --------------------------------------------------------------

export interface AjustesDeCartelera {
  columnas: ColumnaCartelera[]
  abreviaturas: Abreviatura[]
  fondo: string
  version: number
}

/**
 * Donde se mostraba el codigo del turno va el nombre (SPEC-48): si esa columna
 * estaba encendida, se enciende Paciente, salvo que ya haya el maximo. Es lo que
 * hace el Backend desde su fase 2; antes de ella la columna aun puede llegar.
 */
function conPacienteEnVezDelCodigo(columnas: ColumnaCartelera[], crudas: unknown): ColumnaCartelera[] {
  const mostrabaElCodigo = Array.isArray(crudas) && crudas.some((c) => esObjeto(c) && c.field === 'code' && c.active !== false)
  if (!mostrabaElCodigo || columnas.filter((c) => c.activa).length >= MAXIMO_COLUMNAS_ACTIVAS) return columnas
  if (!columnas.some((c) => c.campo === 'paciente')) return [{ campo: 'paciente', titulo: CAMPOS.paciente.titulo, activa: true }, ...columnas]
  return columnas.map((c) => (c.campo === 'paciente' ? { ...c, activa: true } : c))
}

/** Si solo estaba encendida la columna retirada, se enciende Paciente: sin ninguna activa no se podria guardar. */
function conAlgunaActiva(columnas: ColumnaCartelera[]): ColumnaCartelera[] {
  if (columnas.some((c) => c.activa)) return columnas
  const paciente = columnas.find((c) => c.campo === 'paciente') ?? { campo: 'paciente', titulo: CAMPOS.paciente.titulo }
  return [{ ...paciente, activa: true }, ...columnas.filter((c) => c.campo !== 'paciente')]
}

export function ajustesDeCarteleraDesdeElBackend(respuesta: AjustesDeCarteleraDelBackend): AjustesDeCartelera {
  return {
    columnas: conAlgunaActiva(conPacienteEnVezDelCodigo(columnasDesdeElBackend(respuesta.columns), respuesta.columns)),
    abreviaturas: abreviaturasDesdeElBackend(respuesta.abbreviations),
    fondo: fondoDesdeElBackend(respuesta.background),
    version: respuesta.version,
  }
}

/** El cuerpo del PUT: todo junto, con la `version` vista. */
export function cuerpoDeAjustesDeCartelera(ajustes: AjustesDeCartelera): CuerpoDeAjustesDeCartelera {
  return {
    columns: columnasParaElBackend(ajustes.columnas),
    abbreviations: abreviaturasParaElBackend(ajustes.abreviaturas),
    background: fondoParaElBackend(ajustes.fondo),
    version: ajustes.version,
  }
}
