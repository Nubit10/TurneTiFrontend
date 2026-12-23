// El consultorio sin red: los cierres ("Atendido", "No se presento") que no
// pudieron salir esperan en una cola local y se reenvian solos, en orden, al
// volver la conexion. Llamar pacientes queda bloqueado sin red. La cola es de
// UN medico en UNA sesion y en UN mundo (demo o real): nunca se mezclan.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  colaVacia,
  encolarCierre,
  estaPendiente,
  vaciarCola,
  aplicarVaciado,
  clasificarFallo,
  puedeLlamarPacientes,
  leerCola,
  guardarCola,
  claveDeCola,
  redInicial,
  registrarSenal,
  estaSinRed,
  actualizarCola,
  vaciarAlmacen,
  conCandado,
  cierresPorEnviar,
  puedeCambiarDeMedico,
  avisoDeDescartados,
  esperaDeReintento,
  ESPERA_MAXIMA_DE_REINTENTO_MS,
} = await import('@/lib/consultorio/cola-sin-red')
const { ErrorApi, PeticionCancelada, MENSAJE_SIN_CONEXION } = await import('@/lib/api/cliente')

const DUENIO = { mundo: 'real', profesionalId: 'p-1', sesion: 'huella-1' }
const cierre = (turnoId, tipo = 'atendido') => ({ turnoId, tipo, codigo: `C-${turnoId}`, encoladoEn: '2026-10-25T13:00:00.000Z' })

function almacenFalso() {
  const datos = new Map()
  return {
    datos,
    getItem: (k) => (datos.has(k) ? datos.get(k) : null),
    setItem: (k, v) => void datos.set(k, v),
    removeItem: (k) => void datos.delete(k),
  }
}

test('sin red, el cierre se encola y queda pendiente de enviar', () => {
  const cola = encolarCierre(colaVacia(DUENIO), cierre('t1'))
  assert.equal(cola.cierres.length, 1)
  assert.equal(estaPendiente(cola, 't1'), true)
  assert.equal(estaPendiente(cola, 't2'), false)
})

test('no deja cerrar dos veces el mismo turno', () => {
  const una = encolarCierre(colaVacia(DUENIO), cierre('t1', 'atendido'))
  const dos = encolarCierre(una, cierre('t1', 'ausente'))
  assert.equal(dos.cierres.length, 1)
  assert.equal(dos.cierres[0].tipo, 'atendido')
})

test('al volver la red reenvia en el orden en que se cerraron', async () => {
  const cola = [cierre('t1'), cierre('t2', 'ausente'), cierre('t3')].reduce(encolarCierre, colaVacia(DUENIO))
  const enviados = []
  const resultado = await vaciarCola(cola, async (c) => {
    enviados.push(c.turnoId)
    return 'enviado'
  })
  assert.deepEqual(enviados, ['t1', 't2', 't3'])
  assert.equal(resultado.cola.cierres.length, 0)
  assert.equal(resultado.quedoSinRed, false)
})

test('si la red vuelve a caer a mitad, lo que falta se queda en la cola en orden', async () => {
  const cola = [cierre('t1'), cierre('t2'), cierre('t3')].reduce(encolarCierre, colaVacia(DUENIO))
  const resultado = await vaciarCola(cola, async (c) => (c.turnoId === 't2' ? 'reintentar' : 'enviado'))
  assert.deepEqual(resultado.cola.cierres.map((c) => c.turnoId), ['t2', 't3'])
  assert.equal(resultado.quedoSinRed, true)
})

test('lo que se encolo mientras se enviaba no se pierde al terminar el envio', async () => {
  const enviada = [cierre('t1'), cierre('t2')].reduce(encolarCierre, colaVacia(DUENIO))
  const resultado = await vaciarCola(enviada, async () => 'enviado')
  const mientras = encolarCierre(enviada, cierre('t3'))
  assert.deepEqual(aplicarVaciado(mientras, resultado).cierres.map((c) => c.turnoId), ['t3'])
})

test('un reenvio duplicado (el servidor ya lo tenia) cuenta como exito', () => {
  // El servidor responde 200 con yaAplicada: `pedir` no lanza, asi que es "enviado".
  // Un 409 de "ya estaba cerrado asi" es el mismo caso visto desde el conflicto.
  assert.equal(clasificarFallo(new ErrorApi('ya cerrado', 409, { yaAplicada: true })), 'enviado')
})

