// SPEC-70: el dueño fija el horario del soporte, los dias que cierra y como suenan los avisos.
import assert from 'node:assert/strict'
import test from 'node:test'

const { abrirOCerrar, aEditar, aGuardar, copiarALosAbiertos, enOrdenDeFecha, fechasDe, horasDe, problemaDelDiaEspecial, problemaDelHorario, problemaDeLosTramos, tramoNuevo } = await import('@/lib/soporte/horario')

const MANANA = { from: '08:00', to: '12:00' }
const TARDE = { from: '14:00', to: '18:00' }
const HORARIO = { week: [1, 2, 3, 4, 5].map((day) => ({ day, shifts: [MANANA, TARDE] })), closedOnHolidays: true, specialDays: [], ringOffHours: true, acceptsOffHours: false }
const cierre = (from, to = from) => ({ from, to, shifts: [], note: '' })

test('la semana va de lunes a domingo y vuelve igual al Backend', () => {
  const editado = aEditar(HORARIO)
  assert.deepEqual(editado.semana.map((d) => d.nombre), ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'])
  assert.deepEqual(editado.semana.map((d) => d.abierto), [true, true, true, true, true, false, false])
  assert.deepEqual(aGuardar(editado), HORARIO)
})

test('recibir tickets fuera de servicio se guarda (SPEC-71)', () => {
  assert.equal(aEditar(HORARIO).recibeFueraDeServicio, false)
  assert.equal(aGuardar({ ...aEditar(HORARIO), recibeFueraDeServicio: true }).acceptsOffHours, true)
})

test('cerrar un dia no borra sus horas, y abrir uno vacio propone unas', () => {
  const [lunes, , , , , sabado] = aEditar(HORARIO).semana
  const cerrado = abrirOCerrar(lunes, false)
  assert.deepEqual(abrirOCerrar(cerrado, true).tramos, [MANANA, TARDE])
  assert.deepEqual(abrirOCerrar(sabado, true).tramos, [{ from: '08:00', to: '17:00' }])
  assert.deepEqual(aGuardar({ ...aEditar(HORARIO), semana: [cerrado] }).week, [])
})

test('copiar las horas solo alcanza a los dias abiertos', () => {
  const semana = aEditar(HORARIO).semana.map((d) => (d.dia === 1 ? { ...d, tramos: [{ from: '07:00', to: '17:00' }] } : d))
  const copiada = copiarALosAbiertos(semana, 1)
  assert.deepEqual(copiada.map((d) => horasDe(d.tramos)), [...Array(5).fill('7:00 a. m. a 5:00 p. m.'), 'Cerrado', 'Cerrado'])
})

test('el tramo que se agrega cabe en el dia', () => {
  assert.deepEqual(tramoNuevo([MANANA]), { from: '13:00', to: '16:00' })
  const tarde = tramoNuevo([{ from: '08:00', to: '23:30' }])
  assert.deepEqual(tarde, { from: '22:59', to: '23:59' })
})

test('las horas imposibles se dicen antes de guardar', () => {
  assert.equal(problemaDeLosTramos([TARDE, MANANA]), null)
  assert.match(problemaDeLosTramos([]), /Agrega las horas/)
  assert.match(problemaDeLosTramos([{ from: '12:00', to: '08:00' }]), /después de la de apertura/)
  assert.match(problemaDeLosTramos([MANANA, { from: '11:00', to: '13:00' }]), /se cruzan/)
  const editado = aEditar(HORARIO)
  assert.equal(problemaDelHorario(editado), null)
  assert.match(problemaDelHorario({ ...editado, semana: editado.semana.map((d) => ({ ...d, abierto: false })) }), /al menos un día/)
  assert.equal(problemaDelHorario({ ...editado, semana: editado.semana.map((d) => (d.dia === 3 ? { ...d, tramos: [{ from: '10:00', to: '09:00' }] } : d)) }), 'Revisa las horas del miércoles.')
})

test('un dia especial necesita fecha y no se cruza con otro', () => {
  const otros = [cierre('2026-12-28', '2027-01-04')]
  assert.equal(problemaDelDiaEspecial(cierre('2026-12-24'), otros, false), null)
  assert.match(problemaDelDiaEspecial(cierre(''), otros, false), /Elige la fecha/)
  assert.match(problemaDelDiaEspecial(cierre('2026-12-24', '2026-12-23'), otros, false), /igual o posterior/)
  assert.match(problemaDelDiaEspecial(cierre('2026-12-31'), otros, false), /ya está en otro/)
  assert.match(problemaDelDiaEspecial(cierre('2027-02-01', '2028-02-02'), otros, false), /hasta un año/)
  assert.match(problemaDelDiaEspecial(cierre('2026-12-24'), otros, true), /Agrega las horas/)
})

test('las fechas se leen en español y en orden', () => {
  assert.equal(fechasDe(cierre('2026-12-31')), 'Jueves 31 de diciembre de 2026')
  assert.equal(fechasDe(cierre('2026-12-28', '2027-01-04')), '28 dic 2026 al 4 ene 2027')
  assert.deepEqual(enOrdenDeFecha([cierre('2027-01-04'), cierre('2026-12-24')]).map((d) => d.from), ['2026-12-24', '2027-01-04'])
  assert.equal(horasDe([MANANA, TARDE]), '8:00 a. m. a 12:00 p. m. y 2:00 p. m. a 6:00 p. m.')
})
