/**
 * El formato de un archivo de citas que el Backend no conoce (SPEC-58): que
 * dato es cada columna, en que orden vienen la fecha y los nombres. TypeScript
 * puro: sin red ni React. Contrato: `lib/contratos/carga-de-agenda.ts`.
 *
 * Los ejemplos de las columnas pueden ser nombres de pacientes: solo se
 * muestran en la ventana abierta, no se guardan ni se registran.
 */
import { rechazosDeFila, type RechazoDeFila } from '@/lib/citas/carga-del-backend'
import type { CampoDelArchivo, FormatoDelArchivo, OrdenDeLaFecha, OrdenDelNombre } from '@/lib/contratos/carga-de-agenda'

type Objeto = Record<string, unknown>

const esObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)
const textoDe = (valor: unknown): string | null => (typeof valor === 'string' && valor.trim() ? valor.trim() : null)
const numeroDe = (valor: unknown): number => (typeof valor === 'number' && Number.isFinite(valor) ? valor : 0)

/** Los datos que puede traer una columna, en el orden de la lista. */
export const DATOS_DEL_ARCHIVO: readonly { campo: CampoDelArchivo; texto: string }[] = [
  { campo: 'date', texto: 'Fecha de la cita' },
  { campo: 'time', texto: 'Hora' },
  { campo: 'professional', texto: 'Médico' },
  { campo: 'patientName', texto: 'Nombre completo del paciente' },
  { campo: 'patientFirstName', texto: 'Nombres del paciente' },
  { campo: 'patientLastName', texto: 'Apellidos del paciente' },
  { campo: 'document', texto: 'Documento' },
  { campo: 'documentType', texto: 'Tipo de documento' },
  { campo: 'procedure', texto: 'Procedimiento' },
  { campo: 'cups', texto: 'CUPS' },
]

const TEXTO_DEL_DATO = Object.fromEntries(DATOS_DEL_ARCHIVO.map((d) => [d.campo, d.texto])) as Record<CampoDelArchivo, string>
const esCampo = (valor: string): valor is CampoDelArchivo => Object.hasOwn(TEXTO_DEL_DATO, valor)

export const ORDENES_DE_LA_FECHA: readonly { valor: OrdenDeLaFecha; texto: string }[] = [
  { valor: 'DMY', texto: 'Día / mes / año' },
  { valor: 'MDY', texto: 'Mes / día / año' },
  { valor: 'YMD', texto: 'Año - mes - día' },
]

export const ORDENES_DEL_NOMBRE: readonly { valor: OrdenDelNombre; texto: string }[] = [
  { valor: 'FIRST_NAME_FIRST', texto: 'Nombres primero' },
  { valor: 'LAST_NAME_FIRST', texto: 'Apellidos primero' },
]

/** Que columna trae cada dato. */
export type ColumnasElegidas = Partial<Record<CampoDelArchivo, string>>

export interface ColumnaDelArchivo {
  titulo: string
  ejemplos: string[]
}

/** El 409 `unknown-format`. Sin columnas: quien carga no es administrador y solo se le dice el mensaje. */
export interface FormatoDesconocido {
  mensaje: string
  columnas: ColumnaDelArchivo[]
  propuesta: { columnas: ColumnasElegidas; ordenDeLaFecha: OrdenDeLaFecha; ordenDelNombre: OrdenDelNombre }
}

function ordenDeLaFechaDe(valor: unknown): OrdenDeLaFecha {
  return ORDENES_DE_LA_FECHA.find((o) => o.valor === valor)?.valor ?? 'DMY'
}

function ordenDelNombreDe(valor: unknown): OrdenDelNombre {
  return ORDENES_DEL_NOMBRE.find((o) => o.valor === valor)?.valor ?? 'FIRST_NAME_FIRST'
}

/** Solo los datos conocidos con un titulo escrito. */
function columnasElegidasDe(valor: unknown): ColumnasElegidas {
  if (!esObjeto(valor)) return {}
  return Object.fromEntries(Object.entries(valor).filter(([campo, titulo]) => esCampo(campo) && textoDe(titulo) !== null)) as ColumnasElegidas
}

export function formatoDesconocido(cuerpo: unknown): FormatoDesconocido | null {
  if (!esObjeto(cuerpo) || cuerpo.requiresConfirmation !== 'unknown-format') return null
  const propuesta = esObjeto(cuerpo.suggested) ? cuerpo.suggested : {}
  return {
    mensaje: textoDe(cuerpo.message) ?? 'Este archivo tiene un formato nuevo.',
    columnas: (Array.isArray(cuerpo.columns) ? cuerpo.columns : []).flatMap((columna): ColumnaDelArchivo[] => {
      // El titulo viaja tal cual: el Backend lo busca asi en el archivo.
      if (!esObjeto(columna) || typeof columna.header !== 'string' || !columna.header.trim()) return []
      const ejemplos = Array.isArray(columna.samples) ? columna.samples.map((e) => String(e ?? '').trim()).filter(Boolean) : []
      return [{ titulo: columna.header, ejemplos }]
    }),
    propuesta: {
      columnas: columnasElegidasDe(propuesta.columns),
      ordenDeLaFecha: ordenDeLaFechaDe(propuesta.dateOrder),
      ordenDelNombre: ordenDelNombreDe(propuesta.nameOrder),
    },
  }
}

/** El dato que trae una columna, o `null` si no se usa. */
export function datoDeLaColumna(elegidas: ColumnasElegidas, titulo: string): CampoDelArchivo | null {
  return DATOS_DEL_ARCHIVO.find((d) => elegidas[d.campo] === titulo)?.campo ?? null
}

