// SPEC-48: sin codigos ni numeros de turno. A las personas se les llama por su
// nombre; el turno se reconoce por `ticketId`. Lo que el Backend aun manda de
// antes (`code`, `prefix`, `number`...) no se lee ni se muestra, y donde Ajustes
// tenia el codigo queda el nombre: mandar `code` da 400 desde su fase 2.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

const cartelera = await import('@/lib/cartelera/backend')
const voz = await import('@/lib/voz/backend')
const { pedirAgenda } = await import('@/lib/api/agenda-de-citas')
const { consultaDeLaAgenda } = await import('@/lib/citas/agenda-por-tarjetas')
const ventanilla = await import('@/lib/ventanilla/backend')
const { decidirLlamadoEnVivo } = await import('@/lib/turnos/mezcla-pantalla')
const { textoDelLlamado, VOZ_INICIAL } = await import('@/lib/turnos/voz-del-llamado')
const { cuerpoDeServicio } = await import('@/lib/catalogo-del-medico/backend')

const leerCartelera = (columns) => cartelera.ajustesDeCarteleraDesdeElBackend({ columns, abbreviations: [], background: '', version: 1 })
const columnasGuardadas = (columns) => cartelera.cuerpoDeAjustesDeCartelera(leerCartelera(columns)).columns
const columna = (field, active = true) => ({ field, title: field, active })

test('Ajustes > Cartelera: donde estaba el codigo queda el Paciente, y code no se manda nunca', () => {
  assert.deepEqual(columnasGuardadas([columna('code'), columna('patient', false), columna('office')]), [columna('patient'), columna('office')])
  assert.deepEqual(columnasGuardadas([columna('code'), columna('office')]).map((c) => [c.field, c.active]), [['patient', true], ['office', true]])
  // Apagada no mostraba nada: no enciende al Paciente. Sin ella (fase 2) no se toca nada.
  assert.deepEqual(columnasGuardadas([columna('code', false), columna('patient', false), columna('office')]), [columna('patient', false), columna('office')])
  assert.deepEqual(columnasGuardadas([columna('patient', false), columna('office')]), [columna('patient', false), columna('office')])
})

test('Ajustes > Cartelera: con cinco columnas activas el Paciente no se enciende', () => {
  const activas = ['document', 'service', 'office', 'professional', 'calledAt'].map((field) => columna(field))
  const guardadas = columnasGuardadas([columna('code'), columna('patient', false), ...activas])
  assert.equal(guardadas.find((c) => c.field === 'patient').active, false)
  assert.equal(guardadas.filter((c) => c.active).length, 5)
})

test('Ajustes > Voz: code y number pasan a ser el nombre, una sola vez', () => {
  const piezas = (pieces) => voz.vozHaciaElBackend(voz.vozDesdeElBackend({ pieces, version: 1 }).ajustes).pieces
  assert.deepEqual(piezas(['code', 'patient', 'number', 'office']), ['patient', 'office'])
  assert.deepEqual(piezas(['office', 'code']), ['office', 'patient'])
  assert.deepEqual(piezas(['number']), ['patient'])
  assert.deepEqual(voz.vozDesdeElBackend({ pieceOptions: ['patient', 'code', 'office'] }).opciones, ['nombre', 'consultorio'])
})

test('la agenda va por POST; si el Backend aun no tiene la ruta, por el GET de antes', async () => {
  const pedidas = []
  const original = globalThis.fetch
  const responder = (cuerpo, status) => new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } })
  const consulta = consultaDeLaAgenda({ fecha: '2026-12-22', jornada: 'MANANA', q: 'carlos', servicioId: '' })
  let conPost = (url) => responder({ message: `Cannot POST ${url}` }, 404)
  globalThis.fetch = async (url, init = {}) => {
    pedidas.push([init.method ?? 'GET', String(url)])
    return init.method === 'POST' ? conPost(String(url)) : responder({ cards: [] }, 200)
  }
  try {
    // Fase 2: solo el POST, y el nombre no sale en la direccion.
    conPost = () => responder({ cards: [] }, 200)
    await pedirAgenda(consulta)
    assert.deepEqual(pedidas.splice(0), [['POST', '/api/appointments/schedule/search']])
    // Un 404 con otro motivo se muestra: no se repite por GET.
    conPost = () => responder({ message: 'El profesional no existe.' }, 404)
    await assert.rejects(pedirAgenda(consulta), /El profesional no existe/)
    assert.equal(pedidas.splice(0).length, 1)
    // Fase 1: cae al GET y ya no vuelve a probar.
    conPost = (url) => responder({ message: `Cannot POST ${url}` }, 404)
    await pedirAgenda(consulta)
    await pedirAgenda(consulta)
    assert.deepEqual(pedidas.map(([metodo]) => metodo), ['POST', 'GET', 'GET'])
  } finally {
    globalThis.fetch = original
  }
})

