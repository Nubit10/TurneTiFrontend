/**
 * Traer la agenda del sistema del negocio (SPEC-42): el formulario del
 * conector, el cuerpo que se manda al Backend, los errores por campo y el
 * estado en palabras. TypeScript puro.
 *
 * Los errores se guardan con la ruta del campo del Backend
 * (`mapping.listPath`): así el 400 `{ field, message }` y la revisión local
 * caen en el mismo lugar del formulario.
 *
 * SPEC-46: el conector tiene adaptadores. `generic` es el formulario de
 * SPEC-42; `saludplus` pide solo ambiente, Client ID, secreto e institución.
 */
import type {
  Adaptador,
  AmbienteDeSaludPlus,
  CamposDeLaCita,
  Conector,
  CuerpoDelConector,
  CuerpoGenerico,
  EstadoDeCita,
  FormatoDeFecha,
  MedicoSinEnlazar,
  NombreDeSecreto,
  ResumenDelDia,
  TipoDeCredencial,
  TipoDePaginacion,
} from '@/lib/contratos/conector-de-agenda'
import type { Integracion } from '@/lib/contratos/integraciones'
import { haceCuanto, fechaCorta } from './panel'

export interface FilaClaveValor {
  clave: string
  valor: string
}

export interface FilaDeEstado {
  valor: string
  estado: EstadoDeCita
}

export type CampoDeLaCita = keyof CamposDeLaCita

export interface FormularioDelConector {
  /** SPEC-46: `null` = todavía no eligió (conector nuevo). */
  sistema: Adaptador | null
  integracionId: string
  encendido: boolean
  credencial: TipoDeCredencial
  usuario: string
  nombreDeCabecera: string
  urlDeIngreso: string
  cuerpoDeIngreso: string
  rutaDelToken: string
  minutosDelToken: string
  urlDelToken: string
  clienteId: string
  alcance: string
  /** Vacío = no se manda (se conserva el guardado). */
  secretos: Record<NombreDeSecreto, string>
  metodo: 'GET' | 'POST'
  url: string
  cabeceras: FilaClaveValor[]
  cuerpo: string
  variables: FilaClaveValor[]
  paginacion: TipoDePaginacion
  empiezaEn: 0 | 1
  rutaDelCursor: string
  maxPaginas: string
  rutaDeLaLista: string
  formatoDeFecha: FormatoDeFecha
  campos: Record<CampoDeLaCita, string>
  estados: FilaDeEstado[]
  cadaMinutos: string
  desde: string
  hasta: string
  dias: 'today' | 'todayAndTomorrow'
  /** Salud Plus (SPEC-46); su secreto va en `secretos.clientSecret`. */
  ambiente: AmbienteDeSaludPlus
  clienteDeSaludPlus: string
  institucion: string
}

export const SISTEMAS: ReadonlyArray<{ sistema: Adaptador; texto: string; ayuda: string }> = [
  { sistema: 'saludplus', texto: 'Salud Plus', ayuda: 'DigiTurno ya sabe hablar con Salud Plus: solo pide el ambiente y las credenciales.' },
  { sistema: 'generic', texto: 'Otro sistema', ayuda: 'Se configura a mano: credenciales, dirección y dónde viene cada dato.' },
]

export const AMBIENTES_DE_SALUD_PLUS: ReadonlyArray<{ ambiente: AmbienteDeSaludPlus; texto: string }> = [
  { ambiente: 'pruebas', texto: 'Pruebas' },
  { ambiente: 'preprod', texto: 'Preproducción' },
  { ambiente: 'produccion', texto: 'Producción' },
]

const esAmbiente = (valor: string | undefined): valor is AmbienteDeSaludPlus => AMBIENTES_DE_SALUD_PLUS.some((a) => a.ambiente === valor)

