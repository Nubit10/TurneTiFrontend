/**
 * Formulario del inicio de sesión con el sistema del negocio (SPEC-44).
 * TypeScript puro: sin red ni React.
 *
 * Los errores usan la ruta del Backend (`config.success.path`) como llave,
 * igual que el 400 del `PUT`: así el error local y el del servidor caen en el
 * mismo campo.
 */
import type {
  CuerpoDelProveedor,
  FormatoDelCuerpo,
  ProveedorDeIngreso,
  ResultadoDeLaPruebaDeIngreso,
  ValorEsperado,
} from '@/lib/contratos/inicio-de-sesion-externo'

export interface FilaDeCabecera {
  clave: string
  valor: string
}

export interface CabeceraSecreta {
  nombre: string
  /** Lo escrito ahora; vacío = se queda la guardada (si la hay). */
  valor: string
  /** Ya estaba guardada en el Backend. */
  guardada: boolean
}

export interface FormularioDeIngresoExterno {
  nombre: string
  encendido: boolean
  url: string
  formato: FormatoDelCuerpo
  cuerpo: string
  cabeceras: FilaDeCabecera[]
  secretas: CabeceraSecreta[]
  /** Guardadas que se quitaron (se mandan con ""). */
  secretasQuitadas: string[]
  /** "200, 201". */
  codigos: string
  rutaDeExito: string
  valorDeExito: string
  rutaDelNombre: string
  rutaDeActiva: string
  valorDeActiva: string
  /** En segundos, como texto del campo. */
  segundos: string
}

export type ErroresDelIngresoExterno = Record<string, string>

export const MARCADOR_USUARIO = '{{username}}'
export const MARCADOR_CLAVE = '{{password}}'

export const PLANTILLA_DEL_CUERPO: Record<FormatoDelCuerpo, string> = {
  json: '{ "usuario": "{{username}}", "clave": "{{password}}" }',
  form: 'usuario={{username}}&clave={{password}}',
}

export const SEGUNDOS_DE_FABRICA = 8

export function formularioVacio(): FormularioDeIngresoExterno {
  return {
    nombre: '',
    encendido: true,
    url: '',
    formato: 'json',
    cuerpo: PLANTILLA_DEL_CUERPO.json,
    cabeceras: [],
    secretas: [],
    secretasQuitadas: [],
    codigos: '200',
    rutaDeExito: '',
    valorDeExito: '',
    rutaDelNombre: '',
    rutaDeActiva: '',
    valorDeActiva: '',
    segundos: String(SEGUNDOS_DE_FABRICA),
  }
}

/** Un valor esperado como texto del campo: `["ACTIVO","A"]` → "ACTIVO, A". */
export function textoDelValor(valor: ValorEsperado | null | undefined): string {
  if (valor === null || valor === undefined) return ''
  return Array.isArray(valor) ? valor.map(String).join(', ') : String(valor)
}

function unValor(texto: string): string | number | boolean {
  const t = texto.trim()
  if (t === 'true') return true
  if (t === 'false') return false
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t)
  return t
}

/** "true" → true, "1" → 1, "ACTIVO, A" → ["ACTIVO", "A"], "" → null. */
export function valorDelTexto(texto: string): ValorEsperado | null {
  const partes = texto.split(',').map((p) => p.trim()).filter(Boolean)
  if (partes.length === 0) return null
  return partes.length === 1 ? unValor(partes[0]) : partes.map(unValor)
}

/** "200, 201" → [200, 201]; `null` si alguno no es un código HTTP. */
export function codigosDelTexto(texto: string): number[] | null {
  const partes = texto.split(/[\s,]+/).filter(Boolean)
  if (partes.length === 0) return null
  const codigos = partes.map(Number)
  return codigos.every((c) => Number.isInteger(c) && c >= 100 && c <= 599) ? [...new Set(codigos)] : null
}

export function formularioDesdeProveedor(p: ProveedorDeIngreso): FormularioDeIngresoExterno {
  const c = p.config
  return {
    nombre: p.displayName,
    encendido: p.isActive,
    url: c.url,
    formato: c.format,
    cuerpo: c.body,
    cabeceras: Object.entries(c.headers ?? {}).map(([clave, valor]) => ({ clave, valor: String(valor) })),
    secretas: (p.secretHeaders ?? []).map((nombre) => ({ nombre, valor: '', guardada: true })),
    secretasQuitadas: [],
    codigos: (c.success?.status?.length ? c.success.status : [200]).join(', '),
    rutaDeExito: c.success?.path ?? '',
    valorDeExito: textoDelValor(c.success?.equals),
    rutaDelNombre: c.namePath ?? '',
    rutaDeActiva: c.active?.path ?? '',
    valorDeActiva: textoDelValor(c.active?.equals),
    segundos: String(Math.round((c.timeoutMs ?? SEGUNDOS_DE_FABRICA * 1000) / 1000)),
  }
}

