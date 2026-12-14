// SPEC-34: el diseño de la pantalla de un televisor (reglas del servidor con
// sus textos, hueco libre, plantillas) y lo que el panel calcula de las salas.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  DISENO_DE_FABRICA,
  MENSAJE_SIN_SECCIONES,
  PLANTILLAS,
  agruparPorPiso,
  aplicarPlantilla,
  areaDeLaCuadricula,
  buscarHueco,
  cambiarVisible,
  coberturaEnPalabras,
  esDePublicidad,
  estadoDelAparato,
  haceCuanto,
  intentarCambio,
  moverEnLista,
  pisosExistentes,
  problemaDelContenido,
  problemasDelDiseno,
  sePuedeEsconder,
  siguienteNombreDeTelevisor,
} = await import('@/lib/pantallas/diseno-del-televisor')

const mensajes = (d) => problemasDelDiseno(d).map((p) => p.mensaje)

test('el diseño de fabrica y las plantillas se pueden guardar', () => {
  assert.deepEqual(mensajes(DISENO_DE_FABRICA), [])
  for (const plantilla of PLANTILLAS) assert.deepEqual(mensajes(plantilla.diseno), [], plantilla.nombre)
})

test('reglas 1-4 con los textos del servidor', () => {
  const sale = { ...DISENO_DE_FABRICA, video: { visible: true, x: 10, y: 0, w: 4, h: 12 } }
  assert.ok(mensajes(sale).includes('La sección "Video" se sale de la pantalla.'))
  const chica = { ...DISENO_DE_FABRICA, video: { visible: true, x: 8, y: 0, w: 1, h: 12 } }
  assert.deepEqual(mensajes(chica), ['La sección "Video" es muy pequeña (mínimo 2 × 2 cuadros).'])
  const turnosChico = { ...DISENO_DE_FABRICA, turnos: { visible: true, x: 0, y: 0, w: 3, h: 12 } }
  assert.deepEqual(mensajes(turnosChico), ['La sección "Turnos" es muy pequeña (mínimo 4 × 4 cuadros).'])
  // SPEC-38: Turnos escondido ya no es error; las tres escondidas si.
  const escondido = { ...DISENO_DE_FABRICA, turnos: { ...DISENO_DE_FABRICA.turnos, visible: false } }
  assert.deepEqual(mensajes(escondido), [])
  const vacio = { ...escondido, video: { ...escondido.video, visible: false } }
  assert.deepEqual(mensajes(vacio), [MENSAJE_SIN_SECCIONES])
  const montadas = { ...DISENO_DE_FABRICA, video: { visible: true, x: 6, y: 0, w: 4, h: 12 } }
  assert.deepEqual(mensajes(montadas), ['Las secciones "Turnos" y "Video" se montan. Muévelas para que no se toquen.'])
  // Las escondidas no cuentan para montarse.
  const escondidaEncima = { ...DISENO_DE_FABRICA, imagenes: { visible: false, x: 0, y: 0, w: 4, h: 4 } }
  assert.deepEqual(mensajes(escondidaEncima), [])
})

test('al arrastrar no deja montar, salir ni achicar de mas', () => {
  const d = DISENO_DE_FABRICA
  assert.equal(intentarCambio(d, 'video', { x: 6, y: 0, w: 4, h: 12 }), d, 'se montaria sobre Turnos')
  assert.equal(intentarCambio(d, 'video', { x: 9, y: 0, w: 4, h: 12 }), d, 'se saldria')
  assert.equal(intentarCambio(d, 'video', { x: 8, y: 0, w: 1, h: 12 }), d, 'muy pequeña')
  const achicado = intentarCambio(d, 'video', { x: 8, y: 0, w: 4, h: 6 })
  assert.deepEqual(achicado.video, { visible: true, x: 8, y: 0, w: 4, h: 6 })
})

test('mostrar una seccion la pone en el primer hueco; sin hueco, null', () => {
  const mostrado = cambiarVisible(DISENO_DE_FABRICA, 'imagenes', true)
  assert.equal(mostrado, null, 'Turnos y Video llenan la pantalla')
  const conHueco = intentarCambio(DISENO_DE_FABRICA, 'video', { x: 8, y: 0, w: 4, h: 6 })
  assert.deepEqual(cambiarVisible(conHueco, 'imagenes', true)?.imagenes, { visible: true, x: 8, y: 6, w: 4, h: 6 })
  const sinTurnosGrande = { ...DISENO_DE_FABRICA, turnos: { visible: true, x: 0, y: 0, w: 12, h: 9 }, video: { visible: false, x: 8, y: 0, w: 4, h: 12 } }
  assert.deepEqual(buscarHueco(sinTurnosGrande, 'video'), { visible: true, x: 0, y: 9, w: 2, h: 2 }, 'si no cabe con su tamaño, el minimo')
  const escondida = cambiarVisible(DISENO_DE_FABRICA, 'video', false)
  assert.deepEqual(escondida?.video, { visible: false, x: 8, y: 0, w: 4, h: 12 }, 'conserva su sitio')
  assert.deepEqual(cambiarVisible(DISENO_DE_FABRICA, 'turnos', false)?.turnos, { visible: false, x: 0, y: 0, w: 8, h: 12 }, 'Turnos ya se esconde')
})

