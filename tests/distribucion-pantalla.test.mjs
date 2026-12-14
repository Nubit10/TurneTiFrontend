// La tabla de la cartelera tiene que ajustarse a CUALQUIER televisor y a
// CUALQUIER juego de columnas que elija el administrador, y leerse desde el
// fondo de la sala.
//
// No se sabe que televisor va a tener el hospital (720p, 1080p, 4K, 4:3,
// vertical) ni que columnas va a pedir. La distribucion (bloques, filas, letra,
// ancho de cada columna) se calcula con el espacio REAL de la tabla:
//
//   - nunca se recorta ni se solapa nada;
//   - la letra se mide contra el LADO CORTO de la pantalla (regla de
//     señaletica: ~2,5 cm de letra por cada 3 m). Minimo: 2,8 %;
//   - si con el minimo no caben, mas bloques; y solo al final, paginas.
import assert from 'node:assert/strict'
import test from 'node:test'

const { planDeCartelera, fuenteDeTitulo, tituloConIcono, ICONO_TITULO_EM, MINIMO_TEXTO, MAXIMO_EN_UNA_PANTALLA, RESERVA_NOMBRE_EM } = await import(
  '@/lib/turnos/distribucion-pantalla'
)
const { CAMPOS, ABREVIATURAS_INICIALES, iconoDelServicioEnConsultorio, textosParaMedir } = await import('@/lib/turnos/columnas-cartelera')
const { conNombresDePantalla } = await import('@/lib/turnos/nombre-consultorio')
const { anchoEnEm } = await import('@/lib/turnos/legibilidad-pantalla')

/**
 * Cada televisor con el espacio que le queda a la tabla, MEDIDO en el
 * navegador con /pantalla/muestra (la ventana menos cabecera, encabezado de la
 * tabla, relleno y pie). `ancha` es la que usa la tabla; `conFoto` quedo de
 * cuando la tabla dejaba ver la foto al lado y ya no se usa.
 */
const PANTALLAS = {
  '1280x720': { pantalla: { ancho: 1280, alto: 720 }, conFoto: { ancho: 979, alto: 533 }, ancha: { ancho: 1228, alto: 533 } },
  '1366x768': { pantalla: { ancho: 1366, alto: 768 }, conFoto: { ancho: 1046, alto: 579 }, ancha: { ancho: 1312, alto: 579 } },
  '1920x1080': { pantalla: { ancho: 1920, alto: 1080 }, conFoto: { ancho: 1469, alto: 736 }, ancha: { ancho: 1842, alto: 779 } },
  '3840x2160': { pantalla: { ancho: 3840, alto: 2160 }, conFoto: { ancho: 2938, alto: 1471 }, ancha: { ancho: 3684, alto: 1558 } },
  '1024x768 (4:3)': { pantalla: { ancho: 1024, alto: 768 }, conFoto: { ancho: 773, alto: 579 }, ancha: { ancho: 970, alto: 579 } },
  '1080x1920 (vertical)': { pantalla: { ancho: 1080, alto: 1920 }, conFoto: { ancho: 1002, alto: 1571 }, ancha: { ancho: 1002, alto: 1571 } },
  '2560x1080 (21:9)': { pantalla: { ancho: 2560, alto: 1080 }, conFoto: { ancho: 1981, alto: 736 }, ancha: { ancho: 2482, alto: 779 } },
  '1680x1050 (16:10)': { pantalla: { ancho: 1680, alto: 1050 }, conFoto: { ancho: 1278, alto: 708 }, ancha: { ancho: 1604, alto: 751 } },
}
const PANORAMICAS = ['1280x720', '1366x768', '1920x1080', '3840x2160']
// 9 a 11: los doctores que el hospital tiene a la vez en cada jornada, mañana o tarde.
const CANTIDADES = [1, 2, 3, 4, 6, 8, 9, 10, 11, 12, 16, 20]

/** Juegos de columnas que el administrador puede armar. */
const JUEGOS = {
  iniciales: ['paciente', 'especialidad', 'consultorio'],
  sinPaciente: ['turno', 'especialidad', 'consultorio'],
  conMedico: ['paciente', 'especialidad', 'consultorio', 'medico'],
  cinco: ['paciente', 'documento', 'especialidad', 'consultorio', 'medico'],
  soloNumeros: ['turno', 'consultorio', 'horaLlamado'],
}

const PACIENTE_LARGO = 'MARIA CAMILA RODRIGUEZ MONTERROSA'

/** Casillas como las del hospital, con los nombres largos de verdad ("CONS 01 - CONSULTA EXTERNA"). */
function casillas(n, { paciente, medico } = {}) {
  return conNombresDePantalla(
    Array.from({ length: n }, (_, i) => {
      const odontologia = i >= Math.ceil(n * 0.8)
      return {
        moduloId: `m${i}`,
        moduloNombre: `CONS ${String(i + 1).padStart(2, '0')} - ${odontologia ? 'ODONTOLOGIA' : 'CONSULTA EXTERNA'}`,
        servicioId: odontologia ? 'o' : 'c',
        servicioNombre: odontologia ? 'Odontologia' : 'Consulta externa',
        codigo: `${odontologia ? 'O' : 'C'}-${String(10 + i).padStart(3, '0')}`,
        profesionalNombre: medico ?? `DR. MEDICO DE PRUEBA NUMERO ${i + 1}`,
        nombrePaciente: paciente ?? `JUAN CARLOS PEREZ GOMEZ ${i + 1}`,
        documentoParcial: '1234',
        horaLlamado: new Date(Date.UTC(2026, 9, 1, 14, i)).toISOString(),
      }
    }),
    'cartelera',
  )
}

