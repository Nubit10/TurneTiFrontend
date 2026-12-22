// LA FRASE DEL LLAMADO POR ALA: cada ala (consulta externa / odontologia)
// arma su frase con piezas, en el orden que elija el administrador.
//
// Antes habia UNA lista global de datos (`campos`) en orden fijo y, aparte, la
// frase del consultorio de cada ala. Una voz guardada asi debe seguir diciendo
// EXACTAMENTE lo mismo al traducirse a piezas por ala: el precalentado del
// audio y el llamado comparten el texto, y un cambio de una letra rompe la
// cache. Y una voz guardada con piezas sigue llevando `campos` para que un
// despliegue revertido no caiga a la voz inicial.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  VOZ_INICIAL,
  textoDelLlamado,
  normalizarVoz,
  vozDelLlamadoSchema,
  vozDiceElCampo,
  vozNombraAlPaciente,
  piezasDelAla,
  conPiezasDelAla,
  conPiezasPorAla,
} = await import('@/lib/turnos/voz-del-llamado')
const { vistaPreviaDelAla, resumenDeLaVoz } = await import('@/lib/turnos/ajustes-de-voz')

const externa = {
  moduloId: 'mod-1',
  moduloNombre: 'CONS 01 - CONSULTA EXTERNA',
  moduloNumero: 1,
  servicioId: 'srv-1',
  servicioNombre: 'CONSULTA EXTERNA',
  turnoId: 't7',
  nombrePaciente: 'MARIA FERNANDA LOPEZ DIAZ',
  profesionalNombre: 'CARLOS RAMIREZ',
  especialidad: 'PEDIATRÍA',
  programa: 'PYM',
  vecesLlamado: 1,
}
const odontologia = { ...externa, moduloId: 'mod-2', moduloNombre: 'CONS 02 - ODONTOLOGIA', moduloNumero: 2, servicioNombre: 'ODONTOLOGIA', turnoId: 't3' }
const ventanilla = { ...externa, moduloId: 'mod-3', moduloNombre: 'VENTANILLA 2', moduloNumero: 2, servicioNombre: 'ADMISIONES', esVentanilla: true }

const CASILLAS = {
  externa,
  odontologia,
  ventanilla,
  externaSinNumero: { ...externa, moduloNombre: 'FISIOTERAPIA', moduloNumero: null, servicioNombre: 'FISIOTERAPIA' },
  odontologiaSinNumero: { ...odontologia, moduloNombre: 'ODONTOLOGIA', moduloNumero: null },
  anonima: { ...externa, nombrePaciente: undefined },
  sinProgramaNiEspecialidad: { ...externa, programa: undefined, especialidad: undefined },
  odontologiaSinProgramaNiEspecialidad: { ...odontologia, programa: undefined, especialidad: undefined },
}

// Voces guardadas antes de las piezas por ala, como las hay en la base.
const VOCES_VIEJAS = {
  porDefecto: VOZ_INICIAL,
  odontologiaConSuAla: { ...VOZ_INICIAL, plantillaOdontologia: 'consultorio {numero}, odontología' },
  conProgramaYEspecialidad: { ...VOZ_INICIAL, campos: ['nombre', 'consultorio', 'programa', 'especialidad'] },
  conServicio: { ...VOZ_INICIAL, campos: ['nombre', 'consultorio', 'servicio', 'medico'] },
  sinServicioConPrograma: { ...VOZ_INICIAL, campos: ['nombre', 'programa', 'consultorio'] },
  frasesEditadas: { ...VOZ_INICIAL, campos: ['nombre', 'consultorio', 'servicio'], plantillaConsultaExterna: 'puerta {numero}', plantillaOdontologia: 'odontología, sala {numero}' },
  sinFrases: (() => {
    const { plantillaConsultaExterna: _ce, plantillaOdontologia: _od, ...vieja } = { ...VOZ_INICIAL, campos: ['nombre', 'medico', 'consultorio'] }
    return vieja
  })(),
}

