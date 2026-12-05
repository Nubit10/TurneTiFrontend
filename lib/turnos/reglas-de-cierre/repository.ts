/**
 * Donde se guardan las reglas del cierre automatico por fin de jornada (ver
 * `../cierre-fin-de-jornada.ts`): una sola fila, igual en PostgreSQL y en
 * memoria (la demostracion). Tabla aparte (`reglas_cierre_turnos`) para no
 * tocar `configuracion`.
 */
import type { ReglasDeCierre } from '../cierre-fin-de-jornada'

export interface LecturaDeReglasDeCierre {
  reglas: ReglasDeCierre
  /** La base aun no tiene la tabla: se usan las de partida y no se puede guardar. */
  faltaMigrar: boolean
}

export interface ReglasDeCierreRepository {
  /** Nunca falla por la tabla: sin tabla o sin fila, las de partida. */
  leer(): Promise<LecturaDeReglasDeCierre>
  /** Ya validadas (ver `problemaDeReglasDeCierre`). 400 si falta migrar. */
  guardar(reglas: ReglasDeCierre, usuarioId: string | null): Promise<ReglasDeCierre>
}

export const MENSAJE_FALTA_MIGRAR_REGLAS =
  'Falta aplicar la actualización de la base para guardar el cierre automático de turnos. Hay que aplicar las migraciones (npm run db:deploy) y volver a intentarlo.'
