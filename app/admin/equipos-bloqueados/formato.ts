/** Horas y fechas de "Equipos bloqueados", en la hora de Colombia. */
const formatoHora = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const formatoMomento = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** "15:23" */
export const hora = (iso: string) => formatoHora.format(new Date(iso))
/** "9 dic, 15:23" */
export const momento = (iso: string) => formatoMomento.format(new Date(iso))
