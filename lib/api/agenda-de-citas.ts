/**
 * La agenda de Citas se pide por POST: la busqueda puede ser el nombre de un
 * paciente, y en una direccion quedaria escrita en los registros de cada
 * servidor por el que pasa (SPEC-48, fase 2 del Backend).
 *
 * El Backend de la fase 1 aun no tiene esas rutas (404 "Cannot POST ..."). Solo
 * en ese caso se usa el GET de antes, y ya no se vuelve a probar hasta recargar
 * la pagina. Se quita con T-48.7.
 */
import { ErrorApi, pedir } from '@/lib/api/cliente'
import { rutaPorGet, type ConsultaDeLaAgenda } from '@/lib/citas/agenda-por-tarjetas'

let sinRutasPorPost = false

/** Un 404 porque la ruta no existe, no porque falte el medico o la fecha. */
function noExisteLaRuta(error: unknown): boolean {
  return error instanceof ErrorApi && error.status === 404 && error.message.startsWith('Cannot POST')
}

export async function pedirAgenda(consulta: ConsultaDeLaAgenda): Promise<unknown> {
  if (!sinRutasPorPost) {
    try {
      return await pedir<unknown>(consulta.ruta, { method: 'POST', body: JSON.stringify(consulta.cuerpo), soloLee: true })
    } catch (error) {
      if (!noExisteLaRuta(error)) throw error
      sinRutasPorPost = true
    }
  }
  return pedir<unknown>(rutaPorGet(consulta))
}
