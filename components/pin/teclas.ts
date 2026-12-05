/**
 * Que hace una tecla del teclado fisico (o del control remoto) en una entrada
 * con PIN: un digito, borrar, o nada. Las combinaciones con Ctrl, Alt o Meta
 * son atajos del sistema (copiar, cambiar de pestana): nunca se toman como PIN.
 */
export type AccionDeTecla = { tipo: 'digito'; digito: string } | { tipo: 'borrar' } | null

export interface TeclaPulsada {
  key: string
  ctrlKey: boolean
  altKey: boolean
  metaKey: boolean
}

const TECLAS_DE_BORRAR = new Set(['Backspace', 'Delete'])

export function accionDeTecla({ key, ctrlKey, altKey, metaKey }: TeclaPulsada): AccionDeTecla {
  if (ctrlKey || altKey || metaKey) return null
  // El teclado numerico tambien llega como '0'..'9' en `key` (con Bloq Num activo).
  if (/^[0-9]$/.test(key)) return { tipo: 'digito', digito: key }
  return TECLAS_DE_BORRAR.has(key) ? { tipo: 'borrar' } : null
}