test('SPEC-38: la ultima seccion visible no se esconde', () => {
  const soloTurnos = aplicarPlantilla(DISENO_DE_FABRICA, PLANTILLAS.find((p) => p.id === 'solo-turnos'))
  assert.equal(sePuedeEsconder(soloTurnos, 'turnos'), false)
  assert.equal(cambiarVisible(soloTurnos, 'turnos', false), soloTurnos)
  assert.equal(sePuedeEsconder(DISENO_DE_FABRICA, 'turnos'), true)
})

test('SPEC-38: plantillas de publicidad dejan Turnos escondido en su sitio y no tocan el encabezado', () => {
  const actual = { ...DISENO_DE_FABRICA, turnos: { visible: true, x: 0, y: 0, w: 6, h: 12 }, encabezado: false }
  const soloVideo = aplicarPlantilla(actual, PLANTILLAS.find((p) => p.id === 'solo-video'))
  assert.deepEqual(soloVideo.turnos, { visible: false, x: 0, y: 0, w: 6, h: 12 })
  assert.deepEqual(soloVideo.video, { visible: true, x: 0, y: 0, w: 12, h: 12 })
  assert.equal(soloVideo.imagenes.visible, false)
  assert.equal(soloVideo.encabezado, false)
  assert.equal(esDePublicidad(soloVideo), true)
  const ambos = aplicarPlantilla(actual, PLANTILLAS.find((p) => p.id === 'video-e-imagenes'))
  assert.deepEqual([ambos.video, ambos.imagenes], [{ visible: true, x: 0, y: 0, w: 8, h: 12 }, { visible: true, x: 8, y: 0, w: 4, h: 12 }])
  assert.deepEqual(mensajes(ambos), [])
  assert.deepEqual(PLANTILLAS.filter((p) => p.grupo === 'publicidad').map((p) => p.nombre), ['Solo video', 'Solo imágenes', 'Video + imágenes'])
})

test('plantilla y area de la cuadricula', () => {
  const solo = aplicarPlantilla(DISENO_DE_FABRICA, PLANTILLAS.find((p) => p.id === 'solo-turnos'))
  assert.deepEqual(solo.video, { visible: false, x: 8, y: 0, w: 4, h: 12 })
  assert.deepEqual(areaDeLaCuadricula({ visible: true, x: 8, y: 0, w: 4, h: 12 }), { gridColumn: '9 / span 4', gridRow: '1 / span 12' })
})

test('contenido: segundos de 3 a 120 y sin repetir', () => {
  const base = { videoIds: null, imagenIds: ['a', 'b'], segundosPorImagen: 8, videoSinSonido: true }
  assert.equal(problemaDelContenido(base), null)
  assert.equal(problemaDelContenido({ ...base, segundosPorImagen: 2 }), 'El tiempo de cada imagen va de 3 a 120 segundos.')
  assert.equal(problemaDelContenido({ ...base, videoIds: ['v', 'v'] }), 'Un video aparece dos veces.')
  assert.deepEqual(moverEnLista(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a'])
})

test('salas por piso en el orden de su primera sala, sin piso al final', () => {
  const salas = [
    { id: 'a', piso: 'Piso 2' },
    { id: 'b', piso: null },
    { id: 'c', piso: 'Piso 1' },
    { id: 'd', piso: 'piso 2' },
  ]
  assert.deepEqual(
    agruparPorPiso(salas).map((g) => [g.piso, g.salas.map((s) => s.id)]),
    [['Piso 2', ['a', 'd']], ['Piso 1', ['c']], [null, ['b']]],
  )
  assert.deepEqual(agruparPorPiso([{ id: 'x', piso: null }]).map((g) => g.piso), [null])
  assert.deepEqual(pisosExistentes(salas), ['Piso 2', 'Piso 1'])
})

test('nombre sugerido, estado del aparato y hace cuanto', () => {
  assert.equal(siguienteNombreDeTelevisor(['TV entrada', 'Televisor 3']), 'Televisor 4')
  assert.equal(siguienteNombreDeTelevisor([]), 'Televisor 1')
  assert.equal(estadoDelAparato({ vinculado: true, enLinea: true }), 'en-linea')
  assert.equal(estadoDelAparato({ vinculado: true, enLinea: false }), 'sin-conexion')
  assert.equal(estadoDelAparato({ vinculado: false, enLinea: false }), 'sin-aparato')
  const ahora = Date.parse('2026-12-10T22:00:00.000Z')
  assert.equal(haceCuanto('2026-12-10T21:55:00.000Z', ahora), 'hace 5 min')
  assert.equal(haceCuanto(null, ahora), null)
})

test('lo que muestra en palabras', () => {
  const catalogo = {
    servicios: [{ id: 's1', nombre: 'Consulta externa' }, { id: 's2', nombre: 'Odontología' }],
    programas: [{ id: 'p1', nombre: 'PYM' }, { id: 'p2', nombre: 'HTA' }],
    especialidades: [],
  }
  assert.deepEqual(coberturaEnPalabras(true, [], catalogo), ['Todo'])
  assert.deepEqual(
    coberturaEnPalabras(
      false,
      [
        { servicioId: 's2', todo: true, sinPrograma: false, programaIds: [], especialidadIds: [] },
        { servicioId: 's1', todo: false, sinPrograma: true, programaIds: ['p1', 'p2'], especialidadIds: [] },
      ],
      catalogo,
    ),
    ['Odontología', 'Consulta externa: PYM, HTA y consulta general'],
  )
})
