import assert from 'node:assert/strict'
import test from 'node:test'

const { conPuntos, cotizar, diasEntre, hoyEnColombia, numeroDe, pesos, sumarMeses, valorDeLosMeses } = await import('@/lib/plataforma/precios')
const { contrasenaNueva } = await import('@/lib/plataforma/contrasena')
const { resumenDeLasSedes } = await import('@/lib/plataforma/mis-sedes')
const { avisoDeMiPlan, cuandoVence, fechaCorta, institucionYSede, situacionDelCliente, ultimoIngreso, usuarioSugerido, vigenciaDeMiPlan } = await import('@/lib/plataforma/textos')

const ESENCIAL = { monthlyPrice: 400000, extraScreenPrice: 50000, extraSitePrice: 200000, adsPrice: 60000 }
const INTEGRADO = { monthlyPrice: 600000, extraScreenPrice: 50000, extraSitePrice: 300000, adsPrice: 0 }
const COBRO = { quarterlyDiscount: 3, semiannualDiscount: 6, annualDiscount: 10 }
const total = (plan, televisores, periodo = 'MONTHLY', mas = {}) => cotizar(plan, { televisores, periodo, publicidad: false, ...mas }, COBRO).total

test('los precios que fijo el dueño', () => {
  assert.equal(total(ESENCIAL, [1]), 400000)
  assert.equal(total(ESENCIAL, [3]), 500000)
  assert.equal(total(INTEGRADO, [1]), 600000)
  assert.equal(total(INTEGRADO, [4]), 750000)
  assert.equal(total(ESENCIAL, [3, 2]), 750000)
  assert.equal(total(ESENCIAL, [3, 2], 'ANNUAL'), 8100000)
  assert.equal(total(ESENCIAL, [1], 'QUARTERLY'), 1164000)
  assert.equal(total(INTEGRADO, [1], 'SEMIANNUAL'), 3384000)
})

test('la publicidad suma solo donde no va incluida, y el precio acordado manda', () => {
  assert.equal(total(ESENCIAL, [1], 'MONTHLY', { publicidad: true }), 460000)
  assert.equal(total(INTEGRADO, [1], 'MONTHLY', { publicidad: true }), 600000)
  const acordado = cotizar(ESENCIAL, { televisores: [1], periodo: 'ANNUAL', publicidad: false, acordado: 350000 }, COBRO)
  assert.deepEqual([acordado.listMonthly, acordado.monthly, acordado.discount, acordado.total], [400000, 350000, 420000, 3780000])
})

test('la plata se escribe y se lee en pesos colombianos', () => {
  assert.equal(pesos(1164000), '$1.164.000')
  assert.equal(conPuntos(null), '')
  assert.equal(numeroDe('$ 1.164.000'), 1164000)
  assert.equal(numeroDe('abc'), null)
})

test('el vencimiento se dice con palabras', () => {
  assert.equal(cuandoVence(0), 'Vence hoy')
  assert.equal(cuandoVence(1), 'Vence mañana')
  assert.equal(cuandoVence(12), 'Vence en 12 días')
  assert.equal(cuandoVence(-1), 'Venció ayer')
  assert.equal(cuandoVence(-10), 'Venció hace 10 días')
  assert.equal(fechaCorta('2027-01-15'), '15 ene 2027')
  const base = { daysLeft: -10, graceEndsOn: '2027-01-05', awaitingFirstPayment: false }
  assert.equal(situacionDelCliente({ ...base, status: 'OVERDUE' }), 'Venció hace 10 días. Todo le funciona hasta el 5 ene 2027.')
  assert.equal(situacionDelCliente({ ...base, status: 'EXPIRING', daysLeft: 0, awaitingFirstPayment: true }), 'Falta registrar su primer pago.')
})

test('el administrador solo ve aviso cuando tiene que hacer algo', () => {
  const plan = { daysLeft: 5, expiresOn: '2027-01-15', graceEndsOn: '2027-01-30' }
  assert.equal(avisoDeMiPlan({ ...plan, status: 'ACTIVE' }), null)
  assert.equal(avisoDeMiPlan({ ...plan, status: 'NO_PLAN' }), null)
  assert.equal(avisoDeMiPlan({ ...plan, status: 'EXPIRING' }).titulo, 'Tu plan vence en 5 días')
  assert.match(avisoDeMiPlan({ ...plan, status: 'OVERDUE' }).descripcion, /hasta el 30 ene 2027/)
  assert.match(avisoDeMiPlan({ ...plan, status: 'RESTRICTED' }).descripcion, /seguir llamando/)
})

test('a una institucion recien creada no se le dice que su plan vencio (SPEC-72)', () => {
  const plan = { daysLeft: 0, expiresOn: '2027-01-15', graceEndsOn: '2027-01-30', awaitingFirstPayment: true }
  assert.equal(avisoDeMiPlan({ ...plan, status: 'EXPIRING' }), null)
  assert.equal(avisoDeMiPlan({ ...plan, status: 'OVERDUE' }).titulo, 'Falta registrar tu primer pago')
  assert.match(avisoDeMiPlan({ ...plan, status: 'RESTRICTED' }).descripcion, /seguir llamando/)
  assert.deepEqual(vigenciaDeMiPlan({ ...plan, status: 'EXPIRING' }), { estado: 'Activo', tono: 'green', titulo: 'Falta registrar tu primer pago', detalle: 'Tienes hasta el 30 ene 2027.' })
})

