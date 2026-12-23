/**
 * Que datos lleva la tarjeta de cada turno en el televisor (SPEC-59).
 *
 * EL LUGAR Y EL NOMBRE VAN SIEMPRE (SPEC-24, SPEC-48): no se eligen. Ajustes
 * solo deja agregar otros datos y ordenarlos. El Backend sigue guardando
 * "columnas" (`PUT /api/settings/board`): aqui se traduce de una cosa a la otra.
 *
 * TypeScript puro: sin red ni React. Pruebas en `tests/datos-de-la-tarjeta.test.mjs`.
 */
import { CAMPOS, MAXIMO_COLUMNAS_ACTIVAS, problemaDeColumnas, type CampoCartelera, type ColumnaCartelera } from '@/lib/turnos/columnas-cartelera'

const DE_SIEMPRE = ['paciente', 'consultorio'] as const satisfies readonly CampoCartelera[]

/** Los que se pueden agregar, en el orden en que se ofrecen. */
export const DATOS_DE_LA_TARJETA = ['medico', 'horaLlamado', 'especialidadMedico', 'programa', 'documento'] as const satisfies readonly CampoCartelera[]
export type DatoDeLaTarjeta = (typeof DATOS_DE_LA_TARJETA)[number]

export const NOMBRE_DEL_DATO: Record<DatoDeLaTarjeta, { nombre: string; detalle: string }> = {
  medico: { nombre: 'Médico', detalle: 'Profesional que atiende' },
  horaLlamado: { nombre: 'Hora del llamado', detalle: 'Momento en que se llamó el turno' },
  especialidadMedico: { nombre: 'Especialidad', detalle: 'La del médico, cuando tiene una sola' },
  programa: { nombre: 'Programa', detalle: 'El del médico, cuando tiene uno solo' },
  documento: { nombre: 'Documento', detalle: 'Últimos 4 dígitos del paciente' },
}

/** Con mas, la tarjeta no se lee desde el fondo de la sala. */
export const MAXIMO_DE_DATOS = MAXIMO_COLUMNAS_ACTIVAS - DE_SIEMPRE.length

const esDato = (campo: CampoCartelera): campo is DatoDeLaTarjeta => (DATOS_DE_LA_TARJETA as readonly CampoCartelera[]).includes(campo)

/** Los datos que se ven hoy, en su orden. */
export function datosElegidos(columnas: readonly ColumnaCartelera[]): DatoDeLaTarjeta[] {
  return columnas.filter((columna) => columna.activa).map((columna) => columna.campo).filter(esDato)
}

/** Las columnas con esos datos, en ese orden. El lugar y el nombre quedan siempre encendidos. */
export function conDatos(columnas: readonly ColumnaCartelera[], datos: readonly DatoDeLaTarjeta[]): ColumnaCartelera[] {
  const poner = (campo: CampoCartelera, activa: boolean): ColumnaCartelera => {
    const guardada = columnas.find((columna) => columna.campo === campo)
    return { ...guardada, campo, titulo: guardada?.titulo.trim() || CAMPOS[campo].titulo, activa }
  }
  const apagadas = columnas.map((columna) => columna.campo).filter((campo) => esDato(campo) && !datos.includes(campo))
  return [...[...DE_SIEMPRE, ...datos].map((campo) => poner(campo, true)), ...apagadas.map((campo) => poner(campo, false))]
}

/** Lo que impide guardar los datos, dicho como se ve en la pantalla; `null` si se puede. */
export function problemaDeLosDatos(columnas: readonly ColumnaCartelera[]): string | null {
  if (columnas.filter((columna) => columna.activa).length > MAXIMO_COLUMNAS_ACTIVAS) {
    return `Puedes agregar hasta ${MAXIMO_DE_DATOS} datos: con más, no se leen desde el fondo de la sala.`
  }
  return problemaDeColumnas(columnas)
}

/** De un vistazo: "Médico, especialidad" o "Datos básicos" (solo el lugar y el nombre). */
export function resumenDeLosDatos(columnas: readonly ColumnaCartelera[]): string {
  const datos = datosElegidos(columnas)
  if (datos.length === 0) return 'Datos básicos'
  const nombres = datos.map((dato) => NOMBRE_DEL_DATO[dato].nombre.toLocaleLowerCase('es')).join(', ')
  return nombres.charAt(0).toLocaleUpperCase('es') + nombres.slice(1)
}

/** Los que tienen abreviatura: sin ninguno a la vista, no hay nada que abreviar. */
export const DATOS_QUE_SE_ABREVIAN = ['especialidadMedico', 'programa'] as const satisfies readonly DatoDeLaTarjeta[]
export type DatoQueSeAbrevia = (typeof DATOS_QUE_SE_ABREVIAN)[number]

/** Los que se abrevian y hoy se ven en el televisor. */
export function datosPorAbreviar(columnas: readonly ColumnaCartelera[]): DatoQueSeAbrevia[] {
  const elegidos = datosElegidos(columnas)
  return DATOS_QUE_SE_ABREVIAN.filter((dato) => elegidos.includes(dato))
}
