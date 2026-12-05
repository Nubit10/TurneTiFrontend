/**
 * Lo que la pantalla "PIN de medicos" recibe de cada PIN, segun quien mira.
 *
 * Con la llave `ACCION_GESTIONAR_PINES` (o como administrador) va el PIN en
 * claro, para dictarselo al medico que lo olvido. Sin la llave va solo el
 * estado: el PIN no sale del servidor (minimizacion, requerimiento secc. 17).
 * Se copia campo a campo a proposito: un campo nuevo de `PinProfesional` no
 * se filtra solo a quien no tiene la llave.
 */
import type { PinProfesional } from '@/lib/turnos/types'

export type EstadoDelPin = Pick<PinProfesional, 'profesionalId' | 'activo' | 'actualizadoEn'>

export type PinDelPanel = EstadoDelPin & { pin?: string | null }

export function pinParaElPanel(pin: PinProfesional, puedeVerlo: boolean): PinDelPanel {
  const estado: EstadoDelPin = { profesionalId: pin.profesionalId, activo: pin.activo, actualizadoEn: pin.actualizadoEn }
  return puedeVerlo ? { ...estado, pin: pin.pin } : estado
}
