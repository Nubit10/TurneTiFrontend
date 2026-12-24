// La cartelera por tarjetas (SPEC-24 T-24.10): de 1 a 15 turnos, en cualquier
// televisor, los nombres se leen enteros y con la misma letra.
import assert from 'node:assert/strict'
import test from 'node:test'

const { anchoDeTextoEn, emDeLaFranja, letraDeFranja, planDeTarjetas, repartirNombre, textoDeFranja, ALTO_DE_RENGLON } = await import('@/lib/turnos/distribucion-tarjetas')
const { anchoEnEm, MINIMO_TEXTO } = await import('@/lib/turnos/legibilidad-pantalla')

/** El hueco de las tarjetas (ya sin su relleno) medido en /pantalla/muestra: turnos en 2/3 del ancho. */
const FABRICA = { pantalla: { ancho: 1920, alto: 1080 }, hueco: { ancho: 1268, alto: 790 } }
// Los demas, calculados en proporcion a ese.
const PANTALLAS = {
  '1920x1080 de fabrica': FABRICA,
  '3840x2160 de fabrica': { pantalla: { ancho: 3840, alto: 2160 }, hueco: { ancho: 2532, alto: 1578 } },
  '1366x768 de fabrica': { pantalla: { ancho: 1366, alto: 768 }, hueco: { ancho: 900, alto: 555 } },
  '1280x720 de fabrica': { pantalla: { ancho: 1280, alto: 720 }, hueco: { ancho: 842, alto: 520 } },
  '1920x1080 solo turnos': { pantalla: { ancho: 1920, alto: 1080 }, hueco: { ancho: 1850, alto: 789 } },
  '1920x1080 mitad y mitad': { pantalla: { ancho: 1920, alto: 1080 }, hueco: { ancho: 910, alto: 789 } },
  '1920x1080 video abajo': { pantalla: { ancho: 1920, alto: 1080 }, hueco: { ancho: 1850, alto: 330 } },
  '1024x768 (4:3)': { pantalla: { ancho: 1024, alto: 768 }, hueco: { ancho: 660, alto: 555 } },
  '1080x1920 (vertical)': { pantalla: { ancho: 1080, alto: 1920 }, hueco: { ancho: 1010, alto: 1610 } },
  '1080x1920 (vertical, con el video al lado)': { pantalla: { ancho: 1080, alto: 1920 }, hueco: { ancho: 680, alto: 1690 } },
}
const LARGOS = ['MARIA DEL CARMEN RODRIGUEZ DE LA OSSA', 'JUAN SEBASTIAN MARTINEZ BUSTAMANTE', 'SOFIA ALEJANDRA CASTAÑEDA VILLADIEGO', 'JHON JAIRO BALLESTEROS CONTRERAS']
const CORTOS = ['JESUS ALVAREZ', 'ANA RUIZ', 'LUIS PEREZ', 'SOFIA MARTINEZ']
const tarjetas = (n, nombres, detalle = '') => Array.from({ length: n }, (_, i) => ({ nombre: nombres[i % nombres.length], lugar: `Consultorio ${i + 1}`, detalle }))
const planCon = (caso, n, nombres = LARGOS, detalle = '') => {
  const lista = tarjetas(n, nombres, detalle)
  return { lista, plan: planDeTarjetas(caso.hueco, lista, lista, caso.pantalla) }
}

