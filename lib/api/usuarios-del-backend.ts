/**
 * Todos los usuarios del negocio. `GET /api/users` va por paginas y, sin
 * `limit`, entrega solo los primeros 50 por nombre: a los demas no se les podia
 * ver, editar ni asignar una ventanilla (SPEC-49, T-49.10).
 */
import { pedir, type OpcionesPedir } from './cliente'
import { RUTA_USUARIOS } from '@/lib/contratos/admisiones'
import { listaDeLaRespuesta } from '@/lib/catalogo-del-medico/backend'
import { usuariosDesdeBackend } from '@/lib/usuarios/backend'
import type { Usuario } from '@/lib/usuarios/types'

export const USUARIOS_POR_PAGINA = 200

export async function pedirUsuarios({ signal }: Pick<OpcionesPedir, 'signal'> = {}): Promise<Usuario[]> {
  const porId = new Map<string, Usuario>()
  for (let offset = 0; ; offset += USUARIOS_POR_PAGINA) {
    const pagina = await pedir<unknown>(`${RUTA_USUARIOS}?limit=${USUARIOS_POR_PAGINA}&offset=${offset}`, { signal })
    for (const usuario of usuariosDesdeBackend(pagina)) porId.set(usuario.id, usuario)
    // Se cuenta lo que llego, no lo que se entendio: un usuario que se descarta no corta la lista.
    if (listaDeLaRespuesta(pagina).length < USUARIOS_POR_PAGINA) return [...porId.values()]
  }
}