test('un rechazo definitivo se descarta, se avisa y no bloquea a los demas', async () => {
  const cola = [cierre('t1'), cierre('t2'), cierre('t3')].reduce(encolarCierre, colaVacia(DUENIO))
  const resultado = await vaciarCola(cola, async (c) => (c.turnoId === 't2' ? 'rechazado' : 'enviado'))
  assert.equal(resultado.cola.cierres.length, 0)
  assert.deepEqual(resultado.rechazados.map((c) => c.turnoId), ['t2'])
})

test('con la sesion cerrada no se reenvia nada mas: se descarta todo y se avisa', async () => {
  const cola = [cierre('t1'), cierre('t2'), cierre('t3')].reduce(encolarCierre, colaVacia(DUENIO))
  const enviados = []
  const resultado = await vaciarCola(cola, async (c) => {
    enviados.push(c.turnoId)
    return 'sesion-cerrada'
  })
  assert.deepEqual(enviados, ['t1'])
  assert.equal(resultado.cola.cierres.length, 0)
  assert.deepEqual(resultado.descartadosPorSesion.map((c) => c.turnoId), ['t1', 't2', 't3'])
})

test('clasifica los fallos: red y servidor ocupado se reintentan, el resto se rechaza', () => {
  assert.equal(clasificarFallo(new Error(MENSAJE_SIN_CONEXION)), 'reintentar')
  assert.equal(clasificarFallo(new PeticionCancelada()), 'reintentar')
  assert.equal(clasificarFallo(new ErrorApi('ocupado', 503)), 'reintentar')
  assert.equal(clasificarFallo(new ErrorApi('frenado', 429)), 'reintentar')
  assert.equal(clasificarFallo(new ErrorApi('sesion', 401)), 'sesion-cerrada')
  assert.equal(clasificarFallo(new ErrorApi('sesion', 403)), 'sesion-cerrada')
  assert.equal(clasificarFallo(new ErrorApi('cerrado por otro', 409)), 'rechazado')
  assert.equal(clasificarFallo(new ErrorApi('no existe', 404)), 'rechazado')
})

test('sin red no se puede llamar; con red se llama aunque haya cierres pendientes', () => {
  const vacia = colaVacia(DUENIO)
  const conPendiente = encolarCierre(vacia, cierre('t1'))
  assert.equal(puedeLlamarPacientes({ sinRed: true, cola: vacia }), false)
  assert.equal(puedeLlamarPacientes({ sinRed: true, cola: conPendiente }), false)
  assert.equal(puedeLlamarPacientes({ sinRed: false, cola: conPendiente }), true)
  assert.equal(puedeLlamarPacientes({ sinRed: false, cola: vacia }), true)
})

test('la cola de demo y la real viven en claves distintas y no se mezclan', () => {
  const almacen = almacenFalso()
  const demo = { ...DUENIO, mundo: 'demo' }
  guardarCola(almacen, encolarCierre(colaVacia(demo), cierre('demo-1')))
  assert.notEqual(claveDeCola('demo'), claveDeCola('real'))
  const real = leerCola(almacen, DUENIO)
  assert.equal(real.cola.cierres.length, 0)
  assert.equal(leerCola(almacen, demo).cola.cierres.length, 1)
})

test('una cola de otro medico o de otra sesion se descarta al leerla, sin reenviarla', () => {
  const almacen = almacenFalso()
  guardarCola(almacen, encolarCierre(colaVacia(DUENIO), cierre('t1')))
  const otraSesion = leerCola(almacen, { ...DUENIO, sesion: 'huella-2' })
  assert.equal(otraSesion.cola.cierres.length, 0)
  assert.deepEqual(otraSesion.descartados.map((c) => c.turnoId), ['t1'])
  const otroMedico = leerCola(almacenFalso(), { ...DUENIO, profesionalId: 'p-2' })
  assert.equal(otroMedico.cola.cierres.length, 0)
})

test('la cola guardada sobrevive a recargar la pagina del mismo medico', () => {
  const almacen = almacenFalso()
  guardarCola(almacen, [cierre('t1'), cierre('t2', 'ausente')].reduce(encolarCierre, colaVacia(DUENIO)))
  const leida = leerCola(almacen, DUENIO)
  assert.deepEqual(leida.cola.cierres.map((c) => c.turnoId), ['t1', 't2'])
  assert.equal(leida.descartados.length, 0)
})