export const TIPOS_DE_CREDENCIAL: ReadonlyArray<{ tipo: TipoDeCredencial; texto: string; ayuda: string }> = [
  { tipo: 'none', texto: 'Sin credenciales', ayuda: 'La dirección responde sin pedir nada.' },
  { tipo: 'basic', texto: 'Usuario y contraseña (Basic)', ayuda: 'Se mandan en la cabecera Authorization.' },
  { tipo: 'bearer', texto: 'Token fijo (Bearer)', ayuda: 'Un token que no vence: «Authorization: Bearer …».' },
  { tipo: 'header', texto: 'Llave en una cabecera', ayuda: 'Por ejemplo «X-Api-Key: …».' },
  { tipo: 'login', texto: 'Iniciar sesión y usar su token', ayuda: 'DigiTurno entra con usuario y contraseña y usa el token que le dan.' },
  { tipo: 'oauth2', texto: 'OAuth 2 (client credentials)', ayuda: 'Pide el token con el id y el secreto del cliente.' },
]

/** El secreto que usa cada tipo (ninguno en `none`). */
export const SECRETO_DEL_TIPO: Record<TipoDeCredencial, NombreDeSecreto | null> = {
  none: null,
  basic: 'password',
  bearer: 'token',
  header: 'headerValue',
  login: 'password',
  oauth2: 'clientSecret',
}

export const TEXTO_DEL_SECRETO: Record<NombreDeSecreto, string> = {
  password: 'Contraseña',
  token: 'Token',
  headerValue: 'Valor de la cabecera',
  clientSecret: 'Secreto del cliente',
}

export const FORMATOS_DE_FECHA: ReadonlyArray<{ formato: FormatoDeFecha; ejemplo: string }> = [
  { formato: 'YYYY-MM-DD', ejemplo: '2026-12-13' },
  { formato: 'DD/MM/YYYY', ejemplo: '13/12/2026' },
  { formato: 'MM/DD/YYYY', ejemplo: '12/13/2026' },
  { formato: 'DD-MM-YYYY', ejemplo: '13-12-2026' },
  { formato: 'YYYYMMDD', ejemplo: '20261213' },
  { formato: 'ISO', ejemplo: '2026-12-13T08:30:00 (fecha y hora juntas)' },
]

/** Una fila por campo de DigiTurno, en el orden en que se piensa una cita. */
export const CAMPOS_DE_LA_CITA: ReadonlyArray<{ campo: CampoDeLaCita; texto: string; obligatorio: boolean; ejemplo: string }> = [
  { campo: 'externalId', texto: 'Id de la cita', obligatorio: true, ejemplo: '$.id' },
  { campo: 'patientDocument', texto: 'Documento del paciente', obligatorio: true, ejemplo: '$.paciente.documento' },
  { campo: 'patientName', texto: 'Nombre del paciente', obligatorio: true, ejemplo: '$.paciente.nombre' },
  { campo: 'documentType', texto: 'Tipo de documento', obligatorio: false, ejemplo: '$.paciente.tipoDoc' },
  { campo: 'professionalKey', texto: 'Médico (documento o código)', obligatorio: true, ejemplo: '$.medico.documento' },
  { campo: 'serviceKey', texto: 'Servicio', obligatorio: false, ejemplo: '$.servicio' },
  { campo: 'date', texto: 'Fecha', obligatorio: true, ejemplo: '$.fecha' },
  { campo: 'time', texto: 'Hora', obligatorio: true, ejemplo: '$.hora' },
  { campo: 'status', texto: 'Estado', obligatorio: false, ejemplo: '$.estado' },
  { campo: 'procedure', texto: 'Procedimiento', obligatorio: false, ejemplo: '$.procedimiento' },
  { campo: 'cups', texto: 'Código CUPS', obligatorio: false, ejemplo: '$.cups' },
]

export const TEXTO_DEL_ESTADO: Record<EstadoDeCita, string> = {
  SCHEDULED: 'Programada',
  CANCELLED: 'Cancelada',
  IGNORE: 'Ignorar',
}

