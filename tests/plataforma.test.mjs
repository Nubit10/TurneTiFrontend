import assert from 'node:assert/strict'
import test from 'node:test'

const { conPuntos, cotizar, diasEntre, hoyEnColombia, numeroDe, pesos, renglonesDeLaCuenta, sumarDias, sumarMeses, valorDeLosMeses } = await import('@/lib/plataforma/precios')
const { contrasenaNueva } = await import('@/lib/plataforma/contrasena')
const { admitePeriodoGratuito, desdeCuandoEsGratis, periodoGratuitoDe, terminaLoGratis } = await import('@/lib/plataforma/periodo-gratuito')
const { resumenDeLasSedes } = await import('@/lib/plataforma/mis-sedes')
const { avisoDeMiPlan, cuandoVence, fechaCorta, institucionYSede, situacionDelCliente, ultimoIngreso, usuarioSugerido, vigenciaDeMiPlan } = await import('@/lib/plataforma/textos')

const ESENCIAL = { monthlyPrice: 400000, extraScreenPrice: 50000, extraSitePrice: 250000, includedScreens: 3, siteIncludedScreens: 2 }
const INTEGRADO = { monthlyPrice: 600000, extraScreenPrice: 50000, extraSitePrice: 300000, includedScreens: 4, siteIncludedScreens: 2 }
const COBRO = { quarterlyDiscount: 3, semiannualDiscount: 6, annualDiscount: 10 }
/** `adicionales`: los de mas de cada sede. */
const total = (plan, adicionales, periodo = 'MONTHLY', mas = {}) => cotizar(plan, { adicionales, periodo, ...mas }, COBRO).total

test('los precios que fijo el dueño', () => {
  assert.equal(total(ESENCIAL, [0]), 400000)
  assert.equal(total(ESENCIAL, [2]), 500000)
  assert.equal(total(INTEGRADO, [0]), 600000)
  assert.equal(total(INTEGRADO, [3]), 750000)
  assert.equal(total(ESENCIAL, [2, 1]), 800000)
  assert.equal(total(ESENCIAL, [2, 1], 'ANNUAL'), 8640000)
  assert.equal(total(ESENCIAL, [0], 'QUARTERLY'), 1164000)
  assert.equal(total(INTEGRADO, [0], 'SEMIANNUAL'), 3384000)
})

test('el precio acordado manda, y ningun plan cobra la publicidad (SPEC-80)', () => {
  assert.equal(cotizar({ ...ESENCIAL, adsPrice: 60000 }, { adicionales: [0], periodo: 'MONTHLY', publicidad: true }, COBRO).total, 400000)
  const acordado = cotizar(ESENCIAL, { adicionales: [0], periodo: 'ANNUAL', acordado: 350000 }, COBRO)
  assert.deepEqual([acordado.listMonthly, acordado.monthly, acordado.discount, acordado.total], [400000, 350000, 420000, 3780000])
})