/** Las columnas medidas tal como las mide la cartelera (ver `Cartelera.tsx`). */
function aMedir(campos, filas, { abreviaturas = ABREVIATURAS_INICIALES, titulos = {} } = {}) {
  return campos.map((campo) => ({ forma: CAMPOS[campo].forma, titulo: titulos[campo] ?? CAMPOS[campo].titulo, textos: textosParaMedir(campo, filas, abreviaturas) }))
}

const ladoCorto = ({ ancho, alto }) => Math.min(ancho, alto)
/**
 * El espacio de la tabla ENCABEZADO INCLUIDO, que es lo que recibe el plan: las
 * medidas de arriba eran sin el encabezado de entonces (~6,5 % del lado corto).
 */
const conEncabezado = (espacio, pantalla) => ({ ancho: espacio.ancho, alto: espacio.alto + Math.round(0.065 * ladoCorto(pantalla)) })
const espacioDe = (tv) => conEncabezado(tv.ancha, tv.pantalla)
function plan(nombre, n, juego = 'iniciales', opciones = {}) {
  const tv = PANTALLAS[nombre]
  const filas = casillas(n, opciones)
  return planDeCartelera(espacioDe(tv, n), aMedir(JUEGOS[juego] ?? juego, filas, opciones), n, tv.pantalla, opciones.corte)
}

/** Holgura de medio pixel: el navegador redondea. */
const alMenos = (valor, minimo, que) => assert.ok(valor >= minimo - 0.5, `${que}: ${valor.toFixed(1)} < ${minimo.toFixed(1)}`)

/**
 * El minimo legible. Con hasta `MAXIMO_EN_UNA_PANTALLA` filas se admite un piso
 * mas apretado (el 55 % del minimo): verlas todas a la vez en un solo
 * televisor pesa mas que la letra minima de siempre.
 */
// Con mas, la pantalla pagina sin bajar del 85 % del minimo (la letra con la
// que se decide tener dos bloques lado a lado).
const legible = (letra, lado, n) => alMenos(letra, MINIMO_TEXTO * lado * (n <= MAXIMO_EN_UNA_PANTALLA ? 0.55 : 0.85), 'letra')

test('el minimo de legibilidad es el acordado: 2,8 % del lado corto', () => {
  assert.equal(MINIMO_TEXTO, 0.028)
})

// --- Nada se recorta, con ningun juego de columnas ---------------------------------

/**
 * Donde la letra legible es una promesa: con hasta tres columnas, en cualquier
 * televisor; con cuatro o cinco, en los panoramicos. En un 4:3 o un vertical
 * cinco columnas no caben a lo ancho con letra de lejos: ahi la tabla se
 * aprieta (nunca desborda) y Ajustes se lo advierte al administrador.
 */
const prometeLetraLegible = (nombre, campos) => campos.length <= 3 || !/4:3|vertical/.test(nombre)

for (const [nombre, tv] of Object.entries(PANTALLAS)) {
  for (const [juego, campos] of Object.entries(JUEGOS)) {
    test(`${nombre}, columnas ${juego}: todas las filas caben, nada desborda y se lee de lejos`, () => {
      const lado = ladoCorto(tv.pantalla)
      for (const n of CANTIDADES) {
        const espacio = espacioDe(tv, n)
        const p = plan(nombre, n, juego)
        assert.equal(p.reja.length, campos.length, 'una celda por columna')
        assert.ok(p.porPagina * p.paginas >= n, `con ${n}: ninguna fila se pierde`)
        // Con mas de 15 pacientes a la vez y muchas columnas se pagina con la letra que quepa.
        if (prometeLetraLegible(nombre, campos) && (n <= MAXIMO_EN_UNA_PANTALLA || (campos.length <= 3 && !/4:3|vertical/.test(nombre)))) {
          legible(p.letra, lado, n)
        }
        const anchoFila = p.reja.reduce((suma, ancho) => suma + ancho, 0) + (p.reja.length - 1) * p.separacionCeldas + 2 * p.rellenoX
        assert.ok(anchoFila <= p.anchoBloque + 0.5, `con ${n}: la fila no desborda su bloque (${anchoFila} > ${p.anchoBloque})`)
        // Y lo llena: lo que sobra se reparte entre las columnas (solo se pierde el redondeo).
        assert.ok(anchoFila >= p.anchoBloque - p.reja.length - 1, `con ${n}: la fila llena su bloque (${anchoFila} de ${p.anchoBloque})`)
        assert.ok(p.bloques * p.anchoBloque + (p.bloques - 1) * p.separacionBloques <= espacio.ancho + 0.5, 'las columnas caben a lo ancho')
        assert.ok(p.bloques <= p.huecos && p.bloques * p.filasPorBloque >= Math.min(n, p.porPagina), 'los bloques a la vista alcanzan')
        assert.ok(
          p.altoEncabezado + p.filasPorBloque * p.altoFila + (p.filasPorBloque - 1) * p.separacionFilas <= espacio.alto + 0.5,
          'encabezado y filas caben a lo alto',
        )
        // Pedido del hospital: los titulos se leen desde la sala, al menos del tamaño de los datos.
        alMenos(p.fuenteTitulo, p.letra, `con ${n}: titulo al menos del tamaño de la letra de las filas`)
        campos.forEach((campo, i) => {
          if (CAMPOS[campo].forma === 'nombre') alMenos(p.altoFila, 2.2 * p.letra, `con ${n}: alto para dos lineas de nombre`)
          if (CAMPOS[campo].forma === 'cajita') alMenos(p.reja[i], 2.4 * p.letra, `con ${n}: ancho para la cajita de ${campo}`)
        })
      }
    })
  }
}