/** La hora es obligatoria salvo cuando la fecha ya la trae (ISO). */
export function campoObligatorio(campo: CampoDeLaCita, formato: FormatoDeFecha): boolean {
  if (campo === 'time') return formato !== 'ISO'
  return CAMPOS_DE_LA_CITA.find((c) => c.campo === campo)?.obligatorio ?? false
}

const CAMPOS_VACIOS = Object.fromEntries(CAMPOS_DE_LA_CITA.map((c) => [c.campo, ''])) as Record<CampoDeLaCita, string>
const SECRETOS_VACIOS: Record<NombreDeSecreto, string> = { password: '', token: '', headerValue: '', clientSecret: '' }

export function formularioVacio(integracionId = '', sistema: Adaptador | null = null): FormularioDelConector {
  return {
    sistema,
    integracionId,
    encendido: true,
    credencial: 'none',
    usuario: '',
    nombreDeCabecera: 'X-Api-Key',
    urlDeIngreso: '',
    cuerpoDeIngreso: '{"usuario":"{{username}}","clave":"{{password}}"}',
    rutaDelToken: '$.token',
    minutosDelToken: '30',
    urlDelToken: '',
    clienteId: '',
    alcance: '',
    secretos: { ...SECRETOS_VACIOS },
    metodo: 'GET',
    url: '',
    cabeceras: [],
    cuerpo: '',
    variables: [],
    paginacion: 'none',
    empiezaEn: 1,
    rutaDelCursor: '',
    maxPaginas: '20',
    rutaDeLaLista: '',
    formatoDeFecha: 'YYYY-MM-DD',
    campos: { ...CAMPOS_VACIOS },
    estados: [],
    cadaMinutos: '10',
    desde: '06:00',
    hasta: '20:00',
    dias: 'today',
    ambiente: 'pruebas',
    clienteDeSaludPlus: '',
    institucion: '',
  }
}

/** El sistema del conector guardado (un Backend anterior a SPEC-46 no lo dice: genérico). */
export function sistemaDelConector(c: Pick<Conector, 'adapter'>): Adaptador {
  return c.adapter === 'saludplus' ? 'saludplus' : 'generic'
}

/**
 * Los secretos guardados que sirven para el sistema elegido. Pasarse de
 * sistema los borra al guardar: entonces no hay ninguno.
 */
export function secretosQueSirven(c: Pick<Conector, 'adapter' | 'secretsSet'> | null, sistema: Adaptador | null): Record<NombreDeSecreto, boolean> | null {
  if (!c || !sistema || sistemaDelConector(c) !== sistema) return null
  return c.secretsSet
}

const filas = (registro: Record<string, string> | undefined): FilaClaveValor[] =>
  Object.entries(registro ?? {}).map(([clave, valor]) => ({ clave, valor: String(valor) }))

/** El formulario con lo que ya está guardado. Los secretos quedan vacíos: nunca vuelven. */
export function formularioDesdeConector(c: Conector): FormularioDelConector {
  const base = formularioVacio(c.integrationId, sistemaDelConector(c))
  const campos = { ...CAMPOS_VACIOS }
  for (const { campo } of CAMPOS_DE_LA_CITA) campos[campo] = c.mapping?.fields[campo] ?? ''
  const auth = c.auth ?? { type: 'none' as const }
  const request = c.request
  const mapping = c.mapping
  return {
    ...base,
    encendido: c.isActive !== false,
    credencial: auth.type,
    usuario: auth.username ?? '',
    nombreDeCabecera: auth.headerName ?? base.nombreDeCabecera,
    urlDeIngreso: auth.loginUrl ?? '',
    cuerpoDeIngreso: auth.loginBody ?? base.cuerpoDeIngreso,
    rutaDelToken: auth.tokenPath ?? base.rutaDelToken,
    minutosDelToken: auth.tokenTtlMinutes !== undefined ? String(auth.tokenTtlMinutes) : base.minutosDelToken,
    urlDelToken: auth.tokenUrl ?? '',
    clienteId: auth.clientId ?? '',
    alcance: auth.scope ?? '',
    metodo: request?.method ?? 'GET',
    url: request?.url ?? '',
    cabeceras: filas(request?.headers),
    cuerpo: request?.body ?? '',
    variables: filas(request?.variables),
    paginacion: request?.pagination?.type ?? 'none',
    empiezaEn: request?.pagination?.startAt ?? 1,
    rutaDelCursor: request?.pagination?.cursorPath ?? '',
    maxPaginas: request?.pagination?.maxPages !== undefined ? String(request.pagination.maxPages) : base.maxPaginas,
    rutaDeLaLista: mapping?.listPath ?? '',
    formatoDeFecha: mapping?.dateFormat ?? 'YYYY-MM-DD',
    campos,
    estados: Object.entries(mapping?.statusMap ?? {}).map(([valor, estado]) => ({ valor, estado })),
    ambiente: esAmbiente(c.saludplus?.environment) ? c.saludplus.environment : base.ambiente,
    clienteDeSaludPlus: c.saludplus?.clientId ?? '',
    institucion: c.saludplus?.idInstitucion != null ? String(c.saludplus.idInstitucion) : '',
    cadaMinutos: c.schedule?.everyMinutes !== undefined ? String(c.schedule.everyMinutes) : base.cadaMinutos,
    desde: c.schedule?.from ?? base.desde,
    hasta: c.schedule?.to ?? base.hasta,
    dias: c.schedule?.days ?? base.dias,
  }
}

