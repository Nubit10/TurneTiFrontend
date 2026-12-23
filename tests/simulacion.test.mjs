// Simulacion de la sala para el usuario de prueba (SPEC-62).
import assert from 'node:assert/strict'
import test from 'node:test'

const { esUsuarioDePrueba } = await import('@/lib/simulacion/usuario-de-prueba')
const { SIN_DATOS, armarSala, consultorioDelNegocio, personaInventada, ventanillaDeAdmision } = await import('@/lib/simulacion/sala')
const { MS_MAXIMOS_POR_PASO, SALA_RECIEN_ABIERTA, avanzar, casillasDeLaSala, enEspera, llamarAUno } = await import('@/lib/simulacion/motor')
const { fraseDelLlamado, ritmoDeLaVoz } = await import('@/lib/simulacion/voz')
const { A_LA_VEZ, AJUSTES_AL_ABRIR, ESCENARIOS, SEGUNDOS, escenarioDe } = await import('@/lib/simulacion/escenarios')
const { AJUSTES_DE_PARTIDA } = await import('@/lib/voz/backend')

const RITMO = { segundosEntreLlamados: 2, llamadosALaVez: 1, segundosEntreLlegadas: 2, repetirAlQueNoLlega: false }
const sala = (consultorios, ventanillas = 0, mas = {}) => armarSala({ consultorios, ventanillas, nombresLargos: false, datos: SIN_DATOS, ...mas })

/** Corre `segundos` en pasos cortos, como el reloj de la pagina. */
function correr(laSala, ritmo, segundos, desde = SALA_RECIEN_ABIERTA) {
  let estado = desde
  const llamaron = []
  for (let ms = 0; ms < segundos * 1000; ms += 200) {
    const paso = avanzar(estado, 200, laSala, ritmo)
    estado = paso.estado
    llamaron.push(...paso.llamaron)
  }
  return { estado, llamaron }
}

test('solo los usuarios de la lista; sin lista, nadie', () => {
  assert.equal(esUsuarioDePrueba('Jesufer2', 'otro, jesufer2 '), true)
  assert.equal(esUsuarioDePrueba('jesufer', 'jesufer2'), false, 'un nombre parecido no basta')
  assert.equal(esUsuarioDePrueba('jesufer2', undefined), false)
  assert.equal(esUsuarioDePrueba('', ','), false, 'una lista con huecos no abre a un usuario vacio')
  assert.equal(esUsuarioDePrueba(undefined, 'jesufer2'), false)
})

test('un llamado cada 2 s: el primero en el acto y un puesto distinto cada vez', () => {
  const cinco = sala(5)
  const { estado, llamaron } = correr(cinco, RITMO, 10)
  assert.deepEqual(llamaron, [...cinco.puestos.map((p) => p.moduloId), cinco.puestos[0].moduloId], 'a los 0, 2, 4, 6, 8 y 10 s')
  assert.equal(estado.llamadas, 6)
  assert.equal(casillasDeLaSala(estado, cinco, 0).filter((c) => c.turnoId).length, 5)
})

test('se llama por orden de llegada y nadie sale dos veces a la vez', () => {
  const doce = sala(12, 2)
  const { estado } = correr(doce, { ...RITMO, llamadosALaVez: 5 }, 40)
  const nombres = casillasDeLaSala(estado, doce, 0).map((c) => c.nombrePaciente)
  assert.equal(new Set(nombres).size, 14)
})

test('sin nadie esperando no se llama a nadie', () => {
  const { estado } = correr(sala(3), { ...RITMO, llamadosALaVez: 3, segundosEntreLlegadas: 30 }, 20)
  assert.equal(enEspera(estado), 0)
  assert.equal(estado.llamadas, estado.llegaron)
  assert.deepEqual(llamarAUno(estado, sala(3), RITMO).llamaron, [])
})

test('una tanda nunca llama dos veces al mismo puesto', () => {
  const { llamaron } = avanzar(SALA_RECIEN_ABIERTA, 0, sala(2), { ...RITMO, llamadosALaVez: 5 })
  assert.equal(llamaron.length, 2)
  assert.equal(new Set(llamaron).size, 2)
})

test('repetir: uno de cada cinco es el ultimo otra vez, con su misma persona', () => {
  const cuatro = sala(4)
  const { estado, llamaron } = correr(cuatro, { ...RITMO, repetirAlQueNoLlega: true }, 8)
  assert.equal(llamaron[4], llamaron[3])
  assert.equal(estado.repetidos, 1)
  const repetida = casillasDeLaSala(estado, cuatro, 0).find((c) => c.moduloId === llamaron[4])
  assert.equal(repetida.vecesLlamado, 2)
  assert.equal(repetida.turnoId, 'simulado-4')
})

test('acelerar el ritmo se nota enseguida y quitar consultorios no rompe nada', () => {
  const lento = correr(sala(6), { ...RITMO, segundosEntreLlamados: 30 }, 1)
  assert.equal(lento.llamaron.length, 1)
  const rapido = correr(sala(6), RITMO, 2.2, lento.estado)
  assert.equal(rapido.llamaron.length, 1, 'no espera los 30 s que faltaban')
  const menos = sala(1)
  const despues = correr(menos, { ...RITMO, repetirAlQueNoLlega: true }, 20, correr(sala(6), RITMO, 7).estado)
  assert.deepEqual([...new Set(despues.llamaron)], [menos.puestos[0].moduloId])
})

