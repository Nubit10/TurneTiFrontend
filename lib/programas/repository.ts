/**
 * El contrato del catalogo de programas (PYM, Cronicos, Ruta materna...), igual
 * en PostgreSQL y en memoria.
 *
 * Un programa es de UN servicio y lo crea el administrador. El programa es del
 * MEDICO, no del consultorio: un medico puede tener varios, o ninguno (ninguno
 * = consulta general de su servicio). Se desactivan; solo se borran si ningun
 * medico ni televisor los usa.
 *
 * Las reglas (nombre unico en su servicio, programa del mismo servicio que el
 * medico) viven en `reglas.ts`, una sola vez para las dos implementaciones.
 */

export interface Programa {
  id: string
  nombre: string
  servicioId: string
  activo: boolean
  creadoEn: string
}

export interface CambiosDePrograma {
  nombre?: string
  activo?: boolean
}

export interface AsignacionDeProgramas {
  profesionalId: string
  /** El servicio del medico: todos los programas tienen que ser de el. */
  servicioId: string
  programaIds: string[]
}

export interface ProgramaRepository {
  /** Activos e inactivos (el panel los necesita para volver a activarlos), por nombre. */
  listar(filtro?: { servicioId?: string }): Promise<Programa[]>
  crear(datos: { nombre: string; servicioId: string }): Promise<Programa>
  /** 404 si no existe; 400 si el nombre nuevo ya esta en su servicio. */
  actualizar(id: string, cambios: CambiosDePrograma): Promise<Programa>
  /**
   * Lo borra de verdad, solo si ningun medico lo tiene (400 si alguno lo tiene;
   * 404 si no existe). Que no lo cubra un televisor lo comprueba
   * `eliminarPrograma` de `catalogo.ts`, que conoce los grupos de TV.
   */
  eliminar(id: string): Promise<void>

  /** Los programas de un medico, por nombre. Vacio = consulta general. */
  programasDe(profesionalId: string): Promise<Programa[]>
  /**
   * Los programas de TODOS los medicos en una sola lectura. Los medicos sin
   * programas no aparecen. Es la lectura pensada para el televisor y la voz.
   */
  mapaPorProfesional(): Promise<Map<string, Programa[]>>
  /** Cambia el conjunto entero de una vez: o entra todo, o no cambia nada. */
  reemplazarDeProfesional(asignacion: AsignacionDeProgramas): Promise<Programa[]>
}
