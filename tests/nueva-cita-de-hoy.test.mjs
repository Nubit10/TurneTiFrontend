// "Nueva cita" desde la cabecera de Citas: el paciente que llega al mostrador
// y se le da cita para HOY, sin buscar la tarjeta de su medico.
//
// Todo sale del horario de hoy ya cargado: no se pide nada al servidor
// mientras se escribe la cedula ni el nombre del medico.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  medicosDelDia,
  medicosQueCoinciden,
  citasDeHoyDelDocumento,
  nombreConocidoDelPaciente,
  proximaFranjaLibre,
  jornadaParaElegirHora,
  problemaConLaHoraDelMedico,
} = await import('@/lib/citas/nueva-cita-de-hoy')

const cita = (id, profesionalId, hora, extra = {}) => ({
  id,
  profesionalId,
  hora,
  horaCita: `2026-11-10T${hora}:00-05:00`,
  estado: 'PROGRAMADA',
  documentoPaciente: '1067890123',
  nombrePaciente: 'MARIA PEREZ',
  ...extra,
})

const columna = (profesionalId, profesionalNombre, servicioNombre, moduloNombre, citas = 0) => ({
  profesionalId,
  profesionalNombre,
  servicioNombre,
  moduloNombre,
  citas,
})

const fila = (hora, agendable = true) => ({ hora, agendable })

function horarioDeHoy() {
  return {
    fecha: '2026-11-10',
    duracionCitaMinutos: 12,
    bloques: [
      {
        jornada: 'MANANA',
        etiqueta: 'Jornada de la mañana',
        desde: '07:00',
        hasta: '12:00',
        filas: [fila('07:00'), fila('07:12'), fila('07:24'), fila('11:48')],
        columnas: [
          columna('pro-ana', 'DRA. ANA RUIZ', 'CONSULTA EXTERNA', 'Consultorio 1', 1),
          columna('pro-luis', 'DR. LUIS ÁNGEL MORA', 'ODONTOLOGIA', 'Odontologia 2', 0),
          columna('pro-sol', 'DRA. SOL DIAZ', 'CONSULTA EXTERNA', 'Consultorio 3', 0),
        ],
        citas: {
          'pro-ana|07:00': [cita('c1', 'pro-ana', '07:00')],
          'pro-ana|07:12': [cita('c2', 'pro-ana', '07:12', { estado: 'CANCELADA', documentoPaciente: '999999' })],
        },
      },
      {
        jornada: 'TARDE',
        etiqueta: 'Jornada de la tarde',
        desde: '13:00',
        hasta: '17:00',
        filas: [fila('13:00'), fila('13:12')],
        columnas: [columna('pro-sol', 'DRA. SOL DIAZ', 'CONSULTA EXTERNA', 'Consultorio 3', 1)],
        citas: { 'pro-sol|13:00': [cita('c3', 'pro-sol', '13:00', { documentoPaciente: '555' })] },
      },
    ],
    fueraDeHorario: [cita('c4', 'pro-baja', '09:00', { documentoPaciente: '1.067.890.123' })],
  }
}

// --- Los medicos que se pueden elegir ---

test('salen todos los medicos de las columnas del dia, tambien los que no tienen citas, una sola vez', () => {
  const medicos = medicosDelDia(horarioDeHoy().bloques)

  assert.deepEqual(
    medicos.map((m) => m.profesionalId),
    ['pro-ana', 'pro-luis', 'pro-sol'],
    'el de dia completo no se repite',
  )
  assert.deepEqual(medicos.find((m) => m.profesionalId === 'pro-sol').jornadas, ['MANANA', 'TARDE'])
  assert.equal(medicos.find((m) => m.profesionalId === 'pro-luis').moduloNombre, 'Odontologia 2')
})

test('el medico se busca por nombre sin tildes ni mayusculas, y tambien por consultorio o servicio', () => {
  const medicos = medicosDelDia(horarioDeHoy().bloques)
  const ids = (texto) => medicosQueCoinciden(medicos, texto).map((m) => m.profesionalId)

  assert.deepEqual(ids('angel'), ['pro-luis'])
  assert.deepEqual(ids('consultorio 3'), ['pro-sol'])
  assert.deepEqual(ids('odonto'), ['pro-luis'])
  assert.deepEqual(ids('  '), ['pro-ana', 'pro-luis', 'pro-sol'], 'sin texto, todos')
  assert.deepEqual(ids('nadie asi'), [])
})

// --- El paciente que ya tiene cita hoy ---

test('las citas de hoy del paciente se encuentran por documento exacto, escrito con o sin puntos', () => {
  const citas = citasDeHoyDelDocumento(horarioDeHoy(), '1067890123')

  assert.deepEqual(citas.map((c) => c.id), ['c1', 'c4'])
  assert.equal(citas[0].profesionalNombre, 'DRA. ANA RUIZ')
  assert.equal(citas[0].moduloNombre, 'Consultorio 1')
  assert.equal(citas[1].profesionalNombre, 'Doctor sin columna')
})

