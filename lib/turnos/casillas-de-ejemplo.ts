/**
 * Turnos INVENTADOS para ver la cartelera sin Backend: la muestra de
 * `/pantalla/muestra` y la vista previa a pantalla completa del editor del
 * televisor (SPEC-35). Nunca se mandan a ningun lado.
 */
import type { CasillaPantalla } from './types'

/**
 * Nombres como los de la sala: cortos, de dos nombres y dos apellidos, y con
 * "DE LA" (los que mas ocupan). Mezclados, para ver como queda una cartelera
 * de verdad y no una fila de "JUAN PEREZ GOMEZ".
 */
const PACIENTES = [
  'ANA TORRES',
  'LUIS CARLOS PEREZ RUIZ',
  'MARIA CAMILA RODRIGUEZ MONTERROSA',
  'JOSE DAVID HERNANDEZ',
  'JUAN SEBASTIAN MARTINEZ BUSTAMANTE',
  'VALENTINA OSORIO',
  'LUZ MARINA ARRIETA DE LA OSSA',
  'PEDRO PABLO DIAZ',
  'SOFIA ALEJANDRA CASTAÑEDA VILLADIEGO',
  'CARLOS ANDRES DE LA HOZ PETRO',
  'DANIELA PATIÑO',
  'JHON JAIRO BALLESTEROS CONTRERAS',
  'ROSA ELENA MONTES',
  'MIGUEL ANGEL SUAREZ MENDOZA',
]
/** Los mas largos que se ven en el hospital: para probar que ninguno se corta. */
const PACIENTES_LARGOS = [
  'MARIA DEL CARMEN RODRIGUEZ DE LA OSSA',
  'JUAN SEBASTIAN MARTINEZ BUSTAMANTE',
  'SOFIA ALEJANDRA CASTAÑEDA VILLADIEGO',
  'JHON JAIRO BALLESTEROS CONTRERAS',
  'LUZ MARINA ARRIETA DE LA OSSA',
  'MARIA CAMILA RODRIGUEZ MONTERROSA',
  'CARLOS ANDRES DE LA HOZ PETRO',
]
const MEDICOS = ['DRA. ANA RUIZ', 'DR. CARLOS RAMON DE LEON CASTILLO', 'DRA. SOFIA PARRA', 'DR. MIGUEL ROJAS VERGARA', 'DRA. LAURA VEGA', 'DR. JUAN MORA']

/**
 * Casi todas de consulta externa y algunas de odontologia, como en el hospital.
 * Con `nombresLargos`, solo los nombres mas largos. Con `conLibres`, cada quinta
 * va libre (sin turno) y no sale en la cartelera: la vista previa del editor la
 * quita para que "14 turnos" sean 14 a la vista.
 */
export function casillasDeEjemplo(cantidad: number, nombresLargos = false, conLibres = true): CasillaPantalla[] {
  const base = Date.UTC(2026, 8, 22, 14, 0)
  const nombres = nombresLargos ? PACIENTES_LARGOS : PACIENTES
  return Array.from({ length: cantidad }, (_, i) => {
    const odontologia = i >= Math.ceil(cantidad * 0.8)
    const libre = conLibres && i % 5 === 4
    return {
      moduloId: `muestra-${i}`,
      moduloNombre: `CONS ${String(i + 1).padStart(2, '0')} - ${odontologia ? 'ODONTOLOGIA' : 'CONSULTA EXTERNA'}`,
      servicioId: odontologia ? 'odontologia' : 'consulta',
      servicioNombre: odontologia ? 'Odontologia' : 'Consulta externa',
      profesionalNombre: MEDICOS[i % MEDICOS.length],
      nombrePaciente: nombres[i % nombres.length],
      documentoParcial: String(4100 + i * 37).slice(-4),
      codigo: libre ? null : `${odontologia ? 'O' : 'C'}-${String(10 + i).padStart(3, '0')}`,
      horaLlamado: libre ? null : new Date(base + i * 60_000).toISOString(),
      vecesLlamado: 1,
    }
  })
}
