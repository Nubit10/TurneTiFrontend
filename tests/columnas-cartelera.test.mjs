// Las columnas de la cartelera y las abreviaturas de especialidades.
//
// Lo que importa: cada columna saca su dato de donde debe (el N.º es el del
// CONSULTORIO, nunca el del turno), nada se inventa, la configuracion guardada
// se valida al leerla, y una especialidad sin abreviatura sale con su nombre.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  ABREVIATURAS_INICIALES,
  CAMPOS,
  CAMPOS_CARTELERA,
  CAMPOS_OFRECIDOS,
  COLUMNAS_INICIALES,
  MAXIMO_COLUMNAS_ACTIVAS,
  abreviarEspecialidad,
  columnasActivas,
  documentoParcial,
  conIconoDelServicio,
  iconoDelServicioEnConsultorio,
  ponerIconoDelServicio,
  muestraCampo,
  normalizarAbreviaturas,
  normalizarColumnas,
  normalizarTexto,
  problemaDeAbreviaturas,
  problemaDeColumnas,
  textoDeCelda,
} = await import('@/lib/turnos/columnas-cartelera')
const { conNombresDePantalla } = await import('@/lib/turnos/nombre-consultorio')

/** Una casilla tal como la prepara la cartelera antes de pintarla. */
const preparada = (casilla) => conNombresDePantalla([{ servicioNombre: 'Consulta externa', ...casilla }], 'cartelera')[0]
const celda = (campo, casilla, abreviaturas = ABREVIATURAS_INICIALES) => textoDeCelda(campo, preparada(casilla), abreviaturas)

// --- Columnas ---------------------------------------------------------------------

// El icono del servicio junto al N.º (2026-11-12): el estetoscopio o el diente,
// al lado del numero del consultorio. Es una OPCION de Ajustes que nace
// apagada; con la columna del servicio a la vista no se repite.
const columna = (campo, extra = {}) => ({ campo, titulo: CAMPOS[campo].titulo, activa: true, ...extra })
const conIcono = columna('consultorio', { iconoDelServicio: true })

test('el icono del servicio nace apagado: sin la opcion, nunca va junto al N.º', () => {
  assert.equal(conIconoDelServicio(COLUMNAS_INICIALES), false)
  assert.equal(iconoDelServicioEnConsultorio([columna('paciente'), columna('consultorio'), columna('medico')]), false)
})

test('encendido y sin la columna del servicio, va junto al N.º', () => {
  assert.equal(iconoDelServicioEnConsultorio([columna('paciente'), conIcono, columna('medico')]), true)
  assert.equal(iconoDelServicioEnConsultorio([conIcono]), true)
})

test('encendido pero con la columna del servicio a la vista, no se repite', () => {
  assert.equal(iconoDelServicioEnConsultorio([columna('paciente'), columna('especialidad'), conIcono]), false)
  assert.equal(iconoDelServicioEnConsultorio([conIcono, columna('especialidad')]), false)
})

test('sin columna del consultorio no hay donde poner el icono', () => {
  assert.equal(iconoDelServicioEnConsultorio([columna('paciente'), columna('medico')]), false)
  assert.equal(iconoDelServicioEnConsultorio([]), false)
})

test('la opcion se guarda en la columna del consultorio y se puede quitar', () => {
  const encendidas = ponerIconoDelServicio(COLUMNAS_INICIALES, true)
  assert.equal(conIconoDelServicio(encendidas), true)
  assert.deepEqual(encendidas.find((c) => c.campo === 'consultorio'), { ...COLUMNAS_INICIALES[1], iconoDelServicio: true })
  assert.deepEqual(ponerIconoDelServicio(encendidas, false), COLUMNAS_INICIALES.map((c) => ({ ...c })))
})

test('lo guardado sin la opcion (una configuracion vieja) se lee apagado y con sus columnas', () => {
  const vieja = [{ campo: 'paciente', titulo: 'Paciente', activa: true }, { campo: 'consultorio', titulo: 'Consultorio', activa: true }]
  assert.deepEqual(normalizarColumnas(vieja), vieja)
  assert.equal(conIconoDelServicio(normalizarColumnas(vieja)), false)
})

test('al leer, la opcion solo vale encendida de verdad y solo en el consultorio', () => {
  const guardada = [
    { campo: 'paciente', titulo: 'Paciente', activa: true, iconoDelServicio: true },
    { campo: 'consultorio', titulo: 'N.º', activa: true, iconoDelServicio: 'si' },
  ]
  assert.deepEqual(normalizarColumnas(guardada), [columna('paciente'), { campo: 'consultorio', titulo: 'N.º', activa: true }])
  const encendida = normalizarColumnas([{ campo: 'consultorio', titulo: 'N.º', activa: true, iconoDelServicio: true }])
  assert.equal(conIconoDelServicio(encendida), true)
})