test('un documento parecido o a medio escribir no trae citas de otro paciente', () => {
  assert.deepEqual(citasDeHoyDelDocumento(horarioDeHoy(), '106789'), [])
  assert.deepEqual(citasDeHoyDelDocumento(horarioDeHoy(), '55'), [], 'tres digitos o menos no buscan')
})

test('una cita cancelada no cuenta como cita de hoy', () => {
  assert.deepEqual(citasDeHoyDelDocumento(horarioDeHoy(), '999999'), [])
})

test('el nombre del paciente se completa con el de su cita de hoy, si la tiene', () => {
  const horario = horarioDeHoy()

  assert.equal(nombreConocidoDelPaciente(citasDeHoyDelDocumento(horario, '1067890123')), 'MARIA PEREZ')
  assert.equal(nombreConocidoDelPaciente([]), null)
})

// --- El nombre completado no sobrevive a otra cedula ---
//
// La voz del llamado dice ese nombre en la sala: si la cedula se corrige y ya
// no es la del paciente de la cita, su nombre no puede quedarse, aunque se
// haya retocado.

const { nombreTrasCambiarDocumento } = await import('@/lib/citas/nueva-cita-de-hoy')

const SIN_NOMBRE = { nombre: '', deDocumento: null }
const deMaria = [{ nombrePaciente: 'MARIA PEREZ' }]
const deJose = [{ nombrePaciente: 'JOSE LUNA' }]

test('con la cedula de una cita de hoy, el nombre se completa y se recuerda de que cedula salio', () => {
  assert.deepEqual(nombreTrasCambiarDocumento(SIN_NOMBRE, '1067890123', deMaria), { nombre: 'MARIA PEREZ', deDocumento: '1067890123' })
})

test('el nombre completado y luego retocado se borra si la cedula cambia a una sin cita', () => {
  const retocado = { nombre: 'MARIA PEREZ GOMEZ', deDocumento: '1067890123' }

  assert.deepEqual(nombreTrasCambiarDocumento(retocado, '10678901', []), SIN_NOMBRE)
})

test('el nombre completado y retocado se reemplaza por el de la otra cedula si esa tiene cita', () => {
  const retocado = { nombre: 'MARIA PEREZ GOMEZ', deDocumento: '1067890123' }

  assert.deepEqual(nombreTrasCambiarDocumento(retocado, '2233445566', deJose), { nombre: 'JOSE LUNA', deDocumento: '2233445566' })
})

test('la misma cedula escrita con puntos conserva el nombre retocado', () => {
  const retocado = { nombre: 'MARIA PEREZ GOMEZ', deDocumento: '1067890123' }

  assert.deepEqual(nombreTrasCambiarDocumento(retocado, '1.067.890.123', deMaria), retocado)
})

test('un nombre escrito a mano, sin salir de ninguna cita, no se pisa al escribir la cedula', () => {
  const aMano = { nombre: 'PEDRO RIOS', deDocumento: null }

  assert.deepEqual(nombreTrasCambiarDocumento(aMano, '1067890123', deMaria), aMano)
})

// --- La hora que se propone ---

test('se propone la primera franja libre del medico desde la hora actual', () => {
  const { bloques } = horarioDeHoy()

  assert.deepEqual(proximaFranjaLibre({ bloques, profesionalId: 'pro-ana', desde: '06:30' }), { hora: '07:12', jornada: 'MANANA' }, 'la de la cita cancelada esta libre')
  assert.deepEqual(proximaFranjaLibre({ bloques, profesionalId: 'pro-ana', desde: '07:13' }), { hora: '07:24', jornada: 'MANANA' })
})

test('al de dia completo, pasada la mañana, se le propone la tarde', () => {
  const { bloques } = horarioDeHoy()

  assert.deepEqual(proximaFranjaLibre({ bloques, profesionalId: 'pro-sol', desde: '12:30' }), { hora: '13:12', jornada: 'TARDE' })
})

test('sin franjas libres desde ahora no se propone ninguna hora', () => {
  const { bloques } = horarioDeHoy()

  assert.equal(proximaFranjaLibre({ bloques, profesionalId: 'pro-luis', desde: '11:50' }), null, 'su jornada ya no tiene franjas')
  assert.equal(proximaFranjaLibre({ bloques, profesionalId: 'pro-sol', desde: '13:30' }), null)
})

test('la jornada del selector es la del medico que sigue abierta, o la ultima suya', () => {
  const { bloques } = horarioDeHoy()

  assert.equal(jornadaParaElegirHora({ bloques, profesionalId: 'pro-sol', desde: '10:00' }), 'MANANA')
  assert.equal(jornadaParaElegirHora({ bloques, profesionalId: 'pro-sol', desde: '12:10' }), 'TARDE')
  assert.equal(jornadaParaElegirHora({ bloques, profesionalId: 'pro-luis', desde: '15:00' }), 'MANANA', 'solo atiende en la mañana')
  assert.equal(jornadaParaElegirHora({ bloques, profesionalId: 'pro-nadie', desde: '15:00' }), null)
})

// --- La hora escrita a mano ---

