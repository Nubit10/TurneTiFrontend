/**
 * El aviso de version nueva: cuando avisar y cuando recargar. Puro: lo prueba
 * `tests/aviso-de-version.test.mjs` y lo usa `components/app/AvisoDeVersion.tsx`.
 *
 * Decision del hospital (nov. 2026): las pantallas se actualizan apenas sube
 * la version, pero NUNCA en medio de algo.
 * - El televisor no tiene quien pulse: se recarga solo tras unos segundos sin
 *   anunciar un llamado y sin peticiones en curso, para no cortar el numero,
 *   la voz ni una vinculacion con PIN.
 * - El consultorio se recarga solo cuando esta quieto. Tambien con un paciente
 *   en atencion: ese estado vive en el servidor y vuelve al recargar.
 * - Admisiones, operador y administracion, igual, y ademas nunca con un
 *   formulario con datos sin guardar.
 * Mientras no se pueda, se muestra la franja con "Actualizar".
 */
export type TipoDePantalla = 'televisor' | 'consultorio' | 'funcionario'

/** La campana y la voz de un llamado duran menos que esto. */
export const MS_QUIETUD_DEL_TELEVISOR = 20_000

/** Sin clics ni teclas durante esto, la persona no esta en medio de nada. */
export const MS_QUIETUD_DEL_FUNCIONARIO = 15_000

const RUTAS_DEL_TELEVISOR = ['/pantalla', '/tv'] as const
const RUTA_DEL_CONSULTORIO = '/consultorio'

function estaBajo(ruta: string, base: string): boolean {
  return ruta === base || ruta.startsWith(`${base}/`)
}

export function tipoDePantalla(ruta: string): TipoDePantalla {
  if (RUTAS_DEL_TELEVISOR.some((base) => estaBajo(ruta, base))) return 'televisor'
  return estaBajo(ruta, RUTA_DEL_CONSULTORIO) ? 'consultorio' : 'funcionario'
}

/** Sin version propia (desarrollo) o sin respuesta del servidor no se avisa. */
export function hayVersionNueva(local: string, servidor: string | null): boolean {
  return Boolean(local && servidor && local !== servidor)
}

export function textoDelAviso(estado: { conPacienteEnAtencion: boolean }): string {
  const base = 'Hay una actualización del sistema.'
  return estado.conPacienteEnAtencion ? `${base} Actualiza al terminar con el paciente que tienes en atención.` : base
}

/** Con una peticion en curso (vincular con PIN, por ejemplo) tampoco: la recarga la cortaria. */
export function debeRecargarElTelevisor(estado: { hayNueva: boolean; msDesdeElUltimoAnuncio: number; peticionEnCurso: boolean }): boolean {
  return estado.hayNueva && !estado.peticionEnCurso && estado.msDesdeElUltimoAnuncio >= MS_QUIETUD_DEL_TELEVISOR
}

/** Lo que la pantalla de un funcionario esta haciendo en este instante. */
export interface EstadoDeLaPantalla {
  dialogoAbierto: boolean
  peticionEnCurso: boolean
  /** El foco esta en un campo de texto. */
  escribiendo: boolean
  formularioSinGuardar: boolean
  msSinInteraccion: number
}

function estaQuieta(estado: EstadoDeLaPantalla): boolean {
  if (estado.dialogoAbierto || estado.peticionEnCurso || estado.escribiendo) return false
  return estado.msSinInteraccion >= MS_QUIETUD_DEL_FUNCIONARIO
}

const PUEDE_RECARGARSE_SOLA: Record<TipoDePantalla, (estado: EstadoDeLaPantalla) => boolean> = {
  // El televisor va por su propia quietud (`debeRecargarElTelevisor`).
  televisor: () => false,
  consultorio: estaQuieta,
  funcionario: (estado) => estaQuieta(estado) && !estado.formularioSinGuardar,
}

export function sePuedeRecargarSola(tipo: TipoDePantalla, estado: EstadoDeLaPantalla): boolean {
  return PUEDE_RECARGARSE_SOLA[tipo](estado)
}
