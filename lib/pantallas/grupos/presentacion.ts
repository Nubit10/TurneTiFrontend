/**
 * QUE MUESTRA UN TELEVISOR DE GRUPO EN LA COLUMNA "SERVICIO" (2026-11-17).
 *
 * Tres niveles, gana el mas especifico:
 * 1. General: Ajustes > Columnas (la columna misma), para los TV sin grupo.
 * 2. Por grupo de TV: `muestra` (servicio, programa, especialidad o "programa
 *    o especialidad"). Sin ella, el grupo usa la general.
 * 3. Por consultorio dentro del grupo: `muestraPorConsultorio`.
 *
 * Siempre sale lo del medico que esta llamando: si no tiene uno solo, el
 * servicio. Solo cambia lo que se VE; la voz tiene su propio ajuste.
 *
 * Una presentacion VACIA (sin `muestra` ni excepciones) es "como la general":
 * no se guarda fila y el TV queda exactamente como antes.
 *
 * Puro: sin base ni hub.
 */
import { z } from 'zod'
import {
  LO_QUE_MUESTRA_EL_SERVICIO,
  LO_QUE_MUESTRA_EN_CONSULTORIO,
  MAXIMO_EXCEPCIONES_POR_CONSULTORIO,
  esLoQueMuestraElServicio,
  excepcionesLeidas,
  type ComoSeMuestraElServicio,
} from '@/lib/turnos/columnas-cartelera'

export type PresentacionDeGrupo = ComoSeMuestraElServicio

export const presentacionSchema = z.object({
  muestra: z.enum(LO_QUE_MUESTRA_EL_SERVICIO).nullable().optional(),
  muestraPorConsultorio: z
    .record(z.string().min(1).max(64), z.enum(LO_QUE_MUESTRA_EN_CONSULTORIO))
    .refine((excepciones) => Object.keys(excepciones).length <= MAXIMO_EXCEPCIONES_POR_CONSULTORIO, 'Demasiadas excepciones por consultorio.')
    .optional(),
})

/** Lo guardado, validado al leerlo: lo que no sirve se descarta. Vacia = null. */
export function presentacionLeida(valor: unknown): PresentacionDeGrupo | null {
  if (typeof valor !== 'object' || valor === null) return null
  const crudo = valor as Record<string, unknown>
  const muestra = esLoQueMuestraElServicio(crudo.muestra) ? crudo.muestra : undefined
  const muestraPorConsultorio = excepcionesLeidas(crudo.muestraPorConsultorio)
  return presentacionLimpia({ muestra, muestraPorConsultorio })
}

/** Sin `muestra` ni excepciones no hay presentacion: el grupo usa la general. */
export function presentacionLimpia(presentacion: { muestra?: PresentacionDeGrupo['muestra'] | null; muestraPorConsultorio?: PresentacionDeGrupo['muestraPorConsultorio'] }): PresentacionDeGrupo | null {
  const muestra = presentacion.muestra ?? undefined
  const excepciones = presentacion.muestraPorConsultorio && Object.keys(presentacion.muestraPorConsultorio).length ? presentacion.muestraPorConsultorio : undefined
  if (!muestra && !excepciones) return null
  return { ...(muestra ? { muestra } : {}), ...(excepciones ? { muestraPorConsultorio: { ...excepciones } } : {}) }
}