test('un equipo que vuelve de estar suspendido no suelta cien llamados', () => {
  const { estado, llamaron } = avanzar(SALA_RECIEN_ABIERTA, 600_000, sala(5), RITMO)
  assert.equal(estado.ms, MS_MAXIMOS_POR_PASO)
  assert.ok(llamaron.length <= 2)
})

test('la hora de cada llamado sirve para ordenar la cartelera, tambien en una tanda', () => {
  const tres = sala(3)
  const { estado } = avanzar(SALA_RECIEN_ABIERTA, 0, tres, { ...RITMO, llamadosALaVez: 3 })
  const horas = casillasDeLaSala(estado, tres, Date.UTC(2026, 11, 23)).map((c) => c.horaLlamado)
  assert.equal(new Set(horas).size, 3)
  assert.equal(horas[0], '2026-12-23T00:00:00.000Z')
})

test('con los datos del negocio: primero los suyos y se completa sin repetir numeros', () => {
  const datos = {
    consultorios: [
      consultorioDelNegocio({ id: 'a', nombre: 'Consultorio 2', numero: 2, activo: true, servicioId: 's' }, 'Pediatría', 'Laura Vega'),
      consultorioDelNegocio({ id: 'b', nombre: 'CONS 09', nombreEnPantalla: 'Obstetricia', activo: true, servicioId: 's' }, 'Pediatría', null),
    ],
    ventanillas: [ventanillaDeAdmision('v', 'Ventanilla 1', 'sala')],
    personas: [{ nombre: 'Julia Arias', documentoParcial: '1234' }],
  }
  const { puestos, personas } = sala(4, 2, { datos })
  assert.deepEqual(puestos.map((p) => p.moduloNombre), ['Consultorio 2', 'Obstetricia', 'Consultorio 1', 'Consultorio 3', 'Ventanilla 1', 'Ventanilla 2'])
  assert.equal(puestos[1].moduloNumero, null, 'con nombre en la pantalla no lleva numero')
  assert.equal(personas[0].nombre, 'Julia Arias')
  assert.ok(personas.length > puestos.length)
  assert.ok(!sala(4, 2, { datos, nombresLargos: true }).personas.some((p) => p.nombre === 'Julia Arias'))
})

test('los nombres inventados no se repiten entre los de una sala', () => {
  for (const largo of [false, true]) {
    assert.equal(new Set(Array.from({ length: 60 }, (_, i) => personaInventada(i, largo).nombre)).size, 60)
  }
})

test('la frase sale como la del Backend', () => {
  const [consultorio] = sala(1).puestos
  const ana = { ...consultorio, nombrePaciente: 'MARIA LOPEZ DIAZ' }
  assert.equal(fraseDelLlamado(AJUSTES_DE_PARTIDA, ana), 'María López, consultorio número 1.')
  assert.equal(fraseDelLlamado({ ...AJUSTES_DE_PARTIDA, piezas: ['consultorio', 'servicio', 'medico'] }, ana), 'Consultorio número 1, Consulta externa, con Ana Ruiz.')
  assert.equal(
    fraseDelLlamado({ ...AJUSTES_DE_PARTIDA, piezas: ['consultorio', 'servicio'], fraseDelConsultorio: 'consultorio {number} de consulta externa' }, ana),
    'Consultorio 1 de consulta externa.',
    'el servicio no se dice dos veces',
  )
  assert.equal(fraseDelLlamado(AJUSTES_DE_PARTIDA, { ...consultorio, nombrePaciente: null }), 'Siguiente paciente, consultorio número 1.')
})

test('una ventanilla de admision dice siempre el nombre y el puesto', () => {
  const [, ventanilla] = sala(1, 1).puestos
  const frase = fraseDelLlamado({ ...AJUSTES_DE_PARTIDA, piezas: ['servicio'] }, { ...ventanilla, nombrePaciente: 'Luis Torres' })
  assert.equal(frase, 'Luis Torres, Ventanilla 1.')
})

test('si se llama mas rapido de lo que habla la voz, dice cada cuanto llamar', () => {
  const con = (segundosEntreLlamados, llamadosALaVez, segundosEntreLlegadas = 2) => ritmoDeLaVoz(3.8, { segundosEntreLlamados, llamadosALaVez, segundosEntreLlegadas })
  assert.deepEqual(con(2, 1), { alcanza: false, cadaCuantosSegundos: 4 })
  assert.deepEqual(con(5, 1), { alcanza: true, cadaCuantosSegundos: 4 })
  assert.deepEqual(con(5, 2), { alcanza: false, cadaCuantosSegundos: 8 })
  assert.equal(con(2, 1, 10).alcanza, true, 'si llega una persona cada 10 s, no hay a quien llamar mas seguido')
})

test('cada escenario usa opciones que los controles ofrecen y se reconoce', () => {
  for (const { id, ajustes } of ESCENARIOS) {
    assert.ok(SEGUNDOS.includes(ajustes.segundosEntreLlamados) && SEGUNDOS.includes(ajustes.segundosEntreLlegadas), id)
    assert.ok(A_LA_VEZ.includes(ajustes.llamadosALaVez), id)
    assert.equal(escenarioDe({ ...ajustes, repetirAlQueNoLlega: true }), id)
  }
  assert.equal(escenarioDe({ ...AJUSTES_AL_ABRIR, consultorios: 7 }), null)
})
