/**
 * CONTRATO CON EL BACKEND: respuestas de `GET /api/pantallas/grupos` y
 * `GET /api/pantallas/grupos/aviso`.
 * NO CAMBIAR EL CONTRATO SOLO AQUI (ver `docs/specs/SPEC-03-contrato-backend.md`).
 */
import type { MedicoDelAviso } from '@/lib/pantallas/grupos/aviso'
import type { GrupoTv } from '@/lib/pantallas/grupos/repository'

export interface GruposParaElPanel {
  /** Con el PIN descifrado: el administrador lo dicta, como el PIN general. */
  grupos: (GrupoTv & { pin: string | null })[]
  /** pantallaId -> grupoId. El televisor que no esta aqui muestra todo. */
  grupoDeTelevisor: Record<string, string>
}

export interface AvisoDelPanel {
  /** Solo con algun grupo activo con televisores tiene sentido avisar. */
  aplica: boolean
  medicos: MedicoDelAviso[]
}
