/**
 * Como se lee la foto del Backend (`/api/tickets/board` y `/api/screens/board`,
 * misma forma) en la cartelera: la de los funcionarios y la del televisor.
 */
import { fotoDesdeElBackend } from '@/lib/cartelera/backend'
import { pantallaDelTelevisorDesdeElBackend } from '@/lib/pantallas/salas-del-backend'
import { CONFIGURACION_INICIAL } from '@/lib/turnos/configuracion-inicial'

/** Lo que el Backend no manda (voz, diseño...) sale de fabrica; el pie, vacio hasta leerlo. */
const BASE = { ...CONFIGURACION_INICIAL, mensajePie: '' }

export const leerFotoDelBackend = (respuesta: unknown) => fotoDesdeElBackend(respuesta, BASE)

/**
 * La foto del televisor (`/api/screens/board`) trae ademas `screen` (SPEC-34):
 * su diseño de 12 × 12 y sus videos e imagenes. Sin `screen`, `null`: se pinta
 * como la cartelera de siempre.
 */
export function leerFotoDelTelevisor(respuesta: unknown) {
  const foto = leerFotoDelBackend(respuesta)
  if (!foto) return null
  const screen = typeof respuesta === 'object' && respuesta !== null ? (respuesta as { screen?: unknown }).screen : undefined
  return { ...foto, pantalla: pantallaDelTelevisorDesdeElBackend(screen) }
}
