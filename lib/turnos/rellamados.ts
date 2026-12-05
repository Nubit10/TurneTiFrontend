/**
 * LA COLUMNA "RELLAMADOS" del Historial y de los Reportes.
 *
 * Volver a llamar a quien no respondio, y deshacerlo con "Retroceder", no deja
 * huella en el turno: el turno solo guarda su primer llamado y como termino.
 * Lo que queda son los eventos guardados (TURNO_RECUPERADO y
 * TURNO_RETROCEDIDO, ver `lib/seguridad/eventos-guardados.ts`), y aqui se
 * convierten en un texto corto por turno: "Consultorio 4 · 10:30, Consultorio 2 ·
 * 11:00 (deshecho)".
 *
 * Funcion pura: no sabe de donde salen las marcas (base, memoria o la API del
 * hospital). Va por `turnoId` y no por codigo, porque el codigo se repite
 * entre dias.
 */
import { horaColombia } from './tiempo'

export interface MarcaDeRellamado {
  tipo: 'RELLAMADO' | 'RETROCESO'
  turnoId: string
  /** ISO del evento. */
  fecha: string
  /** Donde se volvio a llamar; null en los retrocesos. */
  consultorio: string | null
}

/** Las marcas de un periodo, sin mas datos del paciente que su turno (ISP). */
export interface FuenteDeRellamados {
  marcasDeRellamado(periodo: { desde: string; hasta: string }): Promise<MarcaDeRellamado[]>
}

interface Rellamado {
  consultorio: string | null
  fecha: string
  deshecho: boolean
}

/** Por cada turno con rellamados, su texto. Los turnos sin rellamados no aparecen. */
export function textosDeRellamados(marcas: MarcaDeRellamado[]): Map<string, string> {
  const textos = new Map<string, string>()
  for (const [turnoId, rellamados] of rellamadosPorTurno(marcas)) {
    if (rellamados.length > 0) textos.set(turnoId, rellamados.map(textoDeUno).join(', '))
  }
  return textos
}

function rellamadosPorTurno(marcas: MarcaDeRellamado[]): Map<string, Rellamado[]> {
  const porTurno = new Map<string, Rellamado[]>()
  for (const marca of [...marcas].sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha))) {
    const lista = porTurno.get(marca.turnoId) ?? []
    aplicarMarca(lista, marca)
    porTurno.set(marca.turnoId, lista)
  }
  return porTurno
}

/** Un retroceso deshace el ultimo rellamado anterior que seguia en pie. */
function aplicarMarca(lista: Rellamado[], marca: MarcaDeRellamado) {
  if (marca.tipo === 'RELLAMADO') {
    lista.push({ consultorio: marca.consultorio, fecha: marca.fecha, deshecho: false })
    return
  }
  const vigente = lista.findLast((r) => !r.deshecho)
  if (vigente) vigente.deshecho = true
}

function textoDeUno(rellamado: Rellamado): string {
  const base = `${rellamado.consultorio ?? 'Sin consultorio'} · ${horaColombia(rellamado.fecha)}`
  return rellamado.deshecho ? `${base} (deshecho)` : base
}

/**
 * Los textos de rellamados SOLO de los turnos dados, como objeto para la
 * respuesta JSON de los Reportes. Una lectura por periodo, no una por turno.
 */
export async function rellamadosDeLosTurnos(
  fuente: FuenteDeRellamados,
  turnos: ReadonlyArray<{ id: string }>,
  periodo: { desde: string; hasta: string },
): Promise<Record<string, string>> {
  if (turnos.length === 0) return {}
  const textos = textosDeRellamados(await fuente.marcasDeRellamado(periodo))
  return Object.fromEntries(turnos.flatMap((turno): [string, string][] => {
    const texto = textos.get(turno.id)
    return texto ? [[turno.id, texto]] : []
  }))
}
