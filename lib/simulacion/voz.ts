/**
 * Lo que se dice en un llamado simulado (SPEC-62). En la sala el texto lo arma el
 * Backend (`callText`, SPEC-26); aqui se arma igual con los ajustes guardados,
 * porque de un llamado inventado el Backend no sabe nada.
 *
 * TypeScript puro. Pruebas en `tests/simulacion.test.mjs`.
 */
import { normalizar } from '@/lib/turnos/nombre-consultorio'
import type { CasillaPantalla } from '@/lib/turnos/types'
import { nombreParaLaVoz } from '@/lib/turnos/voz-del-llamado'
import type { AjustesDeVoz, PiezaDeVoz } from '@/lib/voz/backend'
import { lugarDicho } from '@/lib/voz/frase-del-consultorio'
import type { Ritmo } from './motor'

/** Una ventanilla de admision dice siempre el nombre y el puesto. */
const PIEZAS_DE_ADMISION: readonly PiezaDeVoz[] = ['nombre', 'consultorio']

const palabras = (texto: string) => ` ${normalizar(texto).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `

export function fraseDelLlamado(ajustes: AjustesDeVoz, casilla: CasillaPantalla): string {
  const lugar = lugarDicho(ajustes, {
    id: casilla.moduloId,
    nombre: casilla.moduloNombre,
    numero: casilla.moduloNumero ?? null,
    nombreEnPantalla: null,
    servicioId: casilla.servicioId,
  })
  const piezas = casilla.esAdmision ? PIEZAS_DE_ADMISION : ajustes.piezas
  /** El servicio no se repite si el lugar ya lo nombra. */
  const servicio = piezas.includes('consultorio') && palabras(lugar).includes(palabras(casilla.servicioNombre)) ? '' : casilla.servicioNombre
  const dicho: Record<PiezaDeVoz, string> = {
    nombre: casilla.nombrePaciente?.trim() ? nombreParaLaVoz(casilla.nombrePaciente, ajustes.formatoNombre) : 'Siguiente paciente',
    consultorio: lugar,
    servicio,
    medico: casilla.profesionalNombre?.trim() ? `con ${nombreParaLaVoz(casilla.profesionalNombre, 'completo')}` : '',
    programa: casilla.programa?.trim() || servicio,
    especialidad: casilla.especialidad?.trim() || servicio,
  }
  const texto = [...new Set(piezas.map((pieza) => dicho[pieza]).filter(Boolean))].join(', ')
  return `${texto.charAt(0).toLocaleUpperCase('es')}${texto.slice(1)}.`
}

export interface RitmoDeLaVoz {
  /** Si la voz alcanza a decir todos los llamados con ese ritmo. */
  alcanza: boolean
  /** Cada cuantos segundos habria que llamar para que alcance. */
  cadaCuantosSegundos: number
}

/**
 * La voz dice un llamado a la vez: si salen mas rapido de lo que habla, se atrasa
 * y deja algunos sin decir. A la larga no salen mas llamados que personas llegan.
 */
export function ritmoDeLaVoz(segundosPorAnuncio: number, ritmo: Pick<Ritmo, 'segundosEntreLlamados' | 'llamadosALaVez' | 'segundosEntreLlegadas'>): RitmoDeLaVoz {
  const porLlamado = Math.max(ritmo.segundosEntreLlamados / ritmo.llamadosALaVez, ritmo.segundosEntreLlegadas)
  return { alcanza: porLlamado >= segundosPorAnuncio, cadaCuantosSegundos: Math.ceil(segundosPorAnuncio * ritmo.llamadosALaVez) }
}
