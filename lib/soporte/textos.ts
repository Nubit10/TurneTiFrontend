/** Como se dice cada cosa del soporte tecnico (SPEC-66). TypeScript puro. */
import type {
  ClaseDeArchivo,
  EstadoDelTicket,
  HorarioDeSoporte,
  LimitesDeSoporte,
  MensajeDeSoporte,
  RolDeSoporte,
  TemaDeSoporte,
  TicketDeSoporte,
} from '@/lib/contratos/soporte'

const ZONA = 'America/Bogota'

export const TEMAS: readonly { id: TemaDeSoporte; nombre: string; ejemplo: string }[] = [
  { id: 'SCREEN', nombre: 'Televisores y pantalla', ejemplo: 'No carga, se ve mal o no aparece un turno' },
  { id: 'VOICE', nombre: 'Sonido y voz', ejemplo: 'No se oye o pronuncia mal un nombre' },
  { id: 'APPOINTMENTS', nombre: 'Citas y agenda', ejemplo: 'Falta una cita o no carga el archivo' },
  { id: 'CALLS', nombre: 'Admisión y llamado', ejemplo: 'No deja registrar, llamar o enviar a alguien' },
  { id: 'ACCESS', nombre: 'Usuarios y acceso', ejemplo: 'Contraseñas, permisos o PIN de médicos' },
  { id: 'OTHER', nombre: 'Otro tema', ejemplo: 'Una duda, una idea o algo distinto' },
]

const NOMBRE_DEL_TEMA = new Map(TEMAS.map((tema) => [tema.id, tema.nombre]))
export const nombreDelTema = (tema: TemaDeSoporte): string => NOMBRE_DEL_TEMA.get(tema) ?? 'Otro tema'

const ROLES: Record<RolDeSoporte, string> = { ADMIN: 'Administrador', ADMISSIONS: 'Admisionista', PORTER: 'Portero', DOCTOR: 'Médico' }
export const nombreDelRol = (rol: RolDeSoporte): string => ROLES[rol] ?? 'Usuario'

export const ESTADOS: Record<EstadoDelTicket, { nombre: string; tono: 'green' | 'amber' | 'slate' }> = {
  open: { nombre: 'Abierto', tono: 'green' },
  paused: { nombre: 'En pausa', tono: 'amber' },
  closed: { nombre: 'Cerrado', tono: 'slate' },
}

/** «Chinú, Córdoba»; sin municipio, `null`. */
export function lugarDe({ city, department }: Pick<TicketDeSoporte['business'], 'city' | 'department'>): string | null {
  return [city, department].filter(Boolean).join(', ') || null
}

/** De quien es el ticket: «IPS Salud del Sinú», no «Sede Principal». */
export const institucionDe = ({ institution, name }: Pick<TicketDeSoporte['business'], 'institution' | 'name'>): string => institution || name

/** La sede, si no se llama igual que la institucion, y su municipio: «Sede Cereté · Cereté, Córdoba». */
export function sedeDe(business: TicketDeSoporte['business']): string | null {
  const sede = business.name === institucionDe(business) ? null : business.name
  return [sede, lugarDe(business)].filter(Boolean).join(' · ') || null
}

