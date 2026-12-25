/**
 * Editar el horario de atencion del soporte (SPEC-70). TypeScript puro: el
 * Backend vuelve a revisar todo (`helpers/support-hours.ts`, SPEC-58); aqui se
 * dice lo mismo antes de enviar, junto al dia que lo tiene.
 */
import type { CambiosDelHorario, DiaEspecial, TramoDeAtencion } from '@/lib/contratos/soporte'
import { aHora, aMinutos, horaEn12 } from '@/lib/turnos/tiempo'

export const TRAMOS_MAXIMOS = 3
export const LETRAS_DEL_MOTIVO = 60
const DIAS_MAXIMOS = 366

const SEMANA: readonly { dia: number; nombre: string }[] = [
  { dia: 1, nombre: 'Lunes' },
  { dia: 2, nombre: 'Martes' },
  { dia: 3, nombre: 'Miércoles' },
  { dia: 4, nombre: 'Jueves' },
  { dia: 5, nombre: 'Viernes' },
  { dia: 6, nombre: 'Sábado' },
  { dia: 0, nombre: 'Domingo' },
]

export interface DiaDeLaSemana {
  dia: number
  nombre: string
  abierto: boolean
  /** Se conservan al cerrar el dia: abrirlo otra vez no obliga a escribirlos. */
  tramos: TramoDeAtencion[]
}

export interface HorarioEditado {
  semana: DiaDeLaSemana[]
  cierraEnFestivos: boolean
  especiales: DiaEspecial[]
  suenaSiempre: boolean
  recibeFueraDeServicio: boolean
}

export function aEditar(horario: CambiosDelHorario): HorarioEditado {
  return {
    semana: SEMANA.map(({ dia, nombre }) => {
      const tramos = horario.week.find((d) => d.day === dia)?.shifts ?? []
      return { dia, nombre, abierto: tramos.length > 0, tramos }
    }),
    cierraEnFestivos: horario.closedOnHolidays,
    especiales: horario.specialDays,
    suenaSiempre: horario.ringOffHours,
    recibeFueraDeServicio: horario.acceptsOffHours,
  }
}

export function aGuardar(editado: HorarioEditado): CambiosDelHorario {
  return {
    week: editado.semana.filter((d) => d.abierto).map(({ dia, tramos }) => ({ day: dia, shifts: tramos })),
    closedOnHolidays: editado.cierraEnFestivos,
    specialDays: editado.especiales,
    ringOffHours: editado.suenaSiempre,
    acceptsOffHours: editado.recibeFueraDeServicio,
  }
}

const ULTIMA_HORA = aMinutos('23:59')

/** El siguiente tramo: una hora despues del ultimo, o la jornada completa si es el primero. */
export function tramoNuevo(tramos: readonly TramoDeAtencion[]): TramoDeAtencion {
  const ultimo = tramos.at(-1)
  if (!ultimo) return { from: '08:00', to: '17:00' }
  const desde = Math.min(aMinutos(ultimo.to) + 60, ULTIMA_HORA - 60)
  return { from: aHora(desde), to: aHora(Math.min(desde + 180, ULTIMA_HORA)) }
}

export function abrirOCerrar(dia: DiaDeLaSemana, abierto: boolean): DiaDeLaSemana {
  return { ...dia, abierto, tramos: abierto && !dia.tramos.length ? [tramoNuevo([])] : dia.tramos }
}

/** Las horas de un dia, en los demas que ya estan abiertos. */
export function copiarALosAbiertos(semana: readonly DiaDeLaSemana[], origen: number): DiaDeLaSemana[] {
  const tramos = semana.find((d) => d.dia === origen)?.tramos ?? []
  return semana.map((d) => (d.abierto && d.dia !== origen ? { ...d, tramos: tramos.map((t) => ({ ...t })) } : d))
}

export function problemaDeLosTramos(tramos: readonly TramoDeAtencion[]): string | null {
  if (!tramos.length) return 'Agrega las horas de atención.'
  const enOrden = [...tramos].sort((a, b) => aMinutos(a.from) - aMinutos(b.from))
  if (enOrden.some((t) => aMinutos(t.to) <= aMinutos(t.from))) return 'La hora de cierre debe ser después de la de apertura.'
  return enOrden.some((t, i) => i > 0 && aMinutos(t.from) < aMinutos(enOrden[i - 1].to)) ? 'Estas horas se cruzan.' : null
}

export function problemaDelHorario({ semana }: HorarioEditado): string | null {
  const abiertos = semana.filter((d) => d.abierto)
  if (!abiertos.length) return 'Deja al menos un día abierto. Para cerrar unos días, agrégalos en «Días especiales».'
  const malo = abiertos.find((d) => problemaDeLosTramos(d.tramos))
  return malo ? `Revisa las horas del ${malo.nombre.toLowerCase()}.` : null
}

const MS_DE_UN_DIA = 86_400_000

export function problemaDelDiaEspecial(dia: DiaEspecial, otros: readonly DiaEspecial[], conHoras: boolean): string | null {
  if (!dia.from) return 'Elige la fecha.'
  if (dia.to < dia.from) return 'La fecha final debe ser igual o posterior a la inicial.'
  if ((Date.parse(dia.to) - Date.parse(dia.from)) / MS_DE_UN_DIA >= DIAS_MAXIMOS) return 'Un cierre puede durar hasta un año.'
  if (otros.some((o) => o.from <= dia.to && dia.from <= o.to)) return 'Esa fecha ya está en otro día especial.'
  return conHoras ? problemaDeLosTramos(dia.shifts) : null
}

export const enOrdenDeFecha = (dias: readonly DiaEspecial[]): DiaEspecial[] => [...dias].sort((a, b) => a.from.localeCompare(b.from))

const formato = (opciones: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', ...opciones })
const UN_DIA = formato({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const CORTA = formato({ day: 'numeric', month: 'short', year: 'numeric' })
const alMediodia = (dia: string) => new Date(`${dia}T12:00:00Z`)

/** «Jueves 31 de diciembre de 2026» o «28 dic 2026 al 4 ene 2027». */
export function fechasDe({ from, to }: Pick<DiaEspecial, 'from' | 'to'>): string {
  if (from !== to) return `${CORTA.format(alMediodia(from)).replace(/ de /g, ' ')} al ${CORTA.format(alMediodia(to)).replace(/ de /g, ' ')}`
  const texto = UN_DIA.format(alMediodia(from)).replace(',', '')
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

/** «Cerrado» o «8:00 a. m. a 12:00 p. m.». */
export const horasDe = (tramos: readonly TramoDeAtencion[]): string => (tramos.length ? tramos.map((t) => `${horaEn12(t.from)} a ${horaEn12(t.to)}`).join(' y ') : 'Cerrado')
