/**
 * Como se nombra a un paciente en "Turnos en curso" y en la simulacion. A las
 * personas se les llama siempre por su nombre (SPEC-48), pero esas pantallas se miran de reojo en un puesto
 * con gente alrededor, y ahi no hace falta el nombre completo: el primer nombre
 * y las iniciales del resto bastan para saber quien es ("Juan C. P. G.").
 */
export function nombreAbreviado(nombre: string | null | undefined): string {
  const partes = (nombre ?? '').trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return 'Paciente'
  const [primero, ...resto] = partes
  return [primero, ...resto.map((parte) => `${parte[0].toUpperCase()}.`)].join(' ')
}