const RUTA_JSON = /^\$(\.[^.\s]+|\[\d+\])*$/

/** Lo que se puede decir sin ir al servidor. */
export function revisarFormulario(f: FormularioDeIngresoExterno): ErroresDelIngresoExterno {
  const e: ErroresDelIngresoExterno = {}
  if (!f.nombre.trim()) e.displayName = 'Escribe el nombre del sistema, por ejemplo Salud Plus.'
  const url = f.url.trim()
  if (!url) e['config.url'] = 'Escribe la dirección del login del sistema.'
  else if (!/^https?:\/\/\S+$/i.test(url)) e['config.url'] = 'Debe empezar por https://'
  const faltan = [MARCADOR_USUARIO, MARCADOR_CLAVE].filter((m) => !f.cuerpo.includes(m))
  if (faltan.length) e['config.body'] = `Falta ${faltan.join(' y ')} en el cuerpo.`
  else if (f.formato === 'json' && !jsonValido(f.cuerpo)) e['config.body'] = 'No es un JSON válido. Revisa comillas y llaves.'
  if (!codigosDelTexto(f.codigos)) e['config.success.status'] = 'Escribe códigos HTTP separados por coma, por ejemplo 200, 201.'
  if (f.rutaDeExito.trim() && !RUTA_JSON.test(f.rutaDeExito.trim())) e['config.success.path'] = 'Usa una ruta como $.ok o $.data.valido'
  if (f.valorDeExito.trim() && !f.rutaDeExito.trim()) e['config.success.path'] = 'Escribe la ruta del valor que esperas.'
  if (f.rutaDelNombre.trim() && !RUTA_JSON.test(f.rutaDelNombre.trim())) e['config.namePath'] = 'Usa una ruta como $.data.nombreCompleto'
  const conRuta = Boolean(f.rutaDeActiva.trim())
  const conValor = Boolean(f.valorDeActiva.trim())
  if (conRuta && !RUTA_JSON.test(f.rutaDeActiva.trim())) e['config.active.path'] = 'Usa una ruta como $.data.estado'
  else if (conValor && !conRuta) e['config.active.path'] = 'Escribe dónde viene el estado de la cuenta.'
  else if (conRuta && !conValor) e['config.active.equals'] = 'Escribe qué valor significa «activa», por ejemplo ACTIVO.'
  const s = Number(f.segundos)
  if (!Number.isInteger(s) || s < 1 || s > 15) e['config.timeoutMs'] = 'De 1 a 15 segundos.'
  const nombres = f.cabeceras.filter((c) => c.clave.trim()).map((c) => c.clave.trim().toLowerCase())
  if (f.cabeceras.some((c) => !c.clave.trim() && c.valor.trim())) e['config.headers'] = 'Cada cabecera necesita su nombre.'
  const secretas = f.secretas.map((c) => c.nombre.trim().toLowerCase())
  if (f.secretas.some((c) => !c.nombre.trim())) e['secrets.headers'] = 'Cada cabecera secreta necesita su nombre.'
  else if (f.secretas.some((c) => !c.guardada && !c.valor)) e['secrets.headers'] = 'Escribe el valor de la cabecera secreta nueva.'
  else if (new Set(secretas).size !== secretas.length || secretas.some((n) => nombres.includes(n))) {
    e['secrets.headers'] = 'Hay una cabecera repetida. Cada nombre va una sola vez.'
  }
  return e
}

function jsonValido(cuerpo: string): boolean {
  // Los marcadores van entre comillas en JSON; se prueban como texto.
  try {
    JSON.parse(cuerpo.replaceAll(MARCADOR_USUARIO, 'u').replaceAll(MARCADOR_CLAVE, 'p'))
    return true
  } catch {
    return false
  }
}

