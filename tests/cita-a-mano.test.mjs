// La cita que se agenda a mano cae en el dia de la celda que se abrio.
//
// `agendar()` leia la fecha del selector en el momento de GUARDAR. Con el
// modal abierto al pasar la medianoche, el selector (que sigue a "hoy") ya
// marcaba el dia siguiente y la cita quedaba para mañana: el operador habia
// elegido las 4 p. m. de HOY y nada en la pantalla se lo decia.
import assert from 'node:assert/strict'
import test from 'node:test'

const { celdaDeAgenda, solicitudDeCita } = await import('@/lib/citas/cita-a-mano')

const PROFESIONAL = { id: 'pro-1', nombre: 'DRA. ANA RUIZ' }
const PACIENTE = { documento: '1234567', nombre: 'PACIENTE DE PRUEBA' }

test('la cita se agenda para el dia en que se abrio la celda, sin importar cuando se guarde', () => {
  const celda = celdaDeAgenda('2026-09-23', PROFESIONAL, '16:00')

  const solicitud = solicitudDeCita(celda, PACIENTE)

  // Los nombres exactos de `POST /api/appointments`: un campo de mas es un 400.
  assert.deepEqual(solicitud, {
    patientDocument: '1234567',
    patientName: 'PACIENTE DE PRUEBA',
    professionalId: 'pro-1',
    date: '2026-09-23',
    time: '16:00',
  })
})

test('una cita de la noche en Colombia no se corre de dia aunque en UTC ya sea mañana', () => {
  // Las 8 p. m. del 31 de diciembre en Colombia son la 1 a. m. del 1 de enero
  // en UTC: la cita tiene que seguir siendo del dia de la celda.
  const celda = celdaDeAgenda('2026-12-31', PROFESIONAL, '20:00')

  const { date, time } = solicitudDeCita(celda, PACIENTE)
  assert.deepEqual({ date, time }, { date: '2026-12-31', time: '20:00' })
})

// --- La hora a mano: cualquier minuto dentro de la jornada ---
//
// Decision del hospital: las franjas son atajos, no la unica hora valida. El
// formulario avisa antes de enviar lo mismo que el servidor rechazaria.

const { problemaConLaHora, franjasQueSeOfrecen, horasOcupadasDelDoctor } = await import('@/lib/citas/cita-a-mano')

const RANGOS = [
  { jornada: 'MANANA', desde: '07:00', hasta: '12:00' },
  { jornada: 'TARDE', desde: '13:00', hasta: '17:00' },
]

test('una hora que no es franja pero cae dentro de la jornada no tiene problema', () => {
  assert.equal(problemaConLaHora('10:05', { bloques: RANGOS, ocupadas: [], doctor: 'DRA. ANA RUIZ' }), null)
  assert.equal(problemaConLaHora('13:00', { bloques: RANGOS, ocupadas: [], doctor: 'DRA. ANA RUIZ' }), null)
})

test('una hora fuera de las dos jornadas se avisa con los rangos', () => {
  for (const hora of ['12:30', '12:00', '06:59', '17:00']) {
    assert.match(problemaConLaHora(hora, { bloques: RANGOS, ocupadas: [], doctor: 'DRA. ANA RUIZ' }) ?? '', /fuera de la jornada.*7:00 a\. m\. a 12:00 p\. m\..*1:00 p\. m\. a 5:00 p\. m\./)
  }
})

test('el mismo minuto que otra cita del doctor se avisa; un minuto despues no', () => {
  const opciones = { bloques: RANGOS, ocupadas: ['10:05'], doctor: 'DRA. ANA RUIZ' }
  assert.match(problemaConLaHora('10:05', opciones) ?? '', /DRA. ANA RUIZ ya tiene un paciente a las 10:05 a\. m\./)
  assert.equal(problemaConLaHora('10:06', opciones), null)
})

