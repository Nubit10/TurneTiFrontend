/**
 * Lo que la ventana "Voz del llamado" de Ajustes necesita decidir, sin React:
 * la vista previa, el orden de los datos y reconocer que la base aun no tiene
 * donde guardar la voz.
 */
import type { CasillaPantalla, Modulo, Servicio } from './types'
import { numeroEfectivo, rotuloDeConsultorio } from './nombre-consultorio'
import { ordenarModulos } from './orden-consultorios'
import {
  CASILLA_DE_EJEMPLO,
  CASILLA_DE_EJEMPLO_ODONTOLOGIA,
  ALAS_DEL_CONSULTORIO,
  CAMPOS_VOZ,
  conPiezasDelAla,
  consultorioHablado,
  debeSonarAviso,
  piezasDelAla,
  textoDelLlamado,
  type AlaDelConsultorio,
  type CampoVoz,
  type GeneroVoz,
  type VozDelLlamado,
} from './voz-del-llamado'

const EJEMPLO_DEL_ALA: Record<AlaDelConsultorio, CasillaPantalla> = {
  consultaExterna: CASILLA_DE_EJEMPLO,
  odontologia: CASILLA_DE_EJEMPLO_ODONTOLOGIA,
}

/** Lo que diria el televisor en un consultorio de esa ala, con datos de ejemplo: va debajo de su frase y es lo que suena en "Escuchar". */
export function vistaPreviaDelAla(voz: VozDelLlamado, ala: AlaDelConsultorio): string {
  return textoDelLlamado(voz, EJEMPLO_DEL_ALA[ala])
}

/** El ala que pide "Escuchar"; sin ala o con una desconocida, consulta externa (la de siempre). */
export function alaDeLaPrueba(valor: string | null): AlaDelConsultorio {
  return ALAS_DEL_CONSULTORIO.find((ala) => ala === valor) ?? 'consultaExterna'
}

/** Las piezas que aun no estan en la frase, para sus botones "+". */
export function piezasQueFaltan(piezas: CampoVoz[]): CampoVoz[] {
  return CAMPOS_VOZ.filter((pieza) => !piezas.includes(pieza))
}

/** Odontologia dice las mismas piezas que consulta externa; la frase de su consultorio no cambia. */
export function conLaMismaFraseEnOdontologia(voz: VozDelLlamado): VozDelLlamado {
  return conPiezasDelAla(voz, 'odontologia', piezasDelAla(voz, 'consultaExterna'))
}

export const NOMBRE_DEL_GENERO: Record<GeneroVoz, string> = { mujer: 'Voz de mujer', hombre: 'Voz de hombre' }

/** Como se llama cada pieza en Ajustes: en su pastilla, en su boton "+" y en el resumen. */
export const NOMBRE_DE_LA_PIEZA: Record<CampoVoz, string> = {
  nombre: 'Nombre',
  codigo: 'Turno',
  consultorio: 'Consultorio',
  servicio: 'Servicio',
  medico: 'Médico',
  programa: 'Programa',
  especialidad: 'Especialidad',
}

export const NOMBRE_DEL_ALA: Record<AlaDelConsultorio, string> = { consultaExterna: 'Consulta externa', odontologia: 'Odontología' }

const enMinusculas = (texto: string) => texto.toLocaleLowerCase('es')

const piezasNombradas = (piezas: CampoVoz[]) => piezas.map((campo) => enMinusculas(NOMBRE_DE_LA_PIEZA[campo])).join(' + ')

/** Una sola lista si las dos alas dicen lo mismo; si no, la de cada ala. */
function queDiceLaVoz(voz: VozDelLlamado): string {
  const [primera, ...otras] = ALAS_DEL_CONSULTORIO.map((ala) => piezasNombradas(piezasDelAla(voz, ala)))
  if (otras.every((lista) => lista === primera)) return primera
  return ALAS_DEL_CONSULTORIO.map((ala) => `${enMinusculas(NOMBRE_DEL_ALA[ala])}: ${piezasNombradas(piezasDelAla(voz, ala))}`).join(' · ')
}

/** Para la tarjeta de Ajustes: que voz y que dice, sin abrir la ventana. */
export function resumenDeLaVoz(voz: VozDelLlamado): string {
  const aviso = debeSonarAviso(voz) ? ' · con sonido de aviso' : ''
  if (!voz.activa) return debeSonarAviso(voz) ? 'Voz apagada: solo suena el aviso' : 'Voz apagada · sin sonido de aviso'
  return `${NOMBRE_DEL_GENERO[voz.genero]} · ${queDiceLaVoz(voz)}${aviso}`
}

/** Sin voz ni aviso la sala no oye nada: Ajustes lo advierte. */
export function soloSeVeEnPantalla(voz: VozDelLlamado): boolean {
  return !voz.activa && !debeSonarAviso(voz)
}

/** Agrega el dato al final o lo quita; nunca deja la voz sin nada que decir. */
export function alternarCampo(campos: CampoVoz[], campo: CampoVoz): CampoVoz[] {
  if (!campos.includes(campo)) return [...campos, campo]
  return campos.length > 1 ? campos.filter((c) => c !== campo) : campos
}

