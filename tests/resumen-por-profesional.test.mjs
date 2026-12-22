// El resumen por profesional de Reportes y la lista del filtro "Profesional".
import assert from 'node:assert/strict'
import test from 'node:test'

const { resumenPorProfesional, profesionalesDelFiltro, profesionalSigueEnLaLista } = await import(
  '@/lib/reportes/por-profesional'
)

const catalogos = {
  servicios: [
    { id: 's-ce', nombre: 'Consulta externa' },
    { id: 's-adm', nombre: 'Admisiones' },
  ],
  profesionales: [
    { id: 'p-ana', nombre: 'Ana Ruiz' },
    { id: 'p-beto', nombre: 'Beto Diaz' },
  ],
}

let consecutivo = 0
const turno = (estado, { profesionalId = null, servicioId = 's-ce', llegada = '2026-11-10T13:00:00Z', llamado = null } = {}) => ({
  id: `t-${++consecutivo}`,
  codigo: 'C-001',
  estado,
  servicioId,
  profesionalId,
  fechaGeneracion: llegada,
  horaLlamado: llamado,
  horaPrimerLlamado: llamado,
})

test('agrupa por profesional, cuenta cada estado y ordena por mas turnos', () => {
  const filas = resumenPorProfesional(
    [
      turno('ATENDIDO', { profesionalId: 'p-ana' }),
      turno('AUSENTE', { profesionalId: 'p-beto' }),
      turno('ATENDIDO', { profesionalId: 'p-beto' }),
      turno('CANCELADO', { profesionalId: 'p-beto' }),
      turno('EN_ESPERA', { profesionalId: 'p-beto' }),
      turno('LLAMADO', { profesionalId: 'p-beto' }),
    ],
    catalogos,
  )
  assert.deepEqual(
    filas.map((f) => f.nombre),
    ['Beto Diaz', 'Ana Ruiz'],
  )
  const beto = filas[0]
  assert.equal(beto.profesionalId, 'p-beto')
  assert.equal(beto.servicio, 'Consulta externa')
  assert.equal(beto.total, 5)
  assert.equal(beto.atendidos, 1)
  assert.equal(beto.ausentes, 1)
  assert.equal(beto.cancelados, 1)
  assert.equal(beto.pendientes, 2, 'en espera y llamado siguen sin cerrar')
  assert.equal(beto.porcentajeAtendidos, 20)
})

test('la espera promedio es la de cada profesional, contra el primer llamado', () => {
  const [ana] = resumenPorProfesional(
    [
      turno('ATENDIDO', { profesionalId: 'p-ana', llamado: '2026-11-10T13:10:00Z' }),
      turno('ATENDIDO', { profesionalId: 'p-ana', llamado: '2026-11-10T13:30:00Z' }),
      turno('EN_ESPERA', { profesionalId: 'p-ana' }),
    ],
    catalogos,
  )
  assert.equal(ana.esperaPromedioMin, 20)
  assert.equal(ana.porcentajeAtendidos, 67)
})

test('los turnos sin profesional van aparte, como Ventanilla y al final', () => {
  const filas = resumenPorProfesional(
    [
      turno('ATENDIDO', { servicioId: 's-adm' }),
      turno('ATENDIDO', { servicioId: 's-adm' }),
      turno('AUSENTE', { profesionalId: 'p-ana' }),
    ],
    catalogos,
  )
  assert.deepEqual(
    filas.map((f) => [f.nombre, f.profesionalId]),
    [
      ['Ana Ruiz', 'p-ana'],
      ['Turnos por servicio', null],
    ],
  )
  assert.equal(filas[1].servicio, 'Admisiones')
  assert.equal(filas[0].esperaPromedioMin, null, 'nadie fue llamado')
  assert.equal(filas[0].porcentajeAtendidos, 0)
})

test('sin turnos no hay filas, y sin ventanilla no aparece la fila Ventanilla', () => {
  assert.deepEqual(resumenPorProfesional([], catalogos), [])
  const filas = resumenPorProfesional([turno('ATENDIDO', { profesionalId: 'p-ana' })], catalogos)
  assert.equal(filas.length, 1)
})

const servicios = [
  { id: 's-ce', nombre: 'Consulta externa', modoFila: 'POR_PROFESIONAL' },
  { id: 's-odo', nombre: 'Odontologia', modoFila: 'POR_PROFESIONAL' },
  { id: 's-adm', nombre: 'Admisiones', modoFila: 'COMPARTIDA' },
]
const profesionales = [
  { id: 'p-zoe', nombre: 'Zoe Ortiz', servicioId: 's-ce' },
  { id: 'p-ana', nombre: 'Ana Ruiz', servicioId: 's-odo' },
  { id: 'p-luis', nombre: 'Álvaro Peña', servicioId: 's-ce' },
  { id: 'p-adm', nombre: 'Carla Admision', servicioId: 's-adm' },
]

test('el filtro lista solo los profesionales de servicios por cita, por nombre', () => {
  assert.deepEqual(
    profesionalesDelFiltro(profesionales, servicios, '').map((p) => p.id),
    ['p-luis', 'p-ana', 'p-zoe'],
  )
})

test('con un servicio elegido, el filtro lista solo los de ese servicio', () => {
  assert.deepEqual(
    profesionalesDelFiltro(profesionales, servicios, 's-ce').map((p) => p.id),
    ['p-luis', 'p-zoe'],
  )
  assert.equal(profesionalSigueEnLaLista('p-ana', profesionalesDelFiltro(profesionales, servicios, 's-ce')), false)
  assert.equal(profesionalSigueEnLaLista('p-zoe', profesionalesDelFiltro(profesionales, servicios, 's-ce')), true)
  assert.equal(profesionalSigueEnLaLista('', []), true, 'sin profesional elegido no hay nada que limpiar')
})