// --- Un solo televisor: hasta 15 turnos, todos a la vista -------------------------------

for (const nombre of Object.keys(PANTALLAS)) {
  test(`${nombre}: de 1 a 15 pacientes con las columnas de partida, todos en una sola pantalla`, () => {
    // En 4:3 va una sola columna y, desde que el titulo va dentro de cada tarjeta (filas mas altas), caben 12.
    const tope = nombre.includes('4:3') ? 12 : MAXIMO_EN_UNA_PANTALLA
    for (let n = 1; n <= tope; n += 1) {
      assert.equal(plan(nombre, n, 'iniciales', { paciente: PACIENTE_LARGO }).paginas, 1, `con ${n}`)
    }
  })
}

test('con cinco columnas, la jornada normal (hasta 12) sigue en una pantalla en los televisores panoramicos', () => {
  for (const nombre of ['1920x1080', '3840x2160', '1366x768']) {
    for (const n of [4, 8, 10, 12]) assert.equal(plan(nombre, n, 'cinco').paginas, 1, `${nombre} con ${n}`)
  }
})

// --- Con 1 a 5 pacientes la letra no cambia en cada llamado -------------------------

for (const nombre of PANORAMICAS) {
  test(`${nombre}: de 1 a 5 pacientes la letra es la misma (no crece hasta un nombre gigante)`, () => {
    const con5 = plan(nombre, 5).letra
    for (const n of [1, 2, 3, 4]) assert.equal(plan(nombre, n).letra, con5, `con ${n}`)
  })
}

test('en 4K todo mide el doble que en 1080p: la letra sale de la pantalla, no de pixeles fijos', () => {
  for (const n of [1, 4, 12]) {
    assert.ok(plan('3840x2160', n).letra > plan('1920x1080', n).letra * 1.8, `con ${n}`)
  }
})

test('con pocos pacientes la letra nunca es menor que con muchos', () => {
  for (const nombre of Object.keys(PANTALLAS)) assert.ok(plan(nombre, 1).letra >= plan(nombre, 12).letra, nombre)
})

// --- Hasta 7, una columna; con 8 o mas, dos equilibradas -------------------------------
//
// Lo que pidio el dueño (9-dic-2026): hasta 7 en una columna; 8 = 4 + 4,
// 10 = 5 + 5, 12 = 6 + 6; la izquierda lleva la mitad o una mas. Y la letra, calibrada: con menos filas
// por columna, mas grande.

const REPARTO = { 1: [1], 5: [5], 6: [6], 7: [7], 8: [4, 4], 9: [5, 4], 10: [5, 5], 11: [6, 5], 12: [6, 6], 13: [7, 6], 14: [7, 7], 15: [8, 7], 16: [8, 8] }

for (const nombre of ['1920x1080', '1366x768', '1280x720', '3840x2160', '2560x1080 (21:9)', '1680x1050 (16:10)']) {
  test(`${nombre}: con el corte en 7, hasta 7 una columna; con 8 o mas, dos equilibradas (8 = 4 + 4 ... 14 = 7 + 7)`, () => {
    for (const [n, esperado] of Object.entries(REPARTO)) {
      const p = plan(nombre, Number(n), 'iniciales', { corte: 7 })
      assert.equal(p.paginas, 1, `con ${n} todos a la vista`)
      const porColumna = Array.from({ length: p.bloques }, (_, i) => Math.min(p.filasPorBloque, Number(n) - i * p.filasPorBloque))
      assert.deepEqual(porColumna, esperado, `con ${n}`)
    }
  })

  test(`${nombre}: la letra se calibra con las filas de la columna mas larga`, () => {
    const letra = (n) => plan(nombre, n, 'iniciales', { corte: 7 }).letra
    assert.ok(letra(10) >= letra(14), '5 + 5 no es mas chica que 7 + 7')
    assert.ok(letra(8) >= letra(12), '4 + 4 no es mas chica que 6 + 6')
    assert.ok(letra(1) >= letra(5), '1 en una columna no es mas chica que 5')
  })

  test(`${nombre}: la columna unica va centrada y mas angosta que la pantalla; partida, cada una es de medio ancho`, () => {
    const una = plan(nombre, 5)
    const dos = plan(nombre, 9)
    const ancho = PANTALLAS[nombre].ancha.ancho
    assert.ok(una.anchoBloque < ancho * 0.95 && una.anchoBloque > ancho * 0.6, `columna unica de ${una.anchoBloque}`)
    assert.ok(dos.anchoBloque * 2 + dos.separacionBloques <= ancho + 0.5)
  })
}

/**
 * LAS COLUMNAS DEL HOSPITAL, medidas como las mide la cartelera: con el avatar
 * y el icono de cada celda (los de `ADORNO_EM` en `FilaCartelera`) y el titulo
 * "Consultorio" sobre la cajita del numero.
 */
