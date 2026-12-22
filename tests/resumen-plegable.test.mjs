// Los textos de las secciones plegables (Servicios, ficha del medico y grupos
// de TV). Cerradas, el administrador solo ve el titulo: el contador tiene que
// decir lo justo para no tener que abrirlas.
import assert from 'node:assert/strict'
import test from 'node:test'

const {
  tituloConContador,
  contarDelServicio,
  contarMarcados,
  resumenDeLaFicha,
  resumenDeMarcadas,
} = await import('@/lib/ui/resumen-plegable')

test('el titulo lleva el nombre y la cantidad separados por un punto medio', () => {
  assert.equal(tituloConContador('Programas', 6), 'Programas · 6')
  assert.equal(tituloConContador('Especialidades', 0), 'Especialidades · 0')
})

test('cuenta solo los elementos del servicio pedido', () => {
  const elementos = [
    { id: 'a', servicioId: 's1' },
    { id: 'b', servicioId: 's2' },
    { id: 'c', servicioId: 's1' },
  ]
  assert.equal(contarDelServicio(elementos, 's1'), 2)
  assert.equal(contarDelServicio(elementos, 'otro'), 0)
})

test('cuenta lo marcado que sigue ofrecido, sin contar ids sueltos', () => {
  const ofrecidos = [{ id: 'a' }, { id: 'b' }]
  assert.equal(contarMarcados(ofrecidos, ['a', 'zz']), 1)
  assert.equal(contarMarcados(ofrecidos, []), 0)
})

test('en la ficha dice cuantos tiene el medico, concordando en genero y numero', () => {
  const programas = { genero: 'masculino', estado: 'lista', total: 3, sinMarcar: 'consulta general' }
  assert.equal(resumenDeLaFicha({ ...programas, marcados: 2 }), '2 de 3 marcados')
  assert.equal(resumenDeLaFicha({ ...programas, marcados: 0 }), 'Ninguno marcado: consulta general')
  const especialidades = { genero: 'femenino', estado: 'lista', total: 2 }
  assert.equal(resumenDeLaFicha({ ...especialidades, marcados: 1 }), '1 de 2 marcada')
  assert.equal(resumenDeLaFicha({ ...especialidades, marcados: 0 }), 'Ninguna marcada')
})

test('en la ficha avisa mientras lee y cuando la lectura fallo, sin inventar un numero', () => {
  assert.equal(resumenDeLaFicha({ genero: 'masculino', estado: 'leyendo', marcados: 0, total: 3 }), 'Cargando…')
  assert.equal(resumenDeLaFicha({ genero: 'masculino', estado: 'fallida', marcados: 3, total: 3 }), 'No se pudo leer')
})

test('en un grupo de TV resume cuantas casillas estan marcadas', () => {
  assert.equal(resumenDeMarcadas({ marcadas: 0, total: 4, todoElServicio: false }), 'Ninguno marcado')
  assert.equal(resumenDeMarcadas({ marcadas: 1, total: 4, todoElServicio: false }), '1 de 4 marcado')
  assert.equal(resumenDeMarcadas({ marcadas: 3, total: 4, todoElServicio: false }), '3 de 4 marcados')
})

test('con todo el servicio marcado el resumen lo dice, aunque no haya casillas sueltas', () => {
  assert.equal(resumenDeMarcadas({ marcadas: 0, total: 4, todoElServicio: true }), 'Incluidos con todo el servicio')
})

test('antes de borrar un servicio avisa lo que lo impide, en singular o plural', async () => {
  const { avisoAntesDeBorrarServicio } = await import('@/lib/ui/resumen-plegable')
  assert.equal(avisoAntesDeBorrarServicio({ programas: 0, especialidades: 0 }), null)
  assert.equal(
    avisoAntesDeBorrarServicio({ programas: 2, especialidades: 1 }),
    'Tiene 2 programas y 1 especialidad: no se puede borrar mientras los tenga. Bórralos primero o desactiva el servicio.',
  )
  assert.equal(
    avisoAntesDeBorrarServicio({ programas: 1, especialidades: 0 }),
    'Tiene 1 programa: no se puede borrar mientras los tenga. Bórralos primero o desactiva el servicio.',
  )
})