const formato = (opciones: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-CO', { timeZone: ZONA, ...opciones })
const HORA = formato({ hour: 'numeric', minute: '2-digit' })
const DIA_LARGO = formato({ weekday: 'long', day: 'numeric', month: 'long' })
const DIA_CORTO = formato({ day: 'numeric', month: 'short' })
const DIA_ISO = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' })

const MS_DE_UN_DIA = 86_400_000
const diasEntre = (antes: Date, despues: Date) => Math.round((Date.parse(DIA_ISO.format(despues)) - Date.parse(DIA_ISO.format(antes))) / MS_DE_UN_DIA)

/** «2:00 p. m.», como en el resto del sistema. */
export const horaDe = (iso: string): string => HORA.format(new Date(iso)).replace(/\u202f|\u00a0/g, ' ')

/** Cierra la frase con un solo punto: «8:00 a. m.» ya trae el suyo. */
export const conPunto = (frase: string): string => (frase.endsWith('.') ? frase : `${frase}.`)

/** «hoy a las 2:00 p. m.», «mañana a las…», «el lunes 28 de diciembre a las…». */
export function cuandoSeAtiende(iso: string, ahora: Date): string {
  const fecha = new Date(iso)
  const dias = diasEntre(ahora, fecha)
  const dia = dias <= 0 ? 'hoy' : dias === 1 ? 'mañana' : `el ${DIA_LARGO.format(fecha).replace(',', '')}`
  return `${dia} a las ${horaDe(iso)}`
}

/** La franja de arriba: si hay alguien ahora y, si no, cuando vuelve. */
export function textoDelHorario(horario: HorarioDeSoporte, ahora: Date): { titulo: string; detalle: string } {
  if (horario.attending) {
    return { titulo: 'Estamos atendiendo', detalle: horario.until ? `Hoy hasta las ${horaDe(horario.until)}` : horario.hours }
  }
  const vuelve = horario.opensAt ? `Volvemos ${cuandoSeAtiende(horario.opensAt, ahora)}` : horario.hours
  const motivo = horario.closure?.note ?? (horario.holiday ? 'hoy es festivo' : null)
  return { titulo: `No estamos en servicio${motivo ? ` (${motivo})` : ''}`, detalle: vuelve }
}

/** El encabezado de cada dia de la conversacion. */
export function diaDeLaConversacion(iso: string, ahora: Date): string {
  const fecha = new Date(iso)
  const dias = diasEntre(fecha, ahora)
  if (dias === 0) return 'Hoy'
  if (dias === 1) return 'Ayer'
  const texto = DIA_LARGO.format(fecha).replace(',', '')
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

/** En la lista: la hora si es de hoy, «Ayer» o la fecha corta. */
export function cuandoFue(iso: string, ahora: Date): string {
  const fecha = new Date(iso)
  const dias = diasEntre(fecha, ahora)
  if (dias <= 0) return horaDe(iso)
  return dias === 1 ? 'Ayer' : DIA_CORTO.format(fecha)
}

export function tamanoDe(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',').replace(',0', '')} MB`
}

const ARCHIVO_BORRADO: Record<ClaseDeArchivo, string> = { image: 'Foto', video: 'Video', document: 'Archivo' }
export const textoDelArchivoBorrado = (clase: ClaseDeArchivo): string =>
  `${ARCHIVO_BORRADO[clase]} ${clase === 'image' ? 'eliminada' : 'eliminado'} al cerrar el ticket`

/** Lo que deja elegir la ventana de archivos; el Backend revisa los bytes. */
export const ARCHIVOS_ACEPTADOS = 'image/*,video/mp4,video/quicktime,video/webm,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.log,.xml,.json'

export function claseDelArchivo(tipo: string): ClaseDeArchivo {
  if (tipo.startsWith('image/')) return 'image'
  return tipo.startsWith('video/') ? 'video' : 'document'
}

/** Separa lo que se puede adjuntar de lo que no, y dice por que. */
export function revisarAdjuntos<T extends { name: string; size: number }>(
  nuevos: readonly T[],
  yaElegidos: number,
  yaEnviados: number,
  limites: Pick<LimitesDeSoporte, 'fileBytes' | 'filesPerTicket'>,
): { aceptados: T[]; aviso: string | null } {
  const conTamano = nuevos.filter((archivo) => archivo.size > 0 && archivo.size <= limites.fileBytes)
  const caben = Math.max(0, limites.filesPerTicket - yaEnviados - yaElegidos)
  const aceptados = conTamano.slice(0, caben)
  if (conTamano.length < nuevos.length) {
    const malo = nuevos.find((archivo) => archivo.size === 0 || archivo.size > limites.fileBytes)
    return { aceptados, aviso: malo?.size === 0 ? `«${malo.name}» está vacío.` : `«${malo?.name}» pesa más de ${tamanoDe(limites.fileBytes)}.` }
  }
  if (aceptados.length < conTamano.length) return { aceptados, aviso: `Un ticket admite hasta ${limites.filesPerTicket} archivos.` }
  return { aceptados, aviso: null }
}

export const archivosDe = (mensajes: readonly MensajeDeSoporte[]): number => mensajes.filter((m) => m.file).length

export interface GrupoDeMensajes {
  dia: string
  mensajes: MensajeDeSoporte[]
}

export function porDia(mensajes: readonly MensajeDeSoporte[], ahora: Date): GrupoDeMensajes[] {
  const grupos: GrupoDeMensajes[] = []
  for (const mensaje of mensajes) {
    const dia = diaDeLaConversacion(mensaje.createdAt, ahora)
    const ultimo = grupos.at(-1)
    if (ultimo?.dia === dia) ultimo.mensajes.push(mensaje)
    else grupos.push({ dia, mensajes: [mensaje] })
  }
  return grupos
}