test('la cuenta explica cada peso, y suma lo mismo que el total', () => {
  const plan = { ...ESENCIAL, name: 'Esencial' }
  const sedes = [{ nombre: 'Principal', adicionales: 0 }, { nombre: 'Sede Norte', adicionales: 1 }]
  const cuenta = renglonesDeLaCuenta(plan, sedes)
  assert.deepEqual(cuenta, [
    { rotulo: 'Plan Esencial, con 3 televisores', valor: 400000 },
    { rotulo: 'Sede Norte, con 2 televisores', valor: 250000 },
    { rotulo: '1 televisor adicional', valor: 50000 },
  ])
  assert.equal(cuenta.reduce((n, r) => n + r.valor, 0), total(ESENCIAL, [0, 1]))
  assert.deepEqual(renglonesDeLaCuenta({ ...INTEGRADO, name: 'Integrado' }, [sedes[0]]), [{ rotulo: 'Plan Integrado, con 4 televisores', valor: 600000 }])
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

test('el periodo gratuito dura 15 dias, un mes o hasta el dia que se elija (SPEC-78)', () => {
  assert.equal(sumarDias('2026-12-26', 15), '2027-01-10')
  assert.equal(terminaLoGratis({ duracion: 'QUINCE', hasta: '' }, '2026-12-26'), '2027-01-10')
  assert.equal(terminaLoGratis({ duracion: 'MES', hasta: '' }, '2027-01-31'), '2027-02-28')
  assert.equal(terminaLoGratis({ duracion: 'OTRA', hasta: '2027-03-05' }, '2026-12-26'), '2027-03-05')
})

test('el periodo gratuito se da, se cambia o se quita solo antes del primer pago', () => {
  const nuevo = { startsOn: '2026-12-26', expiresOn: '2026-12-26', trialEndsOn: null, isTrial: false, awaitingFirstPayment: true }
  const gratis = { ...nuevo, expiresOn: '2027-01-10', trialEndsOn: '2027-01-10', isTrial: true, awaitingFirstPayment: false }
  const pagado = { ...gratis, expiresOn: '2027-02-10', isTrial: false }
  assert.deepEqual([nuevo, gratis, pagado].map(admitePeriodoGratuito), [true, true, false])
  assert.deepEqual([nuevo, gratis, pagado].map((c) => periodoGratuitoDe(c)?.duracion), [undefined, 'QUINCE', undefined])
  assert.equal(periodoGratuitoDe({ ...gratis, trialEndsOn: '2027-01-26' }).duracion, 'MES')
  assert.deepEqual(periodoGratuitoDe({ ...gratis, trialEndsOn: '2027-01-20' }), { duracion: 'OTRA', hasta: '2027-01-20' })
  // A quien lleva dias sin pagar, los gratis le cuentan desde hoy; al que ya los tiene, desde que empezo.
  assert.equal(desdeCuandoEsGratis(nuevo, '2026-12-01', '2026-12-26'), '2026-12-26')
  assert.equal(desdeCuandoEsGratis(nuevo, '2027-01-05', '2026-12-26'), '2027-01-05')
  assert.equal(desdeCuandoEsGratis(gratis, '2026-12-01', '2026-12-26'), '2026-12-01')
})

test('la institucion sabe que esta en su periodo gratuito y cuando termina', () => {
  const plan = { status: 'TRIAL', daysLeft: 12, expiresOn: '2027-01-10', graceEndsOn: '2027-01-25', awaitingFirstPayment: false, isTrial: true }
  assert.deepEqual(avisoDeMiPlan(plan), { titulo: 'Estás en tu periodo gratuito', descripcion: 'Usa todo tu plan sin pagar hasta el 10 ene 2027. Termina en 12 días.', informa: true })
  assert.deepEqual(vigenciaDeMiPlan(plan), { estado: 'Periodo gratuito', tono: 'blue', titulo: 'Gratis hasta el 10 ene 2027', detalle: 'Termina en 12 días.' })
  const alFinal = avisoDeMiPlan({ ...plan, daysLeft: 1 })
  assert.deepEqual([alFinal.titulo, alFinal.informa], ['Tu periodo gratuito termina mañana', undefined])
  const vencido = { ...plan, status: 'OVERDUE', daysLeft: -2 }
  assert.equal(avisoDeMiPlan(vencido).titulo, 'Tu periodo gratuito terminó hace 2 días')
  assert.match(avisoDeMiPlan(vencido).descripcion, /hasta el 25 ene 2027/)
  assert.equal(vigenciaDeMiPlan(vencido).titulo, 'Fue gratis hasta el 10 ene 2027')
  assert.match(avisoDeMiPlan({ ...vencido, status: 'RESTRICTED' }).descripcion, /seguir llamando/)
  assert.equal(avisoDeMiPlan({ ...plan, status: 'SUSPENDED' }), null)
  assert.equal(situacionDelCliente(plan), 'Su periodo gratuito termina en 12 días.')
  assert.equal(situacionDelCliente(vencido), 'Su periodo gratuito terminó hace 2 días. Todo le funciona hasta el 25 ene 2027.')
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
