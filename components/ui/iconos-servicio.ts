/**
 * El icono de cada servicio, deducido de su nombre.
 *
 * NO SE PUEDE GUARDAR EN EL CATALOGO: los servicios entran solos con la carga
 * diaria del reporte del hospital, con el nombre que traiga el archivo, y nadie
 * se sienta despues a elegirles un icono. Se busca por palabra dentro del
 * nombre, y lo que no encaja en ninguna se queda con el fonendoscopio, que vale
 * para cualquier consulta.
 *
 * Vive aqui y no dentro de una pantalla porque lo usan varias (turnos en curso,
 * enlaces de consultorio): si se copia, odontologia acabaria con un icono en
 * una pantalla y otro en la de al lado, y el color y la forma de un servicio
 * son justo lo que deja reconocerlo sin leer.
 */

import { createElement } from 'react'
import {
  Baby,
  Bandaids,
  Bone,
  Brain,
  Drop,
  Ear,
  Eye,
  Flask,
  GenderFemale,
  Heartbeat,
  Hospital,
  Microscope,
  Pill,
  Stethoscope,
  Syringe,
  Tooth,
} from '@phosphor-icons/react/dist/ssr'
import type { Icon } from '@phosphor-icons/react'

/**
 * El color de cada familia de servicios: el del icono y el del circulo claro
 * que lo rodea. En el televisor es lo que deja reconocer la especialidad de
 * lejos, antes de leerla.
 */
export interface TonoDeServicio {
  color: string
  fondo: string
}

const AZUL: TonoDeServicio = { color: '#1D5FC9', fondo: '#E3EEFD' }
const TONOS = {
  azul: AZUL,
  morado: { color: '#7C3AED', fondo: '#F1E8FE' },
  rosa: { color: '#DB2777', fondo: '#FCE7F3' },
  turquesa: { color: '#0D9488', fondo: '#D5F5EF' },
  rojo: { color: '#E11D48', fondo: '#FFE4E8' },
  naranja: { color: '#EA580C', fondo: '#FFEDD5' },
  indigo: { color: '#4F46E5', fondo: '#E7E8FD' },
  ambar: { color: '#B45309', fondo: '#FEF3C7' },
  verde: { color: '#15803D', fondo: '#DCFCE7' },
} satisfies Record<string, TonoDeServicio>

/**
 * Las reglas van de lo especifico a lo general: "Medicina Interna" tiene que
 * probar contra `interna` antes que contra `general`.
 */
const ICONOS_SERVICIO: { clave: RegExp; icono: Icon; tono: TonoDeServicio }[] = [
  { clave: /odonto|dental|diente|higiene oral/, icono: Tooth, tono: TONOS.morado },
  { clave: /gineco|obstetr|materno|prenatal|planificacion/, icono: GenderFemale, tono: TONOS.rosa },
  { clave: /pediatr|nino sano|crecimiento|lactan/, icono: Baby, tono: TONOS.turquesa },
  { clave: /psico|salud mental|psiqui/, icono: Brain, tono: TONOS.indigo },
  { clave: /cardio|hipertens|riesgo cardio/, icono: Heartbeat, tono: TONOS.rojo },
  { clave: /oftalmo|optometr|vision|ojo/, icono: Eye, tono: TONOS.azul },
  { clave: /ortoped|traumat|fisioter|fisiatr/, icono: Bone, tono: TONOS.ambar },
  { clave: /laborator|toma de muestra|citolog/, icono: Flask, tono: TONOS.azul },
  { clave: /patolog|microbiolog|bacteri/, icono: Microscope, tono: TONOS.indigo },
  { clave: /vacuna|inmuniz|inyecto/, icono: Syringe, tono: TONOS.naranja },
  { clave: /farmacia|medicament|dispensa/, icono: Pill, tono: TONOS.verde },
  { clave: /otorrino|audiolog|oido/, icono: Ear, tono: TONOS.ambar },
  { clave: /curacion|herida|sutura/, icono: Bandaids, tono: TONOS.naranja },
  { clave: /urgencia|hospitaliz|triage/, icono: Hospital, tono: TONOS.rojo },
  { clave: /transfusion|hemato|sangre|donacion/, icono: Drop, tono: TONOS.rojo },
  { clave: /interna|familiar|general|consulta externa/, icono: Stethoscope, tono: TONOS.azul },
]

/** Lo que no encaja en ninguna regla: el fonendoscopio, que vale para cualquier consulta. */
const POR_DEFECTO = { icono: Stethoscope, tono: AZUL }

function reglaDe(nombre: string) {
  const limpio = sinTildes(nombre)
  return ICONOS_SERVICIO.find((regla) => regla.clave.test(limpio)) ?? POR_DEFECTO
}

/** El color del servicio (ver `TonoDeServicio`). */
export function tonoDeServicio(nombre: string): TonoDeServicio {
  return reglaDe(nombre).tono
}
/** Quita tildes y baja a minusculas: el reporte del hospital no es constante. */
function sinTildes(texto: string) {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/**
 * El icono del servicio, ya pintado.
 *
 * Devuelve el elemento y no el componente a proposito: guardar un componente en
 * una variable durante el render es lo que prohibe la regla de React que vigila
 * este proyecto, porque un componente que nace en cada render pierde su estado
 * en cada render. Aqui se crea el elemento y ya.
 */
export function iconoDeServicio(nombre: string, size: number | string, color?: string) {
  return createElement(reglaDe(nombre).icono, { size, weight: 'fill', color })
}
