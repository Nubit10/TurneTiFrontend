// Carga del reporte, recalculo de jornadas y purga contra el Backend (SPEC-15).
// El Backend arma las frases; aqui se fija que se lean sin inventar nada.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  preguntaDeDiaPasado,
  desenlaceDeCarga,
  lineaDeRechazo,
  cuerpoDeCarga,
  periodoDeRecalculo,
  resumenDeRecalculo,
  resumenDePurga,
  rutaDeVistaPrevia,
} = await import('@/lib/citas/carga-del-backend')

test('el 409 de dia pasado trae el mensaje y las fechas', () => {
  const pregunta = preguntaDeDiaPasado({
    requiresConfirmation: 'past-day',
    message: 'El archivo trae días que ya pasaron.',
    dates: ['2026-12-01', '2026-12-02'],
  })
  assert.deepEqual(pregunta, { mensaje: 'El archivo trae días que ya pasaron.', fechas: ['2026-12-01', '2026-12-02'] })
})

test('otro 409 no es la pregunta de dia pasado', () => {
  assert.equal(preguntaDeDiaPasado({ message: 'Ocupado' }), null)
  assert.equal(preguntaDeDiaPasado(null), null)
})

test('el 201 se lee con su tono, aviso oculto, avisos y rechazos', () => {
  const desenlace = desenlaceDeCarga({
    result: {
      title: 'Agenda cargada con 2 problemas',
      message: 'Agenda del martes cargada: 40 pacientes.',
      tone: 'with-problems',
      hiddenNotice: '3 citas no se ven porque su médico está desactivado.',
      notices: ['Se dejó a Ana en su consultorio fijo.'],
    },
    errors: [
      { row: 12, patient: 'JUAN PEREZ', reason: 'Falta la hora.' },
      { row: 30, reason: 'Documento vacío.' },
    ],
  })
  assert.equal(desenlace.tono, 'con-problemas')
  assert.equal(desenlace.titulo, 'Agenda cargada con 2 problemas')
  assert.equal(desenlace.avisoOculto, '3 citas no se ven porque su médico está desactivado.')
  assert.deepEqual(desenlace.avisos, ['Se dejó a Ana en su consultorio fijo.'])
  assert.deepEqual(desenlace.rechazos.map(lineaDeRechazo), ['JUAN PEREZ (fila 12): Falta la hora.', 'Fila 30: Documento vacío.'])
})

test('los tonos success y nothing se traducen', () => {
  const con = (tone) => desenlaceDeCarga({ result: { title: 'T', message: 'M', tone } }).tono
  assert.equal(con('success'), 'exito')
  assert.equal(con('nothing'), 'nada')
  assert.equal(con('raro'), 'con-problemas')
})

test('los errores dentro de result tambien se leen (D-1)', () => {
  const desenlace = desenlaceDeCarga({ result: { title: 'T', message: 'M', tone: 'nothing', errors: [{ row: 2, message: 'Sin fecha.' }] } })
  assert.deepEqual(desenlace.rechazos.map(lineaDeRechazo), ['Fila 2: Sin fecha.'])
})

test('un 201 sin result no se inventa', () => {
  assert.equal(desenlaceDeCarga({}), null)
})

test('el cuerpo de la carga manda file y la confirmacion solo si se pidio', () => {
  const archivo = new Blob(['<xml/>'], { type: 'text/xml' })
  const sin = cuerpoDeCarga(archivo, 'citas.xml', false)
  assert.equal(sin.get('file').name, 'citas.xml')
  assert.equal(sin.get('confirmPastDays'), null)
  assert.equal(cuerpoDeCarga(archivo, 'citas.xml', true).get('confirmPastDays'), 'true')
})

test('recalcular: las dos fechas o ninguna', () => {
  assert.deepEqual(periodoDeRecalculo('', ''), { ok: true, cuerpo: null })
  assert.deepEqual(periodoDeRecalculo('2026-11-01', '2026-11-30'), { ok: true, cuerpo: { from: '2026-11-01', to: '2026-11-30' } })
  assert.equal(periodoDeRecalculo('2026-11-01', '').ok, false)
  assert.equal(periodoDeRecalculo('2026-11-30', '2026-11-01').ok, false)
})

test('los ajustes se escriben "nombre: antes → despues"', () => {
  const resumen = resumenDeRecalculo({
    from: '2026-11-01',
    to: '2026-11-30',
    daysLooked: 30,
    professionalsReviewed: 12,
    adjustments: [
      { id: 'p1', name: 'Ana Ruiz', before: 'MORNING', after: 'FULL_DAY' },
      { id: 'p2', name: 'Luis Gil', before: 'Tarde', after: 'Mañana' },
    ],
  })
  assert.equal(resumen.diasMirados, 30)
  assert.equal(resumen.revisados, 12)
  assert.deepEqual(resumen.ajustes.map((a) => a.linea), ['Ana Ruiz: Mañana → Día completo', 'Luis Gil: Tarde → Mañana'])
})

test('la purga se lee y la vista previa sin fecha la deja al Backend', () => {
  assert.deepEqual(resumenDePurga({ before: '2026-06-08', days: 40, appointments: 900, tickets: 850 }), {
    limite: '2026-06-08',
    dias: 40,
    citas: 900,
    turnos: 850,
  })
  assert.equal(rutaDeVistaPrevia(), '/api/appointments/purge')
  assert.equal(rutaDeVistaPrevia('2026-06-08'), '/api/appointments/purge?before=2026-06-08')
})

test('el 201 trae los medicos sin consultorio para abrir su ficha (SPEC-58)', () => {
  const con = (toConfigure) => desenlaceDeCarga({ result: { title: 'T', message: 'M', tone: 'success' }, toConfigure }).porConfigurar
  assert.deepEqual(con([{ id: 'p1', name: 'ANA RUIZ' }, { name: 'SIN ID' }, null]), [{ id: 'p1', nombre: 'ANA RUIZ' }])
  assert.deepEqual(con(undefined), [])
})

test('el formato va junto con la confirmacion del dia pasado', () => {
  const formato = { name: 'Clinica', columns: { date: 'Dia' }, dateOrder: 'DMY', nameOrder: 'FIRST_NAME_FIRST' }
  const cuerpo = cuerpoDeCarga(new Blob(['x']), 'citas.xlsx', true, formato)
  assert.equal(cuerpo.get('confirmPastDays'), 'true')
  assert.deepEqual(JSON.parse(cuerpo.get('format')), formato)
  assert.equal(cuerpoDeCarga(new Blob(['x']), 'citas.xlsx', false).get('format'), null)
})