for (const [nombre, caso] of Object.entries(PANTALLAS)) {
  test(`${nombre}: de 1 a 15 turnos todos a la vista, sin salirse ni cortar un nombre`, () => {
    for (let n = 1; n <= 15; n += 1) {
      for (const [nombres, detalle] of [[LARGOS, ''], [CORTOS, ''], [LARGOS, 'Medicina general'], [CORTOS, 'Medicina general · DR. CARLOS RAMON DE LEON CASTILLO']]) {
        const { lista, plan } = planCon(caso, n, nombres, detalle)
        const donde = `${n} turnos, «${detalle}»`
        assert.equal(plan.paginas, 1, donde)
        assert.ok(plan.bloques * plan.filasPorBloque >= n, donde)
        assert.ok(plan.filasPorBloque * plan.altoTarjeta + (plan.filasPorBloque - 1) * plan.separacionFilas <= caso.hueco.alto, `${donde}: se sale por abajo`)
        assert.ok(plan.bloques * plan.anchoTarjeta + (plan.bloques - 1) * plan.separacionBloques <= caso.hueco.ancho, `${donde}: se sale por la derecha`)
        const util = anchoDeTextoEn(plan.anchoTarjeta)
        const abajo = plan.detalleEnFranja || !detalle ? 0 : plan.letraDetalle * 1.2
        for (const t of lista) {
          const pintado = repartirNombre(t.nombre, plan)
          assert.equal(pintado.lineas.join(' '), t.nombre)
          for (const linea of pintado.lineas) assert.ok(anchoEnEm(linea) * pintado.letra <= util + 0.5, `${donde}: «${linea}» no cabe`)
          assert.ok(plan.altoFranja + pintado.lineas.length * ALTO_DE_RENGLON * pintado.letra + abajo <= plan.altoTarjeta, `${donde}: el nombre se sale de la tarjeta`)
        }
      }
    }
  })
}

test('el consultorio nunca se corta: sin su numero, el paciente no sabe a donde ir', () => {
  for (const [nombre, caso] of Object.entries(PANTALLAS)) {
    for (let n = 1; n <= 15; n += 1) {
      for (const nombres of [CORTOS, LARGOS]) {
        const lista = tarjetas(n, nombres).map((t, i) => ({ ...t, lugar: i % 4 === 3 ? `Admisiones · Ventanilla ${i + 1}` : `CONSULTA EXTERNA ${i + 1}`, icono: i % 4 === 3 ? null : 'diente' }))
        const plan = planDeTarjetas(caso.hueco, lista, lista, caso.pantalla)
        for (const t of lista) {
          assert.ok(emDeLaFranja(t, false) >= anchoEnEm(t.lugar) + (t.icono ? 1.5 : 0), 'el dibujo tiene su sitio')
          assert.ok(emDeLaFranja(t, false) * plan.letraLugar <= anchoDeTextoEn(plan.anchoTarjeta) + 0.5, `${nombre}, ${n} turnos: «${t.lugar}»`)
        }
      }
    }
  }
})

test('en 1080p, hasta 12 turnos con los nombres mas largos se leen desde el fondo', () => {
  const minima = MINIMO_TEXTO * 1080
  for (let n = 1; n <= 12; n += 1) {
    const { lista, plan } = planCon(FABRICA, n)
    for (const t of lista) assert.ok(repartirNombre(t.nombre, plan).letra >= minima * 1.1, `${n} turnos: ${repartirNombre(t.nombre, plan).letra}`)
    assert.ok(plan.letraLugar >= 22, `${n} turnos: el consultorio a ${plan.letraLugar}`)
  }
})

test('la misma letra para todos: un nombre corto no sale mas grande que uno largo', () => {
  const nombres = ['ANA RUIZ', 'MARIA CAMILA RODRIGUEZ MONTERROSA', 'JESUS ALVAREZ']
  for (let n = 2; n <= 12; n += 1) {
    const { lista, plan } = planCon(FABRICA, n, nombres)
    assert.equal(new Set(lista.map((t) => repartirNombre(t.nombre, plan).letra)).size, 1, `${n} turnos`)
  }
})

test('un nombre larguisimo achica solo su letra', () => {
  const plan = planCon(FABRICA, 12, ['MARIA DEL ROSARIO MONTERROSA BUSTAMANTE DE LA ESPRIELLA', ...CORTOS]).plan
  assert.equal(repartirNombre('ANA RUIZ', plan).letra, plan.letra)
  assert.ok(repartirNombre('MARIA DEL ROSARIO MONTERROSA BUSTAMANTE DE LA ESPRIELLA', plan).letra < plan.letra)
})

test('de fabrica: hasta 5 una columna, desde 6 dos (3 y 3); y no depende de como se llamen', () => {
  for (let n = 1; n <= 15; n += 1) {
    const [largos, cortos] = [LARGOS, CORTOS].map((nombres) => planCon(FABRICA, n, nombres).plan)
    assert.equal(largos.bloques, n <= 5 ? 1 : 2, `${n} turnos`)
    assert.equal(cortos.bloques, largos.bloques)
    assert.equal(cortos.filasPorBloque, Math.ceil(n / largos.bloques))
    assert.equal(cortos.altoTarjeta, largos.altoTarjeta)
    assert.ok(cortos.letra >= largos.letra)
  }
})

