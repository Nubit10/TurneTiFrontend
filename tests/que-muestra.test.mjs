// SPEC-74: cada televisor muestra una o varias salas de espera de su piso.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  cabeEnElTelevisor,
  cambiarSala,
  consultoriosDelCatalogo,
  enumerar,
  errorDeLasSalas,
  esLaUnicaDelTelevisor,
  loQueHayEnPalabras,
  loQueMuestraEnPalabras,
  porQueNoSeElimina,
  salaDeEntrada,
  salasDeEntrada,
  salasDelPiso,
  salasDelTelevisor,
  salasSinTelevisor,
} = await import('@/lib/pantallas/que-muestra')

const SALAS = [
  { id: 'r1', nombre: 'Consulta externa', piso: 1, seVeEn: ['Televisor 1'] },
  { id: 'r2', nombre: 'Laboratorio', piso: 1, seVeEn: [] },
  { id: 'r3', nombre: 'Odontología', piso: 2, seVeEn: [] },
]

test('los consultorios, por numero y sin las ventanillas del catalogo', () => {
  const lista = consultoriosDelCatalogo(
    [
      { id: 'c3', nombre: 'CONS 03 - OBSTETRICIA', numero: null, servicioId: null, activo: true },
      { id: 'c1', nombre: 'Consultorio 1', numero: 1, servicioId: 's1', activo: true },
      { id: 'c2', nombre: 'Consultorio 2', numero: 2, servicioId: 's1', activo: false },
      { id: 'p1', nombre: 'Ventanilla 1', numero: 1, servicioId: 's9', activo: true, esVentanilla: true },
      { id: 'p8', nombre: 'Ventanilla 8', numero: 8, servicioId: 's9', activo: true },
    ],
    [
      { id: 's1', nombre: 'Consulta externa' },
      { id: 's9', nombre: 'Admisiones', esAdmisiones: true },
    ],
  )
  assert.deepEqual(lista.map((l) => l.id), ['c1', 'c2', 'c3'])
  assert.equal(lista[2].numero, 3, 'el numero que trae el nombre tambien ordena')
  assert.deepEqual(lista[0], { id: 'c1', nombre: 'Consultorio 1', numero: 1, servicio: 'Consulta externa', activo: true })
})

test('en palabras: lo que hay en una sala y lo que muestra un televisor', () => {
  assert.equal(enumerar(['A', 'B', 'C']), 'A, B y C')
  const sala = { consultorios: [{ nombre: 'Consultorio 1' }], puestos: [{ nombre: 'Ventanilla 1', activo: true }, { nombre: 'Ventanilla 2', activo: false }] }
  assert.equal(loQueHayEnPalabras(sala), 'Consultorio 1 y Ventanilla 1', 'la desactivada no llama')
  assert.equal(loQueHayEnPalabras({ consultorios: [], puestos: [] }), 'Todavía sin consultorios ni ventanillas')
  assert.equal(loQueMuestraEnPalabras(['r2', 'r1'], SALAS), 'Consulta externa y Laboratorio', 'en el orden del piso')
  assert.equal(loQueMuestraEnPalabras([], SALAS), 'Ninguna sala')
})

test('al vincular vienen marcadas las que faltan por mostrar; al crear, la unica que hay', () => {
  assert.deepEqual(salasDeEntrada(salasDelPiso(SALAS, 1)), ['r2'])
  assert.deepEqual(salasDeEntrada([SALAS[0]]), ['r1'], 'con una sola, esa, aunque ya salga en otro')
  assert.equal(salaDeEntrada([SALAS[2]]), 'r3')
  assert.equal(salaDeEntrada(SALAS), null)
  assert.equal(salaDeEntrada([]), null)
})

test('al menos una sala, salvo el de publicidad', () => {
  assert.equal(errorDeLasSalas(['r1'], false), null)
  assert.equal(errorDeLasSalas([], true), null)
  assert.match(errorDeLasSalas([], false), /al menos una sala/)
  assert.match(errorDeLasSalas([], false, false), /Crea una/)
})

test('marcar y quitar solo deja salas del piso, en su orden', () => {
  const delPiso = salasDelPiso(SALAS, 1)
  assert.deepEqual(cambiarSala(['r2'], 'r1', true, delPiso), ['r1', 'r2'])
  assert.deepEqual(cambiarSala(['r1', 'r2', 'r3'], 'r1', false, delPiso), ['r2'], 'la de otro piso no se cuela')
})

test('SPEC-75: el chip va en los televisores que muestran la sala y, si ninguno, arriba', () => {
  const tv = (id, salaIds, mas = {}) => ({ id, nombre: id, piso: 1, salaIds, publicidad: false, ...mas })
  const uno = tv('TV 1', ['r2', 'r1'])
  const anuncios = tv('Anuncios', ['r2'], { publicidad: true })
  const delPiso = salasDelPiso(SALAS, 1)
  assert.deepEqual(salasDelTelevisor(uno, delPiso).map((s) => s.id), ['r1', 'r2'], 'en el orden del piso')
  assert.deepEqual(salasDelTelevisor(anuncios, delPiso), [])
  assert.deepEqual(salasSinTelevisor(delPiso, [tv('TV 1', ['r1']), anuncios]).map((s) => s.id), ['r2'], 'el de publicidad no cuenta')
  assert.equal(cabeEnElTelevisor(SALAS[1], tv('TV 1', ['r1'])), true)
  assert.equal(cabeEnElTelevisor(SALAS[0], tv('TV 1', ['r1'])), false, 'ya la muestra')
  assert.equal(cabeEnElTelevisor(SALAS[2], uno), false, 'de otro piso')
  assert.equal(cabeEnElTelevisor(SALAS[0], anuncios), false, 'sin turnos')
  assert.equal(esLaUnicaDelTelevisor('r1', tv('TV 1', ['r1'])), true)
  assert.equal(esLaUnicaDelTelevisor('r1', uno), false)
})

test('SPEC-75: por que no se puede eliminar una sala', () => {
  const vacia = { id: 'r1', consultorios: [], puestos: [{ nombre: 'Ventanilla 9', activo: false }] }
  const tv = (nombre, salaIds) => ({ id: nombre, nombre, piso: 1, salaIds, publicidad: false })
  assert.equal(porQueNoSeElimina(vacia, [tv('TV 1', ['r1', 'r2'])]), null)
  assert.match(porQueNoSeElimina({ ...vacia, consultorios: [{ nombre: 'Consultorio 1' }] }, []), /pasa sus consultorios y ventanillas/)
  assert.match(porQueNoSeElimina(vacia, [tv('TV 1', ['r1']), tv('TV 2', ['r1'])]), /ponle otra sala a TV 1 y TV 2: solo muestran esta/)
})