test('un contenido ilegible en el almacen no rompe la pantalla', () => {
  const almacen = almacenFalso()
  almacen.setItem(claveDeCola('real'), '{no es json')
  assert.equal(leerCola(almacen, DUENIO).cola.cierres.length, 0)
})

test('la cola no guarda el nombre ni el documento del paciente', () => {
  const almacen = almacenFalso()
  guardarCola(almacen, encolarCierre(colaVacia(DUENIO), { ...cierre('t1'), nombrePaciente: 'Ana Perez' }))
  assert.equal(almacen.getItem(claveDeCola('real')).includes('Ana'), false)
})

test('detecta la perdida de red y recuerda desde cuando', () => {
  let red = registrarSenal(redInicial(), 'navegador-sin-red', 1000)
  assert.equal(estaSinRed(red), true)
  assert.equal(red.desde, 1000)
  red = registrarSenal(red, 'peticion-caida', 5000)
  assert.equal(red.desde, 1000)
  red = registrarSenal(red, 'navegador-con-red', 6000)
  assert.equal(estaSinRed(red), true)
  red = registrarSenal(red, 'peticion-ok', 7000)
  assert.equal(estaSinRed(red), false)
  assert.equal(red.desde, null)
})

test('el canal en vivo caido cuenta como sin red hasta que una peticion responda', () => {
  let red = registrarSenal(redInicial(), 'canal-caido', 1000)
  assert.equal(estaSinRed(red), true)
  red = registrarSenal(red, 'peticion-ok', 2000)
  assert.equal(estaSinRed(red), false)
})

// --- Dos pestanas del mismo consultorio comparten el almacen ----------------

const ids = (cola) => cola.cierres.map((c) => c.turnoId)

test('dos pestanas encolan cada una su cierre y ninguna pisa el de la otra', () => {
  const almacen = almacenFalso()
  actualizarCola(almacen, DUENIO, (cola) => encolarCierre(cola, cierre('t1')))
  actualizarCola(almacen, DUENIO, (cola) => encolarCierre(cola, cierre('t2')))
  assert.deepEqual(ids(leerCola(almacen, DUENIO).cola), ['t1', 't2'])
})

test('al vaciar, una pestana quita solo lo que envio y no lo que encolo la otra', async () => {
  const almacen = almacenFalso()
  actualizarCola(almacen, DUENIO, (cola) => encolarCierre(cola, cierre('t1')))
  const resultado = await vaciarCola(leerCola(almacen, DUENIO).cola, async () => 'enviado')
  actualizarCola(almacen, DUENIO, (cola) => encolarCierre(cola, cierre('t2')))
  actualizarCola(almacen, DUENIO, (cola) => aplicarVaciado(cola, resultado))
  assert.deepEqual(ids(leerCola(almacen, DUENIO).cola), ['t2'])
  assert.notEqual(almacen.getItem(claveDeCola('real')), null)
})

function candadosQueSerializan() {
  let cadena = Promise.resolve()
  return {
    request(_nombre, tarea) {
      const turno = cadena.then(() => tarea())
      cadena = turno.catch(() => {})
      return turno
    },
  }
}

test('con candados del navegador, dos pestanas vaciando a la vez envian cada cierre una sola vez', async () => {
  const almacen = almacenFalso()
  actualizarCola(almacen, DUENIO, (cola) => [cierre('t1'), cierre('t2')].reduce(encolarCierre, cola))
  const enviados = []
  const enviar = async (c) => {
    enviados.push(c.turnoId)
    await new Promise((listo) => setTimeout(listo, 5))
    return 'enviado'
  }
  const candados = candadosQueSerializan()
  await Promise.all([
    vaciarAlmacen({ almacen, duenio: DUENIO, candados, enviar }),
    vaciarAlmacen({ almacen, duenio: DUENIO, candados, enviar }),
  ])
  assert.deepEqual(enviados, ['t1', 't2'])
  assert.equal(leerCola(almacen, DUENIO).cola.cierres.length, 0)
})

test('sin candados en el navegador el vaciado igual funciona', async () => {
  let corrio = false
  assert.equal(await conCandado(undefined, 'x', async () => ((corrio = true), 'hecho')), 'hecho')
  assert.equal(corrio, true)
})

// --- Fallos del servidor (5xx) -------------------------------------------

