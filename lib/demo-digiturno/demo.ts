/**
 * Demo interactiva del digiturno, pagina `/demo` (SPEC-08, SPEC-12).
 *
 * Todo vive en el navegador del visitante: una cola de pacientes ficticios,
 * el llamado que muestra el televisor y los llamados recientes. No hay red ni
 * Backend. Pura: recibe el estado y la hora, devuelve el estado nuevo.
 */

export type EstadoDelPaciente = 'espera' | 'llamado' | 'atendido'

export interface PacienteDeLaDemo {
  id: number
  nombre: string
  consultorio: number
  estado: EstadoDelPaciente
}

export interface LlamadoDeLaDemo {
  pacienteId: number
  nombre: string
  consultorio: number
  /** "10:24": la pone quien llama, para que esto siga siendo puro. */
  hora: string
}

/**
 * Areas de la demo (SPEC-12): cada una con su fila, su lugar y su televisor.
 * Muestra que Turnetix no es solo consulta externa.
 */
export type AreaDeLaDemo = 'consulta' | 'examenes' | 'resultados'

export interface DatosDelArea {
  nombre: string
  /** Lo que se dice y se ve: "consultorio número 2", "Ventanilla 1". */
  lugar: string
  pacientes: readonly Omit<PacienteDeLaDemo, 'estado'>[]
}

export interface EstadoDeLaDemo {
  area: AreaDeLaDemo
  pacientes: PacienteDeLaDemo[]
  seleccionado: number | null
  /** Lo que muestra el televisor en grande. */
  actual: LlamadoDeLaDemo | null
  /** Los anteriores, el mas nuevo primero. */
  recientes: LlamadoDeLaDemo[]
  /** Sube con cada llamado o rellamado: el televisor lo usa para animarse y el sonido para sonar. */
  llamados: number
}

export const MAX_RECIENTES = 3

/** `consultorio` guarda el numero del lugar del area (consultorio, sala o ventanilla). */
export const AREAS: Record<AreaDeLaDemo, DatosDelArea> = {
  consulta: {
    nombre: 'Consulta externa',
    lugar: 'consultorio',
    pacientes: [
      { id: 1, nombre: 'María José Pérez', consultorio: 2 },
      { id: 2, nombre: 'Carlos Ramírez', consultorio: 1 },
      { id: 3, nombre: 'Ana Torres', consultorio: 3 },
      { id: 4, nombre: 'Luis Miranda', consultorio: 4 },
      { id: 5, nombre: 'Sofía Herrera', consultorio: 1 },
    ],
  },
  examenes: {
    nombre: 'Toma de exámenes',
    lugar: 'sala',
    pacientes: [
      { id: 1, nombre: 'Jorge Martínez', consultorio: 1 },
      { id: 2, nombre: 'Valentina Ríos', consultorio: 2 },
      { id: 3, nombre: 'Pedro Castillo', consultorio: 1 },
      { id: 4, nombre: 'Daniela Gómez', consultorio: 2 },
    ],
  },
  resultados: {
    nombre: 'Entrega de resultados',
    lugar: 'ventanilla',
    pacientes: [
      { id: 1, nombre: 'Rosa Elena Díaz', consultorio: 1 },
      { id: 2, nombre: 'Andrés Suárez', consultorio: 2 },
      { id: 3, nombre: 'Camila Ortiz', consultorio: 1 },
      { id: 4, nombre: 'Miguel Ángel Ruiz', consultorio: 2 },
    ],
  },
}

export function estadoInicial(area: AreaDeLaDemo = 'consulta'): EstadoDeLaDemo {
  const { pacientes } = AREAS[area]
  return {
    area,
    pacientes: pacientes.map((p) => ({ ...p, estado: 'espera' })),
    seleccionado: pacientes[0]?.id ?? null,
    actual: null,
    recientes: [],
    llamados: 0,
  }
}

/** "Consultorio 2", "Ventanilla 1": como se ve en el televisor. */
export function lugarVisible(area: AreaDeLaDemo, numero: number): string {
  const { lugar } = AREAS[area]
  return `${lugar.charAt(0).toUpperCase()}${lugar.slice(1)} ${numero}`
}

/** La misma frase que dice el hospital: "<nombre>, consultorio número <n>" (o sala, ventanilla). */
export function fraseDelLlamado(
  llamado: Pick<LlamadoDeLaDemo, 'nombre' | 'consultorio'>,
  area: AreaDeLaDemo = 'consulta',
): string {
  return `${llamado.nombre}, ${AREAS[area].lugar} número ${llamado.consultorio}`
}

