/**
 * El PIN del medico sin codigo del negocio (SPEC-37 del Backend, SPEC-40
 * aqui): `AAA-999999`, 3 letras y 6 digitos. El PIN viejo (6 digitos) sirve
 * hasta el 2026-12-28 si se manda con el codigo del hospital.
 *
 * TypeScript puro: sin red ni React. Pruebas en `tests/pin-nuevo.test.mjs`.
 */

export const LETRAS_DEL_PIN = 3
export const DIGITOS_DEL_PIN = 6
/** Lo mas largo que se ve en el campo: `JPG-482193`. */
export const LARGO_DEL_PIN = LETRAS_DEL_PIN + 1 + DIGITOS_DEL_PIN

/**
 * Lo escrito, como se ve en el campo: letras en mayuscula y el guion solo tras
 * la 3.ª letra, cuando ya hay digitos (asi borrar no se traba en el guion).
 * Si empieza por un digito es un PIN viejo: solo digitos, hasta 6.
 */
export function pinAlEscribir(valor: string): string {
  const limpio = valor.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (/^\d/.test(limpio)) return limpio.replace(/\D/g, '').slice(0, DIGITOS_DEL_PIN)
  const letras = (limpio.match(/^[A-Z]+/)?.[0] ?? '').slice(0, LETRAS_DEL_PIN)
  if (letras.length < LETRAS_DEL_PIN) return letras
  const digitos = limpio.slice(letras.length).replace(/\D/g, '').slice(0, DIGITOS_DEL_PIN)
  return digitos ? `${letras}-${digitos}` : letras
}

export type TipoDePin = 'nuevo' | 'viejo' | 'incompleto'

export function tipoDePin(valor: string): TipoDePin {
  const pin = pinAlEscribir(valor)
  if (/^[A-Z]{3}-\d{6}$/.test(pin)) return 'nuevo'
  if (/^\d{6}$/.test(pin)) return 'viejo'
  return 'incompleto'
}

/** El teclado del celular: letras para las 3 primeras, numeros despues. */
export function tecladoDelPin(valor: string): 'text' | 'numeric' {
  const pin = pinAlEscribir(valor)
  return /^\d/.test(pin) || pin.length >= LETRAS_DEL_PIN ? 'numeric' : 'text'
}

/** El cuerpo de `POST /doctor/session`. Con PIN viejo va el codigo del hospital; con el nuevo, no. */
export function cuerpoDelIngreso(valor: string, codigoDelHospital: string): { pin: string; businessCode?: string } | null {
  const pin = pinAlEscribir(valor)
  const tipo = tipoDePin(pin)
  if (tipo === 'nuevo') return { pin }
  const codigo = codigoDelHospital.trim()
  if (tipo === 'viejo' && codigo) return { pin, businessCode: codigo }
  return null
}

export interface NegocioDelMedico {
  nombre: string
  logo: string | null
}

/** `business` de la respuesta del ingreso: el logo solo si es https. */
export function negocioDelIngreso(cuerpo: unknown): NegocioDelMedico | null {
  if (typeof cuerpo !== 'object' || cuerpo === null) return null
  const negocio = (cuerpo as Record<string, unknown>).business
  if (typeof negocio !== 'object' || negocio === null) return null
  const { name, logoUrl } = negocio as Record<string, unknown>
  if (typeof name !== 'string' || !name.trim()) return null
  return { nombre: name.trim(), logo: typeof logoUrl === 'string' && logoUrl.startsWith('https://') ? logoUrl : null }
}