const ADORNOS = { paciente: 2.3, medico: 2.3, especialidad: 3.2 }
const DEL_HOSPITAL = {
  tres: ['paciente', 'consultorio', 'medico'],
  cuatro: ['paciente', 'especialidad', 'consultorio', 'medico'],
}
/** Los medicos de la cuenta de demostracion y unos como los del reporte del hospital (largos, en mayusculas). */
const MEDICOS = {
  demostracion: ['Dr. Arango', 'Dra. Benitez', 'Dr. Cardona', 'Dra. Duarte', 'Dr. Escobar', 'Dra. Franco', 'Dr. Galvis', 'Dra. Henao', 'Dr. Ibarra', 'Dra. Jaramillo', 'Dr. Lozano'],
  hospital: [
    'OLGA MARIA DURANGO FUENTES', 'CARLOS ALBERTO MARTINEZ PEREZ', 'ANA LUCIA MONTERROSA DIAZ', 'JOSE GREGORIO HERNANDEZ RUIZ',
    'MARIA JOSE PALENCIA SUAREZ', 'LUIS FERNANDO GOMEZ ARRIETA', 'DIANA PATRICIA OSORIO VANEGAS', 'RAFAEL ENRIQUE BUELVAS OTERO',
    'KAREN MARGARITA MENDOZA CERA', 'JORGE LUIS PACHECO LUNA', 'SANDRA MILENA VILLAMIL PRADA',
  ],
}
/**
 * Las casillas del DIA (las 11 de la demostracion, llamadas o libres): con
 * ellas se mide la columna Medico, como en `Cartelera.tsx` (`referencia`).
 */
function casillasDelDia(medicos) {
  return casillas(11).map((casilla, i) => ({ ...casilla, profesionalNombre: medicos ? medicos[i % medicos.length] : casilla.profesionalNombre }))
}
function columnasDelHospital(campos, medicos) {
  return aMedir(campos, casillasDelDia(medicos), { titulos: { consultorio: 'Consultorio' } }).map((c, i) => ({
    ...c,
    reservaEm: CAMPOS[campos[i]].reservaEm,
    minimoEm: CAMPOS[campos[i]].minimoEm,
    adornoEm: ADORNOS[campos[i]],
  }))
}

function planDelHospital(campos, n, pantalla, espacio, { medicos } = {}) {
  return planDeCartelera(espacio, columnasDelHospital(campos, medicos), n, pantalla)
}

/** Donde empieza y termina cada titulo del encabezado, en pixeles desde el borde de la primera celda. */
function cajasDeTitulo(p) {
  let x = 0
  return p.reja.map((ancho, i) => {
    const inicio = x + p.titulos[i].desde
    x += ancho + p.separacionCeldas
    return { inicio, fin: inicio + p.titulos[i].ancho }
  })
}
/** Lo que ocupa un titulo, con su icono si lleva, en em de su letra. */
const anchoDeTitulo = (campo, titulo) => anchoEnEm(titulo) + (tituloConIcono(CAMPOS[campo].forma) ? ICONO_TITULO_EM : 0)
/** En pantalla completa: la ventana menos cabecera, pie y relleno de las tarjetas. */
const COMPLETAS = {
  '1920x1080': { pantalla: { ancho: 1920, alto: 1080 }, espacio: { ancho: 1844, alto: 800 } },
  '1366x768': { pantalla: { ancho: 1366, alto: 768 }, espacio: { ancho: 1312, alto: 569 } },
  '1280x720': { pantalla: { ancho: 1280, alto: 720 }, espacio: { ancho: 1228, alto: 533 } },
}

// El caso reportado: en un 1920x1080 en pantalla completa, 10 pacientes salian
// en UNA columna; en una ventana mas baja, si se partia.
for (const [nombre, { pantalla, espacio }] of Object.entries(COMPLETAS)) {
  for (const [juego, campos] of Object.entries(DEL_HOSPITAL)) {
    // El corte depende del espacio (SPEC-35 T-35.12): gana la tabla de letra mas grande, con ventaja
    // para una sola columna. Nunca se parte con 5 o menos, y con 12 o mas ya no cabe en una.
    test(`${nombre} en pantalla completa, columnas ${juego} del hospital: una o dos columnas, la de letra mas grande`, () => {
      for (const n of [1, 5]) assert.equal(planDelHospital(campos, n, pantalla, espacio).bloques, 1, `con ${n}`)
      for (const n of [12, 14]) assert.equal(planDelHospital(campos, n, pantalla, espacio).bloques, 2, `con ${n}`)
      for (const n of [6, 7, 8, 9, 10, 11]) {
        const elegido = planDelHospital(campos, n, pantalla, espacio)
        const una = planDeCartelera(espacio, columnasDelHospital(campos), n, pantalla, Infinity)
        const dos = planDeCartelera(espacio, columnasDelHospital(campos), n, pantalla, 0)
        const mejor = Math.max(una.letra, dos.paginas <= una.paginas ? dos.letra : 0)
        if (n >= 10 && dos.bloques === 2) assert.equal(elegido.bloques, 2, `con ${n}, dos columnas`)
        else assert.ok(elegido.letra >= mejor / 1.2 - 0.01, `con ${n}: ${elegido.letra.toFixed(1)} frente a ${mejor.toFixed(1)}`)
      }
    })

    // Pedido del hospital ("muy importante"): Paciente, Consultorio y Medico del
    // MISMO tamaño. Antes "Consultorio" se achicaba para caber sobre su cajita.
    test(`${nombre}, columnas ${juego} del hospital: todos los titulos enteros, del mismo tamaño y con aire entre ellos`, () => {
      for (const medicos of [MEDICOS.demostracion, MEDICOS.hospital]) {
        for (const n of [5, 6, 11]) {
          const p = planDelHospital(campos, n, pantalla, espacio, { medicos })
          const cajas = cajasDeTitulo(p)
          const anchoUtil = p.anchoBloque - 2 * p.rellenoX
          alMenos(p.fuenteTitulo, Math.min(1.15 * p.letra, 0.05 * ladoCorto(pantalla)) - 1, `con ${n}: titulo un poco mas grande que la letra`)
          campos.forEach((campo, i) => {
            const titulo = campo === 'consultorio' ? 'Consultorio' : CAMPOS[campo].titulo
            alMenos(p.titulos[i].ancho, anchoDeTitulo(campo, titulo) * p.fuenteTitulo, `con ${n}: "${titulo}" entero con la letra de todos`)
            alMenos(cajas[i].inicio, 0, `con ${n}: "${titulo}" no se sale por la izquierda`)
            assert.ok(cajas[i].fin <= anchoUtil + 0.5, `con ${n}: "${titulo}" no se sale por la derecha`)
            if (i > 0) alMenos(cajas[i].inicio - cajas[i - 1].fin, p.fuenteTitulo, `con ${n}: aire de 1 em antes de "${titulo}"`)
          })
        }
      }
    })
  }
}

