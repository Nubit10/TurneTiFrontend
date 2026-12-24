/**
 * El diente o el fonendoscopio de la franja (SPEC-65), del alto de su letra y de
 * su color. Los mismos trazos que la cartelera liviana del Backend (Phosphor
 * Icons, MIT): el diente va liso, sin los detalles de adentro, que de lejos lo
 * hacian parecer una cara. El borde los engrosa: el fonendoscopio es de trazo fino.
 */
import type { IconoDelLugar } from '@/lib/turnos/icono-del-lugar'

const TRAZOS: Record<IconoDelLugar, string> = {
  diente:
    'M168,24H88A56,56,0,0,0,32,79.75c0,42.72,8,75.4,14.7,95.28,8.72,25.8,20.62,45.49,32.64,54A15.67,15.67,0,0,0,88.47,232a16.09,16.09,0,0,0,16-14.9c.85-11.52,5-49.11,23.53-49.11s22.68,37.59,23.53,49.11a16.09,16.09,0,0,0,9.18,13.36,15.69,15.69,0,0,0,15.95-1.41c12-8.53,23.92-28.22,32.64-54C216,155.15,224,122.47,224,79.75A56,56,0,0,0,168,24Z',
  fonendoscopio:
    'M240,160a32,32,0,1,0-39.93,31,8,8,0,0,0-.07,1,32,32,0,0,1-32,32H144a32,32,0,0,1-32-32V151.48c31.47-4,56-31.47,56-64.31V40a8,8,0,0,0-8-8H136a8,8,0,0,0,0,16h16V87.17c0,26.58-21.25,48.49-47.36,48.83A48,48,0,0,1,56,88V48H72a8,8,0,0,0,0-16H48a8,8,0,0,0-8,8V88a64,64,0,0,0,56,63.49V192a48.05,48.05,0,0,0,48,48h24a48.05,48.05,0,0,0,48-48,8,8,0,0,0-.07-1A32,32,0,0,0,240,160Zm-32,8a8,8,0,1,1,8-8A8,8,0,0,1,208,168Z',
}
const NOMBRES: Record<IconoDelLugar, string> = { diente: 'Odontología', fonendoscopio: 'Consulta' }

export function DibujoDelLugar({ icono, tamano }: { icono: IconoDelLugar; tamano: number | string }) {
  return (
    <svg viewBox="0 0 256 256" role="img" aria-label={NOMBRES[icono]} data-icono={icono} fill="currentColor" stroke="currentColor" strokeWidth={9} strokeLinejoin="round" className="shrink-0" style={{ width: tamano, height: tamano }}>
      <path d={TRAZOS[icono]} />
    </svg>
  )
}