/** Una columna, un dato; un dato, una columna: el que ya estaba en otra se pasa a esta. */
export function conDatoEnLaColumna(elegidas: ColumnasElegidas, titulo: string, campo: string): ColumnasElegidas {
  const otras = Object.fromEntries(Object.entries(elegidas).filter(([c, t]) => t !== titulo && c !== campo)) as ColumnasElegidas
  return esCampo(campo) ? { ...otras, [campo]: titulo } : otras
}

/** Lo que falta (o sobra) para poder leer el archivo, dicho a quien lo configura; `null` si esta completo. */
export function problemaDeLasColumnas(elegidas: ColumnasElegidas): string | null {
  const faltan: string[] = []
  if (!elegidas.date) faltan.push('la fecha')
  if (!elegidas.professional) faltan.push('el médico')
  const porPartes = Boolean(elegidas.patientFirstName || elegidas.patientLastName)
  if (elegidas.patientName && porPartes) return 'El paciente va en una columna (nombre completo) o en dos (nombres y apellidos). Deja solo una de las dos formas.'
  if (!elegidas.patientName) {
    if (!porPartes) faltan.push('el nombre del paciente')
    else if (!elegidas.patientFirstName) faltan.push('los nombres del paciente')
    else if (!elegidas.patientLastName) faltan.push('los apellidos del paciente')
  }
  if (faltan.length === 0) return null
  return `Falta decir qué columna trae ${new Intl.ListFormat('es').format(faltan)}.`
}

const NOMBRES_RESERVADOS = new Set(['saludplus', 'kubapp'])
export const MAXIMO_DEL_NOMBRE_DE_FORMATO = 60

export function problemaDelNombreDelFormato(nombre: string): string | null {
  const limpio = nombre.trim()
  if (!limpio) return 'Escribe un nombre para el formato.'
  if (limpio.length > MAXIMO_DEL_NOMBRE_DE_FORMATO) return `El nombre tiene máximo ${MAXIMO_DEL_NOMBRE_DE_FORMATO} letras.`
  if (NOMBRES_RESERVADOS.has(limpio.toLowerCase().replace(/\s+/g, ''))) return 'Ese nombre ya lo usa el sistema. Escribe otro.'
  return null
}

/** El `format` que se manda en el multipart. Sin nombre sirve para la vista previa. */
export function formatoParaElBackend(formato: {
  nombre?: string
  columnas: ColumnasElegidas
  ordenDeLaFecha: OrdenDeLaFecha
  ordenDelNombre: OrdenDelNombre
}): FormatoDelArchivo {
  const nombre = formato.nombre?.trim()
  return { ...(nombre ? { name: nombre } : {}), columns: formato.columnas, dateOrder: formato.ordenDeLaFecha, nameOrder: formato.ordenDelNombre }
}

// ---------------------------------------------------------------------------
// Vista previa
// ---------------------------------------------------------------------------

export interface CitaDeLaVistaPrevia {
  fila: number
  fecha: string
  hora: string
  paciente: string
  documento: string | null
  medico: string
}

export interface VistaPreviaDeCarga {
  validas: number
  rechazadas: number
  fechas: string[]
  citas: CitaDeLaVistaPrevia[]
  /** Los primeros que no entrarian, con su motivo. */
  problemas: RechazoDeFila[]
}

export function vistaPreviaDesdeBackend(cuerpo: unknown): VistaPreviaDeCarga | null {
  if (!esObjeto(cuerpo) || typeof cuerpo.valid !== 'number') return null
  return {
    validas: cuerpo.valid,
    rechazadas: numeroDe(cuerpo.rejected),
    fechas: (Array.isArray(cuerpo.dates) ? cuerpo.dates : []).filter((f): f is string => typeof f === 'string'),
    citas: (Array.isArray(cuerpo.rows) ? cuerpo.rows : []).filter(esObjeto).map((fila, n) => ({
      fila: numeroDe(fila.row) || n + 1,
      fecha: textoDe(fila.date) ?? '',
      hora: textoDe(fila.time) ?? '',
      paciente: textoDe(fila.patientName) ?? '',
      documento: textoDe(fila.patientDocument),
      medico: textoDe(fila.professional) ?? '',
    })),
    problemas: rechazosDeFila(cuerpo.errors),
  }
}

// ---------------------------------------------------------------------------
// Formatos guardados (Ajustes)
// ---------------------------------------------------------------------------

export interface FormatoGuardado {
  id: string
  nombre: string
  /** "Fecha de la cita" y el titulo de su columna, en el orden de la lista. */
  columnas: { dato: string; titulo: string }[]
  /** Como leerlo: orden de la fecha y de los nombres. */
  lectura: string
  actualizado: string | null
}

export function formatosGuardadosDesdeBackend(cuerpo: unknown): FormatoGuardado[] {
  if (!Array.isArray(cuerpo)) return []
  return cuerpo.flatMap((dto): FormatoGuardado[] => {
    if (!esObjeto(dto)) return []
    const id = textoDe(dto.id)
    const nombre = textoDe(dto.name)
    if (!id || !nombre) return []
    const elegidas = columnasElegidasDe(dto.columns)
    const fecha = ORDENES_DE_LA_FECHA.find((o) => o.valor === dto.dateOrder)
    const nombres = ORDENES_DEL_NOMBRE.find((o) => o.valor === dto.nameOrder)
    return [
      {
        id,
        nombre,
        columnas: DATOS_DEL_ARCHIVO.flatMap((d) => (elegidas[d.campo] ? [{ dato: d.texto, titulo: elegidas[d.campo] as string }] : [])),
        lectura: [fecha?.texto, nombres?.texto].filter(Boolean).join(' · '),
        actualizado: textoDe(dto.updatedAt),
      },
    ]
  })
}