test('una voz vieja traducida a piezas por ala dice exactamente lo mismo en toda casilla', () => {
  for (const [nombreVoz, vieja] of Object.entries(VOCES_VIEJAS)) {
    const leida = normalizarVoz(vieja)
    const traducida = normalizarVoz(conPiezasPorAla(leida))
    assert.ok(traducida.piezasPorAla, `${nombreVoz}: queda con piezas por ala`)
    for (const [nombreCasilla, casilla] of Object.entries(CASILLAS)) {
      assert.equal(textoDelLlamado(traducida, casilla), textoDelLlamado(leida, casilla), `${nombreVoz} en ${nombreCasilla}`)
    }
  }
})

test('la traduccion pone en cada ala la lista vieja, en su orden', () => {
  const traducida = conPiezasPorAla(normalizarVoz(VOCES_VIEJAS.conServicio))
  assert.deepEqual(traducida.piezasPorAla, {
    consultaExterna: ['nombre', 'consultorio', 'servicio', 'medico'],
    odontologia: ['nombre', 'consultorio', 'servicio', 'medico'],
  })
})

test('el ejemplo del hospital: nombre, consultorio y especialidad en consulta externa', () => {
  const voz = conPiezasDelAla(VOZ_INICIAL, 'consultaExterna', ['nombre', 'consultorio', 'especialidad'])
  assert.equal(textoDelLlamado(voz, externa), 'María López, consultorio número 1, Pediatría.')
  assert.equal(textoDelLlamado(voz, odontologia), 'María López, consultorio número 2, odontología.', 'odontologia no cambia')
})

test('cada ala dice sus piezas en el orden elegido', () => {
  let voz = conPiezasDelAla(VOZ_INICIAL, 'consultaExterna', ['consultorio', 'nombre'])
  voz = conPiezasDelAla(voz, 'odontologia', ['nombre', 'medico', 'consultorio'])
  assert.equal(textoDelLlamado(voz, externa), 'Consultorio número 1, María López.')
  assert.equal(textoDelLlamado(voz, odontologia), 'María López, con Carlos Ramírez, consultorio número 2, odontología.')
})

test('editar un ala no toca la otra ni la frase de su consultorio', () => {
  const vieja = normalizarVoz(VOCES_VIEJAS.frasesEditadas)
  const voz = conPiezasDelAla(vieja, 'odontologia', ['consultorio'])
  assert.deepEqual(piezasDelAla(voz, 'consultaExterna'), ['nombre', 'consultorio', 'servicio'])
  assert.deepEqual(piezasDelAla(voz, 'odontologia'), ['consultorio'])
  assert.equal(voz.plantillaOdontologia, 'odontología, sala {numero}')
  assert.equal(textoDelLlamado(voz, odontologia), 'Odontología, sala 2.')
})

test('sin piezas por ala, las dos alas leen la lista vieja', () => {
  assert.deepEqual(piezasDelAla(VOZ_INICIAL, 'consultaExterna'), ['nombre', 'consultorio'])
  assert.deepEqual(piezasDelAla(VOZ_INICIAL, 'odontologia'), ['nombre', 'consultorio'])
})

test('programa y especialidad sin valor unico dicen el servicio, sin repetirlo', () => {
  const voz = conPiezasDelAla(VOZ_INICIAL, 'consultaExterna', ['nombre', 'programa', 'especialidad', 'servicio'])
  assert.equal(textoDelLlamado(voz, CASILLAS.sinProgramaNiEspecialidad), 'María López, Consulta Externa.')
  const odonto = conPiezasDelAla(VOZ_INICIAL, 'odontologia', ['nombre', 'consultorio', 'especialidad'])
  assert.equal(textoDelLlamado(odonto, CASILLAS.odontologiaSinProgramaNiEspecialidad), 'María López, consultorio número 2, odontología.')
})

