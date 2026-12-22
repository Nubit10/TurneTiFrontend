// LA VOZ DEL LLAMADO: que texto se dice en el televisor, segun Ajustes.
//
// Por defecto: "{nombre}, consultorio número {N}" (en odontologia
// "{nombre}, consultorio número {N}, odontología"), con el nombre
// corto (primer nombre y primer apellido) y en "Nombre Propio". El texto lo
// arma el servidor (el audio sale de Piper), asi que es una funcion pura.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  VOZ_INICIAL,
  textoDelLlamado,
  nombreParaLaVoz,
  normalizarVoz,
  identidadDelLlamado,
  vozNombraAlPaciente,
} = await import('@/lib/turnos/voz-del-llamado')

const casilla = {
  moduloId: 'mod-1',
  moduloNombre: 'CONS 05 - CONSULTA EXTERNA',
  moduloNumero: 5,
  servicioId: 'srv-1',
  servicioNombre: 'CONSULTA EXTERNA',
  turnoId: 't7',
  nombrePaciente: '  JUAN  CARLOS PEREZ   GOMEZ ',
  vecesLlamado: 1,
  horaLlamado: '2026-11-05T13:00:00.000Z',
}

test('por defecto la voz esta activa y dice el nombre y el consultorio, sin "Paciente" delante', () => {
  assert.equal(VOZ_INICIAL.activa, true)
  assert.equal(textoDelLlamado(VOZ_INICIAL, casilla), 'Juan Pérez, consultorio número 5.')
})

test('el nombre corto es primer nombre y primer apellido; el completo va en Nombre Propio sin dobles espacios', () => {
  assert.equal(nombreParaLaVoz('JUAN CARLOS PEREZ GOMEZ', 'corto'), 'Juan Pérez')
  assert.equal(nombreParaLaVoz('ANA PEREZ GOMEZ', 'corto'), 'Ana Pérez')
  assert.equal(nombreParaLaVoz('ANA PEREZ', 'corto'), 'Ana Pérez')
  assert.equal(nombreParaLaVoz('  MARIA  DE LOS ANGELES   RUIZ ', 'completo'), 'María de los Ángeles Ruiz')
})

test('los campos salen en el orden elegido', () => {
  const voz = { ...VOZ_INICIAL, campos: ['medico', 'servicio', 'consultorio'] }
  assert.equal(textoDelLlamado(voz, { ...casilla, profesionalNombre: 'ANA RUIZ' }), 'Con Ana Ruiz, Consulta Externa, consultorio número 5.')
})

test('sin numero de consultorio se usa el nombre corto del lugar', () => {
  const sinNumero = { ...casilla, moduloNombre: 'FISIOTERAPIA', moduloNumero: null }
  assert.equal(textoDelLlamado(VOZ_INICIAL, sinNumero), 'Juan Pérez, Fisioterapia.')
})

test('una ventanilla se anuncia como ventanilla', () => {
  const ventanilla = { ...casilla, esVentanilla: true, moduloNombre: 'VENTANILLA 2', moduloNumero: 2 }
  assert.equal(textoDelLlamado(VOZ_INICIAL, ventanilla), 'Juan Pérez, ventanilla número 2.')
})

test('sin nombre del paciente se dice "Paciente", nunca un codigo', () => {
  const anonima = { ...casilla, nombrePaciente: undefined }
  assert.equal(textoDelLlamado(VOZ_INICIAL, anonima), 'Paciente, consultorio número 5.')
})

test('una configuracion rota o vieja se lee como la de partida, acotada', () => {
  assert.deepEqual(normalizarVoz(null), VOZ_INICIAL)
  assert.deepEqual(normalizarVoz({ activa: 'si' }), VOZ_INICIAL)
  assert.equal(normalizarVoz({ ...VOZ_INICIAL, velocidad: 9 }).velocidad, VOZ_INICIAL.velocidad)
})

test('el nombre solo hace falta si la voz esta activa y lo dice', () => {
  assert.equal(vozNombraAlPaciente(VOZ_INICIAL), true)
  assert.equal(vozNombraAlPaciente({ ...VOZ_INICIAL, activa: false }), false)
  assert.equal(vozNombraAlPaciente({ ...VOZ_INICIAL, campos: ['consultorio'] }), false)
})

test('la identidad del llamado cambia al repetir y no lleva datos del paciente', () => {
  const primera = identidadDelLlamado(casilla)
  const repetida = identidadDelLlamado({ ...casilla, vecesLlamado: 2 })
  assert.notEqual(primera, repetida)
  assert.equal(identidadDelLlamado({ ...casilla }), primera)
  assert.doesNotMatch(primera, /JUAN|PEREZ|Juan/i)
  assert.match(primera, /^[A-Za-z0-9_-]+$/)
})