test('con 1, 2 o 3 turnos la tarjeta es la misma: al llegar otro, los que estaban no se mueven', () => {
  for (const [nombre, caso] of Object.entries(PANTALLAS)) {
    // Ancha y baja (el video ocupa la mitad de abajo): ahi tres ya van en dos columnas.
    if (caso.hueco.alto < caso.hueco.ancho / 4) continue
    const [uno, dos, tres] = [1, 2, 3].map((n) => planCon(caso, n, ['ANA RUIZ']).plan)
    for (const plan of [dos, tres]) assert.deepEqual({ ...plan, filasPorBloque: 1, porPagina: 1 }, uno, nombre)
    assert.ok(uno.altoTarjeta <= caso.hueco.alto / 3, nombre)
  }
})

test('compacta: de 1 a 10 turnos, mas ancha que alta; y desde 3, sin un hueco grande abajo', () => {
  for (let n = 1; n <= 10; n += 1) {
    const { plan } = planCon(FABRICA, n, CORTOS)
    assert.ok(plan.anchoTarjeta >= plan.altoTarjeta * 3.5, `${n} turnos: ${plan.anchoTarjeta} x ${plan.altoTarjeta}`)
    const usado = plan.filasPorBloque * plan.altoTarjeta + (plan.filasPorBloque - 1) * plan.separacionFilas
    if (n >= 3) assert.ok(usado > FABRICA.hueco.alto * 0.65, `${n} turnos: usa ${usado}`)
  }
})

test('de 1 a 10 turnos, un nombre comun va en una sola linea', () => {
  const comunes = ['RAUL PRUEBA ORTIZ', 'ELENA PRUEBA CASTRO', 'JOSE DAVID HERNANDEZ', 'ANA TORRES']
  for (let n = 1; n <= 10; n += 1) {
    const { lista, plan } = planCon(FABRICA, n, comunes)
    for (const t of lista) assert.equal(repartirNombre(t.nombre, plan).lineas.length, 1, `${n} turnos: «${t.nombre}»`)
  }
})

test('cuantos menos hay, mas grande el nombre: nunca al reves', () => {
  const letra = (n) => planCon(FABRICA, n, CORTOS).plan.letra
  for (let n = 2; n <= 10; n += 1) assert.ok(letra(n) <= letra(n - 1) + 0.01, `${n}: ${letra(n)}`)
  // En pixeles de un 1080p.
  assert.ok(letra(3) >= 85 && letra(5) >= 60 && letra(10) >= 42)
})

test('«NUEVO» solo achica la franja de su tarjeta, y solo si no cabe', () => {
  const { lista, plan } = planCon(FABRICA, 12, LARGOS, 'Medicina general')
  const letra = letraDeFranja(lista[11], plan, true)
  assert.ok(letra <= plan.letraLugar)
  assert.equal(letraDeFranja(lista[11], plan, false), plan.letraLugar)
  assert.ok((anchoEnEm(textoDeFranja(lista[11], plan.detalleEnFranja)) + 3.1) * letra <= anchoDeTextoEn(plan.anchoTarjeta) + 0.5)
})

test('con mas de 15 pagina, sin perder a nadie y con letra que se lee', () => {
  for (const n of [16, 20, 30]) {
    const { plan } = planCon(FABRICA, n)
    assert.ok(plan.paginas * plan.porPagina >= n)
    assert.ok(plan.letra >= MINIMO_TEXTO * 1080 * 0.85, `${n}: ${plan.letra}`)
  }
})

test('un nombre escrito en minusculas se mide como se pinta, en mayusculas: no se corta', () => {
  const enMinusculas = LARGOS.map((nombre) => nombre.toLocaleLowerCase('es'))
  const { plan } = planCon(FABRICA, 14)
  const { plan: igual } = planCon(FABRICA, 14, enMinusculas)
  assert.deepEqual(igual, plan)
  assert.deepEqual(repartirNombre(enMinusculas[0], plan), repartirNombre(LARGOS[0], plan))
})