function registro(lista: FilaClaveValor[]): Record<string, string> | undefined {
  const pares = lista.map((f) => [f.clave.trim(), f.valor] as const).filter(([clave]) => clave !== '')
  return pares.length ? Object.fromEntries(pares) : undefined
}

const numero = (texto: string): number | undefined => {
  const limpio = texto.trim()
  if (!/^\d+$/.test(limpio)) return undefined
  return Number(limpio)
}

const texto = (valor: string): string | undefined => {
  const limpio = valor.trim()
  return limpio === '' ? undefined : limpio
}

/**
 * Lo que va en `PUT` y en `test`. Solo los campos del tipo de credencial
 * elegido, solo el secreto de ese tipo y solo si se escribió (vacío = se
 * conserva el guardado), cuerpo solo con POST.
 */
export function cuerpoDelFormulario(f: FormularioDelConector): CuerpoDelConector {
  const schedule = { everyMinutes: numero(f.cadaMinutos), from: f.desde, to: f.hasta, days: f.dias }
  if (f.sistema === 'saludplus') {
    const secreto = f.secretos.clientSecret
    return quitarIndefinidos({
      adapter: 'saludplus' as const,
      integrationId: f.integracionId,
      isActive: f.encendido,
      saludplus: { environment: f.ambiente, clientId: f.clienteDeSaludPlus.trim(), idInstitucion: numero(f.institucion) ?? null },
      secrets: secreto !== '' ? { clientSecret: secreto } : undefined,
      schedule,
    })
  }
  const auth: CuerpoGenerico['auth'] = { type: f.credencial }
  if (f.credencial === 'basic' || f.credencial === 'login') auth.username = f.usuario.trim()
  if (f.credencial === 'header') auth.headerName = f.nombreDeCabecera.trim()
  if (f.credencial === 'login') {
    auth.loginUrl = f.urlDeIngreso.trim()
    auth.loginBody = f.cuerpoDeIngreso
    auth.tokenPath = f.rutaDelToken.trim()
    auth.tokenTtlMinutes = numero(f.minutosDelToken)
  }
  if (f.credencial === 'oauth2') {
    auth.tokenUrl = f.urlDelToken.trim()
    auth.clientId = f.clienteId.trim()
    auth.scope = texto(f.alcance)
  }

  const secreto = SECRETO_DEL_TIPO[f.credencial]
  const valorDelSecreto = secreto ? f.secretos[secreto] : ''

  const pagination: NonNullable<CuerpoGenerico['request']['pagination']> = { type: f.paginacion }
  if (f.paginacion === 'page') pagination.startAt = f.empiezaEn
  if (f.paginacion === 'cursor') pagination.cursorPath = f.rutaDelCursor.trim()
  if (f.paginacion !== 'none') pagination.maxPages = numero(f.maxPaginas)

  const fields = {} as CamposDeLaCita
  for (const { campo } of CAMPOS_DE_LA_CITA) {
    const valor = texto(f.campos[campo])
    if (valor !== undefined) fields[campo] = valor
  }

  const estados = f.estados.filter((e) => e.valor.trim() !== '')
  return quitarIndefinidos({
    adapter: 'generic' as const,
    integrationId: f.integracionId,
    isActive: f.encendido,
    auth,
    secrets: secreto && valorDelSecreto !== '' ? { [secreto]: valorDelSecreto } : undefined,
    request: {
      method: f.metodo,
      url: f.url.trim(),
      headers: registro(f.cabeceras),
      body: f.metodo === 'POST' ? (texto(f.cuerpo) ?? null) : undefined,
      variables: registro(f.variables),
      pagination,
    },
    mapping: {
      listPath: f.rutaDeLaLista.trim(),
      dateFormat: f.formatoDeFecha,
      fields,
      statusMap: estados.length ? Object.fromEntries(estados.map((e) => [e.valor.trim(), e.estado])) : undefined,
    },
    schedule,
  })
}

