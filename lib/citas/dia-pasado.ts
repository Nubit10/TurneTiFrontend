/**
 * Cargar el reporte de un dia que ya paso.
 *
 * SE PERMITE, PERO NUNCA POR ACCIDENTE. Reponer la agenda de ayer tiene sentido
 * (el historico, un dia que no se cargo a tiempo), pero el error tipico es otro:
 * subir el archivo de la semana pasada creyendo que es el de hoy. La carga
 * "sale bien", la agenda de hoy sigue vacia y nadie se entera hasta que llega
 * el primer paciente. Por eso, si el archivo trae algun dia anterior a hoy, la
 * carga se detiene ANTES de escribir nada y la pantalla pide confirmacion.
 *
 * Se responde con un 409 con cuerpo reconocible y no con un 400: el archivo no
 * esta mal, falta una decision del operador. La pantalla reenvia el mismo
 * archivo con la confirmacion, sin tener que leer el XML por su cuenta.
 */

import { z } from 'zod'

/** Los dias del archivo anteriores a hoy (AAAA-MM-DD se compara como texto). */
export function fechasYaPasadas(fechas: readonly string[], hoy: string): string[] {
  return fechas.filter((fecha) => fecha < hoy)
}

/** Lo que la pantalla recibe para preguntar. */
export interface PeticionDeConfirmacion {
  requiereConfirmacion: 'dia-pasado'
  fechas: string[]
}

export class ConfirmarDiaPasado extends Error {
  readonly status = 409
  /** `apiError` lo copia tal cual en el cuerpo de la respuesta. */
  readonly datosParaCliente: PeticionDeConfirmacion

  constructor(fechas: string[]) {
    super('El archivo es de un dia que ya paso. Confirma que quieres cargarlo.')
    this.name = 'ConfirmarDiaPasado'
    this.datosParaCliente = { requiereConfirmacion: 'dia-pasado', fechas }
  }
}

const esquemaDeConfirmacion = z.object({
  requiereConfirmacion: z.literal('dia-pasado'),
  fechas: z.array(z.string()),
})

/** Del lado de la pantalla: el cuerpo de un error es esta pregunta, o `null`. */
export function peticionDeConfirmacion(cuerpo: unknown): PeticionDeConfirmacion | null {
  const leido = esquemaDeConfirmacion.safeParse(cuerpo)
  return leido.success ? leido.data : null
}

/** Detiene la carga si hay dias pasados y nadie lo confirmo. */
export function exigirConfirmacionDeDiaPasado(params: {
  fechas: readonly string[]
  hoy: string
  confirmado: boolean
}) {
  const pasadas = fechasYaPasadas(params.fechas, params.hoy)
  if (pasadas.length > 0 && !params.confirmado) throw new ConfirmarDiaPasado(pasadas)
}
