/**
 * La cola de la VOZ del televisor: una locucion a la vez, en orden de llegada
 * (FIFO estricto). El hospital exige que TODOS los llamados se digan, en orden.
 *
 * CUANDO DESCARTA. Antes tiraba todo lo que esperaba mas de 10 s y, con 10
 * consultorios llamando a la vez, se perdia el 40 %. Ahora solo se tira lo que
 * esperó mas de `MS_ESPERA_MAXIMA_VOZ` Y cuya casilla ya no muestra ese
 * llamado: leer un turno que la sala ya no ve, minutos tarde, solo confunde.
 * Cada descarte se avisa (`alDescartar`) para poder contarlo.
 *
 * PRECARGA. Mientras suena una locucion se pide por adelantado la siguiente
 * (`precargar`): asi el audio del servidor ya esta listo al terminar la actual
 * y la fila no se atrasa por la descarga.
 *
 * VIGILANTE. Una locucion que no termina nunca (un `play()` colgado, un motor
 * que no avisa del final) trababa la cola para siempre. Con `msTope`, al
 * vencer se aborta su señal (sus reintentos se cortan: cuenta como no
 * sonada), se calla lo que suene y se sigue con la siguiente.
 *
 * Pura: el reloj, la espera y el audio se inyectan.
 */
import type { Programador } from '@/lib/programador'
import { MS_CAMPANA } from './anuncio'

export const MS_ESPERA_MAXIMA_VOZ = 45_000

export interface Locucion {
  /** La identidad del llamado (`identidadDelLlamado`). */
  identidad: string
  /** Cuando llego el evento, en ms del reloj inyectado. */
  llegoEn: number
  /** Si sono la campana al llegar: la voz no puede pisarla. */
  campanaAntes: boolean
  /**
   * Hasta cuando vale, en ms del reloj inyectado (la voz del servidor,
   * SPEC-26: 20 s). Con ella manda solo la hora: ni la espera maxima ni la
   * casilla en pantalla la estiran.
   */
  caducaEn?: number
}

export interface DependenciasDeLaCola<L extends Locucion> {
  /**
   * Dice la locucion; la promesa se cumple cuando termina de sonar. La señal se
   * aborta si la cola la abandona (vigilante o reinicio).
   */
  reproducir: (locucion: L, senal: AbortSignal) => Promise<void>
  /** Prepara por adelantado la que sigue; opcional. */
  precargar?: (locucion: L) => void
  /** Corta en seco lo que este sonando. */
  detener: () => void
  sigueEnPantalla: (locucion: L) => boolean
  /** Se tiro una locucion sin decirse. */
  alDescartar?: (locucion: L) => void
  /** Lo maximo que puede durar una locucion; sin el, no hay vigilante. */
  msTope?: (locucion: L) => number
  ahora: () => number
  programar: Programador
}

export class ColaDeVoz<L extends Locucion> {
  private pendientes: L[] = []
  private ocupada = false
  /** Sube al reiniciar y al abandonar una locucion: lo que termine tarde no hace avanzar a nadie. */
  private turno = 0
  private cancelarEspera: (() => void) | null = null
  private controlEnCurso: AbortController | null = null

  private readonly dependencias: DependenciasDeLaCola<L>

  constructor(dependencias: DependenciasDeLaCola<L>) {
    this.dependencias = dependencias
  }

  get hablando(): boolean {
    return this.ocupada
  }

  encolar(locucion: L) {
    this.pendientes.push(locucion)
    if (!this.ocupada) return this.avanzar()
    if (this.pendientes.length === 1) this.dependencias.precargar?.(locucion)
  }

  reiniciar() {
    this.turno++
    this.pendientes = []
    this.cancelarEspera?.()
    this.cancelarEspera = null
    this.abandonarLaEnCurso()
    if (this.ocupada) this.dependencias.detener()
    this.ocupada = false
  }

  private abandonarLaEnCurso() {
    this.controlEnCurso?.abort()
    this.controlEnCurso = null
  }

  private esVigente(locucion: L): boolean {
    if (locucion.caducaEn !== undefined) return this.dependencias.ahora() <= locucion.caducaEn
    const espero = this.dependencias.ahora() - locucion.llegoEn
    return espero <= MS_ESPERA_MAXIMA_VOZ || this.dependencias.sigueEnPantalla(locucion)
  }

  private descartar(locucion: L) {
    this.dependencias.alDescartar?.(locucion)
  }

  private siguienteVigente(): L | undefined {
    let candidata = this.pendientes.shift()
    while (candidata && !this.esVigente(candidata)) {
      this.descartar(candidata)
      candidata = this.pendientes.shift()
    }
    return candidata
  }

  private avanzar() {
    const locucion = this.siguienteVigente()
    this.ocupada = locucion !== undefined
    if (!locucion) return
    const espera = locucion.campanaAntes ? Math.max(0, locucion.llegoEn + MS_CAMPANA - this.dependencias.ahora()) : 0
    if (espera === 0) return this.decir(locucion)
    this.cancelarEspera = this.dependencias.programar(() => {
      this.cancelarEspera = null
      this.decirSiSigueVigente(locucion)
    }, espera)
  }

  private decirSiSigueVigente(locucion: L) {
    if (this.esVigente(locucion)) return this.decir(locucion)
    this.descartar(locucion)
    this.avanzar()
  }

  private decir(locucion: L) {
    const turno = ++this.turno
    const control = new AbortController()
    this.controlEnCurso = control
    const siguiente = this.pendientes[0]
    const terminada = this.dependencias.reproducir(locucion, control.signal)
    if (siguiente) this.dependencias.precargar?.(siguiente)
    const cancelarVigilante = this.vigilar(locucion, turno)
    void terminada
      .catch(() => {})
      .then(() => {
        cancelarVigilante()
        this.seguirSiEsElTurno(turno)
      })
  }

  private vigilar(locucion: L, turno: number): () => void {
    const msTope = this.dependencias.msTope?.(locucion)
    if (msTope === undefined) return () => {}
    return this.dependencias.programar(() => this.soltarLaTrabada(turno), msTope)
  }

  private soltarLaTrabada(turno: number) {
    if (turno !== this.turno) return
    this.turno++
    this.abandonarLaEnCurso()
    this.dependencias.detener()
    this.avanzar()
  }

  private seguirSiEsElTurno(turno: number) {
    if (turno !== this.turno) return
    this.controlEnCurso = null
    this.avanzar()
  }
}