/** Sube (-1) o baja (+1) un dato en el orden en que se dice. */
export function moverCampo(campos: CampoVoz[], campo: CampoVoz, direccion: -1 | 1): CampoVoz[] {
  const desde = campos.indexOf(campo)
  const hasta = desde + direccion
  if (desde < 0 || hasta < 0 || hasta >= campos.length) return campos
  const movidos = [...campos]
  ;[movidos[desde], movidos[hasta]] = [movidos[hasta], movidos[desde]]
  return movidos
}

/**
 * Si el error al guardar es que falta aplicar la migracion de la voz.
 * Sale de `faltaMigrarParaGuardar` en `prisma-repository.ts`: si ese texto
 * cambia, esta prueba (`ajustes-de-voz.test.mjs`) lo avisa.
 */
export function esFaltaDeMigracionDeVoz(mensaje: string): boolean {
  return mensaje.includes('aun no tiene donde guardar la voz del llamado')
}

/** La pieza que queda en el lugar de la quitada (o la anterior, si era la ultima): ahi va el foco. */
export function vecinaTrasQuitar(piezas: CampoVoz[], quitada: CampoVoz): CampoVoz | null {
  const posicion = piezas.indexOf(quitada)
  if (posicion < 0) return null
  return piezas[posicion + 1] ?? piezas[posicion - 1] ?? null
}

/** Un consultorio en "Como se dice cada consultorio": su rotulo y la casilla de ejemplo con la que se oye. */
export interface ConsultorioParaLaVoz {
  moduloId: string
  rotulo: string
  detalle: string
  casilla: CasillaPantalla
}

/** Datos inventados del paciente; el lugar es el del consultorio real. */
function casillaDeEjemploDe(modulo: Modulo, servicio: Servicio): CasillaPantalla {
  const delAla = EJEMPLO_DEL_ALA.consultaExterna
  return { ...delAla, moduloId: modulo.id, moduloNombre: modulo.nombre, moduloNumero: numeroEfectivo(modulo), servicioId: servicio.id, servicioNombre: servicio.nombre, esVentanilla: false }
}

/** Solo consultorios activos con servicio de fila por profesional: la voz de una ventanilla no se configura aqui. */
function servicioDelConsultorio(modulo: Modulo, servicioDe: Map<string, Servicio>): Servicio | undefined {
  const servicio = modulo.activo && modulo.servicioId ? servicioDe.get(modulo.servicioId) : undefined
  return servicio?.modoFila === 'COMPARTIDA' ? undefined : servicio
}

/** Los consultorios que se pueden decir distinto, en el orden del hospital. */
export function consultoriosParaLaVoz(modulos: readonly Modulo[], servicios: readonly Servicio[]): ConsultorioParaLaVoz[] {
  const servicioDe = new Map(servicios.map((s) => [s.id, s]))
  return ordenarModulos(modulos, servicios).flatMap((modulo) => {
    const servicio = servicioDelConsultorio(modulo, servicioDe)
    if (!servicio) return []
    // El servicio distingue "Consultorio 1" de consulta externa del de odontologia; el nombre del reporte, si dice algo mas.
    const rotulo = rotuloDeConsultorio(modulo)
    const detalle = [servicio.nombre, modulo.nombre !== rotulo ? modulo.nombre : null].filter(Boolean).join(' · ')
    return [{ moduloId: modulo.id, rotulo, detalle, casilla: casillaDeEjemploDe(modulo, servicio) }]
  })
}

/** Lo que dice hoy ese consultorio, sin lo escrito para el: va de ejemplo en su campo vacio. */
export function destinoDeHoy(voz: VozDelLlamado, consultorio: ConsultorioParaLaVoz): string {
  return consultorioHablado({ ...voz, consultorioDicho: undefined }, consultorio.casilla)
}

/** La frase entera de ese consultorio con los datos de ejemplo: la que suena en su "Escuchar". */
export function vistaPreviaDelConsultorio(voz: VozDelLlamado, consultorio: ConsultorioParaLaVoz): string {
  return textoDelLlamado(voz, consultorio.casilla)
}

/** Cambia como se dice un consultorio; vacio, se borra y vuelve a decirse como siempre. */
export function conConsultorioDicho(voz: VozDelLlamado, moduloId: string, texto: string): VozDelLlamado {
  const { [moduloId]: _anterior, ...otros } = voz.consultorioDicho ?? {}
  return { ...voz, consultorioDicho: texto.trim() ? { ...otros, [moduloId]: texto } : otros }
}

/** "Escuchar" de una fila en el servidor: un consultorio que ya no esta en la lista se oye con el ejemplo de siempre. */
export function vistaPreviaPorModulo(voz: VozDelLlamado, consultorios: readonly ConsultorioParaLaVoz[], moduloId: string): string {
  const consultorio = consultorios.find((c) => c.moduloId === moduloId)
  return consultorio ? vistaPreviaDelConsultorio(voz, consultorio) : vistaPreviaDelAla(voz, 'consultaExterna')
}