// --- La letra de los nombres -------------------------------------------------------------
//
// El caso reportado: en 1920x1080 con 11 pacientes (6 + 5) los nombres salian a
// ~23 px y sobraba alto; la letra la limitaba el ANCHO de cada mitad.

test('1920x1080 con las columnas del hospital y los medicos de la demostracion: nombres de al menos 28 px partida y 41 px en una columna', () => {
  const { pantalla, espacio } = COMPLETAS['1920x1080']
  for (const n of [6, 11]) alMenos(planDelHospital(DEL_HOSPITAL.tres, n, pantalla, espacio, { medicos: MEDICOS.demostracion }).fuentes[0], 28, `con ${n}`)
  alMenos(planDelHospital(DEL_HOSPITAL.tres, 5, pantalla, espacio, { medicos: MEDICOS.demostracion }).fuentes[0], 41, 'con 5')
})

test('1920x1080 con medicos de nombre largo (como los del reporte): los nombres de los pacientes tambien crecen', () => {
  const { pantalla, espacio } = COMPLETAS['1920x1080']
  for (const n of [6, 11]) alMenos(planDelHospital(DEL_HOSPITAL.tres, n, pantalla, espacio, { medicos: MEDICOS.hospital }).fuentes[0], 25.5, `con ${n}`)
})

// Los medicos del dia se conocen desde la mañana (las casillas libres traen su
// nombre) y no cambian con cada llamado: su columna se mide con ellos, no con
// un hueco fijo que en la demostracion quedaba medio vacio.
test('la columna Medico se mide con los medicos del dia, sin bajar de un minimo ni pasar de su reserva', () => {
  const { pantalla, espacio } = COMPLETAS['1920x1080']
  const con = (medicos) => planDelHospital(DEL_HOSPITAL.tres, 11, pantalla, espacio, { medicos })
  const cortos = con(MEDICOS.demostracion)
  const largos = con(MEDICOS.hospital)
  const larguisimos = con(['DR. ' + NOMBRE_LARGUISIMO])
  const hueco = (p) => p.reja[2] / p.letra
  assert.ok(hueco(cortos) < hueco(largos), 'con medicos de nombre corto, la columna es mas angosta')
  alMenos(hueco(cortos), CAMPOS.medico.minimoEm + ADORNOS.medico, 'sin bajar del minimo')
  assert.ok(hueco(larguisimos) <= CAMPOS.medico.reservaEm + ADORNOS.medico + 0.1, 'un nombre larguisimo no pasa de la reserva: achica solo su letra')
  assert.deepEqual(con(MEDICOS.demostracion), cortos, 'los mismos medicos, la misma tabla')
})

test('una pantalla mas alta con el mismo ancho no impide partir la tabla', () => {
  for (const alto of [860, 1080, 1200]) {
    const p = planDelHospital(DEL_HOSPITAL.tres, 10, { ancho: 1920, alto }, { ancho: 1844, alto: alto - 280 })
    assert.equal(p.bloques, 2, `1920x${alto}`)
  }
})

test('en un televisor vertical no caben dos bloques: uno solo, a todo el ancho', () => {
  const p = plan('1080x1920 (vertical)', 10)
  assert.equal(p.huecos, 1)
  assert.equal(p.bloques, 1)
  assert.equal(p.paginas, 1)
})

// El hueco del codigo y del numero se mide por su FORMA: al pasar de "C-010" a
// "M-010" (una M es mas ancha) la tabla entera podia cambiar a mitad del dia.
test('la tabla no cambia segun que letra o numero traiga el codigo del turno', () => {
  const tv = PANTALLAS['1366x768']
  const con = (codigo) => casillas(12).map((c) => ({ ...c, codigo: codigo(c.codigo) }))
  const base = planDeCartelera(tv.ancha, aMedir(JUEGOS.sinPaciente, con((c) => c)), 12, tv.pantalla)
  for (const codigo of [() => 'M-010', () => 'W-999', (c) => c.replace(/\d+$/, '001')]) {
    assert.deepEqual(planDeCartelera(tv.ancha, aMedir(JUEGOS.sinPaciente, con(codigo)), 12, tv.pantalla), base)
  }
})

test('la tabla no cambia segun como se llame el paciente que acaban de llamar', () => {
  const tv = PANTALLAS['1920x1080']
  const corto = planDeCartelera(tv.ancha, aMedir(JUEGOS.iniciales, casillas(10, { paciente: 'ANA RUIZ' })), 10, tv.pantalla)
  const largo = planDeCartelera(tv.ancha, aMedir(JUEGOS.iniciales, casillas(10, { paciente: PACIENTE_LARGO })), 10, tv.pantalla)
  assert.deepEqual(largo.reja, corto.reja)
  assert.equal(largo.letra, corto.letra)
})