test('la casilla ocupada se sabe por ticketId; el codigo viejo no cuenta', () => {
  const base = { officeId: 'o1', officeName: 'Caja 1', serviceId: 's1', serviceName: 'Caja' }
  const ocupada = cartelera.casillaDesdeSlot({ ...base, ticketId: 't1', code: 'C-001', nextCode: 'C-002', patientName: 'Ana Pérez' })
  assert.equal(ocupada.turnoId, 't1')
  assert.equal(ocupada.nombrePaciente, 'Ana Pérez')
  assert.doesNotMatch(JSON.stringify(ocupada), /C-00/)
  assert.equal(cartelera.casillaDesdeSlot({ ...base, code: 'C-001', ticketId: null }).turnoId, null)
})

test('es el mismo llamado con el mismo ticketId y las mismas veces; repetirlo es otro', () => {
  const llamado = { turnoId: 't1', horaLlamado: '2026-12-21T14:00:00.000Z', vecesLlamado: 1 }
  assert.equal(decidirLlamadoEnVivo(llamado, { ...llamado }), 'reemplazar_en_silencio')
  assert.equal(decidirLlamadoEnVivo(llamado, { ...llamado, vecesLlamado: 2 }), 'anunciar')
  assert.equal(decidirLlamadoEnVivo(llamado, { ...llamado, turnoId: 't2' }), 'anunciar')
})

test('sin nombre: "Sin nombre" en la ventanilla y "Paciente" en la voz, nunca el codigo', () => {
  assert.equal(ventanilla.turnoAbiertoDesdeBackend({ id: 't1', code: 'CAJ-001', patientName: null }).nombre, 'Sin nombre')
  const casilla = { moduloId: 'm', moduloNombre: 'CONS 01', moduloNumero: 1, servicioId: 's', servicioNombre: 'Medicina', turnoId: 't1', vecesLlamado: 1, horaLlamado: null }
  assert.equal(textoDelLlamado(VOZ_INICIAL, casilla), 'Paciente, consultorio número 1.')
})

test('entregar turno manda nombre y apellido, y confirma solo si se acepta el repetido', () => {
  assert.deepEqual(ventanilla.cuerpoDeEntrega('s1', ' Ana ', ' Pérez '), { serviceId: 's1', firstName: 'Ana', lastName: 'Pérez' })
  assert.deepEqual(ventanilla.cuerpoDeEntrega('s1', 'Ana', 'Pérez', true), { serviceId: 's1', firstName: 'Ana', lastName: 'Pérez', confirmDuplicate: true })
  assert.equal(ventanilla.yaEstaEnLaFila(409, { code: 'already_waiting', message: 'Ana Pérez ya está en la fila.' }), true)
  assert.equal(ventanilla.yaEstaEnLaFila(409, { code: 'otro' }), false)
  assert.equal(ventanilla.yaEstaEnLaFila(400, { code: 'already_waiting' }), false)
})

test('el servicio se guarda sin prefijo', () => {
  assert.equal('prefix' in cuerpoDeServicio({ nombre: 'Caja', prefijo: 'CAJ', modoFila: 'COMPARTIDA' }), false)
})

test('ningun archivo lee los campos viejos del turno', () => {
  const archivos = ['app', 'components', 'lib'].flatMap((carpeta) =>
    readdirSync(carpeta, { recursive: true })
      .filter((a) => /\.tsx?$/.test(a))
      .map((a) => join(carpeta, a)),
  )
  assert.ok(archivos.length > 100)
  const viejos = /\b(nextCode|ticketCode|nextNumber|siguienteCodigo|codigoTurno|prefix\b(?=\s*[:?]\s*(string|texto)))/
  const conRestos = archivos.filter((a) => viejos.test(readFileSync(a, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')))
  assert.deepEqual(conRestos, [])
})
