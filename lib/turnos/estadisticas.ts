/**
 * Como se cuentan los indicadores de atencion (requerimiento seccion 19).
 *
 * Puro y compartido por las dos implementaciones del repositorio: si cada una
 * contara a su manera, el mismo dia daria numeros distintos segun de donde
 * salieran los datos, y un informe que no cuadra consigo mismo no sirve para
 * decidir nada.
 */
import type { Cita, EstadisticasServicio, Turno } from './types'

export function promedioMinutos(valores: number[]): number | null {
  if (valores.length === 0) return null
  const total = valores.reduce((suma, valor) => suma + valor, 0)
  return Math.round((total / valores.length / 60000) * 10) / 10
}

export function resumir(
  servicioId: string,
  servicioNombre: string,
  turnos: Turno[],
  citas: Cita[],
): EstadisticasServicio {
  const esperas: number[] = []
  const atenciones: number[] = []

  for (const turno of turnos) {
    // La espera se mide contra el PRIMER llamado, nunca contra `horaLlamado`:
    // esa se sobrescribe al repetir el llamado, asi que medir contra ella
    // alargaba en el informe la espera de los pacientes a los que mas costo
    // ubicar. `horaPrimerLlamado` no existe en turnos anteriores a ese cambio,
    // y para esos se sigue usando el ultimo llamado.
    const primerLlamado = turno.horaPrimerLlamado ?? turno.horaLlamado
    if (primerLlamado) {
      esperas.push(new Date(primerLlamado).getTime() - new Date(turno.fechaGeneracion).getTime())
    }
    if (primerLlamado && turno.horaAtencion) {
      atenciones.push(new Date(turno.horaAtencion).getTime() - new Date(primerLlamado).getTime())
    }
  }

  return {
    servicioId,
    servicioNombre,
    generados: turnos.length,
    atendidos: turnos.filter((t) => t.estado === 'ATENDIDO').length,
    ausentes: turnos.filter((t) => t.estado === 'AUSENTE').length,
    pendientes: turnos.filter((t) => t.estado === 'EN_ESPERA').length,
    cerradosAutomaticamente: turnos.filter((t) => t.cierreAutomatico).length,
    // Citado y no vino: la cita se quedo en PROGRAMADA, sin llegada registrada.
    // Es un indicador distinto de `ausentes` (esos si llegaron); no se medía en
    // ningun lado porque, al no haber turno, no existian en el historico.
    //
    // Solo cuentan las citas cuya HORA YA PASO. Si no, a media mañana la
    // inasistencia del dia incluiria a todos los pacientes de la tarde, que
    // simplemente todavia no han llegado.
    inasistencias: citas.filter(
      (c) => c.estado === 'PROGRAMADA' && new Date(c.horaCita).getTime() < Date.now(),
    ).length,
    citasAgendadas: citas.filter((c) => c.estado !== 'CANCELADA').length,
    minutosEsperaPromedio: promedioMinutos(esperas),
    minutosAtencionPromedio: promedioMinutos(atenciones),
  }
}

/**
 * Lo unico que hace falta saber de un turno para ponerlo en la fila.
 *
 * La firma pide ESTOS DOS CAMPOS y no un `Turno` entero para que la regla la
 * pueda aplicar tambien quien no tiene el turno completo en la mano: el
 * televisor, por ejemplo, calcula quien entra despues en cada consultorio
 * leyendo de la base solo el codigo, la prioridad y la hora de generacion. Si
 * exigiera el objeto completo, ese caso acabaria con una copia de la regla al
 * lado, y el dia que cambie el criterio de atencion cambiaria en un sitio y no
 * en el otro: la pantalla anunciaria a un paciente y el doctor llamaria a otro.
 */
export type PuestoEnLaFila = Pick<Turno, 'prioridad' | 'fechaGeneracion' | 'codigo' | 'claveFila' | 'horaCita'>

/**
 * El instante que ordena al turno en su fila: su `claveFila` (fijada en la
 * admision, ver `reglas-fila.ts`) o, si no la tiene —ventanilla, o un turno de
 * antes de la regla—, la hora en que se genero.
 */
export function claveEfectiva(turno: Pick<Turno, 'fechaGeneracion' | 'claveFila'>): number {
  return Date.parse(turno.claveFila ?? turno.fechaGeneracion)
}

/**
 * El paciente llego despues de la hora de su cita y la perdio (decision del
 * hospital): va detras de todos los que llegaron a tiempo.
 *
 * Se deduce de lo que ya se guarda, sin columna nueva: al que llega a tiempo
 * `claveFilaDeLlegada` le pone como clave la hora EXACTA de su cita, y al
 * tardio una posterior. Asi vale tambien para los turnos admitidos antes de
 * esta regla. Sin clave o sin cita (ventanilla, turnos viejos) no hay tardanza.
 */
export function perdioSuCita(turno: Pick<Turno, 'claveFila' | 'horaCita'>): boolean {
  if (!turno.claveFila || !turno.horaCita) return false
  return Date.parse(turno.claveFila) > Date.parse(turno.horaCita)
}

/**
 * Orden en el que hay que atender una fila: primero los prioritarios, luego los
 * que llegaron a tiempo antes que los que perdieron su cita, dentro de cada
 * grupo por su clave de fila, y a igual clave por codigo. El codigo hace el
 * orden ESTABLE: sin el, dos turnos empatados podian salir en un orden en la
 * pantalla del doctor y en otro en la del televisor.
 */
export function ordenAtencion(a: PuestoEnLaFila, b: PuestoEnLaFila) {
  if (a.prioridad !== b.prioridad) return a.prioridad === 'PRIORITARIO' ? -1 : 1
  return (
    Number(perdioSuCita(a)) - Number(perdioSuCita(b)) ||
    claveEfectiva(a) - claveEfectiva(b) ||
    a.codigo.localeCompare(b.codigo, 'es', { numeric: true })
  )
}

/** El que se atiende primero de una fila, o null si esta vacia. */
export function primeroEnAtencion<T extends PuestoEnLaFila>(fila: readonly T[]): T | null {
  return fila.reduce<T | null>((primero, turno) => (!primero || ordenAtencion(turno, primero) < 0 ? turno : primero), null)
}