/** El cuerpo del `PUT`. Los secretos solo van si cambian. */
export function cuerpoDelFormulario(f: FormularioDeIngresoExterno): CuerpoDelProveedor {
  const headers = Object.fromEntries(f.cabeceras.filter((c) => c.clave.trim()).map((c) => [c.clave.trim(), c.valor]))
  const rutaDeActiva = f.rutaDeActiva.trim()
  const valorDeActiva = valorDelTexto(f.valorDeActiva)
  const cuerpo: CuerpoDelProveedor = {
    kind: 'HTTP_LOGIN',
    displayName: f.nombre.trim(),
    isActive: f.encendido,
    config: {
      url: f.url.trim(),
      format: f.formato,
      body: f.cuerpo,
      headers,
      success: {
        status: codigosDelTexto(f.codigos) ?? [200],
        path: f.rutaDeExito.trim() || null,
        equals: f.rutaDeExito.trim() ? valorDelTexto(f.valorDeExito) : null,
      },
      namePath: f.rutaDelNombre.trim() || null,
      active: rutaDeActiva && valorDeActiva !== null ? { path: rutaDeActiva, equals: valorDeActiva } : null,
      timeoutMs: Math.round(Number(f.segundos) * 1000) || SEGUNDOS_DE_FABRICA * 1000,
    },
  }
  const secretos: Record<string, string | null> = {}
  for (const nombre of f.secretasQuitadas) secretos[nombre] = ''
  for (const s of f.secretas) if (s.valor) secretos[s.nombre.trim()] = s.valor
  if (Object.keys(secretos).length) cuerpo.secrets = { headers: secretos }
  return cuerpo
}

/** Quita una cabecera secreta: si estaba guardada, se manda "" al guardar. */
export function quitarSecreta(f: FormularioDeIngresoExterno, indice: number): Pick<FormularioDeIngresoExterno, 'secretas' | 'secretasQuitadas'> {
  const quitada = f.secretas[indice]
  return {
    secretas: f.secretas.filter((_, i) => i !== indice),
    secretasQuitadas: quitada?.guardada ? [...f.secretasQuitadas, quitada.nombre] : f.secretasQuitadas,
  }
}

/**
 * Pone un marcador donde está el cursor. En JSON va entre comillas, salvo que
 * ya las tenga a un lado.
 */
export function insertarMarcador(
  texto: string,
  inicio: number,
  fin: number,
  marcador: string,
  formato: FormatoDelCuerpo,
): { texto: string; cursor: number } {
  const antes = texto.slice(0, inicio)
  const despues = texto.slice(fin)
  const conComillas = formato === 'json' && !antes.endsWith('"') && !despues.startsWith('"')
  const pieza = conComillas ? `"${marcador}"` : marcador
  return { texto: antes + pieza + despues, cursor: antes.length + pieza.length }
}

export type TonoDeLaPrueba = 'green' | 'red' | 'amber'

/** El resultado de «Probar» en palabras. */
export function lecturaDeLaPrueba(r: ResultadoDeLaPruebaDeIngreso): { tono: TonoDeLaPrueba; titulo: string; detalle: string | null } {
  if (r.ok) return { tono: 'green', titulo: 'Entraría', detalle: r.name ? `Con el nombre «${r.name}».` : null }
  if (r.unavailable) {
    return {
      tono: 'amber',
      titulo: 'El sistema no respondió bien: el personal vería un error y no podría entrar.',
      detalle: r.reason ?? null,
    }
  }
  return { tono: 'red', titulo: 'No entraría', detalle: r.reason ?? null }
}

/** «Activa», «No está activa» o nada (sin regla). */
export function textoDeActiva(activa: boolean | null | undefined): string | null {
  if (activa === true) return 'Sí'
  if (activa === false) return 'No'
  return null
}

/** El nombre del sistema para los textos («Salud Plus» o el genérico). */
export function nombreDelSistema(proveedor: ProveedorDeIngreso | null | undefined): string {
  return proveedor?.displayName?.trim() || 'el sistema del negocio'
}

/** `{ provider }` del `GET`; cualquier otra forma es «sin configurar». */
export function proveedorDeLaRespuesta(v: unknown): ProveedorDeIngreso | null {
  if (typeof v !== 'object' || v === null) return null
  const p = (v as { provider?: unknown }).provider
  if (typeof p !== 'object' || p === null) return null
  const x = p as Partial<ProveedorDeIngreso>
  if (typeof x.displayName !== 'string' || typeof x.config !== 'object' || x.config === null) return null
  return {
    id: String(x.id ?? ''),
    kind: 'HTTP_LOGIN',
    displayName: x.displayName,
    isActive: x.isActive !== false,
    config: {
      url: x.config.url ?? '',
      method: 'POST',
      format: x.config.format === 'form' ? 'form' : 'json',
      body: x.config.body ?? '',
      headers: x.config.headers ?? {},
      success: {
        status: Array.isArray(x.config.success?.status) ? x.config.success.status : [200],
        path: x.config.success?.path ?? null,
        equals: x.config.success?.equals ?? null,
      },
      namePath: x.config.namePath ?? null,
      active: x.config.active ?? null,
      timeoutMs: typeof x.config.timeoutMs === 'number' ? x.config.timeoutMs : SEGUNDOS_DE_FABRICA * 1000,
    },
    secretHeaders: Array.isArray(x.secretHeaders) ? x.secretHeaders.filter((s): s is string => typeof s === 'string') : [],
    updatedAt: x.updatedAt ?? null,
  }
}
