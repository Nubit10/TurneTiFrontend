/** Una contraseña facil de dictar: tres grupos de cuatro, sin letras que se confundan (0/o, 1/l/i). */
const LETRAS = 'abcdefghjkmnpqrstuvwxyz23456789'

export function contrasenaNueva(azar: (cuantos: number) => Uint32Array = (n) => crypto.getRandomValues(new Uint32Array(n))): string {
  const letras = Array.from(azar(12), (n) => LETRAS[n % LETRAS.length])
  return [letras.slice(0, 4), letras.slice(4, 8), letras.slice(8)].map((g) => g.join('')).join('-')
}
