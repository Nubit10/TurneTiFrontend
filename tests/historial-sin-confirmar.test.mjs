// El Historial deja constancia de que nadie confirmo un cierre automatico:
// "Sin confirmar" si lo cerro "Siguiente", "Sin confirmar · fin de jornada" si
// lo cerro el barrido. Corregido a mano, vuelve a decir lo que marco el medico.
import assert from 'node:assert/strict'
import test from 'node:test'

const { filasDelHistorial } = await import('@/lib/turnos/historial')
const { etiquetaDeEstadoEnHistorial } = await import('@/app/admin/historial/estados')
const { CERRADO_POR_FIN_DE_JORNADA } = await import('@/lib/turnos/reglas-cierre')

const a = (hora) => new Date(`2026-11-11T${hora}:00-05:00`).toISOString()
const cita = { id: 'c1', horaCita: a('08:00'), nombrePaciente: 'ANA', documentoPaciente: '1', profesionalId: 'p1', servicioId: 's1', estado: 'ATENDIDA' }
const turno = (extra) => ({ id: 't1', citaId: 'c1', codigo: 'C-001', estado: 'ATENDIDO', fechaGeneracion: a('07:50'), profesionalId: 'p1', ...extra })
const filaCon = (extra) => filasDelHistorial([cita], [turno(extra)])[0]
const texto = (extra) => etiquetaDeEstadoEnHistorial(filaCon(extra)).texto

test('atendido a mano: "Atendida"', () => {
  assert.equal(texto({ cierreAutomatico: false, cerradoPor: 'usr-1' }), 'Atendida')
})

test('cierre automatico de "Siguiente" sin corregir: "Sin confirmar"', () => {
  assert.equal(texto({ cierreAutomatico: true, cerradoPor: null }), 'Atendida · sin confirmar')
})

test('cierre por fin de jornada sin corregir: "Sin confirmar · fin de jornada"', () => {
  assert.equal(texto({ cierreAutomatico: true, cerradoPor: CERRADO_POR_FIN_DE_JORNADA }), 'Atendida · sin confirmar (fin de jornada)')
})

test('el estado de la fila no cambia: sigue contando como atendida en el resumen', () => {
  assert.equal(filaCon({ cierreAutomatico: true, cerradoPor: null }).estado, 'ATENDIDA')
})

test('los demas estados conservan su etiqueta', () => {
  assert.equal(texto({ estado: 'AUSENTE', cierreAutomatico: false }), 'No se presentó')
})

test('la agenda del consultorio trae el motivo: fin de jornada o "Siguiente"', async () => {
  const { armarAgenda } = await import('@/lib/turnos/agenda-profesional')
  const fila = (extra) =>
    armarAgenda([{ cita, turno: { ...turno(extra), vecesLlamado: 1, prioridad: 'NORMAL' } }], {
      hoy: '2026-11-11',
      ahora: '18:00',
      finDeJornada: '17:00',
    })[0]
  assert.equal(fila({ cierreAutomatico: true, cerradoPor: CERRADO_POR_FIN_DE_JORNADA }).cierrePorFinDeJornada, true)
  assert.equal(fila({ cierreAutomatico: true, cerradoPor: null }).cierrePorFinDeJornada, false)
})
