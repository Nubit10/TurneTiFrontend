// COMO SE DICE CADA CONSULTORIO: el administrador escribe, por consultorio,
// un numero o un texto. Un numero solo va en la frase del ala; un texto se dice
// TAL CUAL: "consultorio ruta materna" suena "consultorio ruta materna".
//
// Vacio, todo dice exactamente lo de antes. El servidor (audio y precalentado)
// y el televisor arman el mismo texto: la cache del audio depende de eso.
import assert from 'node:assert/strict'
import test from 'node:test'

const { VOZ_INICIAL, textoDelLlamado, normalizarVoz, vozDelLlamadoSchema, conPiezasDelAla } = await import('@/lib/turnos/voz-del-llamado')
const { consultoriosParaLaVoz, conConsultorioDicho, vistaPreviaDelConsultorio, vistaPreviaPorModulo, vistaPreviaDelAla, destinoDeHoy } = await import('@/lib/turnos/ajustes-de-voz')

const externa = {
  moduloId: 'mod-1',
  moduloNombre: 'CONS 04 - CONSULTA EXTERNA',
  moduloNumero: 4,
  servicioId: 'srv-1',
  servicioNombre: 'CONSULTA EXTERNA',
  codigo: 'C-007',
  nombrePaciente: 'JUAN PEREZ',
  vecesLlamado: 1,
}
const rutaMaterna = { ...externa, moduloId: 'mod-ruta', moduloNombre: 'RUTA MATERNA', moduloNumero: null, servicioId: 'srv-ruta', servicioNombre: 'RUTA MATERNA' }
const odontologia = { ...externa, moduloId: 'mod-odo', moduloNombre: 'CONS 02 - ODONTOLOGIA', moduloNumero: 2, servicioNombre: 'ODONTOLOGIA' }
const ventanilla = { ...externa, moduloId: 'mod-ven', moduloNombre: 'VENTANILLA 2', moduloNumero: 2, servicioNombre: 'ADMISIONES', esVentanilla: true }

const conDichos = (consultorioDicho, base = VOZ_INICIAL) => normalizarVoz({ ...base, consultorioDicho })

test('sin texto configurado el consultorio se dice como siempre', () => {
  assert.equal(textoDelLlamado(conDichos({}), externa), 'Juan Pérez, consultorio número 4.')
  assert.equal(textoDelLlamado(conDichos({ 'mod-1': '   ' }), externa), 'Juan Pérez, consultorio número 4.')
})

test('un numero reemplaza el numero de la frase del ala', () => {
  assert.equal(textoDelLlamado(conDichos({ 'mod-1': '7' }), externa), 'Juan Pérez, consultorio número 7.')
})

test('un texto se dice tal cual, sin la frase del ala', () => {
  assert.equal(textoDelLlamado(conDichos({ 'mod-ruta': 'consultorio ruta materna' }), rutaMaterna), 'Juan Pérez, consultorio ruta materna.')
  assert.equal(textoDelLlamado(conDichos({ 'mod-1': 'sala de vacunas' }), externa), 'Juan Pérez, sala de vacunas.')
})

test('en odontologia el texto tambien se dice tal cual y el numero sigue la frase de su ala', () => {
  assert.equal(textoDelLlamado(conDichos({ 'mod-odo': 'consultorio 2 de odontología' }), odontologia), 'Juan Pérez, consultorio 2 de odontología.')
  assert.equal(textoDelLlamado(conDichos({ 'mod-odo': '9' }), odontologia), 'Juan Pérez, consultorio número 9, odontología.')
})

test('un texto manda aunque la frase del ala no lleve {numero}', () => {
  const voz = conDichos({ 'mod-1': 'consultorio ruta materna' }, { ...VOZ_INICIAL, plantillaConsultaExterna: 'el consultorio del fondo' })
  assert.equal(textoDelLlamado(voz, externa), 'Juan Pérez, consultorio ruta materna.')
})

test('una ventanilla no cambia nunca', () => {
  assert.equal(textoDelLlamado(conDichos({ 'mod-ven': 'caja rapida' }), ventanilla), 'Juan Pérez, ventanilla número 2.')
})

test('un consultorio configurado que ya no existe no afecta a ningun otro', () => {
  assert.equal(textoDelLlamado(conDichos({ borrado: 'ruta materna' }), externa), 'Juan Pérez, consultorio número 4.')
})

test('una voz guardada antes, sin el campo, sigue valiendo entera y dice lo mismo', () => {
  const antigua = { ...VOZ_INICIAL }
  const leida = normalizarVoz(antigua)
  assert.equal(leida.activa, true)
  assert.equal(leida.consultorioDicho, undefined)
  assert.equal(textoDelLlamado(leida, externa), 'Juan Pérez, consultorio número 4.')
})