// --- El nombre del paciente, entero y grande --------------------------------------------

// Un nombre completo en mayusculas (dos nombres y dos apellidos) cabe ENTERO en
// sus dos lineas, sin puntos suspensivos, incluso con 15 pacientes en un 1080p.
test('con 15 pacientes en un TV 1080p, un nombre completo en mayusculas no se corta', () => {
  const p = plan('1920x1080', 15, 'iniciales', { paciente: PACIENTE_LARGO })
  const lineaLarga = Math.max(anchoEnEm('MARIA CAMILA'), anchoEnEm('RODRIGUEZ MONTERROSA'))
  assert.ok(lineaLarga <= RESERVA_NOMBRE_EM, 'el hueco reservado alcanza para un nombre asi')
  alMenos(p.reja[0], lineaLarga * p.fuentes[0], 'ancho del nombre en dos lineas')
  assert.equal(p.fuentes[0], p.letra, 'sin achicar su letra')
  assert.equal(p.paginas, 1, 'los 15 a la vista')
})

test('con las especialidades abreviadas, el nombre gana ancho', () => {
  for (const nombre of ['1920x1080', '1366x768']) {
    for (const n of [4, 10, 15]) {
      const abreviado = plan(nombre, n)
      const completo = plan(nombre, n, 'iniciales', { abreviaturas: [] })
      assert.ok(abreviado.letra >= completo.letra, `${nombre} con ${n}: letra`)
      assert.ok(abreviado.reja[0] >= completo.reja[0], `${nombre} con ${n}: ancho del nombre`)
    }
  }
})

test('quitar una columna le deja su ancho a las demas', () => {
  const tres = plan('1920x1080', 10)
  const dos = plan('1920x1080', 10, ['paciente', 'consultorio'])
  assert.ok(dos.reja[0] > tres.reja[0])
})

const NOMBRE_LARGUISIMO = 'MARIA FERNANDA DE LOS ANGELES DEL SOCORRO PEREZ DE LA ESPRIELLA GUTIERREZ'

test('un nombre que no cabe ni en dos lineas achica SOLO su letra, hasta un piso', () => {
  for (const nombre of Object.keys(PANTALLAS)) {
    for (const n of [1, 4, 12]) {
      const normal = plan(nombre, n)
      const largo = plan(nombre, n, 'iniciales', { paciente: NOMBRE_LARGUISIMO })
      assert.equal(largo.letra, normal.letra, 'la letra base no se toca')
      assert.deepEqual(largo.fuentes.slice(1), normal.fuentes.slice(1), 'las otras columnas no se tocan')
      assert.ok(largo.fuentes[0] <= normal.fuentes[0])
      alMenos(largo.fuentes[0], normal.letra * 0.8, `nombre en ${nombre} con ${n}`)
    }
  }
})

// --- El icono del servicio junto al N.º (opcion de Ajustes) -----------------------

// El circulo del icono, en em (`CIRCULO_EM + HUECO_EM` en `FilaCartelera`).
const ICONO_EN_CONSULTORIO_EM = 2.3
/** Las columnas del hospital, con la opcion del icono como la guarda Ajustes. */
function columnasConOpcion(campos, iconoDelServicio) {
  return campos.map((campo) => ({ campo, titulo: CAMPOS[campo].titulo, activa: true, ...(campo === 'consultorio' && iconoDelServicio ? { iconoDelServicio } : {}) }))
}
/** Mide como `Cartelera.tsx`: el circulo junto al N.º solo si la regla lo pone. */
function planConOpcion(campos, n, { pantalla, espacio }, iconoDelServicio) {
  const conIcono = iconoDelServicioEnConsultorio(columnasConOpcion(campos, iconoDelServicio))
  const columnas = aMedir(campos, casillasDelDia(MEDICOS.demostracion)).map((c, i) => ({
    ...c,
    reservaEm: CAMPOS[campos[i]].reservaEm,
    minimoEm: CAMPOS[campos[i]].minimoEm,
    adornoEm: campos[i] === 'consultorio' && conIcono ? ICONO_EN_CONSULTORIO_EM : ADORNOS[campos[i]],
  }))
  return planDeCartelera(espacio, columnas, n, pantalla)
}
/** El plan tal como lo hacia la cartelera antes de la opcion: sin adorno en el consultorio. */
function planDeAntes(campos, n, { pantalla, espacio }) {
  const columnas = aMedir(campos, casillasDelDia(MEDICOS.demostracion)).map((c, i) => ({
    ...c,
    reservaEm: CAMPOS[campos[i]].reservaEm,
    minimoEm: CAMPOS[campos[i]].minimoEm,
    adornoEm: ADORNOS[campos[i]],
  }))
  return planDeCartelera(espacio, columnas, n, pantalla)
}

test('con la opcion apagada, la tabla mide exactamente lo mismo que antes de existir', () => {
  for (const tv of Object.values(COMPLETAS)) {
    for (const campos of Object.values(DEL_HOSPITAL)) {
      for (const n of [3, 5, 6, 11]) assert.deepEqual(planConOpcion(campos, n, tv, false), planDeAntes(campos, n, tv))
    }
  }
})

test('con la opcion encendida y la columna del servicio a la vista, la tabla tampoco cambia', () => {
  for (const tv of Object.values(COMPLETAS)) {
    for (const n of [3, 6, 11]) assert.deepEqual(planConOpcion(DEL_HOSPITAL.cuatro, n, tv, true), planDeAntes(DEL_HOSPITAL.cuatro, n, tv))
  }
})

