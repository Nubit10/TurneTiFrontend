/**
 * El contrato de los GRUPOS DE TELEVISORES, igual en PostgreSQL y en memoria.
 *
 * Un grupo es un nombre, un PIN propio de 3 digitos y una COBERTURA: por cada
 * servicio elegido, que programas y especialidades cubre. Varios televisores
 * entran con el mismo PIN de grupo. En un televisor de grupo sale el medico con
 * algun programa o especialidad cubiertos, en el consultorio donde atienda (ver
 * `visibilidad.ts`).
 *
 * UN TELEVISOR SIN GRUPO MUESTRA TODO, exactamente como antes de los grupos: el
 * PIN general y los televisores ya vinculados no cambian.
 *
 * Los grupos no se borran: se desactivan (ver `reglas.ts`).
 */

import type { PresentacionDeGrupo } from './presentacion'

/** Lo que un grupo cubre de UN servicio. */
export interface CoberturaDeServicio {
  servicioId: string
  /** El servicio entero: todos sus programas y especialidades, presentes y futuros, y la consulta general. */
  todo: boolean
  /**
   * "Consulta general": los medicos del servicio sin programa NI especialidad
   * vigentes. (El nombre del campo es el de la columna de la base.)
   */
  sinPrograma: boolean
  /** Programas del servicio cubiertos. Vacio si `todo`. */
  programaIds: string[]
  /** Especialidades del servicio cubiertas. Vacio si `todo`. */
  especialidadIds: string[]
}

/**
 * El PIN general que paso a un grupo: los televisores NUEVOS que lo escriben
 * entran a ese grupo; los ya vinculados no cambian. Se guarda aparte (tabla
 * nueva), sin tocar la fila del PIN general.
 */
export interface CesionDelPinGeneral {
  /** El id del PIN general cedido (en la demostracion, uno derivado de su fecha). */
  pinId: string
  grupoId: string
  cedidoEn: string
}

export interface PinGeneralACeder extends PinGuardado {
  pinId: string
  cedidoPor: string | null
}

export interface GrupoTv {
  id: string
  nombre: string
  activo: boolean
  creadoEn: string
  creadoPor: string | null
  cobertura: CoberturaDeServicio[]
  /** Cuantos televisores estan asignados al grupo. */
  televisores: number
}

/** El PIN guardado: la huella para comparar y la copia cifrada para mostrarlo al administrador. */
export interface PinGuardado {
  pinHuella: string
  pinCifrado: string
}

export interface HuellaDeGrupo {
  grupoId: string
  pinHuella: string
}

export interface DatosDeGrupoNuevo extends PinGuardado {
  nombre: string
  creadoPor: string | null
  cobertura: CoberturaDeServicio[]
}

/** Todo lo que el televisor necesita para filtrar, en una sola lectura (para la cache en memoria). */
export interface InstantaneaDeGrupos {
  /** pantallaId -> grupoId. El televisor que no esta aqui muestra todo. */
  grupoDePantalla: Map<string, string>
  /** grupoId -> cobertura, de todos los grupos (activos e inactivos). */
  coberturas: Map<string, CoberturaDeServicio[]>
  /**
   * grupoId -> que muestra en la columna "Servicio" (ver `presentacion.ts`).
   * Sin entrada: la general de Ajustes. Opcional: una cache vieja no la trae.
   */
  presentaciones?: Map<string, PresentacionDeGrupo>
  /**
   * Los grupos activos. Para que la presentacion de un grupo desactivado no
   * haga viajar datos del medico a los televisores (`presentacionesEnUso`).
   * Opcional: una cache vieja no la trae y entonces se cuentan todos.
   */
  gruposActivos?: ReadonlySet<string>
}

/** Lo que lista el panel del administrador, de una sola lectura. */
export interface GruposConPines {
  /** Como `listar`, cada uno con la copia cifrada de su PIN (null si no se pudo leer). */
  grupos: (GrupoTv & { pinCifrado: string | null })[]
  /** pantallaId -> grupoId. El televisor que no esta aqui muestra todo. */
  grupoDePantalla: Map<string, string>
}

export interface GrupoTvRepository {
  /** Activos e inactivos, por nombre, con su cobertura y cuantos televisores tiene cada uno. */
  listar(): Promise<GrupoTv[]>
  /** Lo mismo que `listar`, con el PIN cifrado y el grupo de cada televisor, sin otra lectura por grupo. */
  listarConPines(): Promise<GruposConPines>
  buscar(id: string): Promise<GrupoTv | null>
  /** 400 si el nombre ya existe o la cobertura no es valida. */
  crear(datos: DatosDeGrupoNuevo): Promise<GrupoTv>
  renombrar(id: string, nombre: string): Promise<GrupoTv>
  /** Reemplaza la cobertura entera: o entra toda, o no cambia nada. */
  cambiarCobertura(id: string, cobertura: CoberturaDeServicio[]): Promise<GrupoTv>
  cambiarPin(id: string, pin: PinGuardado): Promise<GrupoTv>
  /** Desactivar un grupo con televisores asignados se rechaza (400). */
  cambiarActivo(id: string, activo: boolean): Promise<GrupoTv>

  /** Las huellas de los PIN de TODOS los grupos (la huella es unica en la base, activos o no). */
  huellasDePines(): Promise<string[]>
  /**
   * La huella del PIN de cada grupo ACTIVO, para reconocer el PIN con que entra
   * un televisor. Se entregan todas y se comparan fuera, en tiempo constante.
   */
  huellasDeGruposActivos(): Promise<HuellaDeGrupo[]>
  pinCifradoDe(id: string): Promise<string | null>

  /** Asigna el televisor a un grupo activo, o lo deja sin grupo (`null`: muestra todo). */
  asignarPantalla(pantallaId: string, grupoId: string | null): Promise<void>
  grupoDePantalla(pantallaId: string): Promise<string | null>
  instantanea(): Promise<InstantaneaDeGrupos>

  /** Si algun grupo cubre el servicio, el programa o la especialidad: entonces no se pueden borrar. */
  usaServicio(servicioId: string): Promise<boolean>
  usaPrograma(programaId: string): Promise<boolean>
  usaEspecialidad(especialidadId: string): Promise<boolean>

  /**
   * El grupo (activo) toma la huella y la copia cifrada del PIN general y queda
   * anotado que ese PIN general fue cedido, todo o nada. 400 si el grupo esta
   * desactivado o el PIN ya fue cedido; 404 si el grupo no existe.
   */
  recibirPinGeneral(grupoId: string, pin: PinGeneralACeder): Promise<GrupoTv>
  /** Si ese PIN general ya paso a un grupo, a cual. Sin la tabla migrada: null. */
  cesionDelPinGeneral(pinId: string): Promise<CesionDelPinGeneral | null>

  /** Que muestra el grupo en la columna "Servicio"; null = la general. Sin la tabla migrada: null. */
  presentacionDe(grupoId: string): Promise<PresentacionDeGrupo | null>
  /** Reemplaza la presentacion entera; null la borra (vuelve a la general). 404 si el grupo no existe. */
  cambiarPresentacion(grupoId: string, presentacion: PresentacionDeGrupo | null): Promise<PresentacionDeGrupo | null>
}
