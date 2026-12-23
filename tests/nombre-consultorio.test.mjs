// En el televisor, "CONS 01- CONSULTA EXTERNA" se lee en dos partes: el lugar
// ("CONSULTA EXTERNA") y, aparte y grande, el numero ("1").
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  partesDeConsultorio: partes,
  nombreDeConsultorioEnPantalla: enCuadricula,
  conNombresDePantalla,
  leerLugarYNumero,
  rotuloEnElTelevisor,
  nombreEnPantallaDelFormulario,
  consultorioQueSeConfunde,
  consultoriosSinNumero,
  numerosRepetidos,
} = await import('@/lib/turnos/nombre-consultorio')

test('el lugar es el servicio y el numero va aparte', () => {
  assert.deepEqual(partes('CONS 01- CONSULTA EXTERNA', 'Consulta externa'), { lugar: 'CONSULTA EXTERNA', numero: '1' })
  assert.deepEqual(partes('CONS 01- ODONTOLOGIA', 'Odontologia'), { lugar: 'ODONTOLOGIA', numero: '1' })
  assert.deepEqual(partes('CONS 10 - ODONTOLOGÍA', 'Odontología'), { lugar: 'ODONTOLOGIA', numero: '10' })
})

test('lo que distingue al consultorio, ademas del servicio, se conserva en el lugar', () => {
  assert.deepEqual(partes('CONS 02 - ODONTOLOGIA PYM', 'Odontologia'), { lugar: 'ODONTOLOGIA PYM', numero: '2' })
  assert.deepEqual(partes('CONS 03- PYM', 'Consulta externa'), { lugar: 'CONSULTA EXTERNA PYM', numero: '3' })
})

// El Backend manda el servicio abreviado: la franja decia "C. EXT. CONSULTA EXTERNA 1" (SPEC-24, T-24.11).
test('un servicio abreviado no va en el lugar: queda lo que dice el nombre, o CONSULTORIO', () => {
  assert.deepEqual(partes('CONS 01- CONSULTA EXTERNA', 'C. EXT.'), { lugar: 'CONSULTA EXTERNA', numero: '1' })
  assert.deepEqual(partes('CONS 01- ODONTOLOGIA', 'ODONT.'), { lugar: 'ODONTOLOGIA', numero: '1' })
  assert.deepEqual(partes('CONS 01', 'C. EXT.'), { lugar: 'CONSULTORIO', numero: '1' })
  assert.deepEqual(partes('CONSL 01 _CRONICOS', 'C. EXT.'), { lugar: 'CONSULTORIO', numero: '1' })
  assert.deepEqual(partes('CONS 04', 'Dr. en casa'), { lugar: 'DR. EN CASA', numero: '4' }, 'un punto suelto no es una abreviatura')
})

test('un nombre que no sigue el patron es el lugar, sin numero', () => {
  assert.deepEqual(partes('FISIOTERAPIA', 'Consulta externa'), { lugar: 'FISIOTERAPIA', numero: null })
})

test('en la cuadricula, que ya agrupa por servicio, "CONSULTORIO N"', () => {
  assert.equal(enCuadricula({ nombre: 'CONS 01- CONSULTA EXTERNA', servicio: 'Consulta externa' }), 'CONSULTORIO 1')
  assert.equal(enCuadricula({ nombre: 'CONS 03- PYM', servicio: 'Consulta externa' }), 'CONSULTORIO 3 · PYM')
  assert.equal(enCuadricula({ nombre: 'FISIOTERAPIA', servicio: 'Consulta externa' }), 'FISIOTERAPIA')
})

test('la cartelera recibe lugar y numero en el mismo campo, y los sabe separar', () => {
  const [casilla] = conNombresDePantalla([{ moduloNombre: 'CONS 02 - ODONTOLOGIA PYM', servicioNombre: 'Odontologia' }], 'cartelera')
  assert.deepEqual(leerLugarYNumero(casilla.moduloNombre), { lugar: 'ODONTOLOGIA PYM', numero: '2' })
  assert.deepEqual(leerLugarYNumero('FISIOTERAPIA'), { lugar: 'FISIOTERAPIA', numero: null })
})

test('la franja del televisor: servicio y numero, o el nombre si no hay numero', () => {
  assert.equal(rotuloEnElTelevisor({ nombre: 'CONS 02 - CONSULTA EXTERNA', servicio: 'Consulta externa' }), 'CONSULTA EXTERNA 2')
  assert.equal(rotuloEnElTelevisor({ nombre: 'CONS 02 - CONSULTA EXTERNA', servicio: 'Consulta externa', numero: 7 }), 'CONSULTA EXTERNA 7')
  assert.equal(rotuloEnElTelevisor({ nombre: 'Obstetricia', servicio: 'Consulta externa', numero: null }), 'Obstetricia')
  assert.equal(rotuloEnElTelevisor({ nombre: 'Obstetricia', servicio: 'Consulta externa', numero: 3 }), 'CONSULTA EXTERNA 3')
})

