/**
 * CONTRATO CON EL BACKEND: eventos del canal en vivo.
 *
 * El Backend externo los emite por los canales SSE (`/api/turnos/stream`,
 * `/api/pantallas/stream`, `/api/consultorio/stream`). El Frontend solo los
 * consume. NO CAMBIAR EL CONTRATO SOLO AQUI: cualquier cambio se acuerda con
 * el Backend y se anota en `docs/specs/SPEC-03-contrato-backend.md`.
 *
 * Los canales que escucha la pantalla sin sesion no llevan datos del paciente:
 * solo dicen "vuelve a preguntar".
 */
import type { CasillaPantalla } from '@/lib/turnos/types'
import type { GeneroVoz } from '@/lib/turnos/voz-del-llamado'
import type { VozDelServidor } from '@/lib/voz/backend'
import type { LogoDelNegocio } from '@/lib/marca/backend'
import type { AvisoDelConector } from '@/lib/contratos/conector-de-agenda'

export type EventoTurno =
  /** Se llamo (o se repitio) un turno: la pantalla lo destaca y lo anuncia. */
  | { tipo: 'turno.llamado'; casilla: CasillaPantalla; repetido: boolean; /** Lo que se dice (SPEC-26); sin ella, la voz esta apagada. */ voz?: VozDelServidor }
  /** El consultorio quedo libre: la pantalla apaga esa casilla. */
  | { tipo: 'modulo.liberado'; moduloId: string; puesto?: string }
  /** Cambio una fila de espera: quien atiende esa fila recarga sus pendientes. */
  | { tipo: 'fila.cambiada'; servicioId: string; profesionalId: string | null }
  /** Cambio el "Proximo" de alguna casilla sin un llamado: el televisor pide su foto otra vez. */
  | { tipo: 'cartelera.cambiada' }
  /** El administrador guardo la configuracion: la pantalla vuelve a pedir su estado. */
  | { tipo: 'configuracion.cambiada' }
  /**
   * Cambio el logo o el nombre del negocio (`brand.changed`, SPEC-29 y 51): se
   * repinta con `logo` (`null` = el de fabrica) y `nombre`; sin `logo`, se
   * vuelve a pedir todo.
   */
  | { tipo: 'marca.cambiada'; logo?: LogoDelNegocio | null; nombre?: string | null }
  /**
   * Cambio algo de esos televisores (`screen.changed`, SPEC-34): su diseño,
   * contenido, lo que muestran, nombre, sala, o se conecto o desconecto el
   * aparato. El televisor pide su foto; el panel relee las salas.
   */
  | { tipo: 'televisor.cambiado'; televisorIds: string[] }
  /**
   * Cambio algo de admisiones en esas salas (`admissions.changed`, SPEC-39):
   * alguien se registro, la llamaron, se anulo... Registrar y Admisiones releen.
   */
  | { tipo: 'admisiones.cambiadas'; salaIds: string[]; cambio: string | null }
  /**
   * El conector que trae la agenda (`connector.changed`, SPEC-42) fallo 3
   * veces seguidas, se detuvo o volvio a funcionar: Integraciones relee y avisa.
   */
  | ({ tipo: 'conector.cambiado' } & AvisoDelConector)
  /** Se borraron los turnos de hoy (solo pruebas): todas las pantallas recargan. */
  | { tipo: 'datos.reiniciados' }
  /** Cambio el dia en Colombia (medianoche): los llamados de ayer salen de la cartelera. */
  | { tipo: 'dia.cambiado' }
  /** "Probar en los TV": cada televisor pide el audio de prueba y lo reproduce una vez. */
  | { tipo: 'voz.prueba'; id: string; volumen: number; campanaAntes: boolean; genero?: GeneroVoz; /** El texto del servidor (SPEC-26). */ voz?: VozDelServidor }
