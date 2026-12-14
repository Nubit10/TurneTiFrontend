/**
 * Codificador de QR propio (SPEC-40): el televisor muestra un QR con la
 * direccion del panel para vincularlo. Sin dependencias.
 *
 * Modo byte (UTF-8), versiones 1-40, correccion M por defecto, y la mascara
 * con menos penalizacion. Sigue el estandar ISO/IEC 18004 (el algoritmo es el
 * de la implementacion de referencia de Nayuki, reescrito y recortado).
 *
 * TypeScript puro: sin red, sin React. Pruebas en `tests/vinculacion.test.mjs`.
 */

export type Correccion = 'L' | 'M' | 'Q' | 'H'

const INDICE: Record<Correccion, number> = { L: 0, M: 1, Q: 2, H: 3 }
/** Los bits del nivel de correccion en el formato (no siguen el orden L, M, Q, H). */
const BITS_DEL_FORMATO: Record<Correccion, number> = { L: 1, M: 0, Q: 3, H: 2 }

// Por version (indice 1-40), segun el nivel: palabras de correccion por bloque y numero de bloques.
const CORRECCION_POR_BLOQUE = [
  [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
]
const BLOQUES = [
  [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
]

const bit = (valor: number, i: number) => ((valor >>> i) & 1) !== 0

function modulosDeDatos(version: number): number {
  let total = (16 * version + 128) * version + 64
  if (version >= 2) {
    const alineaciones = Math.floor(version / 7) + 2
    total -= (25 * alineaciones - 10) * alineaciones - 55
    if (version >= 7) total -= 36
  }
  return total
}

function palabrasDeDatos(version: number, nivel: number): number {
  return Math.floor(modulosDeDatos(version) / 8) - CORRECCION_POR_BLOQUE[nivel][version] * BLOQUES[nivel][version]
}

// --- Reed-Solomon en GF(256), polinomio 0x11D ---------------------------------------------

function multiplicar(x: number, y: number): number {
  let z = 0
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d)
    z ^= ((y >>> i) & 1) * x
  }
  return z
}

function divisor(grado: number): number[] {
  const resultado = new Array<number>(grado).fill(0)
  resultado[grado - 1] = 1
  let raiz = 1
  for (let i = 0; i < grado; i++) {
    for (let j = 0; j < resultado.length; j++) {
      resultado[j] = multiplicar(resultado[j], raiz)
      if (j + 1 < resultado.length) resultado[j] ^= resultado[j + 1]
    }
    raiz = multiplicar(raiz, 0x02)
  }
  return resultado
}

function resto(datos: readonly number[], div: readonly number[]): number[] {
  const resultado = div.map(() => 0)
  for (const byte of datos) {
    const factor = byte ^ (resultado.shift() as number)
    resultado.push(0)
    div.forEach((coeficiente, i) => {
      resultado[i] ^= multiplicar(coeficiente, factor)
    })
  }
  return resultado
}

function conCorreccion(datos: readonly number[], version: number, nivel: number): number[] {
  const bloques = BLOQUES[nivel][version]
  const largoCorreccion = CORRECCION_POR_BLOQUE[nivel][version]
  const palabras = Math.floor(modulosDeDatos(version) / 8)
  const cortos = bloques - (palabras % bloques)
  const largoCorto = Math.floor(palabras / bloques)
  const div = divisor(largoCorreccion)
  const partes: number[][] = []
  for (let i = 0, k = 0; i < bloques; i++) {
    const parte = datos.slice(k, k + largoCorto - largoCorreccion + (i < cortos ? 0 : 1))
    k += parte.length
    const correccion = resto(parte, div)
    if (i < cortos) parte.push(0)
    partes.push(parte.concat(correccion))
  }
  const resultado: number[] = []
  for (let i = 0; i < partes[0].length; i++) {
    partes.forEach((parte, j) => {
      if (i !== largoCorto - largoCorreccion || j >= cortos) resultado.push(parte[i])
    })
  }
  return resultado
}

// --- La matriz ------------------------------------------------------------------------------

class Matriz {
  readonly version: number
  readonly tamano: number
  readonly oscuro: boolean[][]
  readonly fijo: boolean[][]

