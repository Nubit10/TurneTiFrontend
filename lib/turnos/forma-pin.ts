/**
 * La FORMA del PIN de los medicos: cuantos digitos tiene y cuales no se
 * entregan. Sin dependencias del servidor, para que la pantalla de entrada
 * (`app/medico`) use el mismo numero de digitos que el sorteo
 * (`reglas-pin.ts`).
 */
export const DIGITOS_PIN = 6

const FORMA_DEL_PIN = new RegExp(`^\\d{${DIGITOS_PIN}}$`)

export function esPinValido(pin: unknown): pin is string {
  return typeof pin === 'string' && FORMA_DEL_PIN.test(pin)
}

/**
 * Los que no se entregan nunca aunque salgan al azar: todos iguales (111111)
 * o en escalera (123456, 654321). Son los primeros que se prueban.
 */
export function esPinFacil(pin: string): boolean {
  const cifras = [...pin].map(Number)
  const iguales = cifras.every((cifra) => cifra === cifras[0])
  const pasos = cifras.slice(1).map((cifra, i) => cifra - cifras[i])
  const escalera = pasos.every((paso) => paso === 1) || pasos.every((paso) => paso === -1)
  return iguales || escalera
}

/**
 * LOS PIN FACILES QUEDAN RESERVADOS A LA DEMOSTRACION, como los del televisor
 * (`lib/pantallas/reglas.ts`).
 *
 * El sorteo real no los ha dado nunca (`sortearPin` los descarta desde que
 * existe el PIN), asi que un PIN de demostracion no puede ser el de un medico
 * real POR CONSTRUCCION, sin comparar con los reales: si se comparara, sortear
 * PIN de demostracion una y otra vez iria descartando candidatos y delataria
 * los PIN reales a quien tenga la cuenta de demostracion. Y la entrada decide
 * el hospital por la forma del PIN (`app/api/medico/pin`): uno facil solo
 * busca en el de demostracion, cualquier otro solo en el real.
 */
export function esPinDeDemostracion(pin: unknown): pin is string {
  return esPinValido(pin) && esPinFacil(pin)
}

/** Los veinte PIN de demostracion: todos iguales y las escaleras. */
export const PINES_DE_DEMOSTRACION: readonly string[] = [
  ...Array.from({ length: 10 }, (_, cifra) => String(cifra).repeat(DIGITOS_PIN)),
  ...Array.from({ length: 10 - DIGITOS_PIN + 1 }, (_, inicio) => escalera(inicio, 1)),
  ...Array.from({ length: 10 - DIGITOS_PIN + 1 }, (_, inicio) => escalera(9 - inicio, -1)),
]

function escalera(desde: number, paso: number): string {
  return Array.from({ length: DIGITOS_PIN }, (_, i) => desde + i * paso).join('')
}

/**
 * Por que no se acepta un PIN que escribe el administrador, o null si vale.
 *
 * En el hospital real se rechazan los faciles: son los primeros que se prueban
 * y ademas quedan reservados a la demostracion. En la demostracion es al
 * reves: solo valen los faciles, porque la entrada busca uno facil SOLO entre
 * los medicos de prueba (ver `esPinDeDemostracion`).
 */
export function motivoQueImpideElegirPin(pin: string, mundo: { demostracion: boolean }): string | null {
  if (!esPinValido(pin)) return `El PIN debe tener ${DIGITOS_PIN} digitos, solo numeros.`
  if (mundo.demostracion) return esPinFacil(pin) ? null : 'En la demostracion el PIN debe ser uno de prueba (todos iguales o en escalera).'
  return esPinFacil(pin) ? 'Ese PIN es demasiado facil de adivinar (todos iguales o en escalera). Escribe otro.' : null
}

export const MENSAJE_PIN_DE_OTRO_MEDICO = 'Ese PIN ya lo tiene otro medico. Escribe otro.'