export function pacienteSeleccionado(estado: EstadoDeLaDemo): PacienteDeLaDemo | null {
  return estado.pacientes.find((p) => p.id === estado.seleccionado) ?? null
}

export function siguienteEnEspera(estado: EstadoDeLaDemo): PacienteDeLaDemo | null {
  return estado.pacientes.find((p) => p.estado === 'espera') ?? null
}

export const enEspera = (estado: EstadoDeLaDemo) => estado.pacientes.filter((p) => p.estado === 'espera').length

export function seleccionar(estado: EstadoDeLaDemo, id: number): EstadoDeLaDemo {
  return estado.pacientes.some((p) => p.id === id) ? { ...estado, seleccionado: id } : estado
}

const conEstado = (estado: EstadoDeLaDemo, id: number, nuevo: EstadoDelPaciente) =>
  estado.pacientes.map((p) => (p.id === id ? { ...p, estado: nuevo } : p))

/** Llama al seleccionado si esta en espera: pasa al televisor y el anterior baja a recientes. */
export function llamar(estado: EstadoDeLaDemo, hora: string): EstadoDeLaDemo {
  const paciente = pacienteSeleccionado(estado)
  if (!paciente || paciente.estado !== 'espera') return estado
  const recientes = estado.actual ? [estado.actual, ...estado.recientes].slice(0, MAX_RECIENTES) : estado.recientes
  return {
    ...estado,
    pacientes: conEstado(estado, paciente.id, 'llamado'),
    actual: { pacienteId: paciente.id, nombre: paciente.nombre, consultorio: paciente.consultorio, hora },
    recientes,
    llamados: estado.llamados + 1,
  }
}

/** Vuelve a anunciar al seleccionado si ya fue llamado y no ha terminado. */
export function rellamar(estado: EstadoDeLaDemo, hora: string): EstadoDeLaDemo {
  const paciente = pacienteSeleccionado(estado)
  if (!paciente || paciente.estado !== 'llamado') return estado
  const sinEl = [estado.actual, ...estado.recientes].filter(
    (l): l is LlamadoDeLaDemo => l !== null && l.pacienteId !== paciente.id,
  )
  return {
    ...estado,
    actual: { pacienteId: paciente.id, nombre: paciente.nombre, consultorio: paciente.consultorio, hora },
    recientes: sinEl.slice(0, MAX_RECIENTES),
    llamados: estado.llamados + 1,
  }
}

/** Termina la atencion del seleccionado (si fue llamado) y selecciona al siguiente en espera. */
export function completar(estado: EstadoDeLaDemo): EstadoDeLaDemo {
  const paciente = pacienteSeleccionado(estado)
  if (!paciente || paciente.estado !== 'llamado') return estado
  const pacientes = conEstado(estado, paciente.id, 'atendido')
  const siguiente = pacientes.find((p) => p.estado === 'espera')
  return { ...estado, pacientes, seleccionado: siguiente?.id ?? paciente.id }
}

/**
 * Un paso del recorrido guiado: termina al que esta en atencion y llama al
 * siguiente en espera. Sin nadie en espera devuelve el mismo estado.
 */
export function pasoDelRecorrido(estado: EstadoDeLaDemo, hora: string): EstadoDeLaDemo {
  const siguiente = siguienteEnEspera(estado)
  if (!siguiente) return estado
  const terminado = pacienteSeleccionado(estado)?.estado === 'llamado' ? completar(estado) : estado
  return llamar(seleccionar(terminado, siguiente.id), hora)
}

/**
 * "Llamar siguiente" (SPEC-12), como el boton del medico: termina al que esta
 * en pantalla y llama al seleccionado si esta en espera; si no, al siguiente
 * en espera. Sin nadie en espera devuelve el mismo estado.
 */
export function llamarSiguiente(estado: EstadoDeLaDemo, hora: string): EstadoDeLaDemo {
  const elegido = pacienteSeleccionado(estado)
  const destino = elegido?.estado === 'espera' ? elegido : siguienteEnEspera(estado)
  if (!destino) return estado
  const enPantalla = estado.actual ? estado.pacientes.find((p) => p.id === estado.actual?.pacienteId) : undefined
  const terminado =
    enPantalla?.estado === 'llamado' ? { ...estado, pacientes: conEstado(estado, enPantalla.id, 'atendido') } : estado
  return llamar(seleccionar(terminado, destino.id), hora)
}