test('la cartelera arranca con Paciente y N.º, en ese orden y activas', () => {
  assert.deepEqual(
    COLUMNAS_INICIALES.map((c) => [c.campo, c.titulo, c.activa]),
    [
      ['paciente', 'Paciente', true],
      ['consultorio', 'N.º', true],
    ],
  )
})

// Se retiro el 2026-12-22 (SPEC-24, T-24.11): la franja ya dice el lugar.
test('la columna del servicio no se ofrece ni se pinta, aunque este guardada y activa', () => {
  assert.equal(CAMPOS_OFRECIDOS.includes('especialidad'), false)
  assert.equal(CAMPOS_OFRECIDOS.length, CAMPOS_CARTELERA.length - 1)
  const guardadas = normalizarColumnas([columna('paciente'), columna('especialidad'), columna('consultorio')])
  assert.deepEqual(columnasActivas(guardadas).map((c) => c.campo), ['paciente', 'consultorio'])
})

test('cada campo ofrecido tiene definicion, titulo y forma', () => {
  for (const campo of CAMPOS_CARTELERA) {
    assert.equal(CAMPOS[campo].campo, campo)
    assert.ok(CAMPOS[campo].titulo && CAMPOS[campo].descripcion)
    assert.ok(['nombre', 'texto', 'cajita', 'cifra'].includes(CAMPOS[campo].forma))
  }
})

test('las reglas: una columna por campo, al menos una activa, como mucho cinco y con titulo', () => {
  const col = (campo, activa = true, titulo = CAMPOS[campo].titulo) => ({ campo, titulo, activa })
  assert.equal(problemaDeColumnas(COLUMNAS_INICIALES), null)
  assert.match(problemaDeColumnas([col('paciente'), col('paciente')]), /repetida/)
  assert.match(problemaDeColumnas([col('paciente', false)]), /al menos una/)
  assert.match(problemaDeColumnas(CAMPOS_CARTELERA.slice(0, MAXIMO_COLUMNAS_ACTIVAS + 1).map((c) => col(c))), /Como mucho/)
  assert.equal(problemaDeColumnas(CAMPOS_CARTELERA.map((c, i) => col(c, i < MAXIMO_COLUMNAS_ACTIVAS))), null, 'las de mas, apagadas, si')
  assert.match(problemaDeColumnas([col('paciente', true, '   ')]), /título/)
  assert.match(problemaDeColumnas([col('paciente', true, 'x'.repeat(25))]), /largo/)
})

test('lo guardado se valida al leerlo: invalido o vacio, las de partida', () => {
  assert.deepEqual(normalizarColumnas(null), COLUMNAS_INICIALES)
  assert.deepEqual(normalizarColumnas('basura'), COLUMNAS_INICIALES)
  assert.deepEqual(normalizarColumnas([{ campo: 'paciente', titulo: 'x', activa: false }]), COLUMNAS_INICIALES, 'ninguna activa')
  // Un campo que ya no existe se descarta; lo demas se respeta, con su orden.
  assert.deepEqual(
    normalizarColumnas([{ campo: 'inventado' }, { campo: 'turno', titulo: 'Turno', activa: true }, { campo: 'documento', titulo: ' Documento ', activa: true }, { campo: 'medico', activa: false }]),
    [
      { campo: 'documento', titulo: 'Documento', activa: true },
      { campo: 'medico', titulo: 'Médico', activa: false },
    ],
  )
})

test('solo cuentan las activas, en su orden', () => {
  const columnas = [
    { campo: 'medico', titulo: 'Doctor', activa: true },
    { campo: 'paciente', titulo: 'Paciente', activa: false },
    { campo: 'consultorio', titulo: 'N.º', activa: true },
  ]
  assert.deepEqual(columnasActivas(columnas).map((c) => c.campo), ['medico', 'consultorio'])
  assert.equal(muestraCampo(columnas, 'paciente'), false)
  assert.equal(muestraCampo(columnas, 'medico'), true)
  assert.equal(muestraCampo(undefined, 'paciente'), true, 'sin configuracion, las de partida')
})

// --- El dato de cada celda ----------------------------------------------------------

test('el N.º es el numero del consultorio', () => {
  const casilla = { moduloNombre: 'CONS 07 - CONSULTA EXTERNA', turnoId: 't15', nombrePaciente: 'Juan' }
  assert.equal(celda('consultorio', casilla), '7')
})

test('un consultorio sin numero en su nombre deja el N.º en blanco: no se inventa', () => {
  assert.equal(celda('consultorio', { moduloNombre: 'FISIOTERAPIA', servicioNombre: 'Fisioterapia' }), '')
  assert.equal(celda('especialidad', { moduloNombre: 'FISIOTERAPIA', servicioNombre: 'Fisioterapia' }), 'FISIOTERAPIA')
})

