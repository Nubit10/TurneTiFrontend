// El aviso de version nueva tras subir una actualizacion.
//
// Decision del hospital (nov. 2026): las pantallas se actualizan apenas sube
// la version, pero nunca en medio de algo.
// - Televisor: se recarga solo cuando lleva 20 s sin anunciar un llamado.
// - Consultorio: se recarga solo si esta quieto (sin dialogo abierto, sin
//   peticion en curso, sin foco en un campo de texto y 15 s sin clics ni
//   teclas). Con un paciente en atencion tambien: su estado vive en el servidor.
// - Admisiones, operador y administracion: igual, y ademas nunca con un
//   formulario con datos sin guardar. Mientras no se pueda, la franja con
//   "Actualizar".
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  hayVersionNueva,
  tipoDePantalla,
  textoDelAviso,
  debeRecargarElTelevisor,
  sePuedeRecargarSola,
  MS_QUIETUD_DEL_TELEVISOR,
  MS_QUIETUD_DEL_FUNCIONARIO,
} = await import(
  '@/lib/version/reglas-version'
)

test('hay version nueva solo si el servidor dice otra version conocida', () => {
  assert.equal(hayVersionNueva('abc', 'def'), true)
  assert.equal(hayVersionNueva('abc', 'abc'), false)
  assert.equal(hayVersionNueva('abc', null), false, 'sin respuesta del servidor no se avisa')
  assert.equal(hayVersionNueva('', 'def'), false, 'una pantalla sin version (desarrollo) no avisa')
  assert.equal(hayVersionNueva('abc', ''), false)
})

test('el televisor es /pantalla y /tv; el consultorio, /consultorio; lo demas es de funcionario', () => {
  assert.equal(tipoDePantalla('/pantalla'), 'televisor')
  assert.equal(tipoDePantalla('/pantalla/muestra'), 'televisor')
  assert.equal(tipoDePantalla('/tv'), 'televisor')
  assert.equal(tipoDePantalla('/consultorio'), 'consultorio')
  assert.equal(tipoDePantalla('/consultorio/abc'), 'consultorio')
  assert.equal(tipoDePantalla('/consultorios-algo'), 'funcionario')
  assert.equal(tipoDePantalla('/operador/admisiones'), 'funcionario')
  assert.equal(tipoDePantalla('/admin/turnos'), 'funcionario')
  assert.equal(tipoDePantalla('/pantallas-algo'), 'funcionario')
})

test('el texto sugiere esperar a terminar si el medico tiene un paciente en atencion', () => {
  assert.equal(textoDelAviso({ conPacienteEnAtencion: false }), 'Hay una actualización del sistema.')
  assert.match(textoDelAviso({ conPacienteEnAtencion: true }), /Hay una actualización del sistema\..*al terminar/)
})

test('el televisor se recarga solo con version nueva y sin anunciar desde hace un rato', () => {
  const quieto = MS_QUIETUD_DEL_TELEVISOR
  assert.equal(debeRecargarElTelevisor({ hayNueva: true, msDesdeElUltimoAnuncio: quieto, peticionEnCurso: false }), true)
  assert.equal(debeRecargarElTelevisor({ hayNueva: true, msDesdeElUltimoAnuncio: quieto - 1, peticionEnCurso: false }), false, 'esta anunciando')
  assert.equal(debeRecargarElTelevisor({ hayNueva: false, msDesdeElUltimoAnuncio: quieto * 10, peticionEnCurso: false }), false)
})

test('el televisor no se recarga con una peticion en curso: no corta la vinculacion con PIN', () => {
  const quieto = MS_QUIETUD_DEL_TELEVISOR
  assert.equal(debeRecargarElTelevisor({ hayNueva: true, msDesdeElUltimoAnuncio: quieto * 10, peticionEnCurso: true }), false)
})

test('la quietud cubre la campana y la voz de un llamado', () => {
  assert.ok(MS_QUIETUD_DEL_TELEVISOR >= 15_000)
})

const QUIETA = {
  dialogoAbierto: false,
  peticionEnCurso: false,
  escribiendo: false,
  formularioSinGuardar: false,
  msSinInteraccion: 15_000,
}

test('la quietud del funcionario es de 15 s sin clics ni teclas', () => {
  assert.equal(MS_QUIETUD_DEL_FUNCIONARIO, 15_000)
})

for (const tipo of ['consultorio', 'funcionario']) {
  test(`${tipo}: quieta, se recarga sola`, () => {
    assert.equal(sePuedeRecargarSola(tipo, QUIETA), true)
  })

  test(`${tipo}: nunca en medio de una accion`, () => {
    assert.equal(sePuedeRecargarSola(tipo, { ...QUIETA, dialogoAbierto: true }), false, 'dialogo abierto')
    assert.equal(sePuedeRecargarSola(tipo, { ...QUIETA, peticionEnCurso: true }), false, 'peticion en curso')
    assert.equal(sePuedeRecargarSola(tipo, { ...QUIETA, escribiendo: true }), false, 'foco en un campo de texto')
    assert.equal(sePuedeRecargarSola(tipo, { ...QUIETA, msSinInteraccion: 14_999 }), false, 'toco algo hace poco')
  })
}

test('el consultorio se recarga aunque tenga un formulario a medias: no tiene formularios que perder', () => {
  assert.equal(sePuedeRecargarSola('consultorio', { ...QUIETA, formularioSinGuardar: true }), true)
})

test('admisiones, operador y administracion nunca se recargan con datos sin guardar', () => {
  assert.equal(sePuedeRecargarSola('funcionario', { ...QUIETA, formularioSinGuardar: true }), false)
})

test('el televisor no usa esta regla: va por su quietud de anuncios', () => {
  assert.equal(sePuedeRecargarSola('televisor', QUIETA), false)
})
