// Lo que ve el operador al terminar de cargar la agenda.
//
// El hospital pidio un solo mensaje claro si todo salio bien, y los errores
// reales si no. Las cifras de catalogo, jornadas y citas no incluidas
// confundian: el backend las sigue calculando, pero no salen aqui.
import assert from 'node:assert/strict'
import test from 'node:test'

const { resultadoDeCarga } = await import('@/lib/citas/resultado-de-carga')

const HOY = '2026-11-02'

function resumen(cambios = {}) {
  return { fechas: ['2026-11-02'], creadas: 290, actualizadas: 0, omitidas: 4, profesionales: 11, errores: [], ...cambios }
}

test('todo bien: un solo mensaje con el dia, los pacientes y los medicos', () => {
  const resultado = resultadoDeCarga(resumen(), HOY)

  assert.equal(resultado.tono, 'exito')
  assert.equal(resultado.titulo, 'Agenda cargada')
  assert.equal(resultado.mensaje, 'Agenda del lunes 2 de noviembre cargada: 294 pacientes con 11 medicos.')
})

test('un dia futuro avisa que se vera en su fecha', () => {
  const { mensaje } = resultadoDeCarga(resumen({ fechas: ['2026-11-09'] }), HOY)

  assert.match(mensaje, /^Agenda del lunes 9 de noviembre cargada/)
  assert.match(mensaje, /se vera ese dia en la agenda/i)
})

test('varios dias se dicen de forma breve, del primero al ultimo', () => {
  const { mensaje } = resultadoDeCarga(resumen({ fechas: ['2026-11-02', '2026-11-03', '2026-11-04'] }), HOY)

  assert.match(mensaje, /^Agenda de 3 dias cargada \(del lunes 2 de noviembre al miércoles 4 de noviembre\)/)
})

test('un año distinto al actual se escribe, para no confundir', () => {
  const { mensaje } = resultadoDeCarga(resumen({ fechas: ['2027-01-04'] }), HOY)

  assert.match(mensaje, /lunes 4 de enero de 2027/)
})

test('singular cuando es uno', () => {
  const { mensaje } = resultadoDeCarga(resumen({ creadas: 1, omitidas: 0, profesionales: 1 }), HOY)

  assert.match(mensaje, /1 paciente con 1 medico\./)
})

test('con filas que no entraron, el titulo dice cuantos problemas hay', () => {
  const errores = [{ fila: 45, paciente: 'JUAN PEREZ', motivo: 'Falta la hora de la cita.' }]

  const resultado = resultadoDeCarga(resumen({ errores }), HOY)

  assert.equal(resultado.tono, 'con-problemas')
  assert.equal(resultado.titulo, 'Agenda cargada con 1 problema')
})

test('si no entro ninguna cita, es un error y no un exito', () => {
  const errores = [{ fila: 1, motivo: 'Falta la hora de la cita.' }]

  const resultado = resultadoDeCarga(resumen({ creadas: 0, omitidas: 0, errores }), HOY)

  assert.equal(resultado.tono, 'nada')
  assert.match(resultado.titulo, /no se cargo/i)
})

test('los dias pasados de la pregunta se escriben como se dicen', async () => {
  const { diasEscritos } = await import('@/lib/citas/resultado-de-carga')

  assert.equal(diasEscritos(['2026-10-27'], HOY), 'martes 27 de octubre')
  assert.equal(diasEscritos(['2026-10-30', '2026-10-31'], HOY), 'viernes 30 de octubre y sábado 31 de octubre')
})

test('el rechazo se escribe con el nombre del paciente cuando se pudo leer', async () => {
  const { lineaDeRechazo } = await import('@/lib/citas/resultado-de-carga')

  assert.equal(
    lineaDeRechazo({ fila: 45, paciente: 'JUAN PEREZ', motivo: 'Falta la hora de la cita.' }),
    'JUAN PEREZ (fila 45): Falta la hora de la cita.',
  )
  assert.equal(lineaDeRechazo({ fila: 3, motivo: 'Falta la fecha de la cita.' }), 'Fila 3: Falta la fecha de la cita.')
})

// ---------------------------------------------------------------------------
// Citas de medicos de consultorio o servicio desactivado
// ---------------------------------------------------------------------------
//
// No son un error: el administrador cerro el consultorio a proposito. Desde
// 2026-11-12 la carga SI las guarda (antes decia "no se cargaron"): quedan
// ocultas y aparecen al activarlo. El operador tiene que saberlo, y de que
// medicos son.

test('las guardadas ocultas por consultorio o servicio inactivo se cuentan aparte, con sus medicos', () => {
  const resultado = resultadoDeCarga(
    resumen({ noAtienden: { citas: 12, medicos: ['DRA PRUEBA UNO', 'DR PRUEBA DOS'] } }),
    HOY,
  )

  assert.equal(resultado.tono, 'exito')
  assert.equal(resultado.mensaje, 'Agenda del lunes 2 de noviembre cargada: 294 pacientes con 11 medicos.')
  assert.equal(
    resultado.omitidasPorInactivos,
    '12 citas se guardaron pero no se ven porque su medico, consultorio o servicio esta desactivado: DRA PRUEBA UNO y DR PRUEBA DOS. Apareceran cuando el administrador lo active.',
  )
})

test('una sola guardada oculta se dice en singular', () => {
  const { omitidasPorInactivos } = resultadoDeCarga(resumen({ noAtienden: { citas: 1, medicos: ['DRA PRUEBA UNO'] } }), HOY)

  assert.equal(
    omitidasPorInactivos,
    '1 cita se guardo pero no se ve porque su medico, consultorio o servicio esta desactivado: DRA PRUEBA UNO. Aparecera cuando el administrador lo active.',
  )
})

test('sin omitidas por inactivo no se dice nada', () => {
  assert.equal(resultadoDeCarga(resumen(), HOY).omitidasPorInactivos, null)
  assert.equal(resultadoDeCarga(resumen({ noAtienden: { citas: 0, medicos: [] } }), HOY).omitidasPorInactivos, null)
})

test('si todo el archivo era de consultorios cerrados, la agenda se cargo: no se dice "no se cargo ninguna"', () => {
  const resultado = resultadoDeCarga(
    resumen({ creadas: 0, omitidas: 0, noAtienden: { citas: 30, medicos: ['DR CERRADO'] } }),
    HOY,
  )

  assert.equal(resultado.tono, 'exito')
  assert.equal(resultado.titulo, 'Agenda cargada')
  assert.equal(resultado.mensaje, 'Agenda del lunes 2 de noviembre cargada.')
  assert.match(resultado.omitidasPorInactivos, /^30 citas se guardaron pero no se ven/)
})

test('el consultorio fijo respetado y el medico no movido se dicen como informacion', () => {
  const { avisosDeConsultorio, tono } = resultadoDeCarga(
    resumen({
      consultorioRespetado: [{ medico: 'DRA UNO', traido: 'CONS 05', fijo: 'CONS 03' }],
      medicosNoMovidos: ['DR DOS'],
    }),
    HOY,
  )

  assert.equal(tono, 'exito')
  assert.deepEqual(avisosDeConsultorio, [
    'Salud Plus trajo a DRA UNO en CONS 05; se dejo en CONS 03 (consultorio fijo).',
    'DR DOS se dejo en su consultorio: Salud Plus lo traia en uno fuera de uso y tiene pacientes en la sala.',
  ])
})

test('sin consultorios respetados no hay avisos de consultorio', () => {
  assert.deepEqual(resultadoDeCarga(resumen(), HOY).avisosDeConsultorio, [])
})
