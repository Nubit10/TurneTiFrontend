/**
 * Contrato del inicio de sesión con el sistema del negocio (SPEC-44; SPEC-33
 * del Backend). El personal entra con el usuario y la contraseña de Salud
 * Plus u otro sistema; DigiTurno los valida contra su «API de login».
 *
 *   GET  /api/identity-provider        -> { provider: ProveedorDeIngreso | null }
 *   PUT  /api/identity-provider        -> { provider }  (crear o reemplazar; uno por negocio)
 *        400 { field: "config.success.path", message }
 *   POST /api/identity-provider/test   { username, password } -> ResultadoDeLaPruebaDeIngreso
 *        Prueba LO GUARDADO, no guarda nada. 20 cada 10 min por negocio -> 429.
 *
 * Las cabeceras secretas nunca vuelven: `secretHeaders` trae solo sus nombres.
 */

export const RUTA_DEL_PROVEEDOR_DE_INGRESO = '/api/identity-provider'

export type ValorEsperado = string | number | boolean | (string | number | boolean)[]

export type FormatoDelCuerpo = 'json' | 'form'

export interface ConfiguracionDelProveedor {
  url: string
  method: 'POST'
  format: FormatoDelCuerpo
  /** Plantilla con {{username}} y {{password}} (los dos, obligatorios). */
  body: string
  /** Cabeceras fijas SIN secreto. */
  headers: Record<string, string>
  success: { status: number[]; path: string | null; equals: ValorEsperado | null }
  namePath: string | null
  active: { path: string; equals: ValorEsperado } | null
  /** 1000–15000, de fábrica 8000. */
  timeoutMs: number
}

export interface ProveedorDeIngreso {
  id: string
  kind: 'HTTP_LOGIN'
  /** "Salud Plus": sale en los mensajes al personal. */
  displayName: string
  /** Apagado: nadie entra con el otro sistema (los locales sí). */
  isActive: boolean
  config: ConfiguracionDelProveedor
  /** Nombres de las cabeceras secretas guardadas (nunca su valor). */
  secretHeaders: string[]
  updatedAt: string | null
}

export interface CuerpoDelProveedor {
  kind?: 'HTTP_LOGIN'
  displayName: string
  isActive?: boolean
  config: {
    url: string
    format?: FormatoDelCuerpo
    body: string
    headers?: Record<string, string>
    success: { status?: number[]; path?: string | null; equals?: ValorEsperado | null }
    namePath?: string | null
    active?: { path: string; equals: ValorEsperado } | null
    timeoutMs?: number
  }
  /** Con valor: pone o reemplaza; "" o null: quita; ausente: se conserva. */
  secrets?: { headers: Record<string, string | null> }
}

export interface ResultadoDeLaPruebaDeIngreso {
  /** Entraría. */
  ok: boolean
  /** Lo que respondió el otro sistema (`null` = no respondió). */
  statusCode: number | null
  ms: number
  /** El nombre que leyó con `namePath`. */
  name?: string | null
  /** Si pasó la regla de «activa» (`null` = no hay regla). */
  active?: boolean | null
  /** Por qué no (con `ok: false`). */
  reason?: string
  /** El login respondería 503 (caído, lento o mal configurado). */
  unavailable: boolean
}

/** De dónde sale la contraseña de una cuenta. */
export type FuenteDeIngreso = 'LOCAL' | 'EXTERNAL'
