/**
 * De que color va la etiqueta de la red de un intento de PIN (SPEC-20). Un
 * solo mapa para el aviso del panel y la pagina "Equipos bloqueados".
 *
 * Verde = probablemente del negocio; ambar = fuera; gris = red local o no se sabe.
 * Solo importa tipos: lo lee el navegador.
 */
import type { RedDelIntento } from '@/lib/contratos/seguridad'

export type TonoDeRed = 'green' | 'amber' | 'slate'

export const TONO_DE_RED: Record<RedDelIntento, TonoDeRed> = {
  local: 'slate',
  probable: 'green',
  outside: 'amber',
  unknown: 'slate',
}

/** Lo que dice la etiqueta si el Backend no mando `location`. */
export const NOMBRE_DE_RED: Record<RedDelIntento, string> = {
  local: 'Red local',
  probable: 'Probablemente del negocio',
  outside: 'Fuera del negocio',
  unknown: 'No se sabe',
}