test('una ventanilla usa las piezas de consulta externa y dice "ventanilla número N"', () => {
  const voz = conPiezasDelAla(VOZ_INICIAL, 'consultaExterna', ['consultorio', 'nombre'])
  assert.equal(textoDelLlamado(voz, ventanilla), 'Ventanilla número 2, María López.')
})

test('al guardar con piezas, la lista vieja copia la de consulta externa (por si se revierte el despliegue)', () => {
  const voz = conPiezasDelAla(conPiezasDelAla(VOZ_INICIAL, 'odontologia', ['medico', 'consultorio']), 'consultaExterna', ['consultorio', 'nombre', 'medico'])
  const guardada = vozDelLlamadoSchema.parse({ ...voz, campos: ['nombre'] })
  assert.deepEqual(guardada.campos, ['consultorio', 'nombre', 'medico'])
  const { piezasPorAla: _piezas, ...comoLaLeeLaVersionAnterior } = guardada
  assert.equal(textoDelLlamado(comoLaLeeLaVersionAnterior, externa), textoDelLlamado(guardada, externa))
  assert.equal(normalizarVoz(JSON.parse(JSON.stringify(guardada))).piezasPorAla.odontologia.join(), 'medico,consultorio')
})

// El schema de la voz en la version desplegada antes de las piezas por ala
// (`git show HEAD:lib/turnos/voz-del-llamado.ts`), reproducido tal cual.
const { z } = await import('zod')
const CAMPOS_DE_ANTES = ['nombre', 'codigo', 'consultorio', 'servicio', 'medico']
const schemaDeLaVersionAnterior = z.object({
  activa: z.boolean(),
  campos: z
    .array(z.enum(CAMPOS_DE_ANTES))
    .min(1)
    .max(CAMPOS_DE_ANTES.length)
    .refine((campos) => new Set(campos).size === campos.length),
  formatoNombre: z.enum(['corto', 'completo']),
  velocidad: z.number().min(0.6).max(1.6),
  volumen: z.number().min(0).max(1),
  sonidoDeAviso: z.boolean().default(false),
  genero: z.enum(['mujer', 'hombre']).default('mujer'),
  plantillaConsultaExterna: z.string().max(80).default('consultorio número {numero}'),
  plantillaOdontologia: z.string().max(80).default('consultorio número {numero}, odontología'),
})

test('la copia de respaldo solo lleva datos que la version anterior entiende, en su orden', () => {
  const conProgramaYEspecialidad = conPiezasDelAla(VOZ_INICIAL, 'consultaExterna', ['especialidad', 'nombre', 'programa', 'consultorio', 'medico'])
  const guardada = vozDelLlamadoSchema.parse(conProgramaYEspecialidad)
  assert.deepEqual(guardada.campos, ['nombre', 'consultorio', 'medico'])
  assert.deepEqual(guardada.piezasPorAla.consultaExterna, ['especialidad', 'nombre', 'programa', 'consultorio', 'medico'])
  const soloPrograma = vozDelLlamadoSchema.parse(conPiezasDelAla(VOZ_INICIAL, 'consultaExterna', ['programa', 'especialidad']))
  assert.deepEqual(soloPrograma.campos, ['nombre', 'consultorio'])
})

test('si se revierte el despliegue, la version anterior acepta la voz guardada en vez de caer a la inicial', () => {
  const voces = [
    conPiezasDelAla(VOZ_INICIAL, 'consultaExterna', ['especialidad', 'nombre', 'programa', 'consultorio']),
    conPiezasDelAla(VOZ_INICIAL, 'consultaExterna', ['programa']),
    conPiezasDelAla(conPiezasDelAla(VOZ_INICIAL, 'odontologia', ['especialidad', 'medico']), 'consultaExterna', ['medico', 'servicio']),
  ]
  for (const voz of voces) {
    const json = JSON.parse(JSON.stringify(vozDelLlamadoSchema.parse({ ...voz, velocidad: 1.3, genero: 'hombre' })))
    const leida = schemaDeLaVersionAnterior.safeParse(json)
    assert.equal(leida.success, true, JSON.stringify(json.campos))
    assert.equal(leida.data.velocidad, 1.3)
    assert.equal(leida.data.genero, 'hombre')
  }
})