test('el texto se sanea y admite hasta 40 caracteres', () => {
  const leida = vozDelLlamadoSchema.parse({ ...VOZ_INICIAL, consultorioDicho: { 'mod-ruta': ' ruta\n  materna​ ' } })
  assert.equal(leida.consultorioDicho['mod-ruta'], 'ruta materna')
  assert.equal(vozDelLlamadoSchema.safeParse({ ...VOZ_INICIAL, consultorioDicho: { x: 'a'.repeat(41) } }).success, false)
})

test('el servicio no se repite si el texto ya lo nombra', () => {
  const voz = conPiezasDelAla(conDichos({ 'mod-ruta': 'consultorio ruta materna' }), 'consultaExterna', ['nombre', 'consultorio', 'servicio'])
  assert.equal(textoDelLlamado(voz, rutaMaterna), 'Juan Pérez, consultorio ruta materna.')
})

test('el servidor y el televisor arman el mismo texto', () => {
  const guardada = vozDelLlamadoSchema.parse({ ...VOZ_INICIAL, consultorioDicho: { 'mod-ruta': 'consultorio  Ruta materna', 'mod-odo': '3' } })
  const enElServidor = normalizarVoz(JSON.parse(JSON.stringify(guardada)))
  const enElTelevisor = JSON.parse(JSON.stringify(enElServidor))
  for (const casilla of [externa, rutaMaterna, odontologia, ventanilla]) {
    assert.equal(textoDelLlamado(enElTelevisor, casilla), textoDelLlamado(enElServidor, casilla))
  }
  assert.equal(textoDelLlamado(enElTelevisor, rutaMaterna), 'Juan Pérez, consultorio Ruta materna.')
})

// --- Ajustes: la lista y la vista previa de cada fila ---

const servicios = [
  { id: 'srv-1', nombre: 'CONSULTA EXTERNA', prefijo: 'C', modoFila: 'POR_PROFESIONAL', activo: true },
  { id: 'srv-odo', nombre: 'ODONTOLOGIA', prefijo: 'O', modoFila: 'POR_PROFESIONAL', activo: true },
  { id: 'srv-ruta', nombre: 'RUTA MATERNA', prefijo: 'R', modoFila: 'POR_PROFESIONAL', activo: true },
  { id: 'srv-adm', nombre: 'ADMISIONES', prefijo: 'A', modoFila: 'COMPARTIDA', activo: true },
]
const modulos = [
  { id: 'mod-odo', nombre: 'CONS 02 - ODONTOLOGIA', servicioId: 'srv-odo', activo: true },
  { id: 'mod-ruta', nombre: 'RUTA MATERNA', servicioId: 'srv-ruta', activo: true },
  { id: 'mod-1', nombre: 'CONS 04 - CONSULTA EXTERNA', servicioId: 'srv-1', activo: true },
  { id: 'mod-off', nombre: 'CONS 05 - CONSULTA EXTERNA', servicioId: 'srv-1', activo: false },
  { id: 'mod-ven', nombre: 'VENTANILLA 2', servicioId: 'srv-adm', activo: true },
  { id: 'mod-sin', nombre: 'CONS 09', servicioId: null, activo: true },
]

test('Ajustes lista los consultorios activos, sin ventanillas, en el orden del hospital', () => {
  assert.deepEqual(
    consultoriosParaLaVoz(modulos, servicios).map((c) => c.moduloId),
    ['mod-1', 'mod-ruta', 'mod-odo'],
  )
})

test('cada fila muestra lo que dice hoy y oye lo que dira con su texto', () => {
  const [, ruta] = consultoriosParaLaVoz(modulos, servicios)
  assert.equal(destinoDeHoy(VOZ_INICIAL, ruta), 'Ruta Materna')
  const voz = conConsultorioDicho(VOZ_INICIAL, 'mod-ruta', 'consultorio ruta materna')
  assert.match(vistaPreviaDelConsultorio(voz, ruta), /consultorio ruta materna\.$/)
})

test('borrar el texto de una fila la saca de lo guardado', () => {
  const voz = conConsultorioDicho(conConsultorioDicho(VOZ_INICIAL, 'mod-1', '7'), 'mod-1', '  ')
  assert.deepEqual(voz.consultorioDicho, {})
})

test('"Escuchar" de una fila en el servidor dice la frase de ese consultorio', () => {
  const voz = conConsultorioDicho(VOZ_INICIAL, 'mod-ruta', 'ruta materna')
  const consultorios = consultoriosParaLaVoz(modulos, servicios)
  assert.equal(vistaPreviaPorModulo(voz, consultorios, 'mod-ruta'), vistaPreviaDelConsultorio(voz, consultorios[1]))
})

test('"Escuchar" de un consultorio que no existe o esta inactivo dice el ejemplo de consulta externa', () => {
  const consultorios = consultoriosParaLaVoz(modulos, servicios)
  const deSiempre = vistaPreviaDelAla(VOZ_INICIAL, 'consultaExterna')
  assert.equal(vistaPreviaPorModulo(VOZ_INICIAL, consultorios, 'borrado'), deSiempre)
  assert.equal(vistaPreviaPorModulo(VOZ_INICIAL, consultorios, 'mod-off'), deSiempre)
})
