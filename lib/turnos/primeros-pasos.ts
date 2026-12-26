/**
 * Los primeros pasos de un negocio nuevo (SPEC-54): que falta para atender al
 * primer paciente, en el orden en que cada cosa necesita a la anterior (un
 * consultorio es de un servicio, un medico tiene consultorio, su PIN es suyo).
 * Todo sale de lo que ya esta creado; no se guarda ningun avance.
 */
import type { Modulo, Profesional, Servicio } from './types'

export type ClaveDelPaso = 'servicio' | 'consultorio' | 'medico' | 'pin' | 'admision' | 'cuentas' | 'televisor'

export interface LoQueHay {
  servicios: readonly Pick<Servicio, 'activo' | 'esAdmisiones'>[]
  consultorios: readonly Pick<Modulo, 'activo' | 'esVentanilla'>[]
  profesionales: readonly Pick<Profesional, 'activo'>[]
  /** Medicos con un PIN que abre la puerta. */
  medicosConPin: number
  /** Ventanillas de admisiones activas. */
  ventanillas: number
  /** Cuentas activas de admisionista o portero. */
  cuentasDeAdmisiones: number
  /** Televisores con al menos un dispositivo vinculado. */
  televisoresVinculados: number
}

export interface PasoInicial {
  clave: ClaveDelPaso
  titulo: string
  detalle: string
  hecho: boolean
  /** No hace falta para atender con cita. */
  opcional: boolean
}

export function primerosPasos(hay: LoQueHay): PasoInicial[] {
  const paso = (clave: ClaveDelPaso, titulo: string, detalle: string, hecho: boolean, opcional = false): PasoInicial => ({ clave, titulo, detalle, hecho, opcional })
  return [
    paso('servicio', 'Crea un servicio', 'Lo que atiendes. Por ejemplo, Medicina general.', hay.servicios.some((s) => s.activo && !s.esAdmisiones)),
    paso('consultorio', 'Crea sus consultorios', 'El lugar al que va el paciente cuando lo llaman, y la sala donde espera.', hay.consultorios.some((c) => c.activo && !c.esVentanilla)),
    paso('medico', 'Crea los médicos', 'Con su servicio, su consultorio y su jornada.', hay.profesionales.some((p) => p.activo)),
    paso('pin', 'Genera el PIN de cada médico', 'Con él entra a su consultorio a llamar pacientes.', hay.medicosConPin > 0),
    paso('admision', 'Crea las ventanillas', 'Desde ahí se llama a quien llega sin cita.', hay.ventanillas > 0, true),
    paso('cuentas', 'Crea las cuentas de admisiones', 'Quien registra en la entrada y quien llama en cada ventanilla.', hay.cuentasDeAdmisiones > 0, true),
    paso('televisor', 'Vincula el televisor de la sala', 'Ahí ven y oyen a quién llaman.', hay.televisoresVinculados > 0, true),
  ]
}

/** Falta algo sin lo que no se puede atender: solo entonces se muestra la lista. */
export const faltaParaAtender = (pasos: readonly PasoInicial[]): boolean => pasos.some((p) => !p.hecho && !p.opcional)

/** El que toca ahora: el primero sin hacer. */
export const pasoQueSigue = (pasos: readonly PasoInicial[]): ClaveDelPaso | null => pasos.find((p) => !p.hecho)?.clave ?? null