  constructor(version: number) {
    this.version = version
    this.tamano = version * 4 + 17
    this.oscuro = Array.from({ length: this.tamano }, () => new Array<boolean>(this.tamano).fill(false))
    this.fijo = Array.from({ length: this.tamano }, () => new Array<boolean>(this.tamano).fill(false))
  }

  poner(x: number, y: number, oscuro: boolean) {
    this.oscuro[y][x] = oscuro
    this.fijo[y][x] = true
  }

  dibujarPatrones(correccion: Correccion) {
    for (let i = 0; i < this.tamano; i++) {
      this.poner(6, i, i % 2 === 0)
      this.poner(i, 6, i % 2 === 0)
    }
    this.buscador(3, 3)
    this.buscador(this.tamano - 4, 3)
    this.buscador(3, this.tamano - 4)
    const posiciones = this.posicionesDeAlineacion()
    const n = posiciones.length
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const esquina = (i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)
        if (!esquina) this.alineacion(posiciones[i], posiciones[j])
      }
    }
    this.formato(correccion, 0)
    this.versionDibujada()
  }

  private buscador(x: number, y: number) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const distancia = Math.max(Math.abs(dx), Math.abs(dy))
        const xx = x + dx
        const yy = y + dy
        if (xx >= 0 && xx < this.tamano && yy >= 0 && yy < this.tamano) this.poner(xx, yy, distancia !== 2 && distancia !== 4)
      }
    }
  }

  private alineacion(x: number, y: number) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) this.poner(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
    }
  }

  private posicionesDeAlineacion(): number[] {
    if (this.version === 1) return []
    const n = Math.floor(this.version / 7) + 2
    const paso = this.version === 32 ? 26 : Math.ceil((this.version * 4 + 4) / (n * 2 - 2)) * 2
    const resultado = [6]
    for (let posicion = this.tamano - 7; resultado.length < n; posicion -= paso) resultado.splice(1, 0, posicion)
    return resultado
  }

  formato(correccion: Correccion, mascara: number) {
    const datos = (BITS_DEL_FORMATO[correccion] << 3) | mascara
    let r = datos
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537)
    const bits = ((datos << 10) | r) ^ 0x5412
    for (let i = 0; i <= 5; i++) this.poner(8, i, bit(bits, i))
    this.poner(8, 7, bit(bits, 6))
    this.poner(8, 8, bit(bits, 7))
    this.poner(7, 8, bit(bits, 8))
    for (let i = 9; i < 15; i++) this.poner(14 - i, 8, bit(bits, i))
    for (let i = 0; i < 8; i++) this.poner(this.tamano - 1 - i, 8, bit(bits, i))
    for (let i = 8; i < 15; i++) this.poner(8, this.tamano - 15 + i, bit(bits, i))
    this.poner(8, this.tamano - 8, true)
  }

  private versionDibujada() {
    if (this.version < 7) return
    let r = this.version
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25)
    const bits = (this.version << 12) | r
    for (let i = 0; i < 18; i++) {
      const color = bit(bits, i)
      const a = this.tamano - 11 + (i % 3)
      const b = Math.floor(i / 3)
      this.poner(a, b, color)
      this.poner(b, a, color)
    }
  }

  dibujarPalabras(palabras: readonly number[]) {
    let i = 0
    for (let derecha = this.tamano - 1; derecha >= 1; derecha -= 2) {
      if (derecha === 6) derecha = 5
      for (let vertical = 0; vertical < this.tamano; vertical++) {
        for (let j = 0; j < 2; j++) {
          const x = derecha - j
          const haciaArriba = ((derecha + 1) & 2) === 0
          const y = haciaArriba ? this.tamano - 1 - vertical : vertical
          if (!this.fijo[y][x] && i < palabras.length * 8) {
            this.oscuro[y][x] = bit(palabras[i >>> 3], 7 - (i & 7))
            i++
          }
        }
      }
    }
  }

  mascara(m: number) {
    for (let y = 0; y < this.tamano; y++) {
      for (let x = 0; x < this.tamano; x++) {
        if (this.fijo[y][x]) continue
        let invertir: boolean
        switch (m) {
          case 0: invertir = (x + y) % 2 === 0; break
          case 1: invertir = y % 2 === 0; break
          case 2: invertir = x % 3 === 0; break
          case 3: invertir = (x + y) % 3 === 0; break
          case 4: invertir = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break
          case 5: invertir = ((x * y) % 2) + ((x * y) % 3) === 0; break
          case 6: invertir = (((x * y) % 2) + ((x * y) % 3)) % 2 === 0; break
          default: invertir = (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
        }
        if (invertir) this.oscuro[y][x] = !this.oscuro[y][x]
      }
    }
  }

  /** Penalizacion (reglas 1, 2 y 4 del estandar): menos es mas facil de leer. */
  penalizacion(): number {
    const n = this.tamano
    let total = 0
    const tramos = (leer: (i: number) => boolean) => {
      let suma = 0
      let largo = 1
      for (let i = 1; i <= n; i++) {
        if (i < n && leer(i) === leer(i - 1)) largo++
        else {
          if (largo >= 5) suma += 3 + (largo - 5)
          largo = 1
        }
      }
      return suma
    }
    for (let k = 0; k < n; k++) {
      total += tramos((i) => this.oscuro[k][i])
      total += tramos((i) => this.oscuro[i][k])
    }
    let oscuros = 0
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (this.oscuro[y][x]) oscuros++
        if (y < n - 1 && x < n - 1) {
          const c = this.oscuro[y][x]
          if (c === this.oscuro[y][x + 1] && c === this.oscuro[y + 1][x] && c === this.oscuro[y + 1][x + 1]) total += 3
        }
      }
    }
    const k = Math.ceil(Math.abs(oscuros * 20 - n * n * 10) / (n * n)) - 1
    return total + Math.max(0, k) * 10
  }
}

