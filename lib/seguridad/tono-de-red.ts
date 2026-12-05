/**
 * De que color va la insignia de la red de un intento de PIN. Un solo mapa
 * para el aviso del panel y la pagina "Equipos bloqueados": antes estaba
 * copiado en los dos y una red nueva obligaba a acordarse de ambos.
 *
 * Verde = registrada en Ajustes; ambar = solo sospechada; rojo suave = afuera.
 * Solo importa tipos: lo lee el navegador.
 */
import type { RedDelIntento } from '@/lib/contratos/seguridad'

export type TonoDeRed = 'green' | 'amber' | 'red' | 'slate'

export const TONO_DE_RED: Record<RedDelIntento, TonoDeRed> = {
  hospital: 'green',
  probable: 'amber',
  fuera: 'red',
  local: 'slate',
  desconocida: 'slate',
}