test('«Mi plan» dice hasta cuando esta pagado', () => {
  const plan = { daysLeft: 20, expiresOn: '2027-01-15', graceEndsOn: '2027-01-30', awaitingFirstPayment: false }
  assert.deepEqual(vigenciaDeMiPlan({ ...plan, status: 'ACTIVE' }), { estado: 'Al día', tono: 'green', titulo: 'Pagado hasta el 15 ene 2027', detalle: 'Vence en 20 días.' })
  assert.equal(vigenciaDeMiPlan({ ...plan, status: 'OVERDUE', daysLeft: -2 }).titulo, 'Estuvo pagado hasta el 15 ene 2027')
  assert.equal(vigenciaDeMiPlan({ ...plan, status: 'OVERDUE', daysLeft: -2 }).detalle, 'Todo funciona hasta el 30 ene 2027.')
})

test('la sede solo se dice cuando no se llama igual que la institucion', () => {
  assert.equal(institucionYSede('IPS Salud del Sinú', 'Sede Cereté'), 'IPS Salud del Sinú · Sede Cereté')
  assert.equal(institucionYSede('IPS Vida', 'IPS Vida'), 'IPS Vida')
  assert.equal(institucionYSede(null, 'IPS Vida'), 'IPS Vida')
})

test('el ultimo ingreso cuenta dias de Colombia', () => {
  const ahora = new Date('2027-01-10T04:00:00Z') // 9 de enero, 11 p. m. en Colombia
  assert.equal(ultimoIngreso(null, ahora), 'Sin registro')
  assert.equal(ultimoIngreso('2027-01-09T14:00:00Z', ahora), 'Hoy')
  assert.equal(ultimoIngreso('2027-01-08T14:00:00Z', ahora), 'Ayer')
  assert.equal(ultimoIngreso('2026-12-30T14:00:00Z', ahora), 'Hace 10 días')
})

test('el usuario propuesto sale del nombre y el primer apellido', () => {
  assert.equal(usuarioSugerido('Marta Ruiz'), 'marta.ruiz')
  assert.equal(usuarioSugerido('José Luis Pérez Gómez'), 'jose.perez')
  assert.equal(usuarioSugerido('Ana'), 'ana')
  assert.equal(usuarioSugerido('  '), '')
})

test('los meses que se pagan juntos llevan el descuento de su periodo', () => {
  assert.equal(valorDeLosMeses(400000, 1, COBRO), 400000)
  assert.equal(valorDeLosMeses(400000, 2, COBRO), 800000)
  assert.equal(valorDeLosMeses(400000, 3, COBRO), 1164000)
  assert.equal(valorDeLosMeses(600000, 12, COBRO), 6480000)
})

test('sumar meses no se salta el mes corto, y despues vuelve al dia de siempre', () => {
  assert.equal(sumarMeses('2027-01-31', 1), '2027-02-28')
  assert.equal(sumarMeses('2027-02-28', 1, 31), '2027-03-31')
  assert.equal(sumarMeses('2026-12-15', 12), '2027-12-15')
  assert.equal(diasEntre('2026-12-24', '2027-01-14'), 21)
})

test('hoy es el dia de Colombia, tambien de noche', () => {
  assert.equal(hoyEnColombia(new Date('2026-12-25T04:30:00Z')), '2026-12-24')
  assert.equal(hoyEnColombia(new Date('2026-12-25T05:30:00Z')), '2026-12-25')
  assert.equal(fechaCorta('2026-12-25T04:30:00.000Z'), fechaCorta('2026-12-24'))
})

test('la contraseña generada se puede dictar: sin letras que se confundan', () => {
  const azar = (n) => Uint32Array.from({ length: n }, (_, i) => i * 7)
  assert.match(contrasenaNueva(azar), /^[a-hjkmnp-z2-9]{4}-[a-hjkmnp-z2-9]{4}-[a-hjkmnp-z2-9]{4}$/)
  assert.notEqual(contrasenaNueva(), contrasenaNueva())
})

test('los totales del dueño no cuentan una sede apagada', () => {
  const sede = (name, isActive, waiting, longestWait) => ({ name, isActive, linkedScreens: 2, connectedScreens: 1, today: { waiting, inService: 1, attended: 5, longestWait } })
  const r = resumenDeLasSedes([sede('Montería', true, 3, 12), sede('Cereté', true, 1, 40), sede('Vieja', false, 9, 90)])
  assert.deepEqual([r.activas, r.esperando, r.enAtencion, r.atendidos, r.vinculados, r.conectados], [2, 4, 2, 10, 4, 2])
  assert.deepEqual(r.masLarga, { sede: 'Cereté', minutos: 40 })
  assert.equal(resumenDeLasSedes([sede('Montería', true, 0, null)]).masLarga, null)
})