/**
 * Los modulos del QR de `texto` (`true` = oscuro), sin la zona blanca de
 * alrededor. Lanza un error si no cabe ni en la version 40.
 */
export function codificarQr(texto: string, correccion: Correccion = 'M'): boolean[][] {
  const bytes = Array.from(new TextEncoder().encode(texto))
  const nivel = INDICE[correccion]
  let version = 1
  for (; version <= 40; version++) {
    const bitsDelLargo = version <= 9 ? 8 : 16
    if (4 + bitsDelLargo + bytes.length * 8 <= palabrasDeDatos(version, nivel) * 8) break
  }
  if (version > 40) throw new Error('El texto es demasiado largo para un QR.')

  const bits: number[] = []
  const agregar = (valor: number, largo: number) => {
    for (let i = largo - 1; i >= 0; i--) bits.push((valor >>> i) & 1)
  }
  agregar(0b0100, 4)
  agregar(bytes.length, version <= 9 ? 8 : 16)
  for (const byte of bytes) agregar(byte, 8)
  const capacidad = palabrasDeDatos(version, nivel) * 8
  agregar(0, Math.min(4, capacidad - bits.length))
  agregar(0, (8 - (bits.length % 8)) % 8)
  for (let relleno = 0xec; bits.length < capacidad; relleno ^= 0xec ^ 0x11) agregar(relleno, 8)

  const datos: number[] = []
  for (let i = 0; i < bits.length; i += 8) datos.push(bits.slice(i, i + 8).reduce((acc, b) => (acc << 1) | b, 0))

  const palabras = conCorreccion(datos, version, nivel)
  let mejor: boolean[][] | null = null
  let menor = Infinity
  for (let m = 0; m < 8; m++) {
    const matriz = new Matriz(version)
    matriz.dibujarPatrones(correccion)
    matriz.dibujarPalabras(palabras)
    matriz.mascara(m)
    matriz.formato(correccion, m)
    const castigo = matriz.penalizacion()
    if (castigo < menor) {
      menor = castigo
      mejor = matriz.oscuro
    }
  }
  return mejor as boolean[][]
}

/** El dibujo como un solo `path` de SVG (un cuadrito por modulo oscuro), con `margen` modulos blancos alrededor. */
export function caminoDelQr(modulos: readonly (readonly boolean[])[], margen = 4): { camino: string; lado: number } {
  const partes: string[] = []
  modulos.forEach((fila, y) =>
    fila.forEach((oscuro, x) => {
      if (oscuro) partes.push(`M${x + margen} ${y + margen}h1v1h-1z`)
    }),
  )
  return { camino: partes.join(''), lado: modulos.length + margen * 2 }
}