// Encendida y sin la columna del servicio, la celda del consultorio lleva el
// circulo a la izquierda de la cajita (ver `FilaCartelera`). La columna le
// hace sitio; la cajita no se achica ni se monta sobre el circulo.
test('con el icono junto al N.º, la columna le hace sitio y la cajita conserva su tamaño', () => {
  for (const [nombre, tv] of Object.entries(COMPLETAS)) {
    for (const n of [3, 8, 12]) {
      const antes = planDeAntes(DEL_HOSPITAL.tres, n, tv)
      const ahora = planConOpcion(DEL_HOSPITAL.tres, n, tv, true)
      const cajita = ahora.anchosDeDato[1]
      alMenos(ahora.reja[1], cajita + ICONO_EN_CONSULTORIO_EM * ahora.letra, `${nombre} con ${n}: cabe el circulo y la cajita`)
      assert.ok(Math.abs(cajita / ahora.letra - antes.anchosDeDato[1] / antes.letra) < 0.05, `${nombre} con ${n}: la cajita mide lo mismo en em`)
    }
  }
})

// --- Los titulos ---------------------------------------------------------------------

// Un titulo largo sobre una columna angosta no la ensancha ni se achica: se
// corre sobre el espacio libre de la columna de al lado.
test('un titulo largo sobre la cajita va entero, con la letra de todos, sin pisar al de al lado', () => {
  const tv = PANTALLAS['1920x1080']
  const titulo = 'N.º de consultorio'
  for (const n of [4, 10]) {
    const p = planDeCartelera(espacioDe(tv, n), aMedir(JUEGOS.iniciales, casillas(n), { titulos: { consultorio: titulo } }), n, tv.pantalla)
    const cajas = cajasDeTitulo(p)
    assert.equal(p.fuenteTitulo, fuenteDeTitulo(p.letra, 1080))
    alMenos(p.titulos[2].ancho, anchoEnEm(titulo) * p.fuenteTitulo, `con ${n}: el titulo va entero`)
    alMenos(cajas[2].inicio - cajas[1].fin, p.fuenteTitulo, `con ${n}: con aire hasta el titulo de la izquierda`)
    assert.ok(cajas[2].fin <= p.anchoBloque - 2 * p.rellenoX + 0.5, `con ${n}: sin salirse de la tabla`)
  }
})

test('con cualquier juego de columnas, los titulos no se pisan ni se salen de la tabla', () => {
  for (const nombre of PANORAMICAS) {
    for (const [juego, campos] of Object.entries(JUEGOS)) {
      for (const n of [3, 8, 12]) {
        const p = plan(nombre, n, juego)
        const cajas = cajasDeTitulo(p)
        campos.forEach((campo, i) => {
          alMenos(p.titulos[i].ancho, Math.min(12, anchoDeTitulo(campo, CAMPOS[campo].titulo)) * p.fuenteTitulo, `${nombre} ${juego} con ${n}: ${campo} entero`)
          alMenos(cajas[i].inicio, 0, `${nombre} ${juego} con ${n}: ${campo} dentro por la izquierda`)
          assert.ok(cajas[i].fin <= p.anchoBloque - 2 * p.rellenoX + 0.5, `${nombre} ${juego} con ${n}: ${campo} dentro por la derecha`)
          if (i > 0) alMenos(cajas[i].inicio - cajas[i - 1].fin, p.fuenteTitulo, `${nombre} ${juego} con ${n}: aire antes de ${campo}`)
        })
      }
    }
  }
})

// Uno o dos bloques se decide por cual deja la letra mas grande con una
// jornada alta, y nunca por los pacientes del momento.
test('con cinco columnas y 15 pacientes en 1080p, todos a la vista con letra legible', () => {
  const p = plan('1920x1080', 15, 'cinco', { paciente: PACIENTE_LARGO })
  assert.equal(p.paginas, 1)
  legible(p.letra, 1080, 15)
})

test('si hay uno o dos bloques lo deciden la pantalla y las columnas, no cuantos pacientes hay', () => {
  for (const nombre of Object.keys(PANTALLAS)) {
    for (const juego of Object.keys(JUEGOS)) {
      const huecos = new Set([1, 3, 6, 9, 12, 15, 20].map((n) => plan(nombre, n, juego).huecos))
      assert.equal(huecos.size, 1, `${nombre} ${juego}`)
    }
  }
})

// --- Paginar, solo como ultimo recurso ----------------------------------------------

test('con muchos mas, la cartelera pagina antes que bajar del minimo', () => {
  for (const nombre of ['1366x768', '1280x720']) {
    for (const juego of ['iniciales', 'cinco']) {
      const p = plan(nombre, 40, juego)
      assert.ok(p.paginas > 1, `${nombre} ${juego}`)
      assert.ok(p.porPagina * p.paginas >= 40)
      legible(p.letra, ladoCorto(PANTALLAS[nombre].pantalla), 40)
    }
  }
})

test('sin espacio medido todavia, no revienta y el bloque nunca mide negativo', () => {
  const sinMedir = { ancho: 0, alto: 0 }
  const p = planDeCartelera(sinMedir, aMedir(JUEGOS.iniciales, casillas(12)), 12, sinMedir)
  assert.ok(p.paginas >= 1)
  assert.ok(p.anchoBloque > 0)
})

test('sin columnas (no deberia pasar) tampoco revienta', () => {
  const tv = PANTALLAS['1920x1080']
  assert.ok(planDeCartelera(tv.ancha, [], 5, tv.pantalla).paginas >= 1)
})

// --- Rotacion de paginas que sigue al llamado ----------------------------------

