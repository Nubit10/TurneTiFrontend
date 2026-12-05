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

export type EventoTurno =
  /** Se llamo (o se repitio) un turno: la pantalla lo destaca y lo anuncia. */
  | { tipo: 'turno.llamado'; casilla: CasillaPantalla; repetido: boolean }
  /** El consultorio quedo libre: la pantalla apaga esa casilla. */
  | { tipo: 'modulo.liberado'; moduloId: string; puesto?: string }
  /** Cambio una fila de espera: quien atiende esa fila recarga sus pendientes. */
  | { tipo: 'fila.cambiada'; servicioId: string; profesionalId: string | null }
  /** Cambio el "Proximo" de alguna casilla sin un llamado: el televisor pide su foto otra vez. */
  | { tipo: 'cartelera.cambiada' }
  /** El administrador guardo la configuracion: la pantalla vuelve a pedir su estado. */
  | { tipo: 'configuracion.cambiada' }
  /** Cambio el logo institucional: cada pantalla vuelve a pedir solo el logo. */
  | { tipo: 'marca.cambiada' }
  /** Se borraron los turnos de hoy (solo pruebas): todas las pantallas recargan. */
  | { tipo: 'datos.reiniciados' }
  /** Cambio el dia en Colombia (medianoche): los llamados de ayer salen de la cartelera. */
  | { tipo: 'dia.cambiado' }
  /** "Probar en los TV": cada televisor pide el audio de prueba y lo reproduce una vez. */
  | { tipo: 'voz.prueba'; id: string; volumen: number; campanaAntes: boolean; genero?: GeneroVoz }
