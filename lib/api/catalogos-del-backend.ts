/**
 * Los catalogos del Backend, ya traducidos (T-03.2): servicios, consultorios,
 * medicos, programas y especialidades. Reemplazan a las rutas del monolito
 * (`/api/turnos/servicios`, `/api/turnos/modulos`, `/api/turnos/profesionales`,
 * `/api/turnos/programas`, `/api/turnos/especialidades`), que el Backend no
 * tiene.
 *
 * `todos`: tambien los inactivos (`all=true`), para poner nombre a un turno
 * viejo o para volver a activarlos.
 */
import { pedir, type OpcionesPedir } from './cliente'
import { RUTA_ESPECIALIDADES, RUTA_PROGRAMAS, RUTA_SERVICIOS } from '@/lib/contratos/catalogo-de-servicios'
import { RUTA_CONSULTORIOS, RUTA_PROFESIONALES } from '@/lib/contratos/agenda-y-consultorios'
import { elementosDesdeBackend, serviciosDesdeBackend } from '@/lib/catalogo-del-medico/backend'
import { modulosDesdeBackend, profesionalesDesdeBackend } from '@/lib/citas/backend'
import type { ElementoDelCatalogo } from '@/lib/catalogo-del-medico/elemento'
import type { Modulo, Profesional, Servicio } from '@/lib/turnos/types'

type Opciones = Pick<OpcionesPedir, 'signal'> & { todos?: boolean }

function conConsulta(ruta: string, consulta: Record<string, string | undefined>): string {
  const params = new URLSearchParams()
  for (const [clave, valor] of Object.entries(consulta)) if (valor) params.set(clave, valor)
  const texto = params.toString()
  return texto ? `${ruta}?${texto}` : ruta
}

const todosSi = (todos?: boolean) => (todos ? 'true' : undefined)

export async function pedirServicios({ todos, signal }: Opciones = {}): Promise<Servicio[]> {
  return serviciosDesdeBackend(await pedir<unknown>(conConsulta(RUTA_SERVICIOS, { all: todosSi(todos) }), { signal }))
}

export async function pedirConsultorios({ todos, signal }: Opciones = {}): Promise<Modulo[]> {
  return modulosDesdeBackend(await pedir<unknown>(conConsulta(RUTA_CONSULTORIOS, { all: todosSi(todos) }), { signal }))
}

/** Con `fecha`, cada medico trae su consultorio de ese dia (`dayOffice`). */
export async function pedirProfesionales({ todos, signal, fecha }: Opciones & { fecha?: string } = {}): Promise<Profesional[]> {
  return profesionalesDesdeBackend(
    await pedir<unknown>(conConsulta(RUTA_PROFESIONALES, { all: todosSi(todos), date: fecha }), { signal }),
  )
}

/** Programas y especialidades llegan siempre completos, con los inactivos: el Backend rechaza `all` (400). */
export async function pedirProgramas({ signal }: Pick<OpcionesPedir, 'signal'> = {}): Promise<ElementoDelCatalogo[]> {
  return elementosDesdeBackend(await pedir<unknown>(RUTA_PROGRAMAS, { signal }))
}

export async function pedirEspecialidades({ signal }: Pick<OpcionesPedir, 'signal'> = {}): Promise<ElementoDelCatalogo[]> {
  return elementosDesdeBackend(await pedir<unknown>(RUTA_ESPECIALIDADES, { signal }))
}
