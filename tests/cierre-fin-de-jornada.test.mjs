// La hora a la que se cierran solos los turnos que un medico dejo abiertos
// (LLAMADO / EN_ATENCION) al terminar su jornada: fin de su jornada, o de su
// ultima cita si es mas tarde, mas 30 minutos de gracia, y 30 minutos desde el
// ultimo llamado. Todo con un TOPE fijo por jornada: 12:35 la mañana, 19:00 la
// tarde, el dia completo y las ventanillas.
import assert from 'node:assert/strict'
import test from 'node:test'

const { cierreDelMedico, horaDeCierreDelMedico, venceElTurno, MINUTOS_DE_GRACIA_FIN_DE_JORNADA, TOPE_DE_CIERRE } = await import(
  '@/lib/turnos/cierre-fin-de-jornada'
)

const DIA = '2026-11-12'
const a = (hora, dia = DIA) => new Date(`${dia}T${hora}:00-05:00`).toISOString()
const HORARIO = { jornadaMananaFin: '12:00', jornadaTardeFin: '17:00', duracionCitaMinutos: 12 }
const cierre = (medico) => horaDeCierreDelMedico(DIA, medico, HORARIO)
const vence = (medico, horaLlamado, ahora) => venceElTurno({ horaLlamado }, cierreDelMedico(DIA, medico, HORARIO), ahora)

test('la gracia es de 30 minutos y los topes son 12:35 y 19:00', () => {
  assert.equal(MINUTOS_DE_GRACIA_FIN_DE_JORNADA, 30)
  assert.deepEqual(TOPE_DE_CIERRE, { MANANA: '12:35', TARDE: '19:00', COMPLETA: '19:00' })
})

test('jornada de la mañana: fin de la mañana mas la gracia', () => {
  assert.equal(cierre({ jornadaDelDia: 'MANANA' }), a('12:30'))
})

test('jornada de la tarde y dia completo: fin de la tarde mas la gracia', () => {
  assert.equal(cierre({ jornadaDelDia: 'TARDE' }), a('17:30'))
  assert.equal(cierre({ jornadaDelDia: 'COMPLETA' }), a('17:30'))
})

test('cita de la tarde mas tarde que el fin: ultima cita + franja + gracia', () => {
  assert.equal(cierre({ jornadaDelDia: 'TARDE', ultimaCita: '17:10' }), a('17:52'))
})

test('tope de la mañana: con la ultima cita a las 12:10 se cierra a las 12:35, no a las 12:52', () => {
  assert.equal(cierre({ jornadaDelDia: 'MANANA', ultimaCita: '12:10' }), a('12:35'))
})

test('tope de la tarde: una cita a las 18:50 no pasa de las 19:00', () => {
  assert.equal(cierre({ jornadaDelDia: 'TARDE', ultimaCita: '18:50' }), a('19:00'))
  assert.equal(cierre({ jornadaDelDia: 'COMPLETA', ultimaCita: '18:50' }), a('19:00'))
})

test('cita dentro de la jornada: manda el fin de la jornada', () => {
  assert.equal(cierre({ jornadaDelDia: 'TARDE', ultimaCita: '16:36' }), a('17:30'))
})

test('sin jornada hoy usa la habitual; sin ninguna (ventanilla), el fin de la tarde con tope 19:00', () => {
  assert.equal(cierre({ jornadaDelDia: null, jornadaHabitual: 'MANANA' }), a('12:30'))
  assert.equal(cierre({}), a('17:30'))
  assert.equal(cierreDelMedico(DIA, {}, HORARIO).tope, a('19:00'))
})

test('antes de la hora de cierre no vence; despues si', () => {
  assert.equal(vence({ jornadaDelDia: 'MANANA' }, a('11:50'), a('12:29')), false)
  assert.equal(vence({ jornadaDelDia: 'MANANA' }, a('11:50'), a('12:30')), true)
})

test('llamado tardio en la tarde: espera 30 minutos desde ese llamado', () => {
  assert.equal(vence({ jornadaDelDia: 'TARDE' }, a('18:00'), a('18:29')), false)
  assert.equal(vence({ jornadaDelDia: 'TARDE' }, a('18:00'), a('18:30')), true)
})

test('llamado poco antes del cierre: se extiende 30 minutos desde el llamado', () => {
  assert.equal(vence({ jornadaDelDia: 'TARDE' }, a('17:20'), a('17:45')), false)
  assert.equal(vence({ jornadaDelDia: 'TARDE' }, a('17:20'), a('17:50')), true)
})

test('la extension por llamado tardio respeta el tope: llamado a las 12:30, cierra a las 12:35', () => {
  assert.equal(vence({ jornadaDelDia: 'MANANA' }, a('12:30'), a('12:34')), false)
  assert.equal(vence({ jornadaDelDia: 'MANANA' }, a('12:30'), a('12:35')), true)
})

test('un turno de ayer vence al dia siguiente', () => {
  const deAyer = cierreDelMedico('2026-11-11', { jornadaDelDia: 'TARDE' }, HORARIO)
  assert.equal(venceElTurno({ horaLlamado: a('16:50', '2026-11-11') }, deAyer, a('07:00')), true)
})
