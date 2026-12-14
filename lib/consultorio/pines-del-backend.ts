/**
 * Traduce los PIN de los medicos entre el Backend (en ingles) y la pantalla
 * "PIN de medicos". TypeScript puro: sin red ni React.
 *
 *   GET    /api/professional-pins                -> lista de medicos con su PIN
 *   POST   /api/professionals/:id/pin            -> sortea uno nuevo { pin: "JPG-482193", format: 'v2' }
 *   PUT    /api/professionals/:id/pin            -> 410 (los PIN los genera el sistema, SPEC-40)
 *   POST   /api/professional-pins/upgrade        -> { upgraded } (pasa los `v1` al PIN nuevo)
 *   PATCH  /api/professionals/:id/pin { isActive }
 *   DELETE /api/professionals/:id/pin            -> 204
 *
 * EL SWAGGER NO DESCRIBE LA RESPUESTA DEL GET: se aceptan los nombres mas
 * probables (en ingles o en español). Un medico mal formado se salta.
 */
import type { FormatoDelPin, PinDelPanel } from '@/lib/consultorio/pin-del-panel'
import { listaDeLaRespuesta } from '@/lib/catalogo-del-medico/backend'
import type { Jornada, ModoAccesoProfesional } from '@/lib/turnos/types'

export const RUTA_PINES_DE_MEDICOS = '/api/professional-pins'
export const RUTA_PASAR_AL_PIN_NUEVO = '/api/professional-pins/upgrade'
export const rutaPinDelMedico = (profesionalId: string) => `/api/professionals/${encodeURIComponent(profesionalId)}/pin`

export interface MedicoConPin {
  profesionalId: string
  nombre: string
  activo: boolean
  jornada: Jornada
  consultorio: string | null
  pin: PinDelPanel | null
}

export interface PinesDelPanel {
  medicos: MedicoConPin[]
  modo: ModoAccesoProfesional
  /** Freno de todo el servidor tras muchos PIN equivocados (hasta, ISO). */
  frenoGlobal: { hasta: string } | null
}

type Objeto = Record<string, unknown>

function esObjeto(valor: unknown): valor is Objeto {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function texto(o: Objeto, claves: string[]): string | null {
  for (const clave of claves) {
    const valor = o[clave]
    if (typeof valor === 'string' && valor.trim()) return valor
    if (typeof valor === 'number') return String(valor)
  }
  return null
}

function booleano(o: Objeto, claves: string[], porDefecto: boolean): boolean {
  for (const clave of claves) if (typeof o[clave] === 'boolean') return o[clave] as boolean
  return porDefecto
}

const JORNADAS: Record<string, Jornada> = {
  MORNING: 'MANANA',
  AFTERNOON: 'TARDE',
  FULL_DAY: 'COMPLETA',
  MANANA: 'MANANA',
  TARDE: 'TARDE',
  COMPLETA: 'COMPLETA',
}

function nombreDelConsultorio(o: Objeto): string | null {
  for (const clave of ['office', 'consultorio']) {
    const valor = o[clave]
    if (typeof valor === 'string' && valor.trim()) return valor
    if (esObjeto(valor)) return texto(valor, ['name', 'nombre', 'label'])
  }
  return texto(o, ['officeName'])
}

/** `format` del Backend; si no vino, se deduce del valor (`AAA-999999` = v2, 6 digitos = v1). */
export function formatoDelPin(formato: unknown, valor: string | null): FormatoDelPin | null {
  if (formato === 'v1' || formato === 'v2') return formato
  if (valor && /^[A-Za-z]{3}-?\d{6}$/.test(valor)) return 'v2'
  if (valor && /^\d{6}$/.test(valor)) return 'v1'
  return null
}

function pinDesdeBackend(o: Objeto, profesionalId: string): PinDelPanel | null {
  const anidado = o.pin
  if (esObjeto(anidado)) {
    const valor = texto(anidado, ['value', 'pin', 'code'])
    return {
      profesionalId,
      activo: booleano(anidado, ['isActive', 'active', 'activo'], true),
      actualizadoEn: texto(anidado, ['updatedAt', 'actualizadoEn']) ?? '',
      pin: valor,
      formato: formatoDelPin(anidado.format, valor),
    }
  }
  const plano = typeof anidado === 'string' ? anidado : null
  if (plano === null && o.hasPin !== true) return null
  return {
    profesionalId,
    activo: booleano(o, ['pinActive', 'pinIsActive'], true),
    actualizadoEn: texto(o, ['pinUpdatedAt']) ?? '',
    pin: plano,
    formato: formatoDelPin(o.pinFormat, plano),
  }
}

export function medicoConPinDesdeBackend(dto: unknown): MedicoConPin | null {
  if (!esObjeto(dto)) return null
  const profesional = esObjeto(dto.professional) ? dto.professional : dto
  const profesionalId = texto(dto, ['professionalId', 'profesionalId']) ?? texto(profesional, ['id'])
  const nombre = texto(profesional, ['name', 'fullName', 'nombre'])
  if (!profesionalId || !nombre) return null
  const jornada = texto(profesional, ['shift', 'jornada'])
  return {
    profesionalId,
    nombre,
    activo: booleano(profesional, ['isActive', 'activo'], true),
    jornada: (jornada && JORNADAS[jornada]) || 'COMPLETA',
    consultorio: nombreDelConsultorio(profesional) ?? nombreDelConsultorio(dto),
    pin: pinDesdeBackend(dto, profesionalId),
  }
}

export function pinesDesdeBackend(cuerpo: unknown): PinesDelPanel {
  const lista = esObjeto(cuerpo) && Array.isArray(cuerpo.professionals) ? cuerpo.professionals : listaDeLaRespuesta(cuerpo)
  const medicos = lista.map(medicoConPinDesdeBackend).filter((m): m is MedicoConPin => m !== null)
  const objeto = esObjeto(cuerpo) ? cuerpo : {}
  const freno = esObjeto(objeto.globalLock) ? texto(objeto.globalLock, ['until']) : texto(objeto, ['globalLockUntil'])
  return {
    medicos,
    modo: 'PIN',
    frenoGlobal: freno ? { hasta: freno } : null,
  }
}

/** El PIN que devuelve el sorteo (`POST`), o null si no vino. */
export function pinSorteadoDesdeBackend(cuerpo: unknown): string | null {
  if (!esObjeto(cuerpo)) return null
  if (esObjeto(cuerpo.pin)) return texto(cuerpo.pin, ['pin', 'value', 'code'])
  return texto(cuerpo, ['pin', 'value', 'code'])
}

/** `POST /professional-pins/upgrade` -> cuantos pasaron al PIN nuevo. */
export function pinesPasadosDesdeBackend(cuerpo: unknown): number {
  return esObjeto(cuerpo) && typeof cuerpo.upgraded === 'number' ? cuerpo.upgraded : 0
}