test('cada campo sale de su dato real', () => {
  const casilla = {
    moduloNombre: 'CONS 02 - ODONTOLOGIA PYM',
    servicioNombre: 'Odontologia',
    nombrePaciente: '  Ana Ruiz  ',
    profesionalNombre: 'Dr. Salas',
    documentoParcial: '6789',
    turnoId: 't3',
    horaLlamado: '2026-10-01T13:30:00.000Z', // 8:30 en Colombia
  }
  assert.equal(celda('paciente', casilla), 'Ana Ruiz')
  assert.equal(celda('medico', casilla), 'Dr. Salas')
  assert.equal(celda('documento', casilla), '•••6789')
  assert.match(celda('horaLlamado', casilla), /^8:30/)
  assert.equal(celda('consultorio', casilla), '2')
})

test('un puesto libre (sin paciente) deja vacias las celdas del paciente', () => {
  const libre = { moduloNombre: 'Consultorio 3' }
  assert.equal(celda('paciente', libre), '')
  assert.equal(celda('documento', libre), '')
  assert.equal(celda('consultorio', libre), '3')
})

test('del documento solo salen los ultimos cuatro digitos', () => {
  assert.equal(documentoParcial('1.067.890.123'), '0123')
  assert.equal(documentoParcial('CC 98765'), '8765')
  assert.equal(documentoParcial('123'), null, 'con menos de cuatro digitos, nada')
  assert.equal(documentoParcial(null), null)
})

// --- Abreviaturas -------------------------------------------------------------------

test('las de partida abrevian consulta externa y odontologia', () => {
  assert.equal(celda('especialidad', { moduloNombre: 'CONS 07 - CONSULTA EXTERNA' }), 'C. EXT.')
  assert.equal(celda('especialidad', { moduloNombre: 'CONS 09 - ODONTOLOGIA', servicioNombre: 'Odontologia' }), 'ODONT.')
})

test('la comparacion no distingue mayusculas, tildes ni espacios de mas', () => {
  const abreviaturas = [{ nombre: '  Odontología ', abreviatura: 'ODONT.' }]
  for (const especialidad of ['ODONTOLOGIA', 'odontologia', 'Odontología', '  ODONTOLOGÍA  ']) {
    assert.equal(abreviarEspecialidad(especialidad, abreviaturas), 'ODONT.', especialidad)
  }
  assert.equal(normalizarTexto('  Consulta   Externa '), 'CONSULTA EXTERNA')
})

test('se conserva lo que el consultorio agrega a la especialidad', () => {
  assert.equal(celda('especialidad', { moduloNombre: 'CONS 02 - ODONTOLOGIA PYM', servicioNombre: 'Odontologia' }), 'ODONT. PYM')
})

test('gana la abreviatura mas larga que coincida', () => {
  const abreviaturas = [
    { nombre: 'Odontologia', abreviatura: 'ODONT.' },
    { nombre: 'Odontologia PYM', abreviatura: 'ODONT. P&M' },
  ]
  assert.equal(abreviarEspecialidad('ODONTOLOGIA PYM', abreviaturas), 'ODONT. P&M')
  // Una palabra que solo EMPIEZA igual no cuenta: "ODONTOLOGIAS" no es "ODONTOLOGIA".
  assert.equal(abreviarEspecialidad('ODONTOLOGIAS', abreviaturas), 'ODONTOLOGIAS')
})

test('sin abreviatura, el nombre original: la celda nunca queda vacia', () => {
  assert.equal(celda('especialidad', { moduloNombre: 'CONS 04 - PEDIATRIA', servicioNombre: 'Pediatria' }), 'PEDIATRIA')
  assert.equal(celda('especialidad', { moduloNombre: 'CONS 07 - CONSULTA EXTERNA' }, []), 'CONSULTA EXTERNA')
})

test('las reglas de las abreviaturas, y lo guardado se valida al leerlo', () => {
  assert.equal(problemaDeAbreviaturas(ABREVIATURAS_INICIALES), null)
  assert.match(problemaDeAbreviaturas([{ nombre: 'Odontologia', abreviatura: 'A' }, { nombre: 'ODONTOLOGÍA', abreviatura: 'B' }]), /dos abreviaturas/)
  assert.match(problemaDeAbreviaturas([{ nombre: 'Odontologia', abreviatura: ' ' }]), /abreviatura/)
  assert.match(problemaDeAbreviaturas([{ nombre: 'Odontologia', abreviatura: 'X'.repeat(17) }]), /larga/)
  assert.equal(problemaDeAbreviaturas([]), null, 'se pueden quitar todas')
  assert.deepEqual(normalizarAbreviaturas(undefined), ABREVIATURAS_INICIALES)
  assert.deepEqual(normalizarAbreviaturas([]), [], 'vacia a proposito se respeta')
  assert.deepEqual(normalizarAbreviaturas([{ nombre: ' Pediatria ', abreviatura: ' PED. ' }]), [{ nombre: 'Pediatria', abreviatura: 'PED.' }])
})