test('el nombre viaja a la cartelera autenticada sin la columna solo si la voz lo dice', async () => {
  const { datosDelPacienteParaPantalla } = await import('@/lib/turnos/casillas')
  const sinColumna = [{ campo: 'consultorio', titulo: 'N.º', activa: true }]
  const paciente = { nombre: 'Juan Perez' }
  assert.deepEqual(datosDelPacienteParaPantalla(sinColumna, paciente), {})
  assert.deepEqual(datosDelPacienteParaPantalla(sinColumna, paciente, vozNombraAlPaciente(VOZ_INICIAL)), { nombrePaciente: 'Juan Perez' })
})

test('el medico se dice con su nombre y en el orden elegido; sin medico la pieza no sale', () => {
  const voz = { ...VOZ_INICIAL, campos: ['nombre', 'medico', 'consultorio'] }
  const conMedico = { ...casilla, profesionalNombre: 'DRA. LAURA  MARTINEZ' }
  assert.equal(textoDelLlamado(voz, conMedico), 'Juan Pérez, con Dra. Laura Martínez, consultorio número 5.')
  assert.equal(textoDelLlamado(voz, { ...casilla, profesionalNombre: null }), 'Juan Pérez, consultorio número 5.')
})

test('el medico es un campo que Ajustes puede elegir', () => {
  assert.equal(normalizarVoz({ ...VOZ_INICIAL, campos: ['medico'] }).campos[0], 'medico')
})

test('la voz es de mujer por defecto; una configuracion guardada sin genero sigue valiendo y queda en mujer', () => {
  assert.equal(VOZ_INICIAL.genero, 'mujer')
  const { genero: _genero, ...sinGenero } = { ...VOZ_INICIAL, campos: ['consultorio'], velocidad: 1.2 }
  const leida = normalizarVoz(sinGenero)
  assert.equal(leida.genero, 'mujer')
  assert.deepEqual(leida.campos, ['consultorio'])
  assert.equal(leida.velocidad, 1.2)
})

test('el genero elegido en Ajustes se conserva; uno desconocido se lee como la de partida', () => {
  assert.equal(normalizarVoz({ ...VOZ_INICIAL, genero: 'hombre' }).genero, 'hombre')
  assert.equal(normalizarVoz({ ...VOZ_INICIAL, genero: 'robot' }).genero, 'mujer')
})

test('odontologia se reconoce sin importar tildes ni mayusculas; consulta externa no', async () => {
  const { esDeOdontologia } = await import('@/lib/turnos/nombre-consultorio')
  assert.equal(esDeOdontologia('Odontología'), true)
  assert.equal(esDeOdontologia('ODONTOLOGIA PYM'), true)
  assert.equal(esDeOdontologia('CONSULTA EXTERNA'), false)
  assert.equal(esDeOdontologia('CRONICOS'), false)
})

const odontologia = {
  ...casilla,
  moduloNombre: 'CONS 02 - ODONTOLOGIA',
  moduloNumero: 2,
  servicioNombre: 'Odontología',
  nombrePaciente: 'JESUS DIAZ',
}

test('consulta externa no lleva sufijo de servicio', () => {
  assert.equal(textoDelLlamado(VOZ_INICIAL, casilla), 'Juan Pérez, consultorio número 5.')
})

test('PYM y CRONICOS se tratan como consulta externa: sin sufijo', () => {
  const pym = { ...casilla, moduloNombre: 'CONS 03 - PYM', moduloNumero: 3, servicioNombre: 'PYM' }
  assert.equal(textoDelLlamado(VOZ_INICIAL, pym), 'Juan Pérez, consultorio número 3.')
})

test('un consultorio de odontologia dice su numero y el ala: "consultorio número N, odontología"', () => {
  assert.equal(textoDelLlamado(VOZ_INICIAL, odontologia), 'Jesús Díaz, consultorio número 2, odontología.')
  const maria = { ...odontologia, nombrePaciente: 'MARIA LOPEZ' }
  assert.equal(textoDelLlamado(VOZ_INICIAL, maria), 'María López, consultorio número 2, odontología.')
  const pym = { ...odontologia, moduloNombre: 'CONS 02 - ODONTOLOGIA PYM', servicioNombre: 'ODONTOLOGIA PYM' }
  assert.equal(textoDelLlamado(VOZ_INICIAL, pym), 'Jesús Díaz, consultorio número 2, odontología.')
})

