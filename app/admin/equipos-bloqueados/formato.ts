/** Horas y fechas de "Equipos bloqueados", en la hora de Colombia. */
const formatoHora = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit' })
const formatoMomento = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
})

/** "3:23 p. m." */
export const hora = (iso: string) => formatoHora.format(new Date(iso))
/** "9 dic, 3:23 p. m." */
export const momento = (iso: string) => formatoMomento.format(new Date(iso))
