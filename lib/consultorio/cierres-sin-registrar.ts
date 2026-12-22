/**
 * CIERRES QUE NO LLEGARON (SPEC-20).
 *
 * El consultorio sin red guarda "Atendido" / "No se presento" en una cola del
 * navegador y los reintenta solos (`cola-sin-red.ts`). "Siguiente" le cuenta
 * al Backend lo que sigue en la cola (`pendingCloses`); si a los 10 minutos un
 * cierre no ha entrado, el administrador lo ve en "Turnos en curso"
 * (`GET /tickets/unrecorded-closes`). Cuando por fin entra, el aviso se va solo.
 *
 * TypeScript puro: sin red, sin React.
 */
import type { AvisoDeCierreSinRegistrar, CierrePendienteDelMedico, TipoDeCierreDelBackend } from '@/lib/contratos/cierres-sin-registrar'

/** Tope de `pendingCloses`: mas, y el Backend responde 400 sin llamar a nadie. */
export const MAXIMO_CIERRES_REPORTADOS = 50

export type TipoDeCierrePendiente = 'atendido' | 'ausente'

/** Lo que la cola tiene pendiente. Sin nombre ni documento del paciente. */
export interface CierreReportado {
  turnoId: string
  tipo: TipoDeCierrePendiente
  encoladoEn: string
}

const TIPO_DEL_BACKEND: Record<TipoDeCierrePendiente, TipoDeCierreDelBackend> = { atendido: 'attended', ausente: 'absent' }

/** La cola como `pendingCloses` (maximo 50); `undefined` si no hay nada, para omitir el campo. */
export function pendingClosesParaElBackend(reportados: readonly CierreReportado[]): CierrePendienteDelMedico[] | undefined {
  if (reportados.length === 0) return undefined
  return reportados.slice(0, MAXIMO_CIERRES_REPORTADOS).map(({ turnoId, tipo, encoladoEn }) => ({
    ticketId: turnoId,
    type: TIPO_DEL_BACKEND[tipo],
    queuedAt: encoladoEn.slice(0, 40),
  }))
}

type Objeto = Record<string, unknown>
const esObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)
const texto = (valor: unknown): string | null => (typeof valor === 'string' && valor.trim() ? valor : null)

/** `{ notices }` -> los avisos que se pueden mostrar (sin `ticketId` no se pueden descartar). */
export function avisosDesdeBackend(cuerpo: unknown): AvisoDeCierreSinRegistrar[] {
  const notices = esObjeto(cuerpo) && Array.isArray(cuerpo.notices) ? cuerpo.notices : []
  return notices.flatMap((valor): AvisoDeCierreSinRegistrar[] => {
    if (!esObjeto(valor)) return []
    const ticketId = texto(valor.ticketId)
    const queuedAt = texto(valor.queuedAt)
    if (!ticketId || !queuedAt || Number.isNaN(Date.parse(queuedAt))) return []
    return [
      {
        ticketId,
        patientName: texto(valor.patientName),
        type: valor.type === 'absent' ? 'absent' : 'attended',
        queuedAt,
        professional: texto(valor.professional) ?? 'Médico sin nombre',
        office: texto(valor.office) ?? 'Consultorio sin asignar',
      },
    ]
  })
}

/** "atendido" o "no se presentó", para el texto del aviso. */
export function nombreDelCierre(tipo: TipoDeCierreDelBackend): string {
  return tipo === 'attended' ? 'atendido' : 'no se presentó'
}