const { decidirPagina } = await import('@/lib/turnos/distribucion-pantalla')
const MS_PAGINA = 10_000
const MS_RETENER = 8_000

test('sin llamados, la pagina cambia cada 10 s', () => {
  let estado = { pagina: 0, cambioEn: MS_PAGINA }
  estado = decidirPagina(estado, { paginas: 3, ahora: 9_999, msPorPagina: MS_PAGINA })
  assert.equal(estado.pagina, 0)
  estado = decidirPagina(estado, { paginas: 3, ahora: 10_000, msPorPagina: MS_PAGINA })
  assert.deepEqual(estado, { pagina: 1, cambioEn: 20_000 })
})

test('un llamado en otra pagina salta a ella en el acto', () => {
  const estado = decidirPagina(
    { pagina: 0, cambioEn: 10_000 },
    { paginas: 3, ahora: 3_000, msPorPagina: MS_PAGINA, llamado: { pagina: 2, retenerMs: MS_RETENER } },
  )
  assert.equal(estado.pagina, 2)
})

test('tras el salto se queda al menos lo que dura el resalte y luego reinicia la cuenta de 10 s', () => {
  const tras = decidirPagina(
    { pagina: 0, cambioEn: 4_000 },
    { paginas: 3, ahora: 3_000, msPorPagina: MS_PAGINA, llamado: { pagina: 2, retenerMs: MS_RETENER } },
  )
  assert.equal(tras.cambioEn, 3_000 + MS_RETENER + MS_PAGINA)
  assert.equal(decidirPagina(tras, { paginas: 3, ahora: 12_000, msPorPagina: MS_PAGINA }).pagina, 2, 'sigue a la vista')
})

test('dos llamados seguidos desde paginas distintas: se ve el ultimo y se retiene desde el', () => {
  const llamado = (pagina) => ({ pagina, retenerMs: MS_RETENER })
  let estado = { pagina: 0, cambioEn: 10_000 }

  estado = decidirPagina(estado, { paginas: 3, ahora: 1_000, msPorPagina: MS_PAGINA, llamado: llamado(2) })
  assert.equal(estado.pagina, 2)
  estado = decidirPagina(estado, { paginas: 3, ahora: 2_000, msPorPagina: MS_PAGINA, llamado: llamado(1) })
  assert.equal(estado.pagina, 1, 'salta a la pagina del segundo llamado')
  assert.equal(estado.cambioEn, 2_000 + MS_RETENER + MS_PAGINA, 'la retencion cuenta desde el segundo')

  const antesDeRotar = decidirPagina(estado, { paginas: 3, ahora: 2_000 + MS_RETENER, msPorPagina: MS_PAGINA })
  assert.equal(antesDeRotar.pagina, 1, 'el segundo llamado sigue a la vista mientras dura su resalte')
})

test('con una sola pagina no hay nada que rotar', () => {
  assert.equal(decidirPagina({ pagina: 3, cambioEn: 0 }, { paginas: 1, ahora: 50_000, msPorPagina: MS_PAGINA }).pagina, 0)
})

// --- SPEC-24: la tarjeta "Turnos en atencion" junto al panel institucional --------

test('SPEC-24: en 1080p caben 12 y 14 turnos a la vista, en dos columnas y sin paginas', () => {
  // El hueco de la tabla medido en /pantalla/muestra con la cabecera delgada y
  // la tarjeta a 2,3 partes contra 1 del panel (sin el relleno de las tarjetas).
  const hueco = { ancho: 1252, alto: 813 }
  const pantalla = { ancho: 1920, alto: 1080 }
  for (const n of [12, 14]) {
    const filas = casillas(n, { paciente: PACIENTE_LARGO })
    const p = planDeCartelera(hueco, aMedir(['paciente', 'especialidad', 'consultorio'], filas), n, pantalla)
    assert.equal(p.paginas, 1, `${n} turnos: ${p.paginas} paginas`)
    assert.equal(p.bloques, 2, `${n} turnos: ${p.bloques} columnas`)
    alMenos(p.letra, 18, `${n} turnos`)
  }
})

// SPEC-35 T-35.12: el corte depende del diseño de la pantalla. Huecos de la tabla
// medidos en la vista previa a 1920x1080, con las columnas de fabrica.
test('el corte entre una y dos columnas depende del diseño de la pantalla', () => {
  const pantalla = { ancho: 1920, alto: 1080 }
  const columnasDe = (casillasDe) => aMedir(JUEGOS.iniciales, casillasDe)
  const bloques = (espacio, n) => planDeCartelera(espacio, columnasDe(casillas(n)), n, pantalla).bloques
  const deFabrica = { ancho: 1204, alto: 814 }
  for (const n of [6, 7, 8, 9]) assert.equal(bloques(deFabrica, n), 1, `de fabrica, ${n} en una columna`)
  for (const n of [10, 12, 14]) assert.equal(bloques(deFabrica, n), 2, `de fabrica, ${n} en dos`)
  const soloTurnos = { ancho: 1840, alto: 814 }
  assert.equal(bloques(soloTurnos, 7), 1, 'solo turnos, 7 en una')
  for (const n of [8, 10, 14]) assert.equal(bloques(soloTurnos, n), 2, `solo turnos, ${n} en dos`)
  const videoAbajo = { ancho: 1840, alto: 500 }
  for (const n of [6, 8, 14]) assert.equal(bloques(videoAbajo, n), 2, `video abajo, ${n} en dos`)
  const mitad = { ancho: 905, alto: 814 }
  for (const n of [8, 11]) assert.equal(bloques(mitad, n), 1, `mitad y mitad, ${n} en una`)
})