test('el nombre en la pantalla manda sobre el numero', () => {
  const obstetricia = { nombre: 'CONS 05 - OBSTETRICIA', servicio: 'Consulta externa', nombreEnPantalla: 'Obstetricia' }
  assert.equal(rotuloEnElTelevisor(obstetricia), 'Obstetricia')
  assert.equal(rotuloEnElTelevisor({ ...obstetricia, numero: 7 }), 'Obstetricia')
  assert.equal(rotuloEnElTelevisor({ ...obstetricia, numero: 7, nombreEnPantalla: null }), 'CONSULTA EXTERNA OBSTETRICIA 7')
})

test('sin numero segun el servidor, el nombre sale tal cual aunque traiga una cifra', () => {
  const [casilla] = conNombresDePantalla([{ moduloNombre: 'Rayos X 2', servicioNombre: 'Imagenes', moduloNumero: null }], 'cartelera')
  assert.deepEqual(leerLugarYNumero(casilla.moduloNombre), { lugar: 'Rayos X 2', numero: null })
})

test('el campo del nombre en la pantalla: limpia espacios y valida como el Backend', () => {
  assert.deepEqual(nombreEnPantallaDelFormulario('  Rayos   X '), { nombre: 'Rayos X' })
  assert.deepEqual(nombreEnPantallaDelFormulario('   '), { nombre: null })
  assert.deepEqual(nombreEnPantallaDelFormulario('a'.repeat(40)), { nombre: 'a'.repeat(40) })
  assert.deepEqual(nombreEnPantallaDelFormulario('a'.repeat(41)), { error: 'El nombre en la pantalla no puede superar 40 caracteres.' })
  assert.deepEqual(nombreEnPantallaDelFormulario('123'), { error: 'El nombre en la pantalla debe tener al menos una letra.' })
})

test('avisa si el paciente veria dos consultorios iguales', () => {
  const todos = [
    { id: 'a', nombre: 'CONS 05 - OBSTETRICIA', servicioId: 's1', activo: true, nombreEnPantalla: 'Obstetricia' },
    { id: 'b', nombre: 'CONS 02', servicioId: 's1', activo: true },
    { id: 'c', nombre: 'Fisioterapia', servicioId: 's2', activo: true },
    { id: 'd', nombre: 'CONS 09', servicioId: 's1', activo: false },
  ]
  const conQuien = (uno) => consultorioQueSeConfunde({ servicioId: 's1', ...uno }, todos)?.id ?? null
  // El mismo nombre, en cualquier servicio y sin mirar tildes ni mayusculas.
  assert.equal(conQuien({ nombre: 'CONS 08', nombreEnPantalla: 'OBSTETRICIA', servicioId: 's2' }), 'a')
  assert.equal(conQuien({ nombre: 'CONS 08', nombreEnPantalla: 'Fisioterapia' }), 'c')
  // El mismo numero, solo en el mismo servicio y si se ve.
  assert.equal(conQuien({ nombre: 'Sala 2' }), 'b')
  assert.equal(conQuien({ nombre: 'Sala 2', servicioId: 's2' }), null)
  assert.equal(conQuien({ nombre: 'Sala 5' }), null)
  assert.equal(conQuien({ nombre: 'Sala 2', nombreEnPantalla: 'Vacunas' }), null)
  // Ni consigo mismo ni con uno inactivo.
  assert.equal(conQuien({ id: 'a', nombre: 'CONS 05 - OBSTETRICIA', nombreEnPantalla: 'Obstetricia' }), null)
  assert.equal(conQuien({ nombre: 'Sala 9' }), null)
})

test('con nombre en la pantalla no se pide numero ni cuenta como repetido', () => {
  const uno = { nombre: 'Obstetricia', activo: true, servicioId: 's1' }
  assert.equal(consultoriosSinNumero([uno], new Set(['s1'])).length, 1)
  assert.equal(consultoriosSinNumero([{ ...uno, nombreEnPantalla: 'Ginecología' }], new Set(['s1'])).length, 0)
  const cinco = { nombre: 'CONS 05', activo: true, servicioId: 's1' }
  assert.equal(numerosRepetidos([cinco, { ...cinco }]).length, 1)
  assert.equal(numerosRepetidos([cinco, { ...cinco, nombreEnPantalla: 'Obstetricia' }]).length, 0)
})