test('la voz pide el programa, la especialidad o el nombre si alguna de las dos alas los dice', () => {
  const voz = conPiezasDelAla(conPiezasDelAla(VOZ_INICIAL, 'consultaExterna', ['servicio', 'consultorio']), 'odontologia', ['nombre', 'programa', 'especialidad'])
  assert.equal(vozNombraAlPaciente(voz), true)
  assert.equal(vozDiceElCampo(voz, 'programa'), true)
  assert.equal(vozDiceElCampo(voz, 'especialidad'), true)
  assert.equal(vozDiceElCampo(voz, 'medico'), false)
  assert.equal(vozNombraAlPaciente({ ...voz, activa: false }), false)
})

test('validacion: pieza desconocida, repetida o ningun dato se rechazan en español', () => {
  const conPiezas = (odonto) => ({ ...conPiezasPorAla(VOZ_INICIAL), piezasPorAla: { consultaExterna: ['nombre'], odontologia: odonto } })
  const mensaje = (voz) => vozDelLlamadoSchema.safeParse(voz).error?.issues[0]?.message
  assert.equal(mensaje(conPiezas(['nombre', 'cedula'])), 'Ese dato no se puede decir en la voz.')
  assert.equal(mensaje(conPiezas(['nombre', 'nombre'])), 'Cada dato puede ir una sola vez.')
  assert.equal(mensaje(conPiezas([])), 'Elige al menos un dato para la voz.')
  assert.equal(vozDelLlamadoSchema.safeParse(conPiezas(['nombre', 'consultorio'])).success, true)
})

test('validacion: la frase del consultorio puede ir sin {numero} y admite hasta 80 caracteres', () => {
  const voz = conPiezasPorAla(VOZ_INICIAL)
  assert.equal(vozDelLlamadoSchema.safeParse({ ...voz, plantillaOdontologia: 'consultorio odontología' }).success, true)
  assert.equal(vozDelLlamadoSchema.safeParse({ ...voz, plantillaConsultaExterna: 'a'.repeat(80) }).success, true)
  assert.equal(vozDelLlamadoSchema.safeParse({ ...voz, plantillaConsultaExterna: 'a'.repeat(81) }).error?.issues[0]?.message, 'La frase admite hasta 80 caracteres.')
})

test('una voz con piezas rotas cae a la inicial, como cualquier voz que no se entiende', () => {
  assert.deepEqual(normalizarVoz({ ...VOZ_INICIAL, piezasPorAla: { consultaExterna: ['x'], odontologia: [] } }), VOZ_INICIAL)
})

test('vista previa de cada ala con su ejemplo', () => {
  const voz = conPiezasDelAla(VOZ_INICIAL, 'consultaExterna', ['nombre', 'consultorio', 'especialidad'])
  assert.equal(vistaPreviaDelAla(voz, 'consultaExterna'), 'María López, consultorio número 3, Medicina Interna.')
  assert.equal(vistaPreviaDelAla(voz, 'odontologia'), 'María López, consultorio número 2, odontología.')
})

test('el resumen nombra las piezas de cada ala solo si difieren', () => {
  assert.equal(resumenDeLaVoz(conPiezasPorAla(VOZ_INICIAL)), 'Voz de mujer · nombre + consultorio')
  const distinta = conPiezasDelAla(VOZ_INICIAL, 'odontologia', ['servicio', 'consultorio'])
  assert.equal(resumenDeLaVoz(distinta), 'Voz de mujer · consulta externa: nombre + consultorio · odontología: servicio + consultorio')
})