test('odontologia se reconoce tambien solo por el servicio, aunque el modulo no lo diga', () => {
  const sinNombreDeAla = { ...odontologia, moduloNombre: 'CONS 02', servicioNombre: 'ODONTOLOGIA' }
  assert.equal(textoDelLlamado(VOZ_INICIAL, sinNombreDeAla), 'Jesús Díaz, consultorio número 2, odontología.')
})

test('sin nombre, odontologia dice "Paciente" y su numero', () => {
  const anonima = { ...odontologia, nombrePaciente: undefined }
  assert.equal(textoDelLlamado(VOZ_INICIAL, anonima), 'Paciente, consultorio número 2, odontología.')
})

test('con el campo servicio activo, odontologia no se dice dos veces', () => {
  const voz = { ...VOZ_INICIAL, campos: ['nombre', 'consultorio', 'servicio'] }
  assert.equal(textoDelLlamado(voz, odontologia), 'Jesús Díaz, consultorio número 2, odontología.')
  const soloServicio = { ...VOZ_INICIAL, campos: ['nombre', 'servicio'] }
  assert.equal(textoDelLlamado(soloServicio, odontologia), 'Jesús Díaz, Odontología.')
})

test('una ventanilla nunca se dice como odontologia, aunque el servicio lo sea', () => {
  const ventanilla = { ...odontologia, esVentanilla: true, moduloNombre: 'VENTANILLA 1', moduloNumero: 1 }
  assert.equal(textoDelLlamado(VOZ_INICIAL, ventanilla), 'Jesús Díaz, ventanilla número 1.')
})

// LA FRASE DEL DESTINO, EDITABLE EN AJUSTES: una para consulta externa y otra
// para odontologia; `{numero}` es el numero del consultorio.

test('por defecto las frases son "consultorio número {numero}" y "consultorio número {numero}, odontología"', () => {
  assert.equal(VOZ_INICIAL.plantillaConsultaExterna, 'consultorio número {numero}')
  assert.equal(VOZ_INICIAL.plantillaOdontologia, 'consultorio número {numero}, odontología')
})

test('una voz guardada antes de las frases sigue valiendo entera y toma las de por defecto', () => {
  const { plantillaConsultaExterna: _ce, plantillaOdontologia: _od, ...vieja } = { ...VOZ_INICIAL, campos: ['medico', 'consultorio'], velocidad: 1.3 }
  const leida = normalizarVoz(vieja)
  assert.deepEqual(leida.campos, ['medico', 'consultorio'])
  assert.equal(leida.velocidad, 1.3)
  assert.equal(leida.plantillaConsultaExterna, VOZ_INICIAL.plantillaConsultaExterna)
  assert.equal(leida.plantillaOdontologia, VOZ_INICIAL.plantillaOdontologia)
})

test('la frase personalizada reemplaza {numero} y se dice tal cual, cada ala con la suya', () => {
  const voz = { ...VOZ_INICIAL, plantillaConsultaExterna: 'puerta {numero} de consulta', plantillaOdontologia: 'odontología, puerta {numero}' }
  assert.equal(textoDelLlamado(voz, casilla), 'Juan Pérez, puerta 5 de consulta.')
  assert.equal(textoDelLlamado(voz, odontologia), 'Jesús Díaz, odontología, puerta 2.')
})

test('una frase sin {numero} se dice sin numero', () => {
  const voz = { ...VOZ_INICIAL, plantillaOdontologia: 'consultorio odontología' }
  assert.equal(textoDelLlamado(voz, odontologia), 'Jesús Díaz, consultorio odontología.')
})

test('una frase vacia o de solo espacios usa la de por defecto', () => {
  const voz = { ...VOZ_INICIAL, plantillaConsultaExterna: '   ', plantillaOdontologia: '' }
  assert.equal(textoDelLlamado(voz, casilla), 'Juan Pérez, consultorio número 5.')
  assert.equal(textoDelLlamado(voz, odontologia), 'Jesús Díaz, consultorio número 2, odontología.')
})

test('la frase se sanea para el TTS: sin saltos de linea, tabulaciones ni caracteres de control', () => {
  const sucia = { ...VOZ_INICIAL, plantillaConsultaExterna: '  consultorio\nnúmero\t{numero}\u0007 ​ ' }
  assert.equal(textoDelLlamado(sucia, casilla), 'Juan Pérez, consultorio número 5.')
  // El servidor la recibe validada por el schema y el televisor tal cual: deben decir lo mismo.
  assert.equal(textoDelLlamado(normalizarVoz(sucia), casilla), textoDelLlamado(sucia, casilla))
})