test('un error 500 del servidor se reintenta, no se rechaza ni se descarta', () => {
  assert.equal(clasificarFallo(new ErrorApi('error interno', 500)), 'fallo-del-servidor')
  assert.equal(clasificarFallo(new ErrorApi('no implementado', 501)), 'fallo-del-servidor')
  assert.equal(clasificarFallo(new ErrorApi('invalido', 422)), 'rechazado')
})

test('un 5xx se reintenta sin tope: el cierre nunca sale de la cola ni deja de enviarse', async () => {
  let cola = [cierre('t1'), cierre('t2')].reduce(encolarCierre, colaVacia(DUENIO))
  const enviados = []
  const enviar = async (c) => (enviados.push(c.turnoId), c.turnoId === 't1' ? 'fallo-del-servidor' : 'enviado')
  for (let vez = 1; vez <= 20; vez++) {
    const resultado = await vaciarCola(cola, enviar)
    assert.equal(resultado.falloDelServidor, true)
    cola = aplicarVaciado(cola, resultado)
  }
  assert.deepEqual(ids(cola), ['t1', 't2'], 'en orden: t2 espera a t1')
  assert.equal(cierresPorEnviar(cola).length, 2)
  assert.equal(cola.cierres[0].intentos, 20)
  assert.equal(enviados.filter((id) => id === 't1').length, 20)
})

test('un 5xx no cuenta como corte de red: el servidor respondio', async () => {
  const cola = encolarCierre(colaVacia(DUENIO), cierre('t1'))
  const resultado = await vaciarCola(cola, async () => 'fallo-del-servidor')
  assert.equal(resultado.quedoSinRed, false)
})

test('la espera entre reintentos crece desde 2 s y no pasa de 60 s, con algo de azar', () => {
  assert.equal(ESPERA_MAXIMA_DE_REINTENTO_MS, 60000)
  assert.equal(esperaDeReintento(1, 0), 2000)
  assert.ok(esperaDeReintento(3, 0) > esperaDeReintento(2, 0))
  assert.ok(esperaDeReintento(1, 1) > esperaDeReintento(1, 0), 'el azar separa los reintentos de varias pantallas')
  for (const intentos of [10, 50, 1000]) {
    assert.ok(esperaDeReintento(intentos, 0) <= 60000)
    assert.ok(esperaDeReintento(intentos, 1) <= 60000)
  }
})

test('una cola vieja con cierres "en revision" se lee como pendiente normal y se reenvia', async () => {
  const almacen = almacenFalso()
  const viejo = { ...cierre('t1'), intentos: 5, enRevision: true }
  almacen.setItem(claveDeCola('real'), JSON.stringify({ duenio: DUENIO, cierres: [viejo] }))
  const { cola } = leerCola(almacen, DUENIO)
  assert.deepEqual(ids({ cierres: cierresPorEnviar(cola) }), ['t1'])
  const enviados = []
  await vaciarCola(cola, async (c) => (enviados.push(c.turnoId), 'enviado'))
  assert.deepEqual(enviados, ['t1'])
  guardarCola(almacen, cola)
  assert.equal(almacen.getItem(claveDeCola('real')).includes('enRevision'), false)
})

// --- Equipo compartido: cambio de medico -----------------------------------

test('no se puede cambiar de medico con cierres sin enviar (tambien los de una cola vieja)', () => {
  const vacia = colaVacia(DUENIO)
  assert.equal(puedeCambiarDeMedico(vacia), true)
  assert.equal(puedeCambiarDeMedico(encolarCierre(vacia, cierre('t1'))), false)
  assert.equal(puedeCambiarDeMedico({ duenio: DUENIO, cierres: [{ ...cierre('t1'), enRevision: true }] }), false)
})

test('el aviso de cierres de otra sesion nombra a los pacientes y no dice "tu sesion se cerro"', () => {
  const aviso = avisoDeDescartados([cierre('t1'), cierre('t2')], 'otra-sesion', ['Ana Pérez', 'Luis Gómez'])
  assert.match(aviso.detalle, /Ana Pérez, Luis Gómez/)
  assert.doesNotMatch(aviso.detalle, /C-t/)
  assert.match(aviso.detalle, /otra sesión/)
  assert.doesNotMatch(aviso.detalle, /tu sesion se cerro/)
  assert.match(avisoDeDescartados([cierre('t1')], 'sesion-cerrada').detalle, /\(1 paciente\)/)
})
