/**
 * Como se lee la foto del Backend (`/api/tickets/board` y `/api/screens/board`,
 * misma forma) en la cartelera: la de los funcionarios y la del televisor.
 */
import { fotoDesdeElBackend } from '@/lib/cartelera/backend'
import { CONFIGURACION_INICIAL } from '@/lib/turnos/configuracion-inicial'

/** Lo que el Backend no manda (voz, diseño...) sale de fabrica; el pie, vacio hasta leerlo. */
const BASE = { ...CONFIGURACION_INICIAL, mensajePie: '' }

export const leerFotoDelBackend = (respuesta: unknown) => fotoDesdeElBackend(respuesta, BASE)