test('cada frase admite hasta 80 caracteres', async () => {
  const { vozDelLlamadoSchema } = await import('@/lib/turnos/voz-del-llamado')
  assert.equal(vozDelLlamadoSchema.safeParse({ ...VOZ_INICIAL, plantillaOdontologia: 'a'.repeat(80) }).success, true)
  assert.equal(vozDelLlamadoSchema.safeParse({ ...VOZ_INICIAL, plantillaOdontologia: 'a'.repeat(81) }).success, false)
  assert.equal(vozDelLlamadoSchema.safeParse({ ...VOZ_INICIAL, plantillaConsultaExterna: 'a'.repeat(81) }).success, false)
})

test('odontologia sin numero no deja restos de {numero}', () => {
  const sinNumero = { ...odontologia, moduloNombre: 'ODONTOLOGIA', moduloNumero: null }
  assert.equal(textoDelLlamado(VOZ_INICIAL, sinNumero), 'Jesús Díaz, consultorio odontología.')
  const conPalabras = { ...VOZ_INICIAL, plantillaOdontologia: 'sala {numero} de odontología' }
  assert.equal(textoDelLlamado(conPalabras, sinNumero), 'Jesús Díaz, sala de odontología.')
  const alFinal = { ...VOZ_INICIAL, plantillaOdontologia: 'odontología, consultorio número {numero}' }
  assert.equal(textoDelLlamado(alFinal, sinNumero), 'Jesús Díaz, odontología, consultorio.')
  // Si sin el numero no queda nada, se dice el lugar, como cualquier destino sin numero.
  const soloElNumero = { ...VOZ_INICIAL, plantillaOdontologia: '{numero}' }
  assert.equal(textoDelLlamado(soloElNumero, sinNumero), 'Jesús Díaz, Odontologia.')
})

test('consulta externa sin numero y la ventanilla siguen igual aunque cambien las frases', () => {
  const voz = { ...VOZ_INICIAL, plantillaConsultaExterna: 'puerta {numero}', plantillaOdontologia: 'odonto {numero}' }
  const sinNumero = { ...casilla, moduloNombre: 'FISIOTERAPIA', moduloNumero: null }
  assert.equal(textoDelLlamado(voz, sinNumero), 'Juan Pérez, Fisioterapia.')
  const ventanilla = { ...odontologia, esVentanilla: true, moduloNombre: 'VENTANILLA 1', moduloNumero: 1 }
  assert.equal(textoDelLlamado(voz, ventanilla), 'Jesús Díaz, ventanilla número 1.')
})

test('el servicio se calla solo si la frase del destino ya lo dice', () => {
  const conServicio = { ...VOZ_INICIAL, campos: ['nombre', 'consultorio', 'servicio'] }
  const odontoSinAla = { ...conServicio, plantillaOdontologia: 'consultorio {numero}' }
  assert.equal(textoDelLlamado(odontoSinAla, odontologia), 'Jesús Díaz, consultorio 2, Odontología.')
  const externaConServicio = { ...conServicio, plantillaConsultaExterna: 'consultorio {numero}, consulta externa' }
  assert.equal(textoDelLlamado(externaConServicio, casilla), 'Juan Pérez, consultorio 5, consulta externa.')
  const pym = { ...odontologia, moduloNombre: 'CONS 02 - ODONTOLOGIA PYM', servicioNombre: 'ODONTOLOGIA PYM' }
  assert.equal(textoDelLlamado(conServicio, pym), 'Jesús Díaz, consultorio número 2, odontología.')
})

test('el servicio solo se calla si la frase lo dice como palabra completa, no dentro de otra', () => {
  const conServicio = { ...VOZ_INICIAL, campos: ['nombre', 'consultorio', 'servicio'], plantillaConsultaExterna: 'consultorio {numero} de pymes' }
  const pym = { ...casilla, moduloNombre: 'CONS 03 - PYM', moduloNumero: 3, servicioNombre: 'PYM' }
  assert.equal(textoDelLlamado(conServicio, pym), 'Juan Pérez, consultorio 3 de pymes, Pym.')
  const diceElServicio = { ...conServicio, plantillaConsultaExterna: 'consultorio {numero}, pym' }
  assert.equal(textoDelLlamado(diceElServicio, pym), 'Juan Pérez, consultorio 3, pym.')
})