/** JSON.stringify ya los quita, pero así las pruebas comparan el objeto limpio. */
function quitarIndefinidos<T>(valor: T): T {
  if (Array.isArray(valor) || valor === null || typeof valor !== 'object') return valor
  return Object.fromEntries(
    Object.entries(valor as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, quitarIndefinidos(v)]),
  ) as T
}

export type ErroresDelFormulario = Partial<Record<string, string>>

const RUTA_JSON = /^\$(\.[A-Za-z_$][\w$-]*|\[\d+\])*$/

/** Rutas `$.a.b` o `$.lista[0].id`, sin comodines. */
export function esRutaJson(ruta: string): boolean {
  return RUTA_JSON.test(ruta.trim())
}

const RUTA_NO_VALIDA = 'Escríbela como $.datos.citas (empieza con $ y va con puntos).'
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/

/**
 * Lo que se puede ver sin preguntar al servidor: obligatorios y forma de las
 * rutas. Con la ruta del campo del Backend como llave. Vacío = se puede mandar.
 */
export function revisarFormulario(f: FormularioDelConector, secretosGuardados: Record<NombreDeSecreto, boolean> | null = null): ErroresDelFormulario {
  const errores: ErroresDelFormulario = {}
  const falta = (ruta: string, valor: string, mensaje = 'Falta este dato.') => {
    if (valor.trim() === '') errores[ruta] = mensaje
  }
  if (!f.sistema) {
    errores.adapter = 'Elige qué sistema usa el negocio.'
    return errores
  }
  if (f.sistema === 'saludplus') {
    falta('integrationId', f.integracionId, 'Elige la conexión con la que entra la agenda.')
    falta('saludplus.clientId', f.clienteDeSaludPlus)
    if (f.clienteDeSaludPlus.trim().length > 200) errores['saludplus.clientId'] = 'Máximo 200 caracteres.'
    if (f.secretos.clientSecret === '' && secretosGuardados?.clientSecret !== true) errores['secrets.clientSecret'] = 'Falta el secreto.'
    const institucion = f.institucion.trim()
    if (institucion !== '' && (numero(institucion) === undefined || Number(institucion) < 1)) errores['saludplus.idInstitucion'] = 'Un número entero desde 1, o vacío.'
    revisarCalendario(f, errores)
    return errores
  }
  const ruta = (llave: string, valor: string) => {
    if (valor.trim() !== '' && !esRutaJson(valor)) errores[llave] = RUTA_NO_VALIDA
  }

  falta('integrationId', f.integracionId, 'Elige la conexión con la que entra la agenda.')
  if (f.credencial === 'basic' || f.credencial === 'login') falta('auth.username', f.usuario)
  if (f.credencial === 'header') falta('auth.headerName', f.nombreDeCabecera)
  if (f.credencial === 'login') {
    falta('auth.loginUrl', f.urlDeIngreso)
    falta('auth.tokenPath', f.rutaDelToken)
    ruta('auth.tokenPath', f.rutaDelToken)
    const minutos = numero(f.minutosDelToken)
    if (minutos === undefined || minutos < 1 || minutos > 1440) errores['auth.tokenTtlMinutes'] = 'Entre 1 y 1440 minutos.'
  }
  if (f.credencial === 'oauth2') {
    falta('auth.tokenUrl', f.urlDelToken)
    falta('auth.clientId', f.clienteId)
  }

  if (f.url.trim() === '') errores['request.url'] = 'Falta la dirección.'
  else if (!/^https?:\/\//i.test(f.url.trim())) errores['request.url'] = 'Empieza con https:// (o http://).'
  if (f.paginacion === 'cursor') {
    falta('request.pagination.cursorPath', f.rutaDelCursor)
    ruta('request.pagination.cursorPath', f.rutaDelCursor)
  }
  if (f.paginacion !== 'none') {
    const paginas = numero(f.maxPaginas)
    if (paginas === undefined || paginas < 1) errores['request.pagination.maxPages'] = 'Un número desde 1.'
  }

  falta('mapping.listPath', f.rutaDeLaLista, 'Falta dónde está la lista de citas.')
  ruta('mapping.listPath', f.rutaDeLaLista)
  for (const { campo } of CAMPOS_DE_LA_CITA) {
    const llave = `mapping.fields.${campo}`
    if (campoObligatorio(campo, f.formatoDeFecha)) falta(llave, f.campos[campo])
    ruta(llave, f.campos[campo])
  }
  const valores = f.estados.map((e) => e.valor.trim()).filter(Boolean)
  if (new Set(valores).size !== valores.length) errores['mapping.statusMap'] = 'Hay un estado repetido.'

  revisarCalendario(f, errores)
  return errores
}

function revisarCalendario(f: FormularioDelConector, errores: ErroresDelFormulario) {
  const minutos = numero(f.cadaMinutos)
  if (minutos === undefined || minutos < 5 || minutos > 60) errores['schedule.everyMinutes'] = 'Entre 5 y 60 minutos.'
  if (!HORA.test(f.desde)) errores['schedule.from'] = 'Hora como 06:00.'
  if (!HORA.test(f.hasta)) errores['schedule.to'] = 'Hora como 20:00.'
  else if (HORA.test(f.desde) && f.desde >= f.hasta) errores['schedule.to'] = 'Tiene que ser después de «Desde».'
}

/** El 400 del Backend: `{ field, message }`. Sin `field`, `null`. */
export function errorDelCampo(cuerpo: unknown): { campo: string; mensaje: string } | null {
  if (typeof cuerpo !== 'object' || cuerpo === null) return null
  const { field, message } = cuerpo as { field?: unknown; message?: unknown }
  if (typeof field !== 'string' || field === '') return null
  const mensaje = Array.isArray(message) ? message.filter((m) => typeof m === 'string').join(' ') : typeof message === 'string' ? message : ''
  return { campo: field, mensaje: mensaje || 'Este dato no es válido.' }
}

/** El bloque donde vive un campo (para abrirlo y bajar hasta él). */
export type BloqueDelFormulario = 'credenciales' | 'peticion' | 'lectura' | 'calendario' | 'conexion'

export function bloqueDelCampo(campo: string): BloqueDelFormulario {
  if (campo.startsWith('auth') || campo.startsWith('secrets') || campo.startsWith('saludplus')) return 'credenciales'
  if (campo.startsWith('request')) return 'peticion'
  if (campo.startsWith('mapping')) return 'lectura'
  if (campo.startsWith('schedule')) return 'calendario'
  return 'conexion'
}

/** Las conexiones con las que puede entrar la agenda (`appointments:write`). */
export function conexionesQueSirven(conexiones: readonly Integracion[]): Integracion[] {
  return conexiones.filter((c) => c.scopes.includes('appointments:write'))
}

/** "2026-12-13" en el formato elegido (para la ayuda de `{{dateFormatted}}`). */
export function fechaConFormato(dia: string, formato: FormatoDeFecha): string {
  const [a, m, d] = dia.split('-')
  switch (formato) {
    case 'DD/MM/YYYY':
      return `${d}/${m}/${a}`
    case 'MM/DD/YYYY':
      return `${m}/${d}/${a}`
    case 'DD-MM-YYYY':
      return `${d}-${m}-${a}`
    case 'YYYYMMDD':
      return `${a}${m}${d}`
    default:
      return dia
  }
}

/** Los marcadores que se pueden poner en la URL, con lo que valdrían hoy. */
export function marcadoresDeLaUrl(f: FormularioDelConector, hoy: string): Array<{ marcador: string; ejemplo: string }> {
  const lista = [
    { marcador: '{{date}}', ejemplo: hoy },
    { marcador: '{{dateFormatted}}', ejemplo: fechaConFormato(hoy, f.formatoDeFecha) },
  ]
  if (f.paginacion === 'page') lista.push({ marcador: '{{page}}', ejemplo: String(f.empiezaEn) })
  if (f.paginacion === 'cursor') lista.push({ marcador: '{{cursor}}', ejemplo: 'el que trajo la página anterior' })
  for (const v of f.variables) if (v.clave.trim()) lista.push({ marcador: `{{${v.clave.trim()}}}`, ejemplo: v.valor || '(vacía)' })
  return lista
}

export type TonoDelConector = 'green' | 'amber' | 'red' | 'slate' | 'blue'

export interface EstadoEnPalabras {
  tono: TonoDelConector
  titulo: string
  detalle: string | null
}

/** La tarjeta de estado: corriendo, nunca corrió, bien, falló o se detuvo. */
export function estadoDelConector(c: Pick<Conector, 'state' | 'isActive'>, ahora = Date.now()): EstadoEnPalabras {
  const { state } = c
  const exito = state.lastSuccessAt ? `Último éxito: ${fechaCorta(state.lastSuccessAt)} (${haceCuanto(state.lastSuccessAt, ahora)}).` : 'Todavía no ha funcionado ninguna vez.'
  if (state.running) return { tono: 'blue', titulo: 'Sincronizando ahora…', detalle: state.lastSuccessAt ? exito : null }
  if (!state.lastRunAt || !state.lastStatus) {
    return { tono: 'slate', titulo: 'Todavía no se ha sincronizado', detalle: c.isActive === false ? 'Está apagado: solo corre con «Sincronizar ahora».' : 'Corre solo en el horario del calendario.' }
  }
  const cuando = haceCuanto(state.lastRunAt, ahora)
  if (state.lastStatus === 'ok') return { tono: 'green', titulo: `Última sincronización: ${cuando} ✓`, detalle: null }
  if (state.lastStatus === 'stopped') {
    return {
      tono: 'amber',
      titulo: `Detenida ${cuando}: ${state.lastError ?? 'sin motivo'}`,
      detalle: `La respuesta borraría más de la mitad de las citas del día: no se cambió nada. ${exito}`,
    }
  }
  const seguidos = state.consecutiveFailures > 1 ? ` (${state.consecutiveFailures} veces seguidas)` : ''
  return { tono: 'red', titulo: `Falló ${cuando}${seguidos}: ${state.lastError ?? 'sin motivo'}`, detalle: exito }
}

/** Si el administrador tiene que enterarse estando en cualquier pantalla. */
export function necesitaAviso(c: Pick<Conector, 'state'> | null): boolean {
  if (!c || c.state.running) return false
  if (c.state.lastStatus === 'stopped') return true
  return c.state.lastStatus === 'failed' && c.state.consecutiveFailures >= 3
}

/** Las cifras de un día: creadas, actualizadas, sin cambios, canceladas y con error. */
export function cifrasDelDia(d: ResumenDelDia): Array<{ texto: string; valor: number; tono: TonoDelConector }> {
  return [
    { texto: 'creadas', valor: d.created, tono: 'green' },
    { texto: 'actualizadas', valor: d.updated, tono: 'blue' },
    { texto: 'sin cambios', valor: d.unchanged, tono: 'slate' },
    { texto: 'canceladas', valor: d.cancelled, tono: 'amber' },
    { texto: 'con error', valor: d.failed + d.mappingErrors, tono: 'red' },
  ]
}

/** «1 cita espera…» / «N citas esperan…» (SPEC-46). `null` sin pendientes. */
export function textoDePacientesPendientes(pendientes: number | undefined): string | null {
  if (!pendientes || pendientes < 1) return null
  return pendientes === 1
    ? '1 cita espera los datos del paciente; se carga en los próximos ciclos.'
    : `${pendientes} citas esperan los datos del paciente; se cargan en los próximos ciclos.`
}

/** El campo de un error de lectura, en palabras («paciente» de Salud Plus). */
export function textoDelCampoConError(campo: string | null): string | null {
  if (campo === 'paciente') return 'Paciente'
  return campo
}

/**
 * Los médicos de Salud Plus sin enlazar (SPEC-46): de la prueba o de los días
 * del último resumen, una vez cada uno (sumando sus citas) y sin los que ya se
 * enlazaron después de esa lectura. Los de más citas primero.
 */
export function medicosSinEnlazar(
  listas: ReadonlyArray<readonly MedicoSinEnlazar[] | undefined>,
  enlaces: Record<string, string> | undefined,
): MedicoSinEnlazar[] {
  const porId = new Map<string, MedicoSinEnlazar>()
  for (const lista of listas) {
    for (const m of lista ?? []) {
      if (enlaces?.[m.externalUserId]) continue
      const antes = porId.get(m.externalUserId)
      porId.set(m.externalUserId, antes ? { ...antes, appointments: antes.appointments + m.appointments } : { ...m })
    }
  }
  return [...porId.values()].sort((a, b) => b.appointments - a.appointments || a.name.localeCompare(b.name, 'es'))
}

/** «2 médicos de Salud Plus sin enlazar (14 citas sin cargar)». */
export function textoDeSinEnlazar(medicos: readonly MedicoSinEnlazar[]): string {
  const citas = medicos.reduce((suma, m) => suma + m.appointments, 0)
  const quienes = medicos.length === 1 ? '1 médico de Salud Plus sin enlazar' : `${medicos.length} médicos de Salud Plus sin enlazar`
  return `${quienes} (${citas === 1 ? '1 cita sin cargar' : `${citas} citas sin cargar`})`
}

export interface EnlaceDeMedico {
  externalUserId: string
  /** El nombre en Salud Plus, si alguna lectura lo trajo. */
  nombreEnSaludPlus: string | null
  professionalId: string
  /** `null` si ese médico ya no está en la lista de DigiTurno. */
  nombreEnDigiTurno: string | null
}

/** Los enlaces guardados con los nombres a la vista, por nombre en DigiTurno. */
export function enlacesConNombre(
  enlaces: Record<string, string> | undefined,
  medicos: ReadonlyArray<{ id: string; nombre: string }>,
  conocidos: readonly MedicoSinEnlazar[] = [],
): EnlaceDeMedico[] {
  const nombres = new Map(medicos.map((m) => [m.id, m.nombre]))
  const deSaludPlus = new Map(conocidos.map((m) => [m.externalUserId, m.name]))
  return Object.entries(enlaces ?? {})
    .map(([externalUserId, professionalId]) => ({
      externalUserId,
      nombreEnSaludPlus: deSaludPlus.get(externalUserId) ?? null,
      professionalId,
      nombreEnDigiTurno: nombres.get(professionalId) ?? null,
    }))
    .sort((a, b) => (a.nombreEnDigiTurno ?? '￿').localeCompare(b.nombreEnDigiTurno ?? '￿', 'es'))
}
