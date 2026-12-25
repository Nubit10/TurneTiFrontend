'use client'

/** Las llamadas del soporte tecnico (SPEC-66), iguales para quien pide ayuda y para quien la da. */
import { pedir, subirConProgreso } from '@/lib/api/cliente'
import {
  RUTA_HORARIO_DE_SOPORTE,
  RUTA_SOPORTE_DE_LA_PLATAFORMA,
  RUTA_SOPORTE_DEL_MEDICO,
  type BaseDeSoporte,
  type CambiosDelHorario,
  type DetalleDelTicket,
  type HorarioDelDueno,
  type ListaDeTicketsDeSoporte,
  type ResumenDeSoporte,
  type TemaDeSoporte,
} from '@/lib/contratos/soporte'

/** El medico no entra por el login del personal: su 401 lo lleva al PIN. */
const sinLogin = (base: BaseDeSoporte) => ({ sinRedirigirAlLogin: base === RUTA_SOPORTE_DEL_MEDICO })

export const rutaDelArchivo = (base: BaseDeSoporte, mensajeId: string) => `${base}/files/${mensajeId}`

export const pedirResumen = (base: BaseDeSoporte) => pedir<ResumenDeSoporte>(`${base}/summary`, { sinRedirigirAlLogin: true })

export function pedirTickets(base: BaseDeSoporte, filtros: Record<string, string | number>, signal?: AbortSignal) {
  const consulta = new URLSearchParams(Object.entries(filtros).map(([clave, valor]) => [clave, String(valor)]))
  return pedir<ListaDeTicketsDeSoporte>(`${base}/tickets?${consulta}`, { ...sinLogin(base), signal })
}

export const pedirTicket = (base: BaseDeSoporte, id: string) => pedir<DetalleDelTicket>(`${base}/tickets/${id}`, sinLogin(base))

export const marcarLeido = (base: BaseDeSoporte, id: string) => pedir<void>(`${base}/tickets/${id}/read`, { method: 'POST', ...sinLogin(base) })

/** «Esta escribiendo», para el otro lado. Si falla, el mensaje llega igual. */
export const avisarQueEscribo = (base: BaseDeSoporte, id: string) => pedir<void>(`${base}/tickets/${id}/typing`, { method: 'POST', sinRedirigirAlLogin: true }).catch(() => {})

export const cambiarPrioridad = (id: string, isPriority: boolean) =>
  pedir<DetalleDelTicket>(`${RUTA_SOPORTE_DE_LA_PLATAFORMA}/tickets/${id}`, { method: 'PATCH', body: JSON.stringify({ isPriority }) })

export const cerrarTicket = (id: string) => pedir<DetalleDelTicket>(`${RUTA_SOPORTE_DE_LA_PLATAFORMA}/tickets/${id}/close`, { method: 'POST' })

export const pedirHorario = () => pedir<HorarioDelDueno>(RUTA_HORARIO_DE_SOPORTE)

export const guardarHorario = (cambios: CambiosDelHorario) => pedir<HorarioDelDueno>(RUTA_HORARIO_DE_SOPORTE, { method: 'PUT', body: JSON.stringify(cambios) })

export interface Envio {
  base: BaseDeSoporte
  /** `null`: abre un ticket nuevo con `tema`. */
  ticketId: string | null
  tema?: TemaDeSoporte
  texto: string
  archivos: readonly File[]
  /** De 0 a 1, sobre todos los archivos. */
  alAvanzar?: (fraccion: number) => void
}

export interface ResultadoDelEnvio {
  detalle: DetalleDelTicket
  /** Los que no salieron, con lo que dijo el servidor. */
  pendientes: File[]
  fallo: unknown
}

/**
 * Un mensaje con sus archivos. El Backend recibe uno por mensaje: el primero va
 * con el texto y los demas, detras. Si el primero falla, falla el envio; si
 * falla uno de los demas, lo que ya salio no se repite y se devuelven los que
 * faltaron.
 */
export async function enviarASoporte({ base, ticketId, tema, texto, archivos, alAvanzar }: Envio): Promise<ResultadoDelEnvio> {
  const total = archivos.reduce((suma, archivo) => suma + archivo.size, 0)
  let subidos = 0
  const mandar = async (ruta: string, campos: Record<string, string>, archivo: File | undefined) => {
    const cuerpo = new FormData()
    for (const [clave, valor] of Object.entries(campos)) cuerpo.append(clave, valor)
    if (archivo) cuerpo.append('file', archivo)
    const detalle = await subirConProgreso<DetalleDelTicket>(ruta, cuerpo, {
      ...sinLogin(base),
      alAvanzar: (fraccion) => archivo && total && alAvanzar?.((subidos + fraccion * archivo.size) / total),
    })
    subidos += archivo?.size ?? 0
    return detalle
  }

  let detalle = ticketId
    ? await mandar(`${base}/tickets/${ticketId}/messages`, texto ? { text: texto } : {}, archivos[0])
    : await mandar(`${base}/tickets`, { topic: tema ?? 'OTHER', text: texto }, archivos[0])
  for (let i = 1; i < archivos.length; i += 1) {
    try {
      detalle = await mandar(`${base}/tickets/${detalle.ticket.id}/messages`, {}, archivos[i])
    } catch (fallo) {
      return { detalle, pendientes: archivos.slice(i), fallo }
    }
  }
  return { detalle, pendientes: [], fallo: null }
}
