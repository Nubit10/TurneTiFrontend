/**
 * El borrador de «Nuevo cliente» (SPEC-79): sus sedes, quien administra cada una y a que paso pertenece un error.
 * TypeScript puro. Las reglas son las de `helpers/client-draft.ts` del Backend, para decirlas antes de enviar.
 */
import { usuarioSugerido } from './textos'

/** Nombre, usuario y contraseña de una cuenta nueva. El usuario se propone con el nombre hasta que lo cambien. */
export interface CuentaNueva {
  nombre: string
  /** `null` = no lo han tocado: sigue al nombre. */
  usuario: string | null
  password: string
}

export interface DatosDeLaSede {
  nombre: string
  municipio: string
  departamento: string
  /** Televisores ademas de los que trae el plan. */
  adicionales: number
}

export interface SedeNueva extends DatosDeLaSede {
  id: number
  /** Quien la administra, si es una persona nueva. La principal siempre lleva la suya. */
  cuenta: CuentaNueva
  /** O el `id` de una sede anterior: la administra la misma persona, con la misma cuenta. */
  laDe: number | null
}

export const MAXIMO_DE_SEDES = 20
export const SEDE_VACIA: DatosDeLaSede = { nombre: '', municipio: '', departamento: '', adicionales: 0 }

/** `laDe`: la administra quien ya se escribio en esa otra sede. */
export const sedeNueva = (id: number, cuenta: CuentaNueva, laDe: number | null = null): SedeNueva => ({ ...SEDE_VACIA, id, cuenta, laDe })

export const usuarioDe = (cuenta: CuentaNueva) => cuenta.usuario ?? usuarioSugerido(cuenta.nombre)

/** La primera sede se llama como la institucion mientras no se le escriba otro nombre. */
export const nombreDeLaSede = (sede: DatosDeLaSede, i: number, institucion: string) =>
  sede.nombre.trim() || (i === 0 ? institucion.trim() || 'Sede principal' : `Sede ${i + 1}`)

export const cuerpoDeLaSede = (s: DatosDeLaSede) => ({
  name: s.nombre.trim(),
  city: s.municipio.trim() || null,
  department: s.departamento || null,
  extraScreens: s.adicionales,
})

export interface Administrador {
  /** La posicion de la sede donde se escribio su cuenta. */
  sede: number
  cuenta: CuentaNueva
  /** Las que lleva, por posicion. */
  sedes: number[]
}

/**
 * Los administradores del borrador con sus sedes, en el orden en que se le mandan al Backend. El primero es el de la
 * principal. El dueño no esta aqui: tiene su cuenta, pero no administra sedes.
 */
export function administradores(sedes: readonly SedeNueva[]): Administrador[] {
  return sedes.flatMap((sede, i): Administrador[] =>
    sede.laDe === null ? [{ sede: i, cuenta: sede.cuenta, sedes: sedes.flatMap((s, j) => (j === i || s.laDe === sede.id ? [j] : [])) }] : [],
  )
}

/** La persona de esa sede deja de escribirse ahi. Si llevaba otra, su cuenta pasa a la siguiente: no se escribe dos veces. */
function heredarCuenta(sedes: readonly SedeNueva[], id: number): SedeNueva[] {
  const deDonde = sedes.find((s) => s.id === id)
  const heredera = sedes.find((s) => s.laDe === id)
  if (!deDonde || !heredera) return [...sedes]
  return sedes.map((s) => {
    if (s.laDe !== id) return s
    return s.id === heredera.id ? { ...s, cuenta: deDonde.cuenta, laDe: null } : { ...s, laDe: heredera.id }
  })
}

export const quitarSede = (sedes: readonly SedeNueva[], id: number): SedeNueva[] => heredarCuenta(sedes, id).filter((s) => s.id !== id)

/** `laDe`: la sede de quien la va a administrar, o `null` si es una persona nueva. */
export const cambiarQuienAdministra = (sedes: readonly SedeNueva[], id: number, laDe: number | null): SedeNueva[] =>
  (laDe === null ? sedes : heredarCuenta(sedes, id)).map((s) => (s.id === id ? { ...s, laDe } : s))

/** Donde esta un error: su paso y el campo que se enfoca. Las cuentas van por la sede donde se escriben. */
export interface ErrorDeCampo {
  paso: 1 | 2 | 3
  campo: string
  mensaje: string
}

const comparable = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

/** Lo que el navegador no ve en cada casilla por separado: dos sedes o dos usuarios iguales. */
export function problemaDeLasSedes(sedes: readonly SedeNueva[], institucion: string, dueno: CuentaNueva): ErrorDeCampo | null {
  const nombres = sedes.map((s, i) => nombreDeLaSede(s, i, institucion))
  const repetida = nombres.findIndex((n, i) => nombres.findIndex((otro) => comparable(otro) === comparable(n)) < i)
  if (repetida > 0) return { paso: 2, campo: `sites.${repetida}.name`, mensaje: `Ya hay otra sede llamada «${nombres[repetida]}». Cambia el nombre de una.` }

  const personas = administradores(sedes)
  const usuarios = personas.map((p) => usuarioDe(p.cuenta).toLowerCase())
  const elDelDueno = usuarios.indexOf(usuarioDe(dueno).toLowerCase())
  if (elDelDueno >= 0)
    return {
      paso: 2,
      campo: `admins.${personas[elDelDueno].sede}.username`,
      mensaje: `El usuario «${usuarios[elDelDueno]}» ya es el del dueño. El administrador entra con el suyo.`,
    }
  const igual = usuarios.findIndex((u, i) => usuarios.indexOf(u) < i)
  if (igual > 0)
    return {
      paso: 2,
      campo: `admins.${personas[igual].sede}.username`,
      mensaje: `El usuario «${usuarios[igual]}» ya es de otro administrador. Cada uno entra con el suyo.`,
    }
  return null
}

const datoDeLaCuenta = (dato: string | undefined) => (dato === 'password' || dato === 'fullName' ? dato : 'username')
const DEL_PRIMER_PASO = /^(name|taxId|kind|contact\w*)$/

/** El campo que nombro el Backend (`admins.1.username`), llevado a su paso. Sin campo, `null`: el error va abajo. */
export function dondeFallo(cuerpo: unknown, mensaje: string, personas: readonly Administrador[]): ErrorDeCampo | null {
  if (typeof cuerpo !== 'object' || cuerpo === null || !('field' in cuerpo) || typeof cuerpo.field !== 'string') return null
  const campo = cuerpo.field
  if (DEL_PRIMER_PASO.test(campo)) return { paso: 1, campo, mensaje }
  const [lista, posicion, dato] = campo.split('.')
  if (campo === 'planId') return { paso: 2, campo, mensaje }
  // El dueño se escribe con la institucion; cada administrador, en su sede.
  if (lista === 'owner') return { paso: 1, campo: `owner.${datoDeLaCuenta(posicion)}`, mensaje }
  if (lista === 'admins') return { paso: 2, campo: `admins.${personas[Number(posicion)]?.sede ?? 0}.${datoDeLaCuenta(dato)}`, mensaje }
  if (lista === 'sites') return { paso: 2, campo: `sites.${posicion ?? 0}.${dato ?? 'name'}`, mensaje }
  return { paso: 3, campo, mensaje }
}
