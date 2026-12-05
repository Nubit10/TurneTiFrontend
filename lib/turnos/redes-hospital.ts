/**
 * LAS REDES DEL HOSPITAL, REGISTRADAS A MANO por el administrador desde Ajustes.
 *
 * Todo el hospital sale a internet por una IP publica que el proveedor puede
 * cambiar. La deteccion automatica (`lib/seguridad/red-del-hospital.ts`) solo
 * sabe que desde esa IP "entro alguien bueno"; registrarla es la confirmacion
 * del administrador de que esa IP ES el hospital. Con ella, un bloqueo de PIN
 * dice "Red del hospital" sin dudas.
 *
 * IPv4 se guarda y compara exacta. IPv6 se guarda como prefijo /64: un mismo
 * router reparte direcciones distintas a cada equipo dentro de su /64, asi que
 * comparar la direccion entera haria que cada computador pareciera de afuera.
 *
 * Una red registrada no da ningun permiso: solo cambia lo que lee el
 * administrador. Dato puro del dominio: sin Prisma, sin Next, sin React, y sin
 * `node:net` (las IP se validan con Zod) porque Ajustes lee de aqui sus topes.
 */
import { z } from 'zod'

export const MAXIMO_REDES_HOSPITAL = 10
export const MAXIMO_NOMBRE_RED = 40

export interface RedHospitalRegistrada {
  /** IPv4 exacta o prefijo IPv6 "2800:e2:1:2::/64". */
  ip: string
  nombre: string
  registradaEn: string
  registradaPor: string
}

const SIN_CONTROLES = /^[^\p{Cc}]*$/u

export const nombreDeRedSchema = z
  .string()
  .trim()
  .min(1, 'Escribe un nombre para la red.')
  .max(MAXIMO_NOMBRE_RED, `El nombre puede tener hasta ${MAXIMO_NOMBRE_RED} caracteres.`)
  .regex(SIN_CONTROLES, 'El nombre tiene caracteres no permitidos.')

const redSchema = z
  .object({
    ip: z.string().min(1).max(64),
    nombre: nombreDeRedSchema,
    registradaEn: z.string().datetime(),
    registradaPor: z.string().min(1).max(120),
  })
  .strict()

export const redesHospitalSchema = z.array(redSchema).max(MAXIMO_REDES_HOSPITAL)

/** Lectura tolerante: lo que no sirve se descarta en vez de tumbar la lectura. */
export function normalizarRedesHospital(valor: unknown): RedHospitalRegistrada[] {
  const resultado = redesHospitalSchema.safeParse(valor)
  return resultado.success ? resultado.data.map((red) => ({ ...red })) : []
}

/** Los 8 grupos de una IPv6, expandida (sin "::"). */
function gruposIpv6(ip: string): string[] {
  const [izquierda, derecha = ''] = ip.toLowerCase().split('::')
  const antes = izquierda ? izquierda.split(':') : []
  const despues = ip.includes('::') && derecha ? derecha.split(':') : []
  const faltan = ip.includes('::') ? 8 - antes.length - despues.length : 0
  return [...antes, ...Array<string>(faltan).fill('0'), ...despues]
}

function prefijoIpv6(ip: string): string {
  const grupos = gruposIpv6(ip).slice(0, 4).map((grupo) => grupo.replace(/^0+(?=.)/, ''))
  return `${grupos.join(':')}::/64`
}

const ipv4 = z.ipv4()
const ipv6 = z.ipv6()

/** Como se guarda y compara una IP: IPv4 exacta, IPv6 por su /64. null si no es IP. */
export function claveDeRed(ip: string | null | undefined): string | null {
  if (!ip) return null
  // "::ffff:190.0.0.1" es una IPv4 vestida de IPv6: por su /64 todas caerian en
  // la misma red ("0:0:0:0"), asi que se compara como la IPv4 que es.
  const ipv4Mapeada = ip.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)?.[1]
  if (ipv4Mapeada) return claveDeRed(ipv4Mapeada)
  if (ipv4.safeParse(ip).success) return ip
  return ipv6.safeParse(ip).success ? prefijoIpv6(ip) : null
}

export function redQueContiene(redes: readonly RedHospitalRegistrada[], ip: string | null | undefined) {
  const clave = claveDeRed(ip)
  return clave ? (redes.find((red) => red.ip === clave) ?? null) : null
}

export type ResultadoDeRegistro =
  | { tipo: 'registrada'; redes: RedHospitalRegistrada[] }
  | { tipo: 'ya-estaba'; redes: RedHospitalRegistrada[] }
  | { tipo: 'lleno' }

/** Agrega la red; si ya estaba, no cambia nada (idempotente). */
export function agregarRed(redes: readonly RedHospitalRegistrada[], nueva: RedHospitalRegistrada): ResultadoDeRegistro {
  if (redes.some((red) => red.ip === nueva.ip)) return { tipo: 'ya-estaba', redes: [...redes] }
  if (redes.length >= MAXIMO_REDES_HOSPITAL) return { tipo: 'lleno' }
  return { tipo: 'registrada', redes: [...redes, nueva] }
}

export function quitarRed(redes: readonly RedHospitalRegistrada[], ip: string): RedHospitalRegistrada[] {
  return redes.filter((red) => red.ip !== ip)
}