test('una hora de la jornada que el medico no atiende hoy se avisa antes de enviar', () => {
  const { bloques } = horarioDeHoy()
  const aviso = problemaConLaHoraDelMedico('14:00', { bloques, profesionalId: 'pro-luis', doctor: 'DR. LUIS ÁNGEL MORA' })

  assert.match(aviso ?? '', /DR. LUIS ÁNGEL MORA no atiende hoy en la tarde/)
  assert.match(aviso ?? '', /7:00 a\. m\. a 12:00 p\. m\./)
})

test('la hora a mano dentro de la jornada del medico vale; fuera de jornada u ocupada, no', () => {
  const { bloques } = horarioDeHoy()
  const opciones = { bloques, profesionalId: 'pro-ana', doctor: 'DRA. ANA RUIZ' }

  assert.equal(problemaConLaHoraDelMedico('10:05', opciones), null)
  assert.match(problemaConLaHoraDelMedico('07:00', opciones) ?? '', /ya tiene un paciente a las 7:00 a\. m\./)
  assert.match(problemaConLaHoraDelMedico('12:30', opciones) ?? '', /fuera de la jornada/)
  assert.match(problemaConLaHoraDelMedico('', opciones) ?? '', /hora/i)
})

// --- Otra cita el mismo dia ---
//
// El servidor deja dar al mismo paciente otra cita hoy (con otro medico es lo
// normal: medicina general y luego odontologia). Con el MISMO medico se avisa,
// sin bloquear: casi siempre es un error, pero el servidor lo permite.

const { citaConElMismoMedico } = await import('@/lib/citas/nueva-cita-de-hoy')

test('se reconoce cuando el paciente ya tiene cita hoy con el medico elegido', () => {
  const citas = citasDeHoyDelDocumento(horarioDeHoy(), '1067890123')

  assert.equal(citaConElMismoMedico(citas, 'pro-ana')?.id, 'c1')
  assert.equal(citaConElMismoMedico(citas, 'pro-sol'), null)
  assert.equal(citaConElMismoMedico(citas, null), null, 'sin medico elegido no hay nada que avisar')
})

// --- Mañana o tarde, para el medico de las dos jornadas ---
//
// Al tocar una jornada la hora salta a su primera franja libre desde ahora:
// el selector sigue a la hora escrita, asi que sin cambiarla el boton no haria
// nada.

const { primeraFranjaDeLaJornada, jornadasParaElegir, jornadaActiva } = await import('@/lib/citas/nueva-cita-de-hoy')

test('la primera franja libre de la jornada elegida, desde la hora actual', () => {
  const { bloques } = horarioDeHoy()

  assert.equal(primeraFranjaDeLaJornada({ bloques, profesionalId: 'pro-sol', jornada: 'TARDE', desde: '10:00' }), '13:12', 'la de las 13:00 ya tiene paciente')
  assert.equal(primeraFranjaDeLaJornada({ bloques, profesionalId: 'pro-sol', jornada: 'MANANA', desde: '07:05' }), '07:12')
})

test('sin franja libre en la jornada elegida no se propone hora', () => {
  const { bloques } = horarioDeHoy()

  assert.equal(primeraFranjaDeLaJornada({ bloques, profesionalId: 'pro-sol', jornada: 'MANANA', desde: '11:50' }), null)
  assert.equal(primeraFranjaDeLaJornada({ bloques, profesionalId: 'pro-luis', jornada: 'TARDE', desde: '07:00' }), null, 'no atiende en la tarde')
})

test('las jornadas que se pueden elegir son las del medico, con su horario y si ya terminaron', () => {
  const { bloques } = horarioDeHoy()

  assert.deepEqual(jornadasParaElegir({ bloques, profesionalId: 'pro-sol', desde: '12:00' }), [
    { jornada: 'MANANA', desde: '07:00', hasta: '12:00', termino: true },
    { jornada: 'TARDE', desde: '13:00', hasta: '17:00', termino: false },
  ])
  assert.deepEqual(jornadasParaElegir({ bloques, profesionalId: 'pro-sol', desde: '11:59' }).map((j) => j.termino), [false, false])
  assert.deepEqual(jornadasParaElegir({ bloques, profesionalId: 'pro-ana', desde: '08:00' }).map((j) => j.jornada), ['MANANA'])
})

test('la jornada activa sigue a la hora escrita; sin hora de sus jornadas, la elegida', () => {
  const jornadas = jornadasParaElegir({ bloques: horarioDeHoy().bloques, profesionalId: 'pro-sol', desde: '08:00' })

  assert.equal(jornadaActiva({ hora: '14:00', jornadas, elegida: 'MANANA' }), 'TARDE')
  assert.equal(jornadaActiva({ hora: '08:30', jornadas, elegida: 'TARDE' }), 'MANANA')
  assert.equal(jornadaActiva({ hora: '', jornadas, elegida: 'TARDE' }), 'TARDE')
  assert.equal(jornadaActiva({ hora: '12:30', jornadas, elegida: 'TARDE' }), 'TARDE', 'entre jornadas manda la elegida')
})
