/**
 * CIERRES QUE NO LLEGARON: el aviso al administrador.
 *
 * El consultorio sin red guarda "Atendido" / "No se presento" en una cola del
 * navegador y los reintenta solos, sin tope (ver `cola-sin-red.ts`). En el caso
 * extremo de que uno no entre nunca, el turno queda en el historico con el
 * cierre automatico y nadie se entera. Por eso "Siguiente" le cuenta al
 * servidor que cierres tiene pendientes; si a los `MINUTOS_PARA_AVISAR` siguen
 * sin entrar, el administrador lo ve en "Turnos en curso" y lo revisa.
 *
 * Vive en la memoria del proceso, sin tabla: es un aviso operativo del dia, no
 * un registro clinico (lo clinico queda en la auditoria, ver `porAuditar`).
 * LIMITACION ACEPTADA: un reinicio del proceso (despliegue, caida de PM2) borra
 * los avisos pendientes. Funciona porque PM2 corre UNA sola instancia; con
 * varias, cada una tendria los suyos.
 *
 * Un registro por mundo: la demostracion nunca ve ni genera avisos reales.
 * Modulo puro: sin Next, sin `fetch`, sin base de datos.
 */
import { diaColombia } from '@/lib/turnos/tiempo'
import type { ItemAgendaProfesional } from '@/lib/turnos/types'

export const MINUTOS_PARA_AVISAR = 10
/** Tope del reporte de "Siguiente": la cola real de un medico no se acerca a esto. */
export const MAXIMO_CIERRES_REPORTADOS = 50

export type TipoDeCierrePendiente = 'atendido' | 'ausente'

/** Lo que el navegador dice tener pendiente. No se cree: se cruza con la agenda. */
export interface CierreReportado {
  turnoId: string
  tipo: TipoDeCierrePendiente
  encoladoEn: string
}

/** Sin nombre ni documento del paciente: el codigo basta para buscarlo. */
export interface CierreSinRegistrar extends CierreReportado {
  codigo: string
  profesionalId: string
  medico: string
  consultorio: string | null
}

interface Entrada {
  cierre: CierreSinRegistrar
  /** Desde cuando cuenta la espera (ms): la hora del navegador, salvo que sea del futuro. */
  desde: number
  auditado: boolean
}

const MS_PARA_AVISAR = MINUTOS_PARA_AVISAR * 60_000

export class RegistroDeCierresSinRegistrar {
  private readonly entradas = new Map<string, Entrada>()

  /** Uno por turno: el primer reporte manda, los siguientes no lo mueven. */
  anotar(cierre: CierreSinRegistrar, ahora: Date = new Date()): void {
    if (this.entradas.has(cierre.turnoId)) return
    this.entradas.set(cierre.turnoId, { cierre, desde: momentoCreible(cierre.encoladoEn, ahora), auditado: false })
  }

  /** El cierre por fin entro. */
  resolver(turnoId: string): void {
    this.entradas.delete(turnoId)
  }

  /** El administrador ya lo reviso. */
  descartar(turnoId: string): boolean {
    return this.entradas.delete(turnoId)
  }

  /** Los que llevan mas de `MINUTOS_PARA_AVISAR` sin entrar, del mas viejo al mas nuevo. */
  avisos(ahora: Date = new Date()): CierreSinRegistrar[] {
    return this.vencidas(ahora).map((entrada) => entrada.cierre)
  }

  /** Los que acaban de vencer y aun no se apuntaron en la auditoria; quedan marcados. */
  porAuditar(ahora: Date = new Date()): CierreSinRegistrar[] {
    const nuevas = this.vencidas(ahora).filter((entrada) => !entrada.auditado)
    nuevas.forEach((entrada) => (entrada.auditado = true))
    return nuevas.map((entrada) => entrada.cierre)
  }

  private vencidas(ahora: Date): Entrada[] {
    this.olvidarDiasAnteriores(ahora)
    return [...this.entradas.values()]
      .filter((entrada) => ahora.getTime() - entrada.desde >= MS_PARA_AVISAR)
      .sort((a, b) => a.desde - b.desde)
  }

  private olvidarDiasAnteriores(ahora: Date): void {
    const hoy = diaColombia(ahora)
    for (const [turnoId, entrada] of this.entradas) {
      if (diaColombia(new Date(entrada.desde)) !== hoy) this.entradas.delete(turnoId)
    }
  }
}

/** La hora del navegador no se cree si es invalida o del futuro: cuenta desde el reporte. */
function momentoCreible(encoladoEn: string, ahora: Date): number {
  const momento = Date.parse(encoladoEn)
  return Number.isNaN(momento) || momento > ahora.getTime() ? ahora.getTime() : momento
}

declare global {
  var __cierresSinRegistrar: { real: RegistroDeCierresSinRegistrar; demostracion: RegistroDeCierresSinRegistrar } | undefined
}

/** El registro de cada mundo, guardado como el resto (HMR, varios contextos). */
export function registroDelMundo(demostracion: boolean): RegistroDeCierresSinRegistrar {
  globalThis.__cierresSinRegistrar ??= {
    real: new RegistroDeCierresSinRegistrar(),
    demostracion: new RegistroDeCierresSinRegistrar(),
  }
  return demostracion ? globalThis.__cierresSinRegistrar.demostracion : globalThis.__cierresSinRegistrar.real
}

type ItemDeAgenda = Pick<ItemAgendaProfesional, 'turnoId' | 'codigo' | 'estado' | 'cierreAutomatico'>

/**
 * Sigue abierto, o lo cerro el "Siguiente" y no el medico: el cierre explicito
 * todavia no entro. Un cierre a mano ya registrado no es un pendiente.
 */
function faltaElCierre(item: ItemDeAgenda): boolean {
  if (item.estado === 'LLAMADO' || item.estado === 'EN_ATENCION') return true
  return item.estado === 'ATENDIDA' && item.cierreAutomatico === true
}

/**
 * De lo reportado, solo los turnos de la agenda de ESTE medico que de verdad
 * siguen sin su cierre. El codigo sale de la agenda, no del navegador.
 */
export function cierresQueSeAnotan(
  reportados: CierreReportado[],
  agenda: ItemDeAgenda[],
): Array<CierreReportado & { codigo: string }> {
  const porTurno = new Map(agenda.filter((item) => item.turnoId).map((item) => [item.turnoId, item]))
  return reportados.flatMap((reportado) => {
    const item = porTurno.get(reportado.turnoId)
    if (!item?.codigo || !faltaElCierre(item)) return []
    return [{ ...reportado, codigo: item.codigo }]
  })
}
