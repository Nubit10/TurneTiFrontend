/**
 * Los textos de las secciones plegables del administrador (Servicios, ficha
 * del medico y grupos de TV). Cerradas, solo se ve el titulo: el contador dice
 * lo justo para no tener que abrirlas. Puro, sin React, para probarlo.
 */
import type { EstadoDeLaLectura } from '@/lib/catalogo-del-medico/eleccion'

export type Genero = 'masculino' | 'femenino'

const SEPARADOR = ' · '

export function tituloConContador(nombre: string, cantidad: number): string {
  return `${nombre}${SEPARADOR}${cantidad}`
}

export function contarDelServicio(elementos: { servicioId: string }[], servicioId: string): number {
  return elementos.filter((elemento) => elemento.servicioId === servicioId).length
}

/** Solo lo marcado que sigue ofrecido: un id suelto no es una casilla en pantalla. */
export function contarMarcados(ofrecidos: { id: string }[], marcados: string[]): number {
  return ofrecidos.filter((elemento) => marcados.includes(elemento.id)).length
}

export interface DeLaFicha {
  nombre: string
  genero: Genero
  estado: EstadoDeLaLectura
  marcados: number
}

const ESTADO_SIN_NUMERO: Record<Exclude<EstadoDeLaLectura, 'lista'>, string> = {
  leyendo: 'cargando',
  fallida: 'no se pudieron leer',
}

/** "Programas · 2 activos". Sin la lectura hecha no se inventa un numero. */
export function resumenDeLaFicha({ nombre, genero, estado, marcados }: DeLaFicha): string {
  const detalle = estado === 'lista' ? activos(marcados, genero) : ESTADO_SIN_NUMERO[estado]
  return `${nombre}${SEPARADOR}${detalle}`
}

function activos(cantidad: number, genero: Genero): string {
  const raiz = genero === 'femenino' ? 'activa' : 'activo'
  return `${cantidad} ${cantidad === 1 ? raiz : `${raiz}s`}`
}

export interface DeLasMarcadas {
  marcadas: number
  total: number
  todoElServicio: boolean
}

/** Lo que dice, cerrada, una seccion de casillas de un grupo de TV. */
export function resumenDeMarcadas({ marcadas, total, todoElServicio }: DeLasMarcadas): string {
  if (todoElServicio) return 'Incluidos con todo el servicio'
  if (marcadas === 0) return 'Ninguno marcado'
  return `${marcadas} de ${total} ${marcadas === 1 ? 'marcado' : 'marcados'}`
}

export interface UsosDelServicio {
  programas: number
  especialidades: number
}

/** Lo que impide borrar un servicio, dicho antes de intentarlo; null si nada lo impide. */
export function avisoAntesDeBorrarServicio({ programas, especialidades }: UsosDelServicio): string | null {
  const partes = [cantidadCon(programas, 'programa', 'programas'), cantidadCon(especialidades, 'especialidad', 'especialidades')]
  const presentes = partes.filter((parte): parte is string => parte !== null)
  if (presentes.length === 0) return null
  return `Tiene ${presentes.join(' y ')}: no se puede borrar mientras los tenga. Borralos arriba o desactiva el servicio.`
}

function cantidadCon(cantidad: number, singular: string, plural: string): string | null {
  if (cantidad === 0) return null
  return `${cantidad} ${cantidad === 1 ? singular : plural}`
}