test('sin hora o con una hora mal escrita se pide escribirla', () => {
  assert.match(problemaConLaHora('', { bloques: RANGOS, ocupadas: [], doctor: 'X' }) ?? '', /hora/i)
  assert.match(problemaConLaHora('25:00', { bloques: RANGOS, ocupadas: [], doctor: 'X' }) ?? '', /hora/i)
})

test('las franjas sugeridas van en orden de hora y, hoy, sin las que ya pasaron', () => {
  assert.deepEqual(franjasQueSeOfrecen(['08:24', '08:00', '08:12'], null), ['08:00', '08:12', '08:24'])
  assert.deepEqual(franjasQueSeOfrecen(['08:24', '08:00', '08:12'], '08:12'), ['08:12', '08:24'])
})

test('las horas ocupadas del doctor salen de sus citas del dia en las dos jornadas, sin las canceladas', () => {
  const cita = (id, profesionalId, hora, estado = 'PROGRAMADA') => ({ id, profesionalId, hora, horaCita: '', estado })
  const bloques = [
    { citas: { 'pro-1|08:00': [cita('a', 'pro-1', '08:00')], 'pro-2|08:00': [cita('b', 'pro-2', '08:00')] } },
    { citas: { 'pro-1|14:07': [cita('c', 'pro-1', '14:07')], 'pro-1|15:00': [cita('d', 'pro-1', '15:00', 'CANCELADA')] } },
  ]
  assert.deepEqual(horasOcupadasDelDoctor(bloques, 'pro-1').sort(), ['08:00', '14:07'])
})

// --- La tarjeta del doctor y el alta ofrecen las mismas franjas libres ---
//
// La tarjeta calculaba sus libres con un bucle propio: una franja cuya cita se
// cancelo no salia libre en la tarjeta y si en el modal del alta.

const { franjasLibresDeLaTarjeta, opcionesDelSelectorDeHora } = await import('@/lib/citas/cita-a-mano')

function bloqueDeManana() {
  const cita = (id, profesionalId, hora, estado = 'PROGRAMADA') => ({ id, profesionalId, hora, horaCita: '', estado })
  return {
    jornada: 'MANANA',
    desde: '08:00',
    hasta: '12:00',
    filas: [
      { hora: '08:00', agendable: true },
      { hora: '08:12', agendable: true },
      { hora: '08:24', agendable: true },
      { hora: '08:30', agendable: false },
      { hora: '08:36', agendable: true },
    ],
    citas: {
      'pro-1|08:00': [cita('a', 'pro-1', '08:00')],
      'pro-1|08:12': [cita('b', 'pro-1', '08:12', 'CANCELADA')],
      'pro-2|08:24': [cita('c', 'pro-2', '08:24')],
      'pro-2|08:30': [cita('d', 'pro-2', '08:30')],
    },
  }
}

test('en la tarjeta, una franja con cita cancelada sale libre y una con cita vigente no', () => {
  const libres = franjasLibresDeLaTarjeta({ bloque: bloqueDeManana(), profesionalId: 'pro-1', horaDeCorte: null })

  assert.deepEqual(libres, ['08:12', '08:24', '08:36'], 'la cita de otro doctor no ocupa; la hora no agendable no se sugiere')
})

test('en la tarjeta, hoy no se sugieren las franjas que ya pasaron', () => {
  const libres = franjasLibresDeLaTarjeta({ bloque: bloqueDeManana(), profesionalId: 'pro-1', horaDeCorte: '08:20' })

  assert.deepEqual(libres, ['08:24', '08:36'])
})

test('la tarjeta y el selector del alta ofrecen exactamente las mismas franjas libres', () => {
  const bloque = bloqueDeManana()
  for (const profesionalId of ['pro-1', 'pro-2']) {
    const enLaTarjeta = franjasLibresDeLaTarjeta({ bloque, profesionalId, horaDeCorte: null })
    const enElAlta = opcionesDelSelectorDeHora({ bloques: [bloque], profesionalId, hora: '', jornada: 'MANANA', horaDeCorte: null })

    assert.deepEqual(enLaTarjeta, enElAlta.sugeridas, `mismas franjas para ${profesionalId}`)
  }
})
