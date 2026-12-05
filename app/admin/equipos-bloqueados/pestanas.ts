import { z } from 'zod'

export type PestanaDeBloqueos = 'ahora' | 'historial'

/** Cualquier otro valor del parametro (o ninguno) abre "Bloqueados ahora". */
export const pestanaSchema = z.enum(['ahora', 'historial']).catch('ahora')
